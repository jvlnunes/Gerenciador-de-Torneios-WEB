import json
import time
from pathlib import Path
from curl_cffi import requests

BASE_DIR = Path(__file__).parent
OUT_DIR = BASE_DIR / "out"
RAW_INC_DIR = BASE_DIR / "raw" / "incidents"

BASE_API = "https://www.sofascore.com/api/v1"

session = requests.Session(impersonate="chrome")
HEADERS = {
    "Accept": "*/*",
    "Accept-Language": "pt-BR,pt;q=0.9",
    "Referer": "https://www.sofascore.com/",
}


def get_json_com_cache(endpoint: str, cache_path: Path):
    if cache_path.exists():
        return json.loads(cache_path.read_text(encoding="utf-8"))

    r = session.get(f"{BASE_API}{endpoint}", headers=HEADERS, timeout=20)
    if r.status_code == 404:
        return None
    r.raise_for_status()
    data = r.json()
    cache_path.write_text(json.dumps(data, ensure_ascii=False), encoding="utf-8")
    time.sleep(0.5)
    return data


def extrair_eventos(partida: dict, raw: dict) -> list[dict]:
    itens = raw.get("incidents") or []
    if not itens:
        return []

    eventos = []
    indice_set = 0
    ordem = 0
    casa_ant = 0
    visit_ant = 0

    for item in reversed(itens):
        if str(item.get("incidentType", "")).lower() == "period":
            indice_set += 1
            casa_ant = 0
            visit_ant = 0
            continue

        casa = item.get("homeScore")
        visit = item.get("awayScore")
        if casa is None or visit is None:
            continue

        if isinstance(item.get("period"), int) and item["period"] >= 1:
            indice_set = item["period"] - 1

        is_home = item.get("isHome")
        if is_home is True:
            lado = "CASA"
        elif is_home is False:
            lado = "VISITANTE"
        else:
            lado = "CASA" if casa > casa_ant else "VISITANTE"

        ordem += 1
        eventos.append({
            "partidaExternalId": partida["externalId"],
            "ordem": ordem,
            "indiceSet": indice_set,
            "lado": lado,
            "tipo": None,
            "tipoErro": None,
            "tipoCartao": None,
            "placarCasa": int(casa),
            "placarVisitante": int(visit),
            "jogadorId": None,
            "jogadorNome": None,
            "anulado": False,
        })
        casa_ant, visit_ant = int(casa), int(visit)

    return eventos


def main():
    RAW_INC_DIR.mkdir(parents=True, exist_ok=True)
    partidas = json.loads((OUT_DIR / "partidas.json").read_text(encoding="utf-8"))
    finalizadas = [p for p in partidas if p.get("status") == "FINALIZADA" and p.get("externalId")]

    print(f"Processando {len(finalizadas)} partidas finalizadas...")
    todos_eventos = []
    todas_stats = []

    for i, p in enumerate(finalizadas, start=1):
        eid = p["externalId"]
        inc = get_json_com_cache(
            f"/event/{eid}/incidents",
            RAW_INC_DIR / f"{eid}_incidents.json",
        )
        stats = get_json_com_cache(
            f"/event/{eid}/statistics",
            RAW_INC_DIR / f"{eid}_stats.json",
        )

        evs = extrair_eventos(p, inc) if inc else []
        todos_eventos.extend(evs)

        if stats and stats.get("statistics"):
            todas_stats.append({
                "partidaExternalId": eid,
                "statistics": stats["statistics"],
            })

        print(f"  [{i}/{len(finalizadas)}] {p['timeCasaSlug']} x {p['timeVisitanteSlug']}: {len(evs)} pontos")

    (OUT_DIR / "eventos_ponto_a_ponto.json").write_text(
        json.dumps(todos_eventos, ensure_ascii=False, indent=2), encoding="utf-8"
    )
    (OUT_DIR / "estatisticas_partidas.json").write_text(
        json.dumps(todas_stats, ensure_ascii=False, indent=2), encoding="utf-8"
    )
    print(f"\n[ok] out/eventos_ponto_a_ponto.json -> {len(todos_eventos)} eventos")
    print(f"[ok] out/estatisticas_partidas.json -> {len(todas_stats)} partidas com stats")


if __name__ == "__main__":
    main()