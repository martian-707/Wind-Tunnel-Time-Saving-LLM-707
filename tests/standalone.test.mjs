import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
test('standalone boots and renders all routes in a minimal DOM without network access',async()=>{
  const html=readFileSync(new URL('../dist/Tunnel-707.html',import.meta.url),'utf8');
  assert.doesNotMatch(html,/<script [^>]*src=|<link [^>]*stylesheet/);
  const code=html.match(/<script type="module">([\s\S]*?)<\/script>/)[1];
  const events={},panel={innerHTML:''},stub={addEventListener(){},close(){}};
  const ctx={structuredClone,URL,crypto,document:{
    querySelector:s=>s==='#content'?panel:stub,addEventListener:()=>{}},
    window:{addEventListener(k,handler){events[k]=handler;},scrollTo(){}},location:{hash:''}};
  vm.runInNewContext(code,ctx,{timeout:3000});
  await new Promise(ok=>setImmediate(ok));
  assert.match(panel.innerHTML,/Facility shortlist/);
  for(const [route,label] of [['schedule','Run order'],['time','Changeover analysis'],['evidence','Section catalogue']]) {
    ctx.location.hash='#'+route;events.hashchange();assert.ok(panel.innerHTML.includes(label));
  }
  const seed=await ctx.embedded707('state');
  assert.equal((await ctx.embedded707('analyse',seed.sample)).proposed.minutes,162);
  await ctx.embedded707('plans',seed.sample);
  assert.equal((await ctx.embedded707('state')).plans.length,1);
});
