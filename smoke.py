from playwright.sync_api import sync_playwright
import subprocess,sys,os,tempfile,time,urllib.request
with tempfile.TemporaryDirectory() as tmp, sync_playwright() as pw:
    server=subprocess.Popen([sys.executable,'-m','uvicorn','main:app','--port','8766','--log-level','error'],env=dict(os.environ,EXPIM_DB=tmp+'/demo.db'))
    try:
        url='http://127.0.0.1:8766'
        for i in range(40):
            try:
                urllib.request.urlopen(url).close()
                break
            except OSError:
                time.sleep(.25)
        browser=pw.chromium.launch(channel='chrome',headless=True)
        p=browser.new_page()
        p.set_default_timeout(4000)
        p.on('pageerror',lambda e: print(e))
        p.goto(url)
        p.locator('.row').first.wait_for()
        p.locator('[aria-label=С]').fill('2026-12-06')
        assert p.locator('.row').count()==2
        assert '960' in p.locator('.metrics').inner_text()
        p.get_by_text('Всё время').click()
        assert '1\xa0610' in p.locator('.metrics').inner_text()
        print('Dashboard totals OK')
        p.get_by_text('Площадки',exact=True).click()
        assert '1\xa0410' in p.locator('.row').first.inner_text()
        p.get_by_text('Товары',exact=True).click()
        assert '850' in p.locator('.row').first.inner_text()
        p.locator('.row').first.click()
        assert p.locator('.lots div').count()==2
        p.locator('input[type=range]').fill('165000')
        assert '360' in p.locator('.result').inner_text()
        p.keyboard.press('Escape')
        p.locator('select').first.select_option('WB')
        assert p.locator('.row').count()==1
        p.get_by_text('Остатки',exact=True).click()
        assert p.locator('.metrics').count()==0
        p.get_by_text('Обзор',exact=True).click()
        assert p.locator('select').first.input_value()=='WB'
        p.get_by_text('Добавить').click()
        p.locator('[name=qty]').fill('10')
        p.locator('[name=price]').fill('1500')
        p.get_by_text('Сохранить').click()
        p.get_by_role('alert').wait_for()
        p.locator('[name=qty]').fill('1')
        p.get_by_text('Сохранить').click()
        p.locator('.entry').nth(6).wait_for()
        assert p.locator('.entry').count()==7
        p.get_by_text('Добавить').click()
        p.get_by_role('dialog').get_by_text('Поступление',exact=True).click()
        p.locator('[name=price]').fill('850')
        p.get_by_text('Сохранить').click()
        p.locator('.entry').nth(7).wait_for()
        p.reload()
        p.locator('.row').first.wait_for()
        assert p.request.post(url+'/api/reset').status==403
        p.once('dialog',lambda d:d.accept())
        p.get_by_text('Восстановить тестовые данные').click()
        p.wait_for_function("document.querySelector('.metrics').innerText.includes('1\\u00a0610')")
        assert len(p.request.get(url+'/api/report').json()['rows'])==6
        for w in [1280,375,320]:
            p.set_viewport_size({'width':w,'height':850})
            print(w,p.evaluate('document.body.scrollWidth'))
            assert p.evaluate('document.body.scrollWidth')<=w
        browser.close()
    finally:
        server.terminate()
        server.wait()
