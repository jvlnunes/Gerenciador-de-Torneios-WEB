import json
import re
import time
import unicodedata
from pathlib import Path
from bs4 import BeautifulSoup
from curl_cffi import requests

BASE_DIR = Path(__file__).parent
OUT_DIR = BASE_DIR / "out"
RAW_VB_DIR = BASE_DIR / "raw" / "volleybox"

TOURNAMENT_URL = "https://volleybox.net/pt/men-brazilian-superliga-2026-27-o44076"
RE_PLAYER_ID = re.compile(r"-p(\d+)(?:/|$|\?)", re.IGNORECASE)

# Fallback apenas para os clubes que vieram com cidade/ginásio null no Sofascore
FALLBACK_LOCAIS = {
    "azulim-sicoob-aracoop-monte-carmelo": ("Monte Carmelo", "Ginásio Raul Belém"),
    "goias-ec": ("Goiânia", "Ginásio Rio Vermelho"),
    "norde-volei": ("Fortaleza", "Ginásio Paulo Sarasate"),
    "praia-clube": ("Uberlândia", "Ginásio do UTC"),
    "sesi-bauru": ("Bauru", "Arena Paulo Skaf"),
    "viapol-volei-sao-jose": ("São José dos Campos", "Farma Conde Arena"),
}

MAPA_SLUGS = {
    "monte carmelo": "azulim-sicoob-aracoop-monte-carmelo",
    "goias": "goias-ec",
    "minas": "itambe-minas-tenis-clube",
    "montes claros": "montes-claros-volei",
    "norde": "norde-volei",
    "praia clube": "praia-clube",
    "sada cruzeiro": "sada-cruzeiro-volei",
    "sesi": "sesi-bauru",
    "suzano": "suzano-volei",
    "guarulhos": "vedacit-volei-guarulhos",
    "sao jose": "viapol-volei-sao-jose",
    "renata": "volei-renata",
}

CARGOS_COMISSAO = (
    "treinador", "tecnico", "coach", "assistant", "auxiliar",
    "fisioterapeuta", "preparador", "medico", "estatistico", "scout", "manager",
)


def sem_acento(txt: str) -> str:
    return unicodedata.normalize("NFKD", txt).encode("ascii", "ignore").decode("ascii").lower()


def normalizar_posicao(raw: str) -> str:
    p = sem_acento(raw)
    if "levant" in p or "setter" in p:
        return "LEVANTADOR"
    if "opost" in p or "opposite" in p:
        return "OPOSTO"
    if "ponta" in p or "ponteir" in p or "outside" in p:
        return "PONTEIRO"
    if "central" in p or "meio" in p or "middle" in p:
        return "CENTRAL"
    if "libero" in p:
        return "LIBERO"
    return "OUTRO"


def ids_de_jogadores(tag) -> set[str]:
    ids = set()
    for a in tag.find_all("a", href=True):
        m = RE_PLAYER_ID.search(a["href"])
        if m:
            ids.add(m.group(1))
    return ids


def diagnosticar_html(caminho: Path) -> int:
    html = caminho.read_text(encoding="utf-8", errors="ignore")
    soup = BeautifulSoup(html, "html.parser")
    titulo = soup.title.get_text(strip=True) if soup.title else "(sem title)"
    links = [a for a in soup.find_all("a", href=True) if RE_PLAYER_ID.search(a["href"])]
    print(f"\n[diagnostico] {caminho.name} | {len(html)} bytes | title='{titulo}' | links -p<id>: {len(links)}")
    if links:
        amostra = links[0]
        pai = amostra.parent
        print(f"  exemplo link: text='{amostra.get_text(' ', strip=True)}' href='{amostra['href']}'")
        print(f"  pai direto: <{pai.name} class={pai.get('class')}> -> '{' '.join(pai.get_text(' ').split())[:140]}'")
    else:
        print("  trecho do texto da página:", " ".join(soup.get_text(" ").split())[:220])
    return len(links)


def extrair_jogadores_html(html: str, time_slug: str) -> list[dict]:
    soup = BeautifulSoup(html, "html.parser")

    # Remove áreas de navegação/rodapé/barra lateral para evitar jogadores de outros blocos
    for lixo in soup.select("header, footer, nav, aside"):
        lixo.decompose()

    jogadores = []
    vistos_ids: set[str] = set()

    for a in soup.find_all("a", href=True):
        m = RE_PLAYER_ID.search(a["href"])
        if not m:
            continue
        pid = m.group(1)
        nome = " ".join(a.get_text(" ").split()).strip()
        if not nome or len(nome) < 2 or pid in vistos_ids:
            continue

        # Sobe até o card/linha mais externo que pertence exclusivamente a este jogador
        card = a
        for _ in range(6):
            pai = card.parent
            if not pai or pai.name in ("body", "html", "[document]"):
                break
            ids_no_pai = ids_de_jogadores(pai)
            if len(ids_no_pai) == 1 and len(pai.get_text(" ", strip=True)) <= 450:
                card = pai
            else:
                break

        texto_card = " ".join(card.get_text(" | ").split())
        texto_norm = sem_acento(texto_card)

        # Descarta comissão técnica
        secao_anterior = card.find_previous(["h2", "h3", "h4"])
        titulo_secao = sem_acento(secao_anterior.get_text(" ")) if secao_anterior else ""
        if any(c in texto_norm for c in CARGOS_COMISSAO) or any(c in titulo_secao for c in ("staff", "comissao", "treinador", "coach")):
            continue

        # Posição (tenta no próprio card e depois no cabeçalho da seção acima)
        posicao = normalizar_posicao(texto_card)
        if posicao == "OUTRO" and titulo_secao:
            posicao = normalizar_posicao(titulo_secao)

        # Altura (ex.: 198 cm ou 198cm)
        altura_m = re.search(r"\b(1[6-9]\d|2[0-2]\d)\s*cm\b", texto_card, re.IGNORECASE)
        altura_cm = int(altura_m.group(1)) if altura_m else None

        # Ano de nascimento (1975-2010)
        ano_m = re.search(r"\b(19[7-9]\d|200\d|2010)\b", texto_card)
        ano_nasc = int(ano_m.group(1)) if ano_m else None

        # Número da camisa (token numérico isolado de 1 a 99 que não seja altura nem data)
        camisa = None
        for parte in [p.strip() for p in texto_card.split("|")]:
            if re.fullmatch(r"#?\d{1,2}", parte):
                val = int(parte.lstrip("#"))
                if 1 <= val <= 99:
                    camisa = val
                    break

        vistos_ids.add(pid)
        jogadores.append({
            "timeSlug": time_slug,
            "externalId": pid,
            "nome": nome,
            "numeroCamisa": camisa,
            "posicao": posicao,
            "alturaCm": altura_cm,
            "anoNascimento": ano_nasc,
            "titular": False,
        })

    # Marca 6 titulares equilibrados (1 levantador, 1 oposto, 2 ponteiros, 2 centrais)
    cotas = {"LEVANTADOR": 1, "OPOSTO": 1, "PONTEIRO": 2, "CENTRAL": 2}
    usados = {k: 0 for k in cotas}
    total = 0
    for j in jogadores:
        pos = j["posicao"]
        if pos in cotas and usados[pos] < cotas[pos]:
            j["titular"] = True
            usados[pos] += 1
            total += 1
    for j in jogadores:
        if total >= 6:
            break
        if not j["titular"] and j["posicao"] != "LIBERO":
            j["titular"] = True
            total += 1

    return jogadores


def tentar_baixar_paginas_base() -> None:
    """Caso /players não tenha vindo com elenco, baixa a URL principal do time (sem /players)."""
    session = requests.Session(impersonate="chrome")
    headers = {"Accept-Language": "pt-BR,pt;q=0.9,en;q=0.8"}
    r = session.get(TOURNAMENT_URL, headers=headers, timeout=25)
    if r.status_code != 200:
        print(f"[aviso] Não foi possível recarregar o torneio (HTTP {r.status_code}).")
        return

    soup = BeautifulSoup(r.text, "html.parser")
    links_times: dict[str, str] = {}
    for a in soup.select('a[href*="-t"]'):
        norm = sem_acento(" ".join(a.get_text(" ").split()))
        slug = next((s for k, s in MAPA_SLUGS.items() if k in norm), None)
        href = a.get("href", "")
        if slug and slug not in links_times and href:
            url = href if href.startswith("http") else f"https://volleybox.net{href}"
            links_times[slug] = url.rstrip("/")

    for slug, url in sorted(links_times.items()):
        resp = session.get(url, headers=headers, timeout=25)
        if resp.status_code == 200:
            (RAW_VB_DIR / f"{slug}.html").write_text(resp.text, encoding="utf-8")
            print(f"  [rebaixado] {slug} <- {url}")
        time.sleep(0.8)


def atualizar_times_e_partidas(jogadores: list[dict]) -> None:
    times_path = OUT_DIR / "times.json"
    partidas_path = OUT_DIR / "partidas.json"
    if not times_path.exists():
        return

    times = json.loads(times_path.read_text(encoding="utf-8"))
    contagem: dict[str, int] = {}
    for j in jogadores:
        contagem[j["timeSlug"]] = contagem.get(j["timeSlug"], 0) + 1

    local_por_slug: dict[str, str | None] = {}
    for t in times:
        slug = t["slug"]
        if not t.get("cidade") or not t.get("ginasio"):
            fb = FALLBACK_LOCAIS.get(slug)
            if fb:
                t["cidade"] = t.get("cidade") or fb[0]
                t["ginasio"] = t.get("ginasio") or fb[1]

        if contagem:
            t["quantidadeJogadores"] = contagem.get(slug, 0)

        if t.get("ginasio") and t.get("cidade"):
            local_por_slug[slug] = f"{t['ginasio']} - {t['cidade']}"
        else:
            local_por_slug[slug] = t.get("ginasio")

    times_path.write_text(json.dumps(times, ensure_ascii=False, indent=2), encoding="utf-8")

    if partidas_path.exists():
        partidas = json.loads(partidas_path.read_text(encoding="utf-8"))
        for p in partidas:
            if not p.get("local"):
                p["local"] = local_por_slug.get(p["timeCasaSlug"])
        partidas_path.write_text(json.dumps(partidas, ensure_ascii=False, indent=2), encoding="utf-8")

    print("[ok] times.json (locais + quantidadeJogadores) e partidas.json (locais) atualizados.")


def main():
    arquivos = sorted(RAW_VB_DIR.glob("*.htm*"))
    if not arquivos:
        print("Nenhum HTML encontrado em raw/volleybox/.")
        return

    # 1. Diagnóstico rápido do primeiro arquivo
    qtd_links = diagnosticar_html(arquivos[0])
    if qtd_links == 0:
        print("\nNenhum link -p<id> nos HTMLs atuais (provável URL /players incompatível). Tentando URL base dos times...")
        tentar_baixar_paginas_base()
        diagnosticar_html(arquivos[0])

    # 2. Extrai jogadores de todos os 12 times
    todos: list[dict] = []
    print("\nExtraindo elencos:")
    for arq in arquivos:
        slug = arq.stem
        html = arq.read_text(encoding="utf-8", errors="ignore")
        jogs = extrair_jogadores_html(html, slug)
        todos.extend(jogs)
        com_camisa = sum(1 for j in jogs if j["numeroCamisa"] is not None)
        com_pos = sum(1 for j in jogs if j["posicao"] != "OUTRO")
        print(f"  {slug}: {len(jogs)} jogadores (camisa={com_camisa}, posicao={com_pos})")

    if todos:
        (OUT_DIR / "jogadores.json").write_text(
            json.dumps(todos, ensure_ascii=False, indent=2), encoding="utf-8"
        )
        print(f"\n[ok] out/jogadores.json salvo com {len(todos)} jogadores.")
    else:
        print("\n[aviso] Ainda retornou 0 jogadores — cole aqui a saída do [diagnostico] acima para eu ajustar o seletor exato.")

    atualizar_times_e_partidas(todos)


if __name__ == "__main__":
    main()