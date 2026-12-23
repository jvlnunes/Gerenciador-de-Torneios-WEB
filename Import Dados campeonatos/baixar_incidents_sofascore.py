import json
import time
from pathlib import Path
from curl_cffi import requests

BASE_DIR = Path(__file__).parent
OUT_DIR = BASE_DIR / "out"
RAW_INC_DIR = BASE_DIR / "raw" / "incidents"

BASE_API = "https://www.sofascore.com/api/v1"
# Troque para None quando validar e quiser baixar todas as 61 partidas finalizadas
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


def extrair_de_incidents(partida: dict, raw: dict) -> list[dict]:
    itens = raw.get("incidents") or []
    if not itens:
        return []

    # Sofascore geralmente devolve incidents do mais recente para o mais antigo
    itens_ordenados = list(reversed(itens))
    eventos = []
    indice_set = 0
    casa_ant = 0
    visit_ant = 0

    for item in itens_ordenados:
        inc_type = str(item.get("incidentType", "")).lower()

        # Marcador de fim de set
        if inc_type == "period":
            indice_set += 1
            casa_ant = 0
            visit_ant = 0
            continue

        casa = item.get("homeScore")
        visit = item.get("awayScore")
        if casa is None or visit is None:
            continue

        # Alguns logs informam o set explicitamente no campo period/set
        if isinstance(item.get("period"), int) and item["period"] >= 1:
            indice_set = item["period"] - 1

        is_home = item.get("isHome")
        if is_home is True:
            lado = "CASA"
        elif is_home is False:
            lado = "VISITANTE"
        else:
            lado = "CASA" if casa > casa_ant else "VISITANTE"

        eventos.append({
            "partidaExternalId": partida["externalId"],
            "indiceSet": indice_set,
            "lado": lado,
            "tipo": None,        # Sofascore não informa fundamento no vôlei
            "tipoErro": None,
            "tipoCartao": None,
            "placarCasa": int(casa),
            "placarVisitante": int(visit),
            "jogadorId": None,
            "jogadorNome": None,
            "anulado": False,
            "meta": {
                "incidentType": item.get("incidentType"),
                "incidentClass": item.get("incidentClass"),
                "time": item.get("time"),
                "text": item.get("text"),
            },
        })
        casa_ant, visit_ant = int(casa), int(visit)

    return eventos


def extrair_de_graph(partida: dict, raw: dict) -> list[dict]:
    """Fallback caso /incidents venha vazio mas /graph traga a curva por set."""
    # Estrutura comum: {"graphPoints": [...]} ou {"sets": [...]}
    pontos_brutos = raw.get("graphPoints") or raw.get("points") or []
    if not pontos_brutos:
        return []

    eventos = []
    casa_ant, visit_ant = 0, 0
    for pt in pontos_brutos:
        casa = pt.get("homeScore") if pt.get("homeScore") is not None else pt.get("homePoint")
        visit = pt.get("awayScore") if pt.get("awayScore") is not None else pt.get("awayPoint")
        if casa is None or visit is None:
            continue

        set_num = pt.get("set") or pt.get("period") or 1
        lado = "CASA" if casa > casa_ant else "VISITANTE"
        eventos.append({
            "partidaExternalId": partida["externalId"],
            "indiceSet": max(0, int(set_num) - 1),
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
    alvo = finalizadas[:LIMITE_PARTIDAS] if LIMITE_PARTIDAS else finalizadas

    print(f"Testando /incidents e /graph em {len(alvo)} partidas finalizadas...")
    todos_eventos = []

    for i, p in enumerate(alvo, start=1):
        eid = p["externalId"]
        inc = get_json(f"/event/{eid}/incidents")
        graph = get_json(f"/event/{eid}/graph")

        if inc:
            (RAW_INC_DIR / f"{eid}_incidents.json").write_text(
                json.dumps(inc, ensure_ascii=False, indent=2), encoding="utf-8"
            )
        if graph:
            (RAW_INC_DIR / f"{eid}_graph.json").write_text(
                json.dumps(graph, ensure_ascii=False, indent=2), encoding="utf-8"
            )

        evs = extrair_de_incidents(p, inc) if inc else []
        origem = "incidents"
        if not evs and graph:
            evs = extrair_de_graph(p, graph)
            origem = "graph"

        todos_eventos.extend(evs)
        print(
            f"  [{i}/{len(alvo)}] {p['timeCasaSlug']} x {p['timeVisitanteSlug']} | "
            f"incidents={'ok' if inc else '404'} | graph={'ok' if graph else '404'} | "
            f"extraídos={len(evs)} ({origem})"
        )

        # Mostra amostra das chaves reais da 1ª partida se não conseguiu mapear
        if i == 1 and not evs:
            if inc:
                sample = (inc.get("incidents") or [{}])[0]
                print(f"    [debug incidents] chaves={list(inc.keys())} | 1º item={sample}")
            if graph:
                print(f"    [debug graph] chaves={list(graph.keys())} | trecho={str(graph)[:260]}")

        time.sleep(0.6)

    (OUT_DIR / "eventos_ponto_a_ponto.json").write_text(
        json.dumps(todos_eventos, ensure_ascii=False, indent=2), encoding="utf-8"
    )
    print(f"\n[ok] out/eventos_ponto_a_ponto.json salvo com {len(todos_eventos)} eventos.")


if __name__ == "__main__":
    main()