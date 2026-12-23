import json
import time
from datetime import datetime, timedelta, timezone
from pathlib import Path
from curl_cffi import requests

BASE_DIR = Path(__file__).parent
OUT_DIR = BASE_DIR / "out"
ESCUDOS_DIR = OUT_DIR / "escudos"

BASE_API = "https://www.sofascore.com/api/v1"
TZ_BRT = timezone(timedelta(hours=-3))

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


def baixar_escudo(team_id: str, slug: str) -> str | None:
    ESCUDOS_DIR.mkdir(parents=True, exist_ok=True)
    url = f"{BASE_API}/team/{team_id}/image"
    r = session.get(url, headers=HEADERS, timeout=20)
    if r.status_code == 200 and r.content:
        destino = ESCUDOS_DIR / f"{slug}.png"
        destino.write_bytes(r.content)
        return f"escudos/{slug}.png"
    return None


def main():
    times = json.loads((OUT_DIR / "times.json").read_text(encoding="utf-8"))
    partidas = json.loads((OUT_DIR / "partidas.json").read_text(encoding="utf-8"))

    # 1. Enriquecer times (detalhes + ginásio + cidade + cores + escudo PNG)
    ginasio_por_slug: dict[str, str | None] = {}
    for t in times:
        ext_id = t.get("externalId")
        if not ext_id:
            continue

        detalhes = (get_json(f"/team/{ext_id}") or {}).get("team") or {}
        venue = detalhes.get("venue") or {}
        city = venue.get("city") or {}
        colors = detalhes.get("teamColors") or {}

        escudo_local = baixar_escudo(ext_id, t["slug"])
        ginasio = venue.get("name")
        cidade = city.get("name")

        t["logoUrl"] = f"{BASE_API}/team/{ext_id}/image"
        t["logoArquivoLocal"] = escudo_local
        t["cidade"] = cidade
        t["ginasio"] = ginasio
        t["corPrimaria"] = colors.get("primary")
        t["corSecundaria"] = colors.get("secondary")
        t["quantidadeJogadores"] = 0

        ginasio_por_slug[t["slug"]] = (
            f"{ginasio} - {cidade}" if ginasio and cidade else ginasio
        )
        print(f"[time] {t['nome']} | ginásio={ginasio} | escudo={'ok' if escudo_local else 'não'}")
        time.sleep(0.5)

    # 2. Enriquecer partidas (fuso Brasília -03:00, turno, local, vencedor)
    for p in partidas:
        if p.get("dataHora"):
            dt_utc = datetime.fromisoformat(p["dataHora"])
            p["dataHora"] = dt_utc.astimezone(TZ_BRT).isoformat()

        rodada = p.get("rodada") or 0
        p["turno"] = "TURNO" if rodada <= 11 else "RETURNO"
        p["local"] = ginasio_por_slug.get(p["timeCasaSlug"])

        if p["status"] == "FINALIZADA":
            if p["setsCasa"] > p["setsVisitante"]:
                p["vencedorSlug"] = p["timeCasaSlug"]
            elif p["setsVisitante"] > p["setsCasa"]:
                p["vencedorSlug"] = p["timeVisitanteSlug"]
            else:
                p["vencedorSlug"] = None
        else:
            p["vencedorSlug"] = None

    # 3. Completar torneio.json alinhado ao schema.prisma
    datas = sorted(p["dataHora"] for p in partidas if p.get("dataHora"))
    torneio = {
        "nome": "Superliga Masculina 2026/27 - Série A",
        "descricao": "33ª edição da Superliga Brasileira de Voleibol Masculino (Série A), organizada pela CBV.",
        "temporada": "2026/27",
        "local": "Brasil",
        "dataInicio": datas[0] if datas else "2026-10-24T18:30:00-03:00",
        "dataFim": "2027-05-10T21:00:00-03:00",
        "status": "EM_ANDAMENTO",
        "visibilidade": "PUBLICO",
        "formato": "PONTOS_CORRIDOS",
        "logoUrl": f"{BASE_API}/unique-tournament/1452/image",
        "regras": {
            "setsParaVencer": 3,
            "pontosPorSet": 25,
            "pontosTieBreak": 15,
            "vantagemDoisPontos": True,
            "limiteJogadoresPorTime": 14,
        },
        "extraidoEm": datetime.now(TZ_BRT).isoformat(),
    }

    (OUT_DIR / "torneio.json").write_text(json.dumps(torneio, ensure_ascii=False, indent=2), encoding="utf-8")
    (OUT_DIR / "times.json").write_text(json.dumps(times, ensure_ascii=False, indent=2), encoding="utf-8")
    (OUT_DIR / "partidas.json").write_text(json.dumps(partidas, ensure_ascii=False, indent=2), encoding="utf-8")
    print("[ok] torneio.json, times.json e partidas.json enriquecidos.")


if __name__ == "__main__":
    main()