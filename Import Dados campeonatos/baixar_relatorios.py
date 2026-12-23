from concurrent.futures import ThreadPoolExecutor

from bs4 import BeautifulSoup
from curl_cffi import requests
from gerar_eventos_cbv import RAW

DIR = RAW / 'relatorios'


def baixar(mid):
    pasta = DIR / mid
    pasta.mkdir(exist_ok=True, parents=True)
    ficha = pasta / 'ficha.html'
    with requests.Session(impersonate='chrome') as session:
        if not ficha.exists():
            r = session.get(f'https://cbv.com.br/jogo/{mid}', timeout=35)
            r.raise_for_status()
            ficha.write_bytes(r.content)
        links = {a.get_text(strip=True): a['href'] for a in
                 BeautifulSoup(ficha.read_bytes(), 'html.parser').select('a[href]')}
        for nome, chave in [('relatorio','Match Report'), ('sumula','Scoresheet')]:
            arquivo = pasta / (nome+'.pdf')
            if arquivo.exists():
                continue
            if chave=='Scoresheet' and chave not in links:
                print(mid, 'Sem súmula publicada')
                continue
            url = links[chave]
            if not url.startswith(f'https://fra1.digitaloceanspaces.com/pls-api/matches/{mid}-'):
                raise ValueError(url)
            r = session.get(url, timeout=40)
            r.raise_for_status()
            if not r.content.startswith(b'%PDF'):
                raise ValueError(url)
            arquivo.write_bytes(r.content)


if __name__ == '__main__':
    with ThreadPoolExecutor(max_workers=4) as pool:
        tarefas = {p.stem: pool.submit(baixar,p.stem) for p in sorted(RAW.glob('[0-9]*.json'))}
        for mid,t in tarefas.items():
            if t.exception():
                print(mid,t.exception(),flush=True)
