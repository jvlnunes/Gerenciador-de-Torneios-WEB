import json
import re
import unicodedata
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from bs4 import BeautifulSoup

BASE_DIR = Path(__file__).parent
RAW_DIR = BASE_DIR / "raw"
ELENCOS_DIR = RAW_DIR / "elencos"
OUT_DIR = BASE_DIR / "out"

HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
        "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36"
    ),
    "Accept": "application/json, text/html;q=0.9, */*;q=0.8",
    "Accept-Language": "pt-BR,pt;q=0.9,en;q=0.8",
}

# Opcional: cole aqui URLs copiadas da aba Network (Fetch/XHR) se quiser baixar via Python
URLS_DOWNLOAD: dict[str, str] = {
    # "eventos.json": "https://api.sofascore.com/api/v1/unique-tournament/.../events/...",
}


def slugify(texto: str) -> str:
    sem_acento = (
        unicodedata.normalize("NFKD", texto).encode("ascii", "ignore").decode("ascii")
    )
    return re.sub(r"[^a-z0-9]+", "-", sem_acento.lower()).strip("-")


def normalizar_posicao(raw: str) -> str:
    p = raw.lower().strip()
    if any(k in p for k in ("levant", "setter", "s")):
        if p == "s" or "levant" in p or "setter" in p:
            return "LEVANTADOR"
    if "opost" in p or "opposite" in p or p == "op":
        return "OPOSTO"
    if any(k in p for k in ("ponta", "ponteir", "outside", "oh")):
        return "PONTEIRO"
    if any(k in p for k in ("meio", "central", "middle", "mb")):
        return "CENTRAL"
    if "lib" in p or "líb" in p or p == "l":
        return "LIBERO"
    return "OUTRO"


def baixar_se_configurado() -> None:
    if not URLS_DOWNLOAD:
        return

    try:
        from curl_cffi import requests as http_client  # type: ignore
        usar_impersonate = True
    except ImportError:
        import requests as http_client
        usar_impersonate = False

    RAW_DIR.mkdir(parents=True, exist_ok=True)
    for nome_arquivo, url in URLS_DOWNLOAD.items():
        kwargs: dict[str, Any] = {"headers": HEADERS, "timeout": 20}
        if usar_impersonate:
            kwargs["impersonate"] = "chrome"
        resp = http_client.get(url, **kwargs)
        resp.raise_for_status()
        destino = RAW_DIR / nome_arquivo
        destino.write_text(resp.text, encoding="utf-8")
        print(f"[download] Salvo em {destino}")


def extrair_parciais_sofascore(home_score: dict[str, Any], away_score: dict[str, Any]) -> list[str]:
    parciais: list[str] = []
    for i in range(1, 6):
        h = home_score.get(f"period{i}")
        a = away_score.get(f"period{i}")
        if h is not None and a is not None:
            parciais.append(f"{h}-{a}")
    return parciais


def converter_eventos_sofascore(caminho_json: Path) -> tuple[list[dict], list[dict]]:
    dados = json.loads(caminho_json.read_text(encoding="utf-8"))
    # Suporta tanto {"events": [...]} quanto uma lista direta [...]
    eventos = dados.get("events", dados) if isinstance(dados, dict) else dados

    mapa_times: dict[str, dict[str, Any]] = {}
    partidas: list[dict[str, Any]] = []

    for ev in eventos:
        home = ev.get("homeTeam") or {}
        away = ev.get("awayTeam") or {}
        nome_casa = home.get("name", "").strip()
        nome_visit = away.get("name", "").strip()
        if not nome_casa or not nome_visit:
            continue

        slug_casa = slugify(nome_casa)
        slug_visit = slugify(nome_visit)

        for team, slug in ((home, slug_casa), (away, slug_visit)):
            if slug not in mapa_times:
                mapa_times[slug] = {
                    "slug": slug,
                    "nome": team.get("name", "").strip(),
                    "sigla": team.get("nameCode"),
                    "externalId": str(team.get("id")) if team.get("id") is not None else None,
                }

        status_raw = (ev.get("status") or {}).get("type", "").lower()
        if status_raw == "finished":
            status = "FINALIZADA"
        elif status_raw == "inprogress":
            status = "EM_ANDAMENTO"
        else:
            status = "AGENDADA"

        home_score = ev.get("homeScore") or {}
        away_score = ev.get("awayScore") or {}
        ts = ev.get("startTimestamp")
        data_hora = (
            datetime.fromtimestamp(ts, tz=timezone.utc).isoformat()
            if isinstance(ts, (int, float))
            else None
        )

        round_info = ev.get("roundInfo") or {}
        partidas.append(
            {
                "externalId": str(ev.get("id")) if ev.get("id") is not None else None,
                "rodada": round_info.get("round"),
                "dataHora": data_hora,
                "status": status,
                "timeCasaSlug": slug_casa,
                "timeVisitanteSlug": slug_visit,
                "setsCasa": home_score.get("current", 0) or 0,
                "setsVisitante": away_score.get("current", 0) or 0,
                "parciais": extrair_parciais_sofascore(home_score, away_score),
            }
        )

    partidas.sort(key=lambda p: (p["dataHora"] or "9999", p["rodada"] or 999))
    return sorted(mapa_times.values(), key=lambda t: t["nome"]), partidas


def extrair_elenco_json_sofascore(caminho_json: Path, time_slug: str) -> list[dict[str, Any]]:
    dados = json.loads(caminho_json.read_text(encoding="utf-8"))
    lista = dados.get("players", dados) if isinstance(dados, dict) else dados

    jogadores: list[dict[str, Any]] = []
    for item in lista:
        player = item.get("player", item) if isinstance(item, dict) else {}
        nome = (player.get("name") or "").strip()
        if not nome:
            continue

        camisa_raw = player.get("jerseyNumber") or player.get("shirtNumber")
        try:
            numero_camisa = int(camisa_raw) if camisa_raw is not None else None
        except ValueError:
            numero_camisa = None

        pos_raw = str(player.get("position") or "")
        altura = player.get("height")
        jogadores.append(
            {
                "timeSlug": time_slug,
                "nome": nome,
                "numeroCamisa": numero_camisa,
                "posicao": normalizar_posicao(pos_raw),
                "alturaCm": int(altura) if isinstance(altura, (int, float)) else None,
                "titular": len(jogadores) < 6,
            }
        )
    return jogadores


def extrair_elenco_html(caminho_html: Path, time_slug: str) -> list[dict[str, Any]]:
    soup = BeautifulSoup(caminho_html.read_text(encoding="utf-8"), "html.parser")
    jogadores: list[dict[str, Any]] = []

    # Percorre linhas de tabela genéricas (# | Nome | Posição | ...)
    for tr in soup.select("table tr"):
        cols = [" ".join(td.get_text(" ").split()) for td in tr.select("td")]
        if len(cols) < 3:
            continue

        idx_num = next((i for i, c in enumerate(cols) if re.fullmatch(r"\d{1,2}", c)), -1)
        if idx_num == -1 or idx_num + 2 >= len(cols):
            continue

        nome = cols[idx_num + 1]
        posicao = normalizar_posicao(cols[idx_num + 2])
        if posicao == "OUTRO" and not re.search(
            r"levant|opost|ponta|ponteir|meio|central|lib|líb|setter|outside|middle",
            cols[idx_num + 2],
            re.IGNORECASE,
        ):
            continue

        jogadores.append(
            {
                "timeSlug": time_slug,
                "nome": nome,
                "numeroCamisa": int(cols[idx_num]),
                "posicao": posicao,
                "alturaCm": None,
                "titular": len(jogadores) < 6,
            }
        )
    return jogadores


def carregar_elencos() -> list[dict[str, Any]]:
    if not ELENCOS_DIR.exists():
        return []

    todos: list[dict[str, Any]] = []
    for arquivo in sorted(ELENCOS_DIR.iterdir()):
        time_slug = slugify(arquivo.stem)
        if arquivo.suffix.lower() == ".json":
            todos.extend(extrair_elenco_json_sofascore(arquivo, time_slug))
        elif arquivo.suffix.lower() in (".html", ".htm"):
            todos.extend(extrair_elenco_html(arquivo, time_slug))
    return todos


def salvar_json(nome: str, conteudo: Any) -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    destino = OUT_DIR / nome
    destino.write_text(json.dumps(conteudo, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"[ok] {destino}")


def main() -> None:
    baixar_se_configurado()

    torneio = {
        "nome": "Superliga A 2026/27",
        "temporada": "2026/27",
        "regras": {
            "setsParaVencer": 3,
            "pontosPorSet": 25,
            "pontosTieBreak": 15,
            "vantagemDoisPontos": True,
        },
        "extraidoEm": datetime.now(timezone.utc).isoformat(),
    }
    salvar_json("torneio.json", torneio)

    eventos_path = RAW_DIR / "eventos.json"
    if eventos_path.exists():
        times, partidas = converter_eventos_sofascore(eventos_path)
        salvar_json("times.json", times)
        salvar_json("partidas.json", partidas)
        print(f"Total: {len(times)} times e {len(partidas)} partidas.")
    else:
        print(f"[aviso] Arquivo não encontrado: {eventos_path}")

    jogadores = carregar_elencos()
    if jogadores:
        salvar_json("jogadores.json", jogadores)
        print(f"Total: {len(jogadores)} jogadores.")


if __name__ == "__main__":
    main()