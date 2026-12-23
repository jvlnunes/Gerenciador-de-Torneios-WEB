from pathlib import Path
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
    browser=pw.chromium.launch()
    page=browser.new_page(viewport={'width':1280,'height':860})
    erros=[]
    page.on('pageerror', lambda e: erros.append(str(e)))
    page.goto(Path('REPLAY_SUPERLIGA.html').resolve().as_uri())
    assert page.locator('#match option').count()==61
    assert page.inner_text('#duration')=='17,181 s'
    page.select_option('#speed','8')
    page.click('#play')
    page.wait_for_function("document.getElementById('elapsed').textContent==='17,181 s'",timeout=6000)
    page.click('#next')
    assert page.inner_text('#score')=='1 × 1'
    page.select_option('#set','3')
    assert page.is_disabled('#play')
    page.select_option('#match','59')
    page.select_option('#set','4')
    assert page.is_disabled('#play') and 'Penalidade' in page.text_content('#category')
    page.click('#prev')
    assert page.locator('#set').input_value()=='3'
    page.select_option('#match','0')
    page.set_viewport_size({'width':375,'height':820})
    assert page.evaluate('document.documentElement.scrollWidth<=375')
    assert not erros,erros
    print('OK')
    browser.close()
