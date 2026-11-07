#!/usr/bin/env python3
"""Isolated real-Chromium smoke and publication-integrity tests (no production data)."""
import asyncio, json, subprocess, tempfile, os, pathlib, functools, http.server, threading
from playwright.async_api import async_playwright
ROOT=pathlib.Path(__file__).parent
SOURCE=pathlib.Path('/mnt/data/Dinkabalen-Portal(1).html')
PUBLIC=pathlib.Path('/mnt/data/dinkabalen-release/index.html')
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*args): pass
async def main():
    server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(ROOT)))
    threading.Thread(target=server.serve_forever,daemon=True).start()
    async with async_playwright() as p:
        browser=await p.chromium.launch(executable_path='/usr/bin/chromium',headless=True,args=['--no-sandbox'])
        try:
            for name, width, height in [('desktop',1440,900),('tablet',900,1100),('mobile',390,844)]:
                context=await browser.new_context(viewport={'width':width,'height':height},accept_downloads=True)
                page=await context.new_page()
                errors=[]; page.on('pageerror',lambda e: errors.append(str(e)))
                await page.evaluate("""() => {
                  const items = new Map();
                  const storage = {getItem:k=>items.has(k)?items.get(k):null, setItem:(k,v)=>items.set(k,String(v)), removeItem:k=>items.delete(k), clear:()=>items.clear()};
                  Object.defineProperty(window,'localStorage',{configurable:true,value:storage});
                  Object.defineProperty(window,'sessionStorage',{configurable:true,value:storage});
                  location.hash='#/control';
                }""")
                test_html=(ROOT/'index.html').read_text('utf8').replace('location.reload();','void 0;')
                await page.set_content(test_html, wait_until='load')
                await page.wait_for_timeout(100)
                dat=await page.evaluate('''() => ({tab:document.body.dataset.tab,courts:document.querySelectorAll('.ctrl-court').length,teams:TEAMS.length,matches:MATCHES.length,check:CHECKS.length,failed:CHECKS.filter(x=>!x.pass),hasOperator:'operator' in VIEWS, store: STORE_VERSION, title:document.title})''')
                assert dat['tab']=='control' and (dat['courts'],dat['teams'],dat['matches'],dat['check'],dat['store'])==(5,30,67,26,2),dat
                assert not dat['failed'] and dat['hasOperator'] and 'Admin' in dat['title'],dat
                overflow=await page.evaluate('document.documentElement.scrollWidth - document.documentElement.clientWidth')
                assert overflow <=1,(name,overflow)
                assert not errors,(name,errors)
                if name=='desktop':
                    # Edit from Court 1 and verify blank scores cannot be finalized.
                    await page.locator('.ctrl-court').first.locator('.ctrl-score').click()
                    assert await page.locator('#ctrl-dialog').evaluate('(el)=>el.open')
                    await page.locator('#ctrl-dialog [data-f=status]').select_option('completed')
                    await page.locator('#ctrl-dialog [data-f=a]').fill('11')
                    await page.locator('#ctrl-dialog [data-f=b]').fill('')
                    seen=[]
                    handler=lambda d: (seen.append(d.message),asyncio.create_task(d.dismiss()))
                    page.on('dialog',handler)
                    await page.locator('#ctrl-dialog button[type=submit]').click()
                    await page.wait_for_timeout(100)
                    assert any('empty box' in x.lower() for x in seen),seen
                    assert await page.evaluate('() => readDisk().rev')==0
                    await page.locator('#ctrl-dialog [data-f=b]').fill('0')
                    page.remove_listener('dialog',handler)
                    page.on('dialog',lambda d: asyncio.create_task(d.accept()))
                    await page.locator('#ctrl-dialog button[type=submit]').click()
                    await page.wait_for_timeout(150)
                    assert await page.evaluate('() => readDisk().rev')==1
                    assert await page.evaluate("() => readDisk().v.results['HI-1 v HI-2'].score.join('-')")=='11-0'
                    # Persistence through reload and explicit browser restart.
                    assert await page.evaluate('() => readDisk().v.revision')==1
                    saved=await page.evaluate('() => localStorage.getItem(STORE_KEY)')
                    await page.close()
                    page=await context.new_page()
                    page.on('pageerror',lambda e: errors.append(str(e)))
                    await page.evaluate('''(saved) => {
                      const mem=new Map([['dinkabalen-2026-results-v1',saved]]);
                      const storage={getItem:k=>mem.has(k)?mem.get(k):null,setItem:(k,v)=>mem.set(k,String(v)),removeItem:k=>mem.delete(k)};
                      Object.defineProperty(window,'localStorage',{configurable:true,value:storage});
                      Object.defineProperty(window,'sessionStorage',{configurable:true,value:storage});
                      location.hash='#/control';
                    }''',saved)
                    await page.set_content(test_html,wait_until='load')
                    await page.wait_for_timeout(150)
                    assert await page.evaluate('() => LOADED_REV')==1
                    page.on('dialog',lambda d: asyncio.create_task(d.accept()))
                    # Backup is downloadable without a network request.
                    async with page.expect_download() as dl:
                        await page.locator('#ctrl-backup').click()
                    backup=await dl.value
                    data=json.loads((await backup.path()).read_text('utf8'))
                    assert data['revision']==1 and data['results']['HI-1 v HI-2']['score']==[11,0]
                    # Publication candidate is verified in a hidden frame before download.
                    async with page.expect_download(timeout=30000) as dl:
                        await page.locator('#ctrl-publish').click()
                    candidate=await (await dl.value).path()
                    export=ROOT/'test-export-candidate.html'
                    export.write_bytes(candidate.read_bytes())
                    await page.wait_for_timeout(250)
                    # Need previous schedule-only public artifact to enforce monotonically increasing revision.
                    out=ROOT/'test-published-player.html'
                    proc=subprocess.run(['node',str(ROOT/'sanitize-publication.mjs'),str(SOURCE),str(export),str(PUBLIC),str(out)],capture_output=True,text=True)
                    assert proc.returncode==0,proc.stderr
                    assert 'operatorView' not in out.read_text() and 'DINKABALEN_ADMIN_UI_START' not in out.read_text()
                    assert 'const PUBLISH_REVISION = 1;' in out.read_text()
                    # Passing the newly published file as current should reject replay of same version.
                    stale=subprocess.run(['node',str(ROOT/'sanitize-publication.mjs'),str(SOURCE),str(export),str(out),str(ROOT/'replay.html')],capture_output=True,text=True)
                    assert stale.returncode !=0 and 'Stale/reused' in stale.stderr
                    await context.close()
                    # Fresh context on same profile is not guaranteed to retain storage; per-context simulates separate device.
                    print('desktop: score validation, recovery, backup, export sanitation, stale-export rejection PASS')
                    continue
                print(f'{name}: schedule, courts, navigation, width, JS errors PASS')
                await context.close()
        finally:
            await browser.close();server.shutdown()
if __name__=='__main__': asyncio.run(main())
