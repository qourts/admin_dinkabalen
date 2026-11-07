#!/usr/bin/env python3
"""Isolated Chromium regression checks. No real tournament data, internet, or Github writes.

Run from repository root: python tests/test_admin.py
Dependencies: pip install playwright; playwright install chromium (or system Chromium).
This harness uses mocked localStorage because the runner blocks file and localhost navigation.
It does NOT replace real-laptop persistence/restart acceptance tests.
"""
import asyncio
import json
import subprocess
import tempfile
from pathlib import Path
from playwright.async_api import async_playwright

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent if (HERE.parent / 'index.html').exists() else HERE
SCRIPTS = ROOT / 'scripts' if (ROOT / 'scripts').is_dir() else ROOT
SOURCE = ROOT / 'baseline' / 'Dinkabalen-Portal.stabilized.html'
if not SOURCE.exists():
    SOURCE = Path('/mnt/data/Dinkabalen-Portal(1).html')  # local development fixture

async def main():
    with tempfile.TemporaryDirectory(prefix='dinkabalen-safe-test-') as scratch:
        scratch = Path(scratch)
        prev = scratch / 'schedule-only.html'
        initial = subprocess.run(['node', str(SCRIPTS / 'build-readonly-player.mjs'), '--schedule-only', str(SOURCE), str(prev)], capture_output=True, text=True)
        assert initial.returncode == 0, initial.stderr
        html = (ROOT / 'index.html').read_text('utf8').replace('location.reload();', 'void 0;')  # test-only substitute

        async with async_playwright() as p:
            launch_args = {'headless': True}
            if Path('/usr/bin/chromium').exists():
                launch_args.update(executable_path='/usr/bin/chromium', args=['--no-sandbox'])
            browser = await p.chromium.launch(**launch_args)
            try:
                for size, width, height in [('desktop',1440,900),('tablet',900,1100),('mobile',390,844)]:
                    context = await browser.new_context(viewport={'width':width,'height':height},accept_downloads=True)
                    page = await context.new_page()
                    errors = []
                    page.on('pageerror',lambda err: errors.append(str(err)))
                    await page.evaluate('''() => {
                      const items=new Map();
                      const storage={getItem:k=>items.has(k)?items.get(k):null,setItem:(k,v)=>items.set(k,String(v)),removeItem:k=>items.delete(k)};
                      Object.defineProperty(window,'localStorage',{configurable:true,value:storage});
                      Object.defineProperty(window,'sessionStorage',{configurable:true,value:storage});
                      location.hash='#/control';
                    }''')
                    await page.set_content(html,wait_until='load')
                    meta=await page.evaluate('''() => ({tab:document.body.dataset.tab,courts:document.querySelectorAll('.ctrl-court').length,matches:MATCHES.length,teams:TEAMS.length,checks:CHECKS.length,failed:CHECKS.filter(x=>!x.pass),store:STORE_VERSION})''')
                    assert (meta['tab'],meta['courts'],meta['matches'],meta['teams'],meta['checks'],meta['store'])==('control',5,67,30,26,2),meta
                    assert not meta['failed'],meta
                    assert await page.evaluate('document.documentElement.scrollWidth-document.documentElement.clientWidth')<=1,size
                    assert not errors,(size,errors)
                    if size=='desktop':
                        await page.locator('.ctrl-court').first.locator('.ctrl-score').click()
                        await page.locator('#ctrl-dialog [data-f=status]').select_option('completed')
                        await page.locator('#ctrl-dialog [data-f=a]').fill('11')
                        await page.locator('#ctrl-dialog [data-f=b]').fill('')
                        messages=[]
                        refuse=lambda d: (messages.append(d.message),asyncio.create_task(d.dismiss()))
                        page.on('dialog',refuse)
                        await page.locator('#ctrl-dialog button[type=submit]').click()
                        assert any('empty box' in m for m in messages),messages
                        assert await page.evaluate('() => readDisk().rev')==0
                        await page.locator('#ctrl-dialog [data-f=b]').fill('0')
                        page.remove_listener('dialog',refuse)
                        page.on('dialog',lambda d: asyncio.create_task(d.accept()))
                        await page.locator('#ctrl-dialog button[type=submit]').click()
                        assert await page.evaluate('() => readDisk().rev')==1
                        assert await page.evaluate("() => readDisk().v.results['HI-1 v HI-2'].score.join('-')")=='11-0'
                        # Simulate a fresh tab/document with precisely the saved JSON; not a real browser restart.
                        saved=await page.evaluate('() => localStorage.getItem(STORE_KEY)')
                        await page.close()
                        page=await context.new_page()
                        page.on('pageerror',lambda err: errors.append(str(err)))
                        await page.evaluate('''(saved) => {
                          const items=new Map([['dinkabalen-2026-results-v1',saved]]);
                          const storage={getItem:k=>items.has(k)?items.get(k):null,setItem:(k,v)=>items.set(k,String(v)),removeItem:k=>items.delete(k)};
                          Object.defineProperty(window,'localStorage',{configurable:true,value:storage});
                          Object.defineProperty(window,'sessionStorage',{configurable:true,value:storage});
                          location.hash='#/control';
                        }''',saved)
                        await page.set_content(html,wait_until='load')
                        assert await page.evaluate('() => LOADED_REV')==1
                        page.on('dialog',lambda d: asyncio.create_task(d.accept()))
                        async with page.expect_download(timeout=30000) as d:
                            await page.locator('#ctrl-backup').click()
                        backup=json.loads((await (await d.value).path()).read_text('utf8'))
                        assert backup['revision']==1 and backup['results']['HI-1 v HI-2']['score']==[11,0]
                        async with page.expect_download(timeout=30000) as d:
                            await page.locator('#ctrl-publish').click()
                        candidate=scratch/'candidate.html'
                        candidate.write_bytes((await (await d.value).path()).read_bytes())
                        out=scratch/'public-index.html'
                        command=['node',str(SCRIPTS/'sanitize-publication.mjs'),str(SOURCE),str(candidate),str(prev),str(out)]
                        process=subprocess.run(command,capture_output=True,text=True)
                        assert process.returncode==0,process.stderr
                        public=out.read_text('utf8')
                        for private in ['function operatorView','DINKABALEN_ADMIN_UI_START','OPERATOR_ENABLED','ALLOW_DEMO','portalWithResults']:
                            assert private not in public,private
                        assert 'const PUBLISH_REVISION = 1;' in public
                        reuse=subprocess.run([*command[:4],str(out),str(scratch/'reused.html')],capture_output=True,text=True)
                        assert reuse.returncode!=0 and 'Stale/reused' in reuse.stderr
                        # Render the sanitized artifact in a separate browser context.
                        viewer=await browser.new_context(viewport={'width':1280,'height':800})
                        pub=await viewer.new_page()
                        puberrs=[]
                        pub.on('pageerror',lambda err:puberrs.append(str(err)))
                        await pub.set_content(public,wait_until='load')
                        displayed=await pub.evaluate('''() => ({rev:PUBLISH_REVISION,done:DONE.length,score:[MATCH['HI-1 v HI-2'].sa,MATCH['HI-1 v HI-2'].sb],checks:CHECKS.filter(x=>!x.pass),admin:'operator' in VIEWS})''')
                        assert displayed == {'rev':1,'done':1,'score':[11,0],'checks':[],'admin':False},displayed
                        assert not puberrs,puberrs
                        await viewer.close()
                        assert not errors,errors
                        print('desktop: integrity, validation, mock persistence, backup, sanitized export, stale version refusal, viewer parity PASS')
                    else:
                        print(f'{size}: court board, schedule checks, no horizontal overflow or script errors PASS')
                    await context.close()
            finally:
                await browser.close()

if __name__=='__main__':
    asyncio.run(main())
