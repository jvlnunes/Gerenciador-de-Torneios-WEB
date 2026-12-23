"""Converte o scout da VolleyStation sem modificar os arquivos de origem."""
from collections import Counter, defaultdict
from pathlib import Path
import json

BASE = Path(__file__).parent
OUT = BASE / 'out'
RAW = BASE / 'raw' / 'cbv_oficial'
TIMES = {
    'SVG': 'vedacit-volei-guarulhos', 'ASM': 'azulim-sicoob-aracoop-monte-carmelo',
    'MCV': 'montes-claros-volei', 'SDC': 'sada-cruzeiro-volei',
    'NRD': 'norde-volei', 'BVC': 'volei-renata', 'SEC': 'suzano-volei',
    'GOI': 'goias-ec', 'PCU': 'praia-clube', 'VSJ': 'viapol-volei-sao-jose',
    'MTC': 'itambe-minas-tenis-clube', 'SES': 'sesi-bauru',
}
TIPOS = {'S': 'SAQUE', 'A': 'ATAQUE', 'B': 'BLOQUEIO'}
ERROS = {'S': 'ERRO_SAQUE', 'A': 'ERRO_ATAQUE'}


def ler(path):
    return json.loads(path.read_text(encoding='utf8'))


def classificar(r):
    # S# seguido de R= é ace. A# seguido de B/ é ataque.
    for p in reversed(r['plays']):
        if p['team'] == r['point'] and p['skill'] in TIPOS and p['effect'] == '#':
            return TIPOS[p['skill']], None, p
    if r['plays']:
        p = r['plays'][-1]
        if p['team'] != r['point'] and p['effect'] == '=':
            return 'ERRO_ADVERSARIO', ERROS.get(p['skill']), p
    return None, None, None


def converter(d, partida, nomes, sofa):
    pid = partida['externalId']
    base = dict(partidaExternalId=pid, partidaCbvId=d['matchId'])
    times = {lado: TIMES[d['teams'][lado]['code']] for lado in ('home', 'away')}
    atletas = {}
    for lado, slug in times.items():
        for j in d['teams'][lado]['players']:
            camisa = j['shirtNumber']
            atletas[lado, camisa] = dict(**base, timeSlug=slug, numeroCamisa=camisa,
                codigoCbv=j.get('code'), nome=' '.join((j['firstName']+' '+j['lastName']).split()),
                nomeCamisa=j.get('shirtName'))
    pontos, sets = [], []
    if len(d['scoutData']) != len(partida['parciais']):
        raise ValueError('Número de sets divergente')
    for i, (s, rallies) in enumerate(zip(d['scout']['sets'], d['scoutData'], strict=True)):
        relogio = [e['rally'] for e in s['events'] if 'rally' in e]
        coincide = [e.get('point') for e in relogio] == [r['point'] for r in rallies]
        placar = {'home': 0, 'away': 0}
        divergencias = []
        for n, r in enumerate(rallies):
            lado = r['point']
            placar[lado] += 1
            if placar != r['score']:
                raise ValueError(f'Placar inconsistente no set {i+1}, ponto {n+1}')
            ordem = len(pontos)+1
            if sofa.get((pid, i, ordem)) != (placar['home'], placar['away']):
                divergencias.append(ordem)
            tipo, erro, acao = classificar(r)
            atleta = atletas.get((acao['team'], acao.get('player')), {}) if acao else {}
            autor = atleta if tipo in TIPOS.values() else {}
            tempo = relogio[n] if coincide else {}
            pontos.append(dict(**base, ordem=ordem, indiceSet=i,
                lado='CASA' if lado == 'home' else 'VISITANTE',
                timePontuadorSlug=times[lado], timePontuadorNome=nomes[times[lado]],
                placarCasa=placar['home'], placarVisitante=placar['away'],
                tipo=tipo, tipoErro=erro, tipoCartao=None, anulado=False,
                jogadorId=None, jogadorCodigoCbv=autor.get('codigoCbv'),
                jogadorNome=autor.get('nome'), jogadorNumeroCamisa=autor.get('numeroCamisa'),
                responsavelErroCodigoCbv=atleta.get('codigoCbv') if tipo=='ERRO_ADVERSARIO' else None,
                inicioRally=tempo.get('startTime'), horario=tempo.get('endTime'),
                acaoDecisiva=acao, acoes=r['plays']))
        if placar != s['score'] or f"{placar['home']}-{placar['away']}" != partida['parciais'][i]:
            raise ValueError(f'Parcial divergente no set {i+1}')
        sets.append(dict(**base, indiceSet=i, inicio=s['startTime'], fim=s['endTime'],
                         placar=placar, formacaoInicial=s['startingLineup'],
                         relogioConfere=coincide, ordensDivergentesSofascore=divergencias,
                         eventosOriginais=s['events']))
    return pontos, sets, list(atletas.values())


def main():
    partidas = [p for p in ler(OUT/'partidas.json') if p['status']=='FINALIZADA']
    nomes = {t['slug']: t['nome'] for t in ler(OUT/'times.json')}
    sofa = {(e['partidaExternalId'], e['indiceSet'], e['ordem']):
            (e['placarCasa'], e['placarVisitante']) for e in ler(OUT/'eventos_originais.json')}
    pontos, sets, elencos = [], [], []
    processadas = set()
    erros = {}
    for arquivo in sorted(RAW.glob('[0-9]*.json')):
        d = ler(arquivo)
        try:
            casa, visitante = [TIMES[d['teams'][l]['code']] for l in ('home','away')]
            parciais = ["{home}-{away}".format(**s['score']) for s in d['scout']['sets']]
            jogo, = [p for p in partidas if p['timeCasaSlug']==casa and
                     p['timeVisitanteSlug']==visitante and p['parciais']==parciais]
            if jogo['externalId'] in processadas:
                raise ValueError('Partida duplicada')
            pts, sts, jogadores = converter(d, jogo, nomes, sofa)
            pontos.extend(pts)
            sets.extend(sts)
            elencos.extend(jogadores)
            processadas.add(jogo['externalId'])
        except (ValueError, KeyError, TypeError) as exc:
            erros[arquivo.name] = str(exc)
    unicos = defaultdict(list)
    for j in elencos:
        unicos[j['timeSlug'], j['codigoCbv']].append(j)
    jogadores = []
    for (slug, codigo), registros in sorted(unicos.items()):
        variantes = sorted({j['nome'] for j in registros}, key=lambda nome: (-len(nome), nome))
        camisas = {j['numeroCamisa'] for j in registros}
        jogadores.append(dict(timeSlug=slug, codigoCbv=codigo, nome=variantes[0],
            outrosNomes=variantes[1:], numeroCamisa=next(iter(camisas)) if len(camisas)==1 else None))
    resumo = dict(jogadores=len(jogadores),
        errosSemSubtipo=sum(p['tipo']=='ERRO_ADVERSARIO' and not p['tipoErro'] for p in pontos),
        errosSemResponsavel=sum(p['tipo']=='ERRO_ADVERSARIO' and not p['responsavelErroCodigoCbv'] for p in pontos),partidas=len(processadas), sets=len(sets), pontos=len(pontos),
        tipos=Counter(p['tipo'] or 'indefinido' for p in pontos),
        semAutor=sum(p['tipo'] in TIPOS.values() and not p['jogadorNome'] for p in pontos),
        comHorario=sum(bool(p['horario']) for p in pontos),
        placaresDivergentes=sum(len(s['ordensDivergentesSofascore']) for s in sets),
        pendentes=[p['externalId'] for p in partidas if p['externalId'] not in processadas],
        erros=erros)
    print(resumo)
    if not pontos:
        raise ValueError('Nenhuma partida validada')
    for nome, dados in [('jogadores', jogadores), ('eventos', pontos), ('sets', sets), ('elencos', elencos), ('auditoria', resumo)]:
        (OUT/f'{nome}_cbv.json').write_text(json.dumps(dados, ensure_ascii=False, indent=2), encoding='utf8')


if __name__ == '__main__':
    main()

