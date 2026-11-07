import asyncio, json, subprocess, tempfile, re
from pathlib import Path
from playwright.async_api import async_playwright
ROOT=Path(__file__).resolve().parents[1]
HTML=(ROOT/'index.html').read_text().replace('location.reload();','void 0;')
BROWSER='/usr/bin/chromium'
STORE='dinkabalen-2026-results-v1'
async def make_page(context, saved=None, route='registration'):
    p=await context.new_page()
    await p.evaluate('''({saved,route}) => {
      const data=new Map();if(saved!==null)data.set('dinkabalen-2026-results-v1',saved);
      const local={getItem:k=>data.has(k)?data.get(k):null,setItem:(k,v)=>data.set(k,String(v)),removeItem:k=>data.delete(k)};
      Object.defineProperty(window,'localStorage',{configurable:true,value:local});
      Object.defineProperty(window,'sessionStorage',{configurable:true,value:local});
      location.hash='#/'+route;
    }''',{'saved':saved,'route':route})
    errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
    p.on('dialog', lambda d: asyncio.create_task(d.accept()))
    await p.set_content(HTML,wait_until='load')
    return p,errors
async def main():
  with tempfile.TemporaryDirectory() as td:
    td=Path(td)
    base=ROOT/'baseline/Dinkabalen-Portal.stabilized.html'; base=base if base.exists() else ROOT/'baseline.html';out=td/'schedule.html'
    b=subprocess.run(['node',str(ROOT/'scripts/build-readonly-player.mjs'),'--schedule-only',str(base),str(out)],capture_output=True,text=True)
    assert b.returncode==0,b.stderr
    async with async_playwright() as playwright:
      browser=await playwright.chromium.launch(headless=True,executable_path=BROWSER,args=['--no-sandbox'])
      try:
        for width,height in [(1440,900),(390,844)]:
          context=await browser.new_context(viewport={'width':width,'height':height},accept_downloads=True)
          page,errors=await make_page(context)
          info=await page.evaluate('''() => ({tab:document.body.dataset.tab,slots:document.querySelectorAll('.reg-slot').length,checks:CHECKS.length,fail:CHECKS.filter(c=>!c.pass).length, matches:MATCHES.length,revision:LOADED_REV})''')
          assert info=={'tab':'registration','slots':30,'checks':26,'fail':0,'matches':67,'revision':0},info
          assert await page.evaluate('document.documentElement.scrollWidth-document.documentElement.clientWidth') <= 1
          assert not errors,errors
          if width==1440:
            # Older v2 snapshots may have no roster and zero recorded results,
            # but their newer revision and audit history still must import.
            legacy_page,legacy_errors=await make_page(context)
            migration=await legacy_page.evaluate("""() => {
              const inc=normStore({version:2,event:'dinkabalen-2026',revision:2,
                savedAt:'2026-11-07T11:28:00+08:00',publishedAt:'2026-11-07T11:28:00+08:00',
                publication:null,results:{},history:[{at:'2026-11-07T11:28:00+08:00',rev:2,kind:'discard',id:null,reason:'Rehearsal reset'}]});
              const current=storeNow();
              const newer=importKind({inc,cur:current});
              const conflict=importKind({inc,cur:{...inc,history:[]}});
              const valid=validateStore(inc).length===0;
              pendingImport={inc,cur:current,name:'legacy-v2.json',exportedAt:null};
              applyImport(false);
              const saved=JSON.parse(localStorage.getItem(STORE_KEY));
              return {newer,conflict,valid,revision:saved.revision,roster:saved.rosterOverrides,
                preserved:saved.history.some(h=>h.kind==='discard'),
                imported:saved.history.some(h=>h.kind==='import')};
            }""")
            assert migration=={'newer':'newer','conflict':'conflict','valid':True,
                               'revision':3,'roster':{},'preserved':True,'imported':True},migration
            assert not legacy_errors,legacy_errors
            await legacy_page.close()
          if width==390:
            await context.close();continue
          await page.locator('[data-reg-code="HI-1"]').click()
          await page.locator('#reg-form [name=p1]').fill('Alice One')
          await page.locator('#reg-form [name=p2]').fill('Bob Two')
          await page.locator('#reg-form [name=reason]').fill('HI team confirmed')
          await page.locator('#reg-form button[type=submit]').click()
          saved=await page.evaluate('localStorage.getItem(STORE_KEY)')
          st=json.loads(saved)
          assert st['revision']==1 and st['rosterOverrides']['HI-1']['players']==['Alice One','Bob Two'],st
          assert st['history'][-1]['kind']=='roster' and st['history'][-1]['reason']=='HI team confirmed'
          await page.close()
          page,errors=await make_page(context,saved)
          assert await page.locator('.reg-grid').inner_text() and 'Alice One' in await page.locator('.reg-grid').inner_text()
          assert await page.evaluate('Object.keys(results).length')==0
          # Authorised move into unconfirmed HI-2; fixtures stay fixed.
          await page.locator('[data-reg-code="HI-1"]').click()
          await page.locator('#reg-destination').select_option('HI-2')
          await page.locator('#reg-transfer-reason').fill('Committee assigned HI-2 slot')
          await page.locator('#reg-transfer').click()
          saved=await page.evaluate('localStorage.getItem(STORE_KEY)')
          st=json.loads(saved)
          assert st['revision']==2 and st['rosterOverrides']['HI-2']['players']==['Alice One','Bob Two']
          assert st['rosterOverrides']['HI-1']['players']==['','']
          assert st['history'][-1]['kind']=='roster-transfer'
          await page.close()
          page,errors=await make_page(context,saved)
          assert await page.evaluate('CHECKS.filter(c=>!c.pass).length')==0
          # Saving a finalized match continues to work with the new roster state.
          await page.evaluate('''() => { const st=storeNow();st.results['HI-1 v HI-2']={status:'completed',score:[11,0]};saveStore(st); }''')
          saved=await page.evaluate('localStorage.getItem(STORE_KEY)');st=json.loads(saved)
          assert st['revision']==3 and st['results']['HI-1 v HI-2']['score']==[11,0]
          await page.close()
          page,errors=await make_page(context,saved)
          # Attempting transfer after either participant has match activity must fail.
          await page.locator('[data-reg-code="HI-2"]').click()
          await page.locator('#reg-destination').select_option('HI-3')
          await page.locator('#reg-transfer-reason').fill('Unauthorized transfer test')
          await page.locator('#reg-transfer').click()
          assert await page.evaluate('readDisk().rev')==3
          await page.locator('#reg-close').click()
          await page.evaluate("location.hash='#/control'")
          await page.wait_for_timeout(75)
          async with page.expect_download() as d:
            await page.locator('#ctrl-backup').click()
          backup=json.loads((await (await d.value).path()).read_text())
          assert backup['rosterOverrides']['HI-2']['players']==['Alice One','Bob Two'] and backup['rosterHash']
          assert await page.evaluate('validateStore(storeNow()).length')==0
          # Publishing will download intermediate candidate, sanitizer must output read-only Player portal.
          async with page.expect_download(timeout=30000) as d:
            await page.locator('#ctrl-publish').click()
          candidate=td/'candidate.html';candidate.write_bytes((await (await d.value).path()).read_bytes())
          public=td/'public.html'
          r=subprocess.run(['node',str(ROOT/'scripts/sanitize-publication.mjs'),str(base),str(candidate),str(out),str(public)],capture_output=True,text=True)
          assert r.returncode==0,(r.stderr,r.stdout)
          txt=public.read_text()
          assert 'Alice One' in txt and 'Bob Two' in txt
          assert 'function registrationView' not in txt and 'function operatorView' not in txt
          assert 'const PUBLISH_REVISION = 1;' in txt
          assert 'const PUBLISHED_ROSTER_OVERRIDES = {"HI-1":{"players":["",""]},"HI-2":{"players":["Alice One","Bob Two"]}};' in txt
          assert 'const RESULTS = {' in txt and re.search(r'\"score\":\s*\[\s*11,\s*0\s*\]',txt)
          viewer=await browser.new_context(viewport={'width':390,'height':844})
          p2=await viewer.new_page();puberrors=[];p2.on('pageerror',lambda e:puberrors.append(str(e)))
          await p2.set_content(txt)
          assert await p2.evaluate("rosterOf('HI-2').players.join(' & ')")=='Alice One & Bob Two'
          await p2.evaluate("location.hash='#/teams'")
          await p2.wait_for_timeout(75)
          assert 'Alice One' in await p2.locator('body').inner_text()
          assert await p2.evaluate('CHECKS.filter(c=>!c.pass).length')==0
          assert not puberrors,puberrors
          r=subprocess.run(['node',str(ROOT/'scripts/sanitize-publication.mjs'),str(base),str(candidate),str(public),str(td/'reused.html')],capture_output=True,text=True)
          assert r.returncode!=0 and 'Stale/reused' in r.stderr
          await viewer.close()
          assert not errors,errors
          await context.close()
        print('PASS: 30 slots, names, revision, reload, transfer, final lock, checksum backup, validated publication, mobile display, stale release, 26 checks')
      finally:
        await browser.close()
if __name__=='__main__':asyncio.run(main())
