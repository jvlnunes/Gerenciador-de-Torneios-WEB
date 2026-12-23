import json
from pathlib import Path

BASE_DIR = Path(__file__).parent
OUT_DIR = BASE_DIR / "out"


def main() -> None:
    times = json.loads((OUT_DIR / "times.json").read_text(encoding="utf-8"))
    partidas = json.loads((OUT_DIR / "partidas.json").read_text(encoding="utf-8"))
    eventos = json.loads((OUT_DIR / "eventos_ponto_a_ponto.json").read_text(encoding="utf-8"))
    jogadores = json.loads((OUT_DIR / "jogadores.json").read_text(encoding="utf-8"))

    nome_time_por_slug = {t["slug"]: t["nome"] for t in times}
    partida_por_id = {str(p["externalId"]): p for p in partidas if p.get("externalId")}

    # 1. Eventos 100% originais, apenas vinculando o time real que marcou o ponto
    eventos_originais = []
    for ev in eventos:
        pid = str(ev["partidaExternalId"])
        partida = partida_por_id.get(pid, {})
        lado = ev["lado"]
        time_slug = partida.get("timeCasaSlug") if lado == "CASA" else partida.get("timeVisitanteSlug")

        eventos_originais.append({
            "partidaExternalId": pid,
            "ordem": ev["ordem"],
            "indiceSet": ev["indiceSet"],
            "lado": lado,
            "timePontuadorSlug": time_slug,
            "timePontuadorNome": nome_time_por_slug.get(time_slug),
            "tipo": None,
            "tipoErro": None,
            "tipoCartao": None,
            "placarCasa": ev["placarCasa"],
            "placarVisitante": ev["placarVisitante"],
            "jogadorId": None,
            "jogadorNome": None,
            "anulado": False,
        })

    (OUT_DIR / "eventos_originais.json").write_text(
        json.dumps(eventos_originais, ensure_ascii=False, indent=2), encoding="utf-8"
    )

    # 2. Reverte numeroCamisa sequencial em jogadores.json para null (dado original do Volleybox)
    for j in jogadores:
        j["numeroCamisa"] = None

    (OUT_DIR / "jogadores.json").write_text(
        json.dumps(jogadores, ensure_ascii=False, indent=2), encoding="utf-8"
    )

    # 3. Remove o arquivo simulado para evitar confusão na importação
    simulado = OUT_DIR / "eventos_ponto_a_ponto_enriquecidos.json"
    if simulado.exists():
        simulado.unlink()
        print("[ok] Removido out/eventos_ponto_a_ponto_enriquecidos.json")

    print(f"[ok] out/eventos_originais.json salvo com {len(eventos_originais)} eventos 100% originais.")
    print("[ok] out/jogadores.json restaurado (numeroCamisa=null).")


if __name__ == "__main__":
    main()