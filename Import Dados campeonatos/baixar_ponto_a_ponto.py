import json
import time
from pathlib import Path
from curl_cffi import requests

BASE_DIR = Path(__file__).parent
OUT_DIR = BASE_DIR / "out"
RAW_PBP_DIR = BASE_DIR / "raw" / "ponto_a_ponto"

BASE_API = "https://www.sofascore.com/api/v1"
# Coloque None para baixar todas as partidas FINALIZADAS
LIMITE_PARTIDAS: int | None = 5

session = requests.Session(impersonate="chrome")
HEADERS = {
    "Accept": "*/*",
    "Accept-Language": "pt-BR,pt;q=0.9",
    "Referer": "https://www.sofascore.com/",
}


def get_json(endpoint: str):
    r = session.get(f"{BASE_API}{endpoint}", headers=HEADERS, timeout=20)
    if r.status_code == 404:
        return None
    r.raise_for_status()
    return r.json()


def normalizar_ponto_a_ponto(partida: dict, raw_pbp: dict) -> list[dict]:
    eventos = []
    sets_data = raw_pbp.get("sets") or raw_pbp.get("pointByPoint") or []
    ordem_global = 0

    for idx_set, bloco in enumerate(sets_data, start=1):
        numero_set = bloco.get("set") or idx_set
        pontos = bloco.get("points") or []

        casa_ant = 0
        visit_ant = 0

        for ordem_set, pt in enumerate(pontos, start=1):
            casa = pt.get("homePoint") if pt.get("homePoint") is not None else pt.get("homeScore")
            visit = pt.get("awayPoint") if pt.get("awayPoint") is not None else pt.get("awayScore")

            scoring = pt.get("scoring")
            if scoring == 1:
                lado = "CASA"
            elif scoring == 2:
                lado = "VISITANTE"
            elif casa is not None and visit is not None:
                lado = "CASA" if casa > casa_ant else "VISITANTE"
            else:
                lado = None

            serving = pt.get("serving")
            sacador = "CASA" if serving == 1 else ("VISITANTE" if serving == 2 else None)

            ordem_global += 1
            eventos.append({
                "partidaExternalId": partida["externalId"],
                "numeroSet": numero_set,
                "ordemNoSet": ordem_set,
                "ordemNaPartida": ordem_global,
                "ladoPontuador": lado,
                "timePontuadorSlug": (
                    partida["timeCasaSlug"] if lado == "CASA"
                    else partida["timeVisitanteSlug"] if lado == "VISITANTE"
                    else None
                ),
                "ladoSacador": sacador,
                "placarCasa": casa,
                "placarVisitante": visit,
                "pontoBreak": (lado is not None and sacador is not None and lado == sacador),
            })

            if casa is not None:
                casa_ant = casa
            if visit is not None:
                visit_ant = visit

    return eventos


def main():
    RAW_PBP_DIR.mkdir(parents=True, exist_ok=True)
    partidas = json.loads((OUT_DIR / "partidas.json").read_text(encoding="utf-8"))
    finalizadas = [p for p in partidas if p.get("status") == "FINALIZADA" and p.get("externalId")]

    alvo = finalizadas[:LIMITE_PARTIDAS] if LIMITE_PARTIDAS else finalizadas
    print(f"Buscando ponto a ponto de {len(alvo)} partidas finalizadas...")

    todos_eventos = []
    estatisticas_partidas = []

    for i, p in enumerate(alvo, start=1):
        eid = p["externalId"]
        pbp = get_json(f"/event/{eid}/point-by-point")

        if pbp:
            (RAW_PBP_DIR / f"{eid}_pbp.json").write_text(
                json.dumps(pbp, ensure_ascii=False, indent=2), encoding="utf-8"
            )
            evs = normalizar_ponto_a_ponto(p, pbp)
            todos_eventos.extend(evs)
            print(f"  [{i}/{len(alvo)}] {p['timeCasaSlug']} x {p['timeVisitanteSlug']}: {len(evs)} pontos")
            if i == 1 and not evs:
                print(f"    [debug] Chaves recebidas no PBP: {list(pbp.keys())}")
        else:
            print(f"  [{i}/{len(alvo)}] {p['timeCasaSlug']} x {p['timeVisitanteSlug']}: sem point-by-point (404)")

        # Também checa se a partida possui estatísticas agregadas (aces, bloqueios, erros)
        stats = get_json(f"/event/{eid}/statistics")
        if stats and stats.get("statistics"):
            estatisticas_partidas.append({
                "partidaExternalId": eid,
                "statistics": stats["statistics"],
            })

        time.sleep(0.6)

    (OUT_DIR / "eventos_ponto_a_ponto.json").write_text(
        json.dumps(todos_eventos, ensure_ascii=False, indent=2), encoding="utf-8"
    )
    print(f"\n[ok] out/eventos_ponto_a_ponto.json salvo com {len(todos_eventos)} eventos.")

    if estatisticas_partidas:
        (OUT_DIR / "estatisticas_partidas.json").write_text(
            json.dumps(estatisticas_partidas, ensure_ascii=False, indent=2), encoding="utf-8"
        )
        print(f"[ok] out/estatisticas_partidas.json salvo ({len(estatisticas_partidas)} partidas com stats).")
    else:
        print("[aviso] Nenhuma partida retornou /statistics no Sofascore.")


if __name__ == "__main__":
    main()