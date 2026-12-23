import json
import time
from pathlib import Path
from curl_cffi import requests

# 1452 = Superliga Masculina | 1468 = Superliga Feminina
TOURNAMENT_ID = 1452

BASE_API = "https://www.sofascore.com/api/v1"
RAW_DIR = Path(__file__).parent / "raw"
ELENCOS_DIR = RAW_DIR / "elencos"

session = requests.Session(impersonate="chrome")
HEADERS = {
    "Accept": "*/*",
    "Accept-Language": "pt-BR,pt;q=0.9,en;q=0.8",
    "Referer": "https://www.sofascore.com/",
}


def get_json(endpoint: str):
    url = f"{BASE_API}{endpoint}"
    r = session.get(url, headers=HEADERS, timeout=20)
    if r.status_code == 404:
        return None
    r.raise_for_status()
    return r.json()


def main():
    RAW_DIR.mkdir(parents=True, exist_ok=True)
    ELENCOS_DIR.mkdir(parents=True, exist_ok=True)

    # 1. Descobre o season_id da temporada mais recente (26/27)
    seasons_data = get_json(f"/unique-tournament/{TOURNAMENT_ID}/seasons")
    seasons = seasons_data.get("seasons", [])
    temporada = next((s for s in seasons if "26/27" in str(s.get("year", ""))), seasons[0])
    season_id = temporada["id"]
    print(f"Temporada encontrada: {temporada.get('name')} ({temporada.get('year')}) -> season_id={season_id}")

    # 2. Baixa todas as páginas de jogos passados (last) e futuros (next)
    eventos_por_id = {}
    for tipo in ("last", "next"):
        page = 0
        while True:
            data = get_json(f"/unique-tournament/{TOURNAMENT_ID}/season/{season_id}/events/{tipo}/{page}")
            if not data or not data.get("events"):
                break
            for ev in data["events"]:
                eventos_por_id[ev["id"]] = ev
            print(f"  [{tipo}] página {page}: +{len(data['events'])} jogos")
            if not data.get("hasNextPage"):
                break
            page += 1
            time.sleep(0.6)

    eventos = list(eventos_por_id.values())
    (RAW_DIR / "eventos.json").write_text(
        json.dumps({"events": eventos}, ensure_ascii=False, indent=2),
        encoding="utf-8",
    )
    print(f"[ok] Salvo raw/eventos.json com {len(eventos)} partidas.")

    # 3. Extrai IDs únicos dos times e tenta baixar os elencos
    times = {}
    for ev in eventos:
        for lado in ("homeTeam", "awayTeam"):
            t = ev.get(lado) or {}
            if t.get("id") and t.get("name"):
                times[t["id"]] = t["name"]

    print(f"Buscando elencos de {len(times)} times...")
    for team_id, nome in sorted(times.items(), key=lambda x: x[1]):
        data = get_json(f"/team/{team_id}/players")
        jogadores = (data or {}).get("players", [])
        if jogadores:
            slug = "".join(c if c.isalnum() else "-" for c in nome.lower()).strip("-")
            slug = "-".join(filter(None, slug.split("-")))
            (ELENCOS_DIR / f"{slug}.json").write_text(
                json.dumps(data, ensure_ascii=False, indent=2),
                encoding="utf-8",
            )
            print(f"  [ok] {nome}: {len(jogadores)} jogadores")
        else:
            print(f"  [vazio] {nome}: sem elenco listado no Sofascore")
        time.sleep(0.6)


if __name__ == "__main__":
    main()