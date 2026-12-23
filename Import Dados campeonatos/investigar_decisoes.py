from collections import Counter, defaultdict
import json
import re
from gerar_eventos_cbv import RAW, OUT, ler
from ler_relatorios import palavras, pymupdf

MOTIVOS = dict(blockTouch='Toque no bloqueio', ballInOut='Bola dentro/fora',
               netTouch='Toque na rede', centerLineFault='Falta na linha central',
               serviceLineFault='Falta na linha do saque', attackLineFault='Falta na linha de ataque',
               floorTouch='Toque no chão', antennaTouch='Toque na antena')


def desafios_pdf(path):
    with pymupdf.open(path) as doc:
        tokens = palavras(doc[0])
    casa, = [w for x,y,w in tokens if x<30 and 73<y<82 and w in ('A','B')]
    linhas = []
    for x,y,w in tokens:
        if not (x<26 and y>135 and w.isdigit()):
            continue
        def campo(cx):
            return ''.join(a for v,u,a in sorted((v,u,a) for u,v,a in tokens
                                                  if abs(v-y)<9 and abs(cx-u)<9))
        def placar(cx):
            numeros = list(map(int,re.findall(r'\d+',campo(cx))))
            return numeros if lado=='home' or (lado=='arbitro' and casa=='A') else numeros[::-1]
        lado = 'home' if campo(55)==casa else 'away'
        if campo(55)=='S1':
            lado='arbitro'
        detalhe = ' '.join(a for u,v,a in sorted(tokens) if u>370 and abs(v-y)<9)
        linhas.append(dict(numero=int(w),lado=lado,indiceSet=int(campo(171))-1,
                           antes=placar(213),depois=placar(257),correta=campo(113)=='YES',
                           detalhe=detalhe,horas=re.findall(r'\d{2}:\d{2}:\d{2}',campo(303))))
    return linhas


def disciplina_pdf(path):
    if not path.exists():
        return []
    with pymupdf.open(path) as doc:
        tokens = palavras(doc[0])
        marcas=[d['rect'].x0 for d in doc[0].get_drawings()
                if 150<d['rect'].x0<200 and 398<d['rect'].y0<411 and len(d['items'])==4]
    casa, = [w for x,y,w in tokens if abs(x-399)<4 and 42<y<48 and w in ('A','B')]
    linhas=[]
    for x,y,w in tokens:
        if not (55<x<129 and 432<y<535):
            continue
        def coluna(cx):
            valor, = [a for u,v,a in tokens if abs(u-cx)<4 and abs(y-v)<2]
            return valor
        lado = 'home' if coluna(143)==casa else 'away'
        antes = list(map(int,coluna(187).split(':')))
        grau = ['warning','penalty','expel','disqualify'][round((x-64)/20)]
        linhas.append(dict(alvo=w,lado=lado,indiceSet=int(coluna(162))-1,grau=grau,
                           antes=antes if lado=='home' else antes[::-1]))
    for x in marcas:
        equipe='A' if x<180 else 'B'
        linhas.append(dict(lado='home' if equipe==casa else 'away',grau='improperRequest'))
    return linhas


def analisar():
    pontos=defaultdict(dict)
    for p in ler(OUT/'eventos_auditados_cbv.json'):
        pontos[p['partidaCbvId'],p['indiceSet']][p['placarCasa'],p['placarVisitante']]=p
    grupos=defaultdict(list)
    for s in ler(OUT/'sets_cbv.json'):
        grupos[s['partidaCbvId']].append(s)
    desafios,disciplina=[],[]
    for mid,sets in grupos.items():
        pasta=RAW/'relatorios'/str(mid)
        pdf=desafios_pdf(pasta/'desafios.pdf')
        revisoes=iter(d for d in pdf if d['lado']!='arbitro')
        sumula=disciplina_pdf(pasta/'sumula.pdf')
        for s in sets:
            i=s['indiceSet']
            base=dict(partidaCbvId=mid,partidaExternalId=s['partidaExternalId'],indiceSet=i)
            placares=pontos[mid,i]
            for idx,e in enumerate(s['eventosOriginais']):
                if 'videoChallenge' in e:
                    d=next(revisoes)
                    c=e['videoChallenge']
                    resposta=c.get('response')
                    resultado=('admissao' if 'Admissão' in d['detalhe'] else
                               'inconclusive' if 'Não conclusiva' in d['detalhe'] else
                               'right' if d['correta'] else 'wrong')
                    antes=[c['atScore']['home'],c['atScore']['away']]
                    confere=(d['indiceSet']==i and d['lado']==c['team'] and antes==d['antes']
                             and MOTIVOS[c['reason']] in d['detalhe']
                             and resultado==(resposta or 'admissao'))
                    efeito=c.get('scoreChange')
                    final=d['depois'] or d['antes']
                    delta=[b-a for a,b in zip(antes,d['depois'])]
                    troca=[1,-1] if c['team']=='home' else [-1,1]
                    valido={'assignToOther':delta==troca, 'noChange':delta==[0,0],
                            'repeatLast':sorted(delta)==[-1,0], None:not delta}[efeito]
                    confere=confere and valido
                    ponto=placares.get(tuple(final)) if confere and efeito!='repeatLast' else None
                    if ponto and efeito=='assignToOther' and ponto['lado']!=('CASA' if c['team']=='home' else 'VISITANTE'):
                        ponto=None
                    indicio=None
                    if ponto and efeito=='assignToOther' and ponto['tipo']=='ERRO_ADVERSARIO':
                        indicio={'netTouch':'TOQUE_REDE','centerLineFault':'FALTA_LINHA_CENTRAL',
                                 'attackLineFault':'FALTA_LINHA_ATAQUE'}.get(c['reason'])
                    desafios.append(dict(**base,indiceEvento=idx,scout=c,pdf=d,confere=confere,
                        resultado=resultado,hipoteseInfracao=indicio,ordemCandidata=ponto['ordem'] if ponto else None,
                        codigoScout=ponto['codigoScout'] if ponto else None))
                for k in ('sanction','delay','improperRequest'):
                    if k not in e:
                        continue
                    c=e[k]
                    grau=c.get('type','warning' if k=='delay' else None)
                    alvo=str(c.get('player',''))
                    if k=='delay':
                        alvo='D'
                    elif 'staff' in c:
                        alvo='T' if c['staff']['type']=='therapist' else 'C'
                    candidatos=[a for a in sumula if a.get('indiceSet')==i and a['lado']==c['team']
                                and a['grau']==grau and (a['alvo']==alvo or
                                (alvo in ('C','T') and a['alvo'].startswith(alvo)))]
                    if k=='improperRequest':
                        candidatos=[a for a in sumula if a['grau']==k and a['lado']==c['team']]
                    linha=candidatos[0] if len(candidatos)==1 else None
                    if linha:
                        sumula.remove(linha)
                    ponto=next((p for p in placares.values() if p.get('sancao')==c),None)
                    posteriores=[]
                    if ponto and 'player' in c:
                        posteriores=[p['ordem'] for p in placares.values() if p['ordem']>ponto['ordem']
                                     and any(a['team']==c['team'] and a['player']==c['player'] for a in p['acoes'])]
                    disciplina.append(dict(**base,indiceEvento=idx,categoria=k,scout=c,
                        sumula=linha,temSumula=(pasta/'sumula.pdf').exists(),
                        participacoesPosteriores=posteriores,ordemPonto=ponto['ordem'] if ponto else None))
        if sumula or next(revisoes,None):
            raise ValueError((mid,sumula))
        for d in pdf:
            if d['lado']=='arbitro':
                ponto=pontos[mid,d['indiceSet']].get(tuple(d['depois']))
                desafios.append(dict(partidaCbvId=mid,partidaExternalId=sets[0]['partidaExternalId'],
                    indiceSet=d['indiceSet'],indiceEvento=None,scout=None,pdf=d,confere=None,
                    resultado='arbitro',hipoteseInfracao=None,ordemCandidata=ponto['ordem'] if ponto else None,
                    codigoScout=ponto['codigoScout'] if ponto else None))
    return desafios,disciplina


if __name__=='__main__':
    desafios,disciplina=analisar()
    for nome,dados in [('desafios',desafios),('disciplina',disciplina)]:
        (OUT/f'{nome}_cbv.json').write_text(json.dumps(dados,ensure_ascii=False,indent=2),encoding='utf8')
    print(Counter((d['resultado'],d['confere'],bool(d['ordemCandidata'])) for d in desafios))
    print(Counter((d['categoria'],d['scout'].get('type'),bool(d['sumula'])) for d in disciplina))
    print(Counter(d['hipoteseInfracao'] for d in desafios))
