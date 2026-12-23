"""Relatório externo de cobertura. Lê somente os JSONs de investigação."""
from collections import Counter, defaultdict
from datetime import datetime
from pathlib import Path
import json
from gerar_eventos_cbv import ler, OUT, RAW
from ler_relatorios import palavras, pymupdf

BASE = Path(__file__).parent


def ms(a,b):
    return round((datetime.fromisoformat(b)-datetime.fromisoformat(a)).total_seconds()*1000)


def tempos_sumula(mid):
    path=RAW/f'relatorios/{mid}/sumula.pdf'
    if not path.exists():
        return None
    with pymupdf.open(path) as doc:
        tokens=palavras(doc[0])
    sets=[int(w) for x,y,w in tokens if 545<x<556 and 427<y<486 and w.isdigit()]
    total=''.join(w for x,y,w in sorted(tokens) if 589<x<610 and 513<y<519)
    h,m=map(int,total.split(':'))
    return dict(sets=sets,total=h*60+m)


def construir():
    pontos = defaultdict(list)
    revisoes = defaultdict(list)
    for d in ler(OUT/'desafios_cbv.json'):
        if d['ordemCandidata']:
            revisoes[d['partidaCbvId'],d['ordemCandidata']].append(d['pdf']['detalhe'])
    for p in ler(OUT/'eventos_auditados_cbv.json'):
        pontos[p['partidaCbvId'],p['indiceSet']].append(p)
    jogos = {}
    resumo = Counter()
    alertas = []
    configs = defaultdict(Counter)
    for s in ler(OUT/'sets_cbv.json'):
        mid,i = s['partidaCbvId'],s['indiceSet']
        if mid not in jogos:
            raw = ler(RAW/f'{mid}.json')
            for k in ('winningScore','regularSetWin','decidingSetWin','maxSubstitution',
                      'maxTimeout','timeoutLength','technicalTimeouts','setBreaks','playersOnRoster',
                      'liberoCanServe','maxVideoChallenge','videoChallengePerMatch','midRallyChallenge',
                      'sanctionsPerSet','decidingSetSideChange'):
                configs[k][json.dumps(raw['settings'][k])]+=1
            jogos[mid]=dict(id=mid,n=int(raw['matchNumber']),times=[raw['teams'][k]['name']
                             for k in ('home','away')],sets=[],inicio=s['inicio'])
        j=jogos[mid]
        j['fim']=s['fim']
        j['min']=round(ms(j['inicio'],j['fim'])/60000)
        sub=[sum(e.get('substitution',{}).get('team')==l for e in s['eventosOriginais'])
             for l in ('home','away')]
        resumo['equipesSetAcimaDeSeis']+=sum(n>6 for n in sub)
        resumo['setsAcimaDeSeis']+=int(max(sub)>6)
        resumo['setsComHorarioRally']+=int(s['relogioConfere'])
        assert i==len(j['sets']) and ms(s['inicio'],s['fim'])>0
        bloco=dict(min=round(ms(s['inicio'],s['fim'])/60000),p=[],sub=sub)
        j['sets'].append(bloco)
        anterior=None
        for p in pontos[mid,i]:
            tempo=None
            if p['tipo']=='CARTAO_ADVERSARIO':
                resumo['penalidades']+=1
            elif s['relogioConfere'] and p['inicioRally'] and p['horario']:
                tempo=ms(p['inicioRally'],p['horario'])
                assert tempo>0
                resumo['comIntervalo']+=1
                if tempo>60000:
                    alertas.append(dict(jogo=mid,ordem=p['ordem'],ms=tempo))
                if anterior and p['inicioRally']<anterior:
                    resumo['sobreposicoes']+=1
                anterior=p['horario']
            else:
                resumo['semIntervalo']+=1
            resumo['pontos']+=1
            resumo['acoes']+=len(p['acoes'])
            acoes=[[int(a['team']=='away'),a['player'],a['skill']+a['effect']] for a in p['acoes']]
            bloco['p'].append(dict(o=p['ordem'],c=p['placarCasa'],v=p['placarVisitante'],
                t=tempo,l=int(p['lado']=='VISITANTE'),tipo=p['tipo'],a=acoes,
                rev=revisoes[mid,p['ordem']],autor=p['jogadorNome'],validacao=p['validacao']))
        assert len(bloco['p'])==sum(s['placar'].values())
    duracoes=[]
    for mid,j in jogos.items():
        pdf=tempos_sumula(mid)
        dur=[s['duration'] for s in ler(RAW/f'{mid}.json')['scout']['sets']]
        assert len(dur)==len(j['sets'])
        if pdf:
            assert dur==pdf['sets']
            resumo['setsComDuracaoNaSumula']+=len(dur)
        j['fonte']='súmula' if pdf else 'scout'
        total=pdf['total'] if pdf else j['min']
        duvida=any(abs(b['min']-m)>1 for b,m in zip(j['sets'],dur))
        duracoes.append(dict(id=mid,calculadoMin=j['min'],sumula=pdf,scoutMin=dur,conflitoData=duvida))
        j['min']=None if duvida else total
        for b,m in zip(j['sets'],dur):
            b['min']=m
    resumo['jogos']=len(jogos)
    resumo['sets']=len(pontos)
    resumo['jogosComIntervalo']=sum(any(p['t'] for b in j['sets'] for p in b['p']) for j in jogos.values())
    return sorted(jogos.values(),key=lambda j:j['n']),dict(contagens=resumo,duracoes=duracoes,acima60s=alertas,configuracoes=configs)


if __name__=='__main__':
    jogos,auditoria=construir()
    dados=json.dumps(jogos,ensure_ascii=False,separators=(',',':')).replace('<',r'\u003c')
    html=(BASE/'modelo_replay.html').read_text('utf8').replace('/*DADOS*/[]',dados)
    (BASE/'REPLAY_SUPERLIGA.html').write_text(html,encoding='utf8')
    (OUT/'auditoria_tempos_cbv.json').write_text(json.dumps(auditoria,ensure_ascii=False,indent=2),encoding='utf8')
    print(auditoria['contagens'])
