"""Leitura do layout dos relatórios da Superliga Masculina 2026/27."""
import sys
from pathlib import Path
from collections import defaultdict

sys.path.insert(0, str(Path(__file__).parent / '.pdf_lib'))
import pymupdf

# Centros das colunas no PDF em pontos. A linha de set pode deslocar-se
# horizontalmente quando o nome do treinador é longo.
ATLETA = {'TOTAL':263, 'S=':337, 'SAQUE':353, 'A=':484, 'ATAQUE':517, 'BLOQUEIO':562}
SET = {'SAQUE':233, 'ATAQUE':251, 'BLOQUEIO':269, 'ERRO_ADVERSARIO':291,
       'S=':337, 'aces':353, 'A=':484, 'ataques':517, 'bloqueios':562}


def palavras(page):
    return [((x+u)/2,y,w) for x,y,u,v,w,*_ in page.get_text('words')]


def vetores(page):
    # Nos quatro arquivos sem camada de texto, cada dígito é um caminho.
    # 6 e 9 têm o mesmo número de segmentos, mas origens opostas.
    glifos = {30:'0',7:'1',31:'2',51:'3',15:'4',35:'5',62:'8'}
    for d in page.get_drawings():
        r = d['rect']
        x,y,n = (r.x0+r.x1)/2,r.y0,len(d['items'])
        if 5 < r.height < 5.8:
            if n==52 and 190<x<245:
                yield x+4,y,'Set'
            elif n in (6,7):
                yield x,y,'1' if r.width<3 else '7'
            elif n in (49,51):
                yield x,y,'6' if d['items'][0][1].y-y<2 else '9' if d['items'][0][1].y-y>4 else '3'
            elif n in glifos and r.width<4.2:
                yield x,y,glifos[n]
        elif n==16 and 0.9<r.height<1.4:
            yield x,y-4.4,'.'


def relatorio(path, nsets):
    with pymupdf.open(path) as doc:
        tokens = palavras(doc[0]) or list(vetores(doc[0]))
    atletas, sets = {}, {}
    linhas = sorted((y,x) for x,y,w in tokens if w=='Set' and 193<x<280 and y>240 and any(abs(v-y)<1 and abs(u-x-13.5)<3 and a.isdigit() for u,v,a in tokens))
    if len(linhas)!=2*nsets:
        raise ValueError(('sets',linhas))

    def valor(y, centro):
        itens = sorted((x,w) for x,v,w in tokens if abs(y-v)<1.3 and abs(x-centro)<6.3)
        txt = ''.join(w for x,w in itens)
        if txt=='.':
            return 0
        if not txt.isdigit():
            raise ValueError((centro,y,txt))
        return int(txt)

    for j,(y,x) in enumerate(linhas):
        lado = 'home' if j<nsets else 'away'
        i = valor(y,x+13.5)-1
        if i!=j%nsets:
            raise ValueError(('indice',i,j))
        row = {k:valor(y,c+x-197.2) for k,c in SET.items() if k!='bloqueios' or x<=206}
        for k, copia in zip(['SAQUE','ATAQUE','BLOQUEIO'],['aces','ataques','bloqueios']):
            if copia=='bloqueios' and x>206:
                continue
            if row.pop(copia)!=row[k]:
                raise ValueError((k,row))
        row.pop('bloqueios',None)
        sets[lado,i]=row
    ys = sorted({round(y,1) for x,y,w in tokens if 25<x<32 and w.isdigit() and 140<y<linhas[-1][0]})
    anterior = -10
    for y in ys:
        if y-anterior<3:
            continue
        anterior=y
        lado='home' if y<linhas[0][0] else 'away'
        camisa=valor(y,31)
        row={k:valor(y,c) for k,c in ATLETA.items()}
        if row.pop('TOTAL')!=row['SAQUE']+row['ATAQUE']+row['BLOQUEIO'] or (lado,camisa) in atletas:
            raise ValueError((lado,camisa,row))
        atletas[lado,camisa]=row
    for lado in ('home','away'):
        for k in ATLETA.keys()-{'TOTAL'}:
            if sum(v[k] for (l,_),v in atletas.items() if l==lado)!=sum(v[k] for (l,_),v in sets.items() if l==lado):
                raise ValueError(('soma',lado,k))
    return sets,atletas


def penalidades(path):
    if not path.exists():
        return []
    with pymupdf.open(path) as doc:
        tokens = palavras(doc[0])
    resultado = []
    for x,y,alvo in tokens:
        if not (81<x<87 and 432<y<535 and (alvo.isdigit() or alvo.startswith('C'))):
            continue
        def coluna(cx):
            valor, = [w for u,v,w in tokens if abs(u-cx)<4 and abs(y-v)<2]
            return valor
        casa, = [w for u,v,w in tokens if abs(u-399)<4 and 42<v<48 and w in ('A','B')]
        lado = 'home' if coluna(143)==casa else 'away'
        antes = list(map(int,coluna(187).split(':')))
        resultado.append(dict(alvo=alvo, lado=lado, indiceSet=int(coluna(162))-1,
                              antes=antes if lado=='home' else antes[::-1]))
    return resultado


def parciais_sumula(path):
    if not path.exists():
        return None
    with pymupdf.open(path) as doc:
        tokens = palavras(doc[0])
    casa, = [w for x,y,w in tokens if abs(x-399)<4 and 42<y<48 and w in ('A','B')]
    placares = []
    for i in range(5):
        dupla = [int(w) for x,y,w in sorted(tokens)
                 if min(abs(x-510),abs(x-573))<4 and abs(y-431-i*13.2)<3 and w.isdigit()]
        if dupla:
            placares.append(dupla if casa=='A' else dupla[::-1])
    return placares
