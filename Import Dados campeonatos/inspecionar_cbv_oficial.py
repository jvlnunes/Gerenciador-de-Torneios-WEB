import json
import re
from pathlib import Path
from bs4 import BeautifulSoup
from curl_cffi import requests

BASE_DIR = Path(__file__).parent
RAW_CBV_DIR = BASE_DIR / "raw" / "cbv_oficial"

URL_TESTE = "https://www.olimpiadatododia.com.br/superliga-masculina-2026-27-jogo-1-guarulhos-x-monte-carmelo/"

session = requests.Session(impersonate="chrome")
HEADERS = {
    "Accept": "text/html,application/xhtml+xml,application/json;q=0.9,*/*;q=0.8",
    "Accept-Language": "pt-BR,pt;q=0.9,en;q=0.8",
}


def main():
    RAW_CBV_DIR.mkdir(parents=True, exist_ok=True)

    print(f"1) Acessando página do Jogo 1: {URL_TESTE}")
    r = session.get(URL_TESTE, headers=HEADERS, timeout=25)
    print(f"   HTTP {r.status_code} ({len(r.text)} bytes)")
    r.raise_for_status()

    (RAW_CBV_DIR / "otd_jogo_1.html").write_text(r.text, encoding="utf-8")
    soup = BeautifulSoup(r.text, "html.parser")

    # Procura links oficiais da CBV, VolleyStation e PDFs
    links_oficiais = []
    for a in soup.find_all("a", href=True):
        href = a["href"].strip()
        txt = " ".join(a.get_text(" ").split())
        if any(k in href.lower() for k in ("cbv", "volleystation", ".pdf", "dataproject")) or any(
            k in txt.lower() for k in ("ficha", "relatório", "relatorio", "cbv", "pdf")
        ):
            links_oficiais.append((txt, href))

    print("\n2) Links oficiais encontrados:")
    for txt, href in dict.fromkeys(links_oficiais):
        print(f"   - [{txt}] -> {href}")

    # Procura endpoints JSON / scripts embutidos na página (Next.js / WP / VolleyStation)
    urls_json = sorted(set(re.findall(r"https?://[^\s\"'<>]+(?:volleystation|cbv|superliga)[^\s\"'<>]*", r.text, re.I)))
    print(f"\n3) URLs CBV/VolleyStation encontradas no código-fonte ({len(urls_json)}):")
    for u in urls_json[:25]:
        print(f"   - {u}")

    # Se achou link direto de VolleyStation/CBV da ficha, baixa para inspecionar também
    ficha_url = next(
        (href for _, href in links_oficiais if "volleystation" in href.lower() or "cbv.com.br" in href.lower()),
        None,
    )
    if ficha_url:
        print(f"\n4) Testando acesso direto à ficha oficial: {ficha_url}")
        rf = session.get(ficha_url, headers=HEADERS, timeout=25)
        print(f"   HTTP {rf.status_code} ({len(rf.text)} bytes)")
        if rf.status_code == 200:
            (RAW_CBV_DIR / "cbv_ficha_jogo_1.html").write_text(rf.text, encoding="utf-8")
            # Procura possíveis JSONs/APIs chamados pela página oficial
            apis = sorted(set(re.findall(r"https?://[^\s\"'<>]*(?:api|json|match|play-by-play|pbp|volleystation)[^\s\"'<>]*", rf.text, re.I)))
            print(f"   URLs internas encontradas na ficha ({len(apis)}):")
            for u in apis[:20]:
                print(f"     * {u}")


if __name__ == "__main__":
    main()