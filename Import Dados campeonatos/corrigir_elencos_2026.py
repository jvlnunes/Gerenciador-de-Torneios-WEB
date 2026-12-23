import json
import re
import unicodedata
from pathlib import Path
from bs4 import BeautifulSoup

BASE_DIR = Path(__file__).parent
OUT_DIR = BASE_DIR / "out"
RAW_VB_DIR = BASE_DIR / "raw" / "volleybox"

RE_PLAYER_ID = re.compile(r"-p(\d+)(?:/|$|\?)", re.IGNORECASE)
ORDEM_POS = {"LEVANTADOR": 0, "OPOSTO": 1, "PONTEIRO": 2, "CENTRAL": 3, "LIBERO": 4}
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
    return {
        m.group(1)
        for a in tag.find_all("a", href=True)
        if (m := RE_PLAYER_ID.search(a["href"]))
    }


def extrair_temporada_atual(html: str, time_slug: str) -> list[dict]:
    soup = BeautifulSoup(html, "html.parser")
    for lixo in soup.select("header, footer, nav, aside"):
        lixo.decompose()

    jogadores = []
    vistos_ids: set[str] = set()
    maior_rank = -1

    for a in soup.find_all("a", href=True):
        m = RE_PLAYER_ID.search(a["href"])
        if not m:
            continue
        pid = m.group(1)
        nome = " ".join(a.get_text(" ").split()).strip()
        nome_norm = sem_acento(nome)

        # Ignora notificações do feed e anúncios antes de registrar no vistos_ids
        if not nome or len(nome) < 3 or "registrou-se" in nome_norm or "procura um clube" in nome_norm:
            continue

        card = a
        for _ in range(6):
            pai = card.parent
            if not pai or pai.name in ("body", "html", "[document]"):
                break
            if len(ids_de_jogadores(pai)) == 1 and len(pai.get_text(" ", strip=True)) <= 450:
                card = pai
            else:
                break

        texto_card = " ".join(card.get_text(" | ").split())
        texto_norm = sem_acento(texto_card)

        secao = card.find_previous(["h2", "h3", "h4"])
        titulo_secao = sem_acento(secao.get_text(" ")) if secao else ""
        if any(c in texto_norm for c in CARGOS_COMISSAO) or any(c in titulo_secao for c in ("staff", "comissao", "treinador", "coach")):
            continue

        posicao = normalizar_posicao(texto_card)
        if posicao == "OUTRO" and titulo_secao:
            posicao = normalizar_posicao(titulo_secao)

        # Só aceita cards que pertencem à tabela de elenco (com posição real) — ignora carrossel de ex-jogadores
        if posicao == "OUTRO":
            continue

        # Detecta a virada da temporada atual (2026/27) para a anterior (2025/26)
        rank = ORDEM_POS[posicao]
        if (maior_rank == 4 and rank < 4) or (maior_rank >= 3 and rank <= 1):
            break
        maior_rank = max(maior_rank, rank)

        if pid in vistos_ids:
            continue

        altura_m = re.search(r"\b(1[6-9]\d|2[0-2]\d)\s*cm\b", texto_card, re.IGNORECASE)
        ano_m = re.search(r"\b(19[7-9]\d|200\d|2010)\b", texto_card)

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
            "alturaCm": int(altura_m.group(1)) if altura_m else None,
            "anoNascimento": int(ano_m.group(1)) if ano_m else None,
            "titular": False,
        })

    # Marca 6 titulares equilibrados (1 LEV, 1 OPO, 2 PON, 2 CEN)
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


def main():
    todos = []
    for arq in sorted(RAW_VB_DIR.glob("*.htm*")):
        slug = arq.stem
        jogs = extrair_temporada_atual(arq.read_text(encoding="utf-8", errors="ignore"), slug)
        todos.extend(jogs)
        print(f"  {slug}: {len(jogs)} jogadores (temporada atual)")

    (OUT_DIR / "jogadores.json").write_text(
        json.dumps(todos, ensure_ascii=False, indent=2), encoding="utf-8"
    )

    times_path = OUT_DIR / "times.json"
    if times_path.exists():
        times = json.loads(times_path.read_text(encoding="utf-8"))
        contagem = {}
        for j in todos:
            contagem[j["timeSlug"]] = contagem.get(j["timeSlug"], 0) + 1
        for t in times:
            t["quantidadeJogadores"] = contagem.get(t["slug"], 0)
        times_path.write_text(json.dumps(times, ensure_ascii=False, indent=2), encoding="utf-8")

    print(f"\n[ok] out/jogadores.json limpo com {len(todos)} jogadores (apenas 2026/27).")


if __name__ == "__main__":
    main()