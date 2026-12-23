from collections import Counter, defaultdict
import json
from gerar_eventos_cbv import RAW, OUT, ler
from ler_relatorios import relatorio, penalidades, parciais_sumula


def auditar(mid, pontos, sets):
    pasta = RAW/'relatorios'/str(mid)
    pdf_sets, pdf_atletas = relatorio(pasta/'relatorio.pdf',len(sets))
    parciais=parciais_sumula(pasta/'sumula.pdf')
    esperado=[[s['placar']['home'],s['placar']['away']] for s in sets]
    if parciais is not None and parciais!=esperado:
        raise ValueError((mid,parciais,esperado))
    parciais_pdf=[[sum(pdf_sets[l,i][k] for k in ('ATAQUE','SAQUE','BLOQUEIO','ERRO_ADVERSARIO'))
                  for l in ('home','away')] for i in range(len(sets))]
    # Não usar um relatório alheio como evidência contra os pontos do jogo.
    incompativel=all(a!=b for a,b in zip(esperado,parciais_pdf))
    penas = penalidades(pasta/'sumula.pdf')
    sancoes = [(s['indiceSet'],e['sanction']) for s in sets for e in s['eventosOriginais']
               if e.get('sanction',{}).get('type')=='penalty']
    if len(penas)!=len(sancoes):
        raise ValueError((mid,penas,sancoes))
    por_set, por_atleta = defaultdict(Counter), defaultdict(Counter)
    for p in pontos:
        i = p['indiceSet']
        lado = 'home' if p['lado']=='CASA' else 'away'
        acao = p['acaoDecisiva']
        tipo = p['tipo']
        chave = tipo if tipo!='ERRO_ADVERSARIO' else acao['skill']+'='
        por_set[lado,i][tipo]+=1
        if chave in ('S=','A=') or tipo!='ERRO_ADVERSARIO':
            por_atleta[acao['team'],acao['player']][chave]+=1
            if tipo=='ERRO_ADVERSARIO':
                por_set[acao['team'],i][chave]+=1
        p['tipoScout']=tipo
        p['codigoScout']=acao['skill']+acao['effect']
        p['infracaoRegulamentar']=None
        p['metricas']=[('set',lado,i,tipo)]
        if tipo!='ERRO_ADVERSARIO' or chave in ('S=','A='):
            p['metricas'].append(('atleta',acao['team'],acao['player'],chave))
            if tipo=='ERRO_ADVERSARIO':
                p['metricas'].append(('set',acao['team'],i,chave))
    for pena,(i,sancao) in zip(penas,sancoes):
        a,b = pena['antes']
        lado = pena['lado']
        alvo = str(sancao.get('player','C1'))
        if (i,sancao['team'],alvo)!=(pena['indiceSet'],lado,pena['alvo']):
            raise ValueError((mid,pena,sancao))
        p, = [p for p in pontos if p['indiceSet']==i and
              (p['placarCasa'],p['placarVisitante'])==(a+(lado=='away'),b+(lado=='home')) and
              p['lado']==('CASA' if lado=='away' else 'VISITANTE')]
        if p['codigoScout']!='F=':
            raise ValueError((mid,pena,p))
        p.update(tipo='CARTAO_ADVERSARIO',tipoCartao='VERMELHO',responsavelErroCodigoCbv=None,
                 penalidade=pena, sancao=sancao,horario=sancao['time'])
    checks=[]
    falhas=set()
    for nivel,oficial,scout in [] if incompativel else [('set',pdf_sets,por_set),('atleta',pdf_atletas,por_atleta)]:
        for lado,ref in sorted(set(oficial)|set(scout)):
            row = oficial.get((lado,ref),{})
            contagem = scout[lado,ref]
            for k in sorted(set(row)|set(contagem)):
                chave=(nivel,lado,ref,k)
                if row.get(k)!=contagem[k]:
                    falhas.add(chave)
                checks.append(dict(chave=chave,pdf=row.get(k),scout=contagem[k]))
    for p in pontos:
        if incompativel:
            p['metricas']=[]
        p['parcialConfereSumula']=True if parciais else None
        p['parcialConfereRelatorio']=None if incompativel else esperado[p['indiceSet']]==parciais_pdf[p['indiceSet']]
        p['divergenciasPdf']=[k for k in p['metricas'] if k in falhas]
        p['validacao']='PDF_INCOMPATIVEL' if incompativel else 'DIVERGENCIA' if p['divergenciasPdf'] else (
            'SUMULA' if 'penalidade' in p else
            'PARCIAL_DIVERGENTE' if not p['parcialConfereRelatorio'] else 'AGREGADOS_COMPATIVEIS')
    return dict(partidaCbvId=mid,partidaExternalId=pontos[0]['partidaExternalId'],
                parciaisScout=esperado,parciaisSumula=parciais,parciaisCalculadasPdf=parciais_pdf,
                relatorioIncompativel=incompativel,sumula=(pasta/'sumula.pdf').exists(),penalidades=penas,comparacoes=checks)


def main():
    pontos=ler(OUT/'eventos_cbv.json')
    grupos=defaultdict(list)
    sets=defaultdict(list)
    for p in pontos:
        grupos[p['partidaCbvId']].append(p)
    for s in ler(OUT/'sets_cbv.json'):
        sets[s['partidaCbvId']].append(s)
    jogos=[auditar(mid,pts,sets[mid]) for mid,pts in grupos.items()]
    difs=[(j['partidaCbvId'],c) for j in jogos for c in j['comparacoes'] if c['pdf']!=c['scout']]
    resumo=dict(partidas=len(jogos),sets=sum(map(len,sets.values())),pontos=len(pontos),
                semSumula=[j['partidaCbvId'] for j in jogos if not j['sumula']],
                setsComSumula=sum(len(j['parciaisSumula'] or []) for j in jogos),
                pdfIncompativel=[j['partidaCbvId'] for j in jogos if j['relatorioIncompativel']],
                comparacoes=sum(len(j['comparacoes']) for j in jogos),
                divergencias=len(difs),validacao=Counter(p['validacao'] for p in pontos),
                tipos=Counter(p['tipo'] for p in pontos),
                erros=Counter(p['codigoScout'] for p in pontos if p['tipo']=='ERRO_ADVERSARIO'))
    print(resumo,difs[:8])
    pendencias=[{k:p[k] for k in ('partidaExternalId','partidaCbvId','indiceSet','ordem',
                  'placarCasa','placarVisitante','tipo','codigoScout','validacao','divergenciasPdf')}
                  for p in pontos if p['validacao'] not in ('SUMULA','AGREGADOS_COMPATIVEIS')]
    for nome,dados in [('pendencias',pendencias),('eventos_auditados',pontos),('conferencia_relatorios',dict(resumo=resumo,jogos=jogos))]:
        (OUT/f'{nome}_cbv.json').write_text(json.dumps(dados,ensure_ascii=False,indent=2),encoding='utf8')


if __name__=='__main__':
    main()
