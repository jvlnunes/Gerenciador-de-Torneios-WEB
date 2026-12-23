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

# Mapeia palavras-chave do nome no Volleybox -> slug exato do seu times.json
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

session = requests.Session(impersonate="chrome")
HEADERS = {
    "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
    "Accept-Language": "pt-BR,pt;q=0.9,en;q=0.8",
}


def sem_acento(txt: str) -> str:
    return unicodedata.normalize("NFKD", txt).encode("ascii", "ignore").decode("ascii").lower()


def resolver_slug(nome_time: str) -> str | None:
    norm = sem_acento(nome_time)
    for chave, slug in MAPA_SLUGS.items():
        if chave in norm:
            return slug
    return None


def normalizar_posicao(raw: str) -> str:
    p = sem_acento(raw)
    if "levant" in p or "setter" in p:
        return "LEVANTADOR"
    if "opost" in p or "opposite" in p:
        return "OPOSTO"
    if "ponta" in p or "ponteir" in p or "outside" in p or "atacante de ponta" in p:
        return "PONTEIRO"
    if "central" in p or "meio" in p or "middle" in p:
        return "CENTRAL"
    if "libero" in p:
        return "LIBERO"
    return "OUTRO"


def extrair_jogadores_html(html: str, time_slug: str) -> list[dict]:
    soup = BeautifulSoup(html, "html.parser")
    jogadores = []
    vistos = set()

    # Tenta capturar cards/linhas de jogadores do Volleybox
    for tr in soup.select("table tr, .player-item, .box_player"):
        texto = " ".join(tr.get_text(" | ").split())
        if not texto:
            continue

        link_jogador = tr.select_one('a[href*="-p"]')
        if not link_jogador:
            continue

        nome = " ".join(link_jogador.get_text(" ").split()).strip()
        if not nome or nome in vistos:
            continue

        # Ignora comissão técnica (treinadores, auxiliares, fisioterapeutas)
        t_norm = sem_acento(texto)
        if any(cargo in t_norm for cargo in ("treinador", "head coach", "assistant", "fisioterapeuta", "estatistico", "medico", "preparador")):
            continue

        # Número da camisa (1 a 99)
        camisa = None
        cols = [" ".join(td.get_text(" ").split()) for td in tr.select("td")]
        for c in cols[:2]:
            if re.fullmatch(r"\d{1,2}", c):
                camisa = int(c)
                break

        # Altura (ex.: 198cm ou 198 cm)
        altura_m = re.search(r"\b(1[6-9]\d|2[0-2]\d)\s*cm\b", texto, re.IGNORECASE)
        altura_cm = int(altura_m.group(1)) if altura_m else None

        # Ano de nascimento (ex.: 1998)
        ano_m = re.search(r"\b(19[7-9]\d|200\d)\b", texto)
        ano_nasc = int(ano_m.group(1)) if ano_m else None

        # Posição
        posicao = normalizar_posicao(texto)
        if posicao == "OUTRO":
            # Tenta ler título de seção acima (Volleybox agrupa elencos por posição)
            secao = tr.find_previous(["h2", "h3", "h4", "th"])
            if secao:
                posicao = normalizar_posicao(secao.get_text(" "))

        vistos.add(nome)
        jogadores.append({
            "timeSlug": time_slug,
            "nome": nome,
            "numeroCamisa": camisa,
            "posicao": posicao,
            "alturaCm": altura_cm,
            "anoNascimento": ano_nasc,
            "titular": False,
        })

    # Define 6 titulares equilibrados (1 levantador, 1 oposto, 2 ponteiros, 2 centrais)
    cotas = {"LEVANTADOR": 1, "OPOSTO": 1, "PONTEIRO": 2, "CENTRAL": 2}
    usados = {k: 0 for k in cotas}
    total_titulares = 0
    for j in jogadores:
        pos = j["posicao"]
        if pos in cotas and usados[pos] < cotas[pos]:
            j["titular"] = True
            usados[pos] += 1
            total_titulares += 1
    for j in jogadores:
        if total_titulares >= 6:
            break
        if not j["titular"] and j["posicao"] != "LIBERO":
            j["titular"] = True
            total_titulares += 1

    return jogadores


def tentar_baixar_volleybox() -> list[dict]:
    RAW_VB_DIR.mkdir(parents=True, exist_ok=True)
    r = session.get(TOURNAMENT_URL, headers=HEADERS, timeout=25)
    if r.status_code != 200:
        print(f"[aviso] Volleybox retornou HTTP {r.status_code} (proteção anti-bot).")
        return []

    soup = BeautifulSoup(r.text, "html.parser")
    links_times: dict[str, str] = {}
    for a in soup.select('a[href*="-t"]'):
        nome = " ".join(a.get_text(" ").split())
        slug = resolver_slug(nome)
        href = a.get("href", "")
        if slug and slug not in links_times and href:
            url_time = href if href.startswith("http") else f"https://volleybox.net{href}"
            # Garante a aba de jogadores da temporada 2026/27
            links_times[slug] = url_time.rstrip("/") + "/players"

    print(f"Encontrados {len(links_times)} links de times no Volleybox.")
    todos = []
    for slug, url in sorted(links_times.items()):
        resp = session.get(url, headers=HEADERS, timeout=25)
        if resp.status_code == 200:
            (RAW_VB_DIR / f"{slug}.html").write_text(resp.text, encoding="utf-8")
            jogs = extrair_jogadores_html(resp.text, slug)
            todos.extend(jogs)
            print(f"  [ok] {slug}: {len(jogs)} jogadores")
        else:
            print(f"  [erro {resp.status_code}] {slug}: {url}")
        time.sleep(1.0)
    return todos


def carregar_htmls_locais() -> list[dict]:
    if not RAW_VB_DIR.exists():
        return []
    todos = []
    for arq in sorted(RAW_VB_DIR.glob("*.htm*")):
        slug = resolver_slug(arq.stem) or arq.stem
        jogs = extrair_jogadores_html(arq.read_text(encoding="utf-8", errors="ignore"), slug)
        todos.extend(jogs)
        print(f"  [local] {arq.name} -> {slug}: {len(jogs)} jogadores")
    return todos


def main():
    jogadores = tentar_baixar_volleybox()
    if not jogadores:
        print("Tentando ler HTMLs salvos manualmente em raw/volleybox/ ...")
        jogadores = carregar_htmls_locais()

    if not jogadores:
        print(
            "\nNenhum elenco extraído automaticamente.\n"
            "Plano B (sem bloqueio): abra https://volleybox.net/pt/men-brazilian-superliga-2026-27-o44076 ,\n"
            "entre nos times, aperte Ctrl+S e salve em raw/volleybox/<slug-do-time>.html, depois rode este script de novo."
        )
        return

    (OUT_DIR / "jogadores.json").write_text(
        json.dumps(jogadores, ensure_ascii=False, indent=2), encoding="utf-8"
    )

    # Atualiza quantidadeJogadores dentro de out/times.json
    times_path = OUT_DIR / "times.json"
    if times_path.exists():
        times = json.loads(times_path.read_text(encoding="utf-8"))
        contagem: dict[str, int] = {}
        for j in jogadores:
            contagem[j["timeSlug"]] = contagem.get(j["timeSlug"], 0) + 1
        for t in times:
            t["quantidadeJogadores"] = contagem.get(t["slug"], 0)
        times_path.write_text(json.dumps(times, ensure_ascii=False, indent=2), encoding="utf-8")

    print(f"[ok] out/jogadores.json salvo com {len(jogadores)} jogadores.")


if __name__ == "__main__":
    main()