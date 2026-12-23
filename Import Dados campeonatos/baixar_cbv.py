"""Consulta o placar público exibido no widget de ponto a ponto da CBV."""
import json
import re
from pathlib import Path
from urllib.parse import urlencode, urljoin

from bs4 import BeautifulSoup
from curl_cffi import requests

D = Path(__file__).parent / 'raw' / 'cbv_oficial'
HOST = 'widgets.volleystation.com'


def cliente(session, mid):
    url = f'https://{HOST}/play-by-play-old/{mid}?side_force=home'
    resp = session.get(url, headers={'Referer': 'https://cbv.com.br/'}, timeout=25)
    resp.raise_for_status()
    script = BeautifulSoup(resp.content, 'html.parser').select_one('script[src^="main."]')
    js = session.get(urljoin(f'https://{HOST}/', script['src']), timeout=25)
    js.raise_for_status()
    return re.search(r'connectionPathName:location.pathname,token:"([^"]+)"', js.text)[1]


def baixar(session, mid, token):
    params = urlencode(dict(connectionPathName=f'/play-by-play-old/{mid}',
                            token=token, EIO=4, transport='websocket'))
    ws = session.ws_connect(f'wss://{HOST}/api/socket.io/?{params}',
                            headers={'Origin': f'https://{HOST}'}, timeout=20)
    try:
        for _ in range(20):
            msg = ws.recv(timeout=20)[0].decode()
            if msg.startswith('0'):
                ws.send_str('40')
            elif msg.startswith('40'):
                query = {'matchId': int(mid), '$limit': 1}
                ws.send_str('420' + json.dumps(['find', 'widget/play-by-play', query]))
            elif msg == '2':
                ws.send_str('3')
            elif msg.startswith('430'):
                error, result = json.loads(msg[3:])
                if error or not result['data']:
                    raise ValueError('Sem ponto a ponto disponível')
                data = result['data'][0]
                if int(data['matchId']) != int(mid):
                    raise ValueError('ID divergente')
                (D/f'{mid}.json').write_text(json.dumps(data, ensure_ascii=False), encoding='utf8')
                return
        raise ValueError('Sem resposta')
    finally:
        ws.close()



TABELA = 'https://www.olimpiadatododia.com.br/volei/777165-tabela-superliga-masculina-volei-2026-27/'


def coletar(url, token):
    numero = re.search(r'jogo-(\d+)', url)[1]
    with requests.Session(impersonate='chrome') as session:
        arquivo = D / f'otd_jogo_{numero}.html'
        if not arquivo.exists():
            resp = session.get(url, timeout=25)
            resp.raise_for_status()
            arquivo.write_bytes(resp.content)
        mid = re.search(r'cbv.com.br/jogo/(\d+)', arquivo.read_text('utf8'))[1]
        if not (D/f'{mid}.json').exists():
            baixar(session, mid, token)
        return numero, mid


def main():
    from concurrent.futures import ThreadPoolExecutor
    D.mkdir(parents=True, exist_ok=True)
    with requests.Session(impersonate='chrome') as session:
        resp = session.get(TABELA, timeout=25)
        resp.raise_for_status()
        soup = BeautifulSoup(resp.content, 'html.parser')
        urls = list(dict.fromkeys(a['href'] for a in soup.select('a.vq-grid[href]')
                    if a['href'].startswith('https://www.olimpiadatododia.com.br/superliga-masculina-2026-27-jogo-')
                    and re.search(r'\b\d{2}\b', a.get_text(' ', strip=True))))
        token = cliente(session, 2584863)
    print(len(urls), flush=True)
    with ThreadPoolExecutor(max_workers=3) as pool:
        tarefas = {url: pool.submit(coletar, url, token) for url in urls}
        for url, tarefa in tarefas.items():
            try:
                print(*tarefa.result(), flush=True)
            except Exception as exc:
                print(url, type(exc).__name__, flush=True)


if __name__ == '__main__':
    main()
