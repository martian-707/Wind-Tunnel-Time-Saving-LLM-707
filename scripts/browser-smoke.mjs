// Optional end-to-end checks. See docs/verification.md for installation.
import {chromium} from 'playwright';
import {once} from 'node:events';
import {strict as assert} from 'node:assert';
import {app} from '../server.mjs';
const server=app({dbPath:':memory:',model:''});
server.listen(0,'127.0.0.1');await once(server,'listening');
let browser;
try {
  browser=await chromium.launch({headless:true});
  for (const [name,url] of [['server','http://127.0.0.1:'+server.address().port],['offline',new URL('../dist/Tunnel-707.html',import.meta.url).href]]) {
    const page=await browser.newPage({viewport:{width:1380,height:900}});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.setDefaultTimeout(9000);
    await page.goto(url);
    await page.locator('.f-row').first().waitFor();
    assert.equal(await page.locator('.f-row').count(),8);
    const click=sel=>page.locator(sel).first().click();
    const nav=key=>click('nav a[href="#'+key+'"]');
    await click('[data-do="detail:cranfield"]');
    await page.locator('dialog[open]').getByText('Screening checks').waitFor();
    await click('[data-do="close"]');
    await click('[data-do="status:review"]');
    assert.equal(await page.locator('.f-row').count(),3);
    await page.locator('[name=width]').fill('4');
    await click('#brief .primary');
    await page.getByText('0 matched',{exact:true}).waitFor();
    await click('[data-do=save]');
    await page.locator('#toast').filter({hasText:'snapshot'}).waitFor();
    await click('[data-do=saved]');
    await page.locator('dialog [data-do^="load:"]').first().waitFor();
    await click('[data-do=close]');
    await nav('schedule');
    await page.locator('[name=omit]').check();
    await page.getByText('13 / 14',{exact:true}).waitFor();
    await nav('evidence');
    await click('[data-do="query:Cranfield speed limits"]');
    await page.locator('#answers .hit').first().waitFor();
    await click('[data-do=import]');
    await page.locator('#sourcefile').setInputFiles('examples/facility-note.txt');
    await page.waitForFunction(()=>document.querySelector('#import textarea').value.includes('Fictional'));
    await click('#import button[type=submit]');
    await page.locator('#review').waitFor();
    assert.equal(await page.locator('#review [name=width]').inputValue(),'2.3');
    await click('[data-do=close]');
    await click('[data-do=export]');
    const response=page.waitForEvent('download');
    await click('[data-do=report]');
    assert.equal((await response).suggestedFilename(),'tunnel-707-report.html');
    await click('[data-do=close]');
    for(const width of [390,768,1370]) {
      await page.setViewportSize({width,height:844});
      for(const [tab,selector] of [['time','#rates'],['schedule','.segmented'],['overview','#shortlist'],['evidence','#ask']]){
        await nav(tab);await page.locator(selector).waitFor();
        assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+2),name+' '+tab+' overflow at '+width);
      }
    }
    assert.deepEqual(errors,[]);
    console.log(name+' browser checks passed');
    await page.close();
  }
} finally {
  await browser?.close();
  server.close();
}
