from concurrent.futures import ThreadPoolExecutor
import re
from curl_cffi import requests
from gerar_eventos_cbv import RAW


def baixar(ficha):
    destino = ficha.with_name('desafios.pdf')
    if destino.exists():
        return
    mid = ficha.parent.name
    url = re.search(r'https://fra1\.digitaloceanspaces\.com/pls-api/matches/'+mid+r'-[\w-]+/[\w.-]+video-challenge-report\.pdf', ficha.read_text('utf8'))
    if not url:
        print(mid, 'sem link')
        return
    r = requests.get(url[0], timeout=35)
    r.raise_for_status()
    if not r.content.startswith(b'%PDF'):
        raise ValueError(mid)
    destino.write_bytes(r.content)


if __name__ == '__main__':
    with ThreadPoolExecutor(max_workers=4) as pool:
        for t in [pool.submit(baixar,f) for f in RAW.glob('relatorios/*/ficha.html')]:
            if t.exception():
                print(t.exception())
