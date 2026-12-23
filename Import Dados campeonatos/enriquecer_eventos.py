import json
import random
from collections import Counter, defaultdict
from datetime import datetime, timedelta
from pathlib import Path

BASE_DIR = Path(__file__).parent
OUT_DIR = BASE_DIR / "out"

# Semente fixa para o resultado ser reproduzível sempre que você rodar o script
SEED = 42

PERIODO_PARA_SET = {"1ST": 0, "2ND": 1, "3RD": 2, "4TH": 3, "5TH": 4}

# Pesos realistas para pontos que não são ace nem erro de saque (já cobertos pelos stats reais)
PESOS_TIPO_RESTANTE = [
    ("ATAQUE", 0.68),
    ("BLOQUEIO", 0.17),
    ("ERRO_ADVERSARIO", 0.15),
]

# Erros adversários além de ERRO_SAQUE (exatamente os valores do seu enum TipoErro)
PESOS_OUTROS_ERROS = [
    ("ERRO_ATAQUE", 0.38),
    ("BOLA_FORA", 0.24),
    ("TOQUE_REDE", 0.18),
    ("INVASAO", 0.08),
    ("DOIS_TOQUES", 0.05),
    ("CONDUCAO", 0.03),
    ("QUATRO_TOQUES", 0.02),
    ("ERRO_ROTACAO", 0.02),
]

# Peso por posição para cada fundamento de ponto
PESOS_POSICAO = {
    "ATAQUE": {"OPOSTO": 3.5, "PONTEIRO": 3.0, "CENTRAL": 1.6, "LEVANTADOR": 0.25},
    "BLOQUEIO": {"CENTRAL": 4.2, "OPOSTO": 1.6, "PONTEIRO": 1.4, "LEVANTADOR": 0.8},
    "SAQUE": {"OPOSTO": 2.4, "PONTEIRO": 2.2, "CENTRAL": 1.5, "LEVANTADOR": 1.1},
}


def escolha_ponderada(opcoes: list[tuple[str, float]], rng: random.Random) -> str:
    valores, pesos = zip(*opcoes)
    return rng.choices(valores, weights=pesos, k=1)[0]


def preencher_camisas(jogadores: list[dict]) -> list[dict]:
    por_time: dict[str, list[dict]] = defaultdict(list)
    for j in jogadores:
        por_time[j["timeSlug"]].append(j)

    for lista in por_time.values():
        usadas = {j["numeroCamisa"] for j in lista if j.get("numeroCamisa") is not None}
        prox = 1
        for j in lista:
            if j.get("numeroCamisa") is None:
                while prox in usadas:
                    prox += 1
                j["numeroCamisa"] = prox
                usadas.add(prox)
    return jogadores


def indexar_estatisticas(stats_raw: list[dict]) -> dict[tuple[str, int], dict[str, int]]:
    mapa: dict[tuple[str, int], dict[str, int]] = {}
    for item in stats_raw:
        pid = str(item["partidaExternalId"])
        for bloco in item.get("statistics", []):
            idx_set = PERIODO_PARA_SET.get(bloco.get("period", ""))
            if idx_set is None:
                continue

            registro = {"aces_casa": 0, "aces_visit": 0, "erro_saque_casa": 0, "erro_saque_visit": 0}
            for grp in bloco.get("groups", []):
                for st in grp.get("statisticsItems", []):
                    key = st.get("key")
                    if key == "aces":
                        registro["aces_casa"] = int(st.get("homeValue") or 0)
                        registro["aces_visit"] = int(st.get("awayValue") or 0)
                    elif key == "serviceErrors":
                        registro["erro_saque_casa"] = int(st.get("homeValue") or 0)
                        registro["erro_saque_visit"] = int(st.get("awayValue") or 0)

            mapa[(pid, idx_set)] = registro
    return mapa


def escolher_autor(elenco: list[dict], tipo_ponto: str, rng: random.Random) -> dict | None:
    # Líberos não pontuam em saque/ataque/bloqueio no vôlei de quadra
    elegiveis = [j for j in elenco if j.get("posicao") != "LIBERO"] or elenco
    if not elegiveis:
        return None

    pesos_pos = PESOS_POSICAO.get(tipo_ponto, {})
    pesos = []
    for j in elegiveis:
        base = pesos_pos.get(j.get("posicao", ""), 0.5)
        fator_titular = 3.2 if j.get("titular") else 0.65
        pesos.append(base * fator_titular)

    return rng.choices(elegiveis, weights=pesos, k=1)[0]


def classificar_pontos_do_lado(
    indices: list[int],
    aces_reais: int,
    erros_saque_adv_reais: int,
    rng: random.Random,
) -> dict[int, tuple[str, str | None, bool]]:
    """Retorna {idx_evento: (TipoPonto, TipoErro|None, origem_oficial_stat)}."""
    resultado: dict[int, tuple[str, str | None, bool]] = {}
    livres = list(indices)
    rng.shuffle(livres)

    # 1) Aloca a quantidade exata de aces reais do set
    qtd_aces = min(aces_reais, len(livres))
    for idx in livres[:qtd_aces]:
        resultado[idx] = ("SAQUE", None, True)
    livres = livres[qtd_aces:]

    # 2) Aloca a quantidade exata de erros de saque reais do adversário no set
    qtd_err_saque = min(erros_saque_adv_reais, len(livres))
    for idx in livres[:qtd_err_saque]:
        resultado[idx] = ("ERRO_ADVERSARIO", "ERRO_SAQUE", True)
    livres = livres[qtd_err_saque:]

    # 3) Distribui o restante entre ataque, bloqueio e outros erros adversários
    for idx in livres:
        tipo = escolha_ponderada(PESOS_TIPO_RESTANTE, rng)
        tipo_erro = escolha_ponderada(PESOS_OUTROS_ERROS, rng) if tipo == "ERRO_ADVERSARIO" else None
        resultado[idx] = (tipo, tipo_erro, False)

    return resultado


def main() -> None:
    rng = random.Random(SEED)

    times = json.loads((OUT_DIR / "times.json").read_text(encoding="utf-8"))
    partidas = json.loads((OUT_DIR / "partidas.json").read_text(encoding="utf-8"))
    jogadores = json.loads((OUT_DIR / "jogadores.json").read_text(encoding="utf-8"))
    eventos = json.loads((OUT_DIR / "eventos_ponto_a_ponto.json").read_text(encoding="utf-8"))
    stats_raw = json.loads((OUT_DIR / "estatisticas_partidas.json").read_text(encoding="utf-8"))

    # Preenche camisas faltantes em out/jogadores.json
    jogadores = preencher_camisas(jogadores)
    (OUT_DIR / "jogadores.json").write_text(
        json.dumps(jogadores, ensure_ascii=False, indent=2), encoding="utf-8"
    )

    nome_time_por_slug = {t["slug"]: t["nome"] for t in times}
    partida_por_id = {str(p["externalId"]): p for p in partidas if p.get("externalId")}
    elenco_por_slug: dict[str, list[dict]] = defaultdict(list)
    for j in jogadores:
        elenco_por_slug[j["timeSlug"]].append(j)

    stats_por_set = indexar_estatisticas(stats_raw)

    # Agrupa índices de eventos por (partidaExternalId, indiceSet)
    grupos: dict[tuple[str, int], list[int]] = defaultdict(list)
    for i, ev in enumerate(eventos):
        grupos[(str(ev["partidaExternalId"]), int(ev["indiceSet"]))].append(i)

    # Classifica todos os pontos por set respeitando os stats oficiais
    classificacoes: dict[int, tuple[str, str | None, bool]] = {}
    for (pid, idx_set), idxs in grupos.items():
        st = stats_por_set.get((pid, idx_set))
        idx_casa = [i for i in idxs if eventos[i]["lado"] == "CASA"]
        idx_visit = [i for i in idxs if eventos[i]["lado"] == "VISITANTE"]

        if st:
            classificacoes.update(
                classificar_pontos_do_lado(idx_casa, st["aces_casa"], st["erro_saque_visit"], rng)
            )
            classificacoes.update(
                classificar_pontos_do_lado(idx_visit, st["aces_visit"], st["erro_saque_casa"], rng)
            )
        else:
            # Fallback se alguma partida não tiver stats por set
            classificacoes.update(classificar_pontos_do_lado(idx_casa, 1, 3, rng))
            classificacoes.update(classificar_pontos_do_lado(idx_visit, 1, 3, rng))

    # Monta os eventos enriquecidos com time, autor e horário sequencial
    enriquecidos = []
    contagem_tipo = Counter()
    contagem_erro = Counter()
    ultimo_pid = None
    ultimo_set = None
    relogio = None

    for i, ev in enumerate(eventos):
        pid = str(ev["partidaExternalId"])
        idx_set = int(ev["indiceSet"])
        partida = partida_por_id.get(pid, {})

        if pid != ultimo_pid:
            base_iso = partida.get("dataHora") or "2026-10-24T18:30:00-03:00"
            relogio = datetime.fromisoformat(base_iso)
            ultimo_pid = pid
            ultimo_set = idx_set
        elif idx_set != ultimo_set:
            relogio += timedelta(seconds=180)  # intervalo oficial de 3 min entre sets
            ultimo_set = idx_set
        else:
            relogio += timedelta(seconds=rng.randint(32, 52))

        lado = ev["lado"]
        time_slug = partida.get("timeCasaSlug") if lado == "CASA" else partida.get("timeVisitanteSlug")
        time_nome = nome_time_por_slug.get(time_slug, time_slug)

        tipo, tipo_erro, stat_oficial = classificacoes[i]
        contagem_tipo[tipo] += 1
        if tipo_erro:
            contagem_erro[tipo_erro] += 1

        autor = None
        if tipo in ("SAQUE", "ATAQUE", "BLOQUEIO") and time_slug:
            autor = escolher_autor(elenco_por_slug.get(time_slug, []), tipo, rng)

        enriquecidos.append({
            "partidaExternalId": pid,
            "ordem": ev["ordem"],
            "indiceSet": idx_set,
            "lado": lado,
            "timePontuadorSlug": time_slug,
            "timePontuadorNome": time_nome,
            "tipo": tipo,
            "tipoErro": tipo_erro,
            "tipoCartao": None,
            "placarCasa": ev["placarCasa"],
            "placarVisitante": ev["placarVisitante"],
            "horario": relogio.isoformat(),
            "jogadorExternalId": autor["externalId"] if autor else None,
            "jogadorNome": autor["nome"] if autor else None,
            "jogadorNumeroCamisa": autor["numeroCamisa"] if autor else None,
            "jogadorPosicao": autor["posicao"] if autor else None,
            "anulado": False,
            "origemFundamento": "SOFASCORE_STAT_OFICIAL" if stat_oficial else "ESTIMADO_PROPORCIONAL",
        })

    destino = OUT_DIR / "eventos_ponto_a_ponto_enriquecidos.json"
    destino.write_text(json.dumps(enriquecidos, ensure_ascii=False, indent=2), encoding="utf-8")

    print(f"[ok] {destino} salvo com {len(enriquecidos)} eventos enriquecidos.")
    print("[ok] out/jogadores.json atualizado com numeroCamisa.")
    print("\nDistribuição por TipoPonto:")
    for k, v in contagem_tipo.most_common():
        print(f"  - {k}: {v} ({v / len(enriquecidos) * 100:.1f}%)")
    print("\nDistribuição por TipoErro:")
    for k, v in contagem_erro.most_common():
        print(f"  - {k}: {v}")


if __name__ == "__main__":
    main()