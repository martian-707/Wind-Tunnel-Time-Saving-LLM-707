import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {once} from 'node:events';
import {app,sample} from '../server.mjs';
async function service(t,dbPath=':memory:') {
  const server=app({dbPath,model:''});server.listen(0,'127.0.0.1');await once(server,'listening');
  const path='http://127.0.0.1:'+server.address().port;
  t.after(()=>new Promise(ok=>server.close(ok)));
  const call=async (url,data,method=data?'POST':'GET')=>{
    const res=await fetch(path+'/api/'+url,{method,headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
    assert.ok(res.ok,await res.clone().text());
    return res.json();
  };
  return {call,path};
}
test('serves only project assets, validates API input and origin',async t=>{
  const {call,path}=await service(t);
  for(const item of ['/','/app.mjs','/style.css','/assets/DMSans_700Bold.ttf','/core/engine.mjs']) {
    const r=await fetch(path+item);assert.equal(r.status,200);
    assert.ok(r.headers.has('Content-Security-Policy'));await r.arrayBuffer();
  }
  assert.equal((await fetch(path+'/server.mjs')).status,404);
  assert.equal((await fetch(path+'/api/state',{headers:{Origin:'https://example.invalid'}})).status,403);
  assert.equal((await fetch(path+'/api/sections',{method:'POST',body:'{}'})).status,400);
  const err=await fetch(path+'/api/analyse',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'});
  assert.equal(err.status,400);
  assert.equal((await call('analyse',sample)).saving.tunnel,76);
});
test('snapshots, trials, reviewed imports, retrieval and deletion over HTTP',async t=>{
  const {call}=await service(t);
  const current=await call('state');
  const plan=await call('plans',sample);
  const trial=await call('trials',{task:'Example',manual:20,assisted:14,correct:1,judged:2});
  const text=readFileSync(new URL('../examples/facility-note.txt',import.meta.url),'utf8');
  const raw=await call('extract',{text});
  assert.equal(raw.mode,'rules');assert.equal((await call('state')).sections.length,current.sections.length);
  const section=await call('sections',{...raw.values,text,operator:'Demo',name:'Mytest',label:'Example',verified:true});
  const next=await call('state');
  assert.equal(next.trials[0].correct,1);assert.equal(next.plans[0].id,plan.id);
  assert.equal(next.sections.length,current.sections.length+1);
  assert.equal((await call('ask',{question:'Mytest'})).hits[0].name,'Mytest');
  assert.equal((await call('analyse',sample)).ranked.find(s=>s.id===section.id).status,'match');
  for(const [kind,item] of [['plans',plan],['trials',trial],['sections',section]])await call(kind+'/'+item.id,undefined,'DELETE');
  assert.deepEqual(await call('state'),current);
});
test('a second server reads the same SQLite database after restart',async()=>{
  const root=mkdtempSync(join(tmpdir(),'tunnel-')),dbPath=join(root,'test.sqlite');
  const servers=[],defer={after(fn){servers.unshift(fn);}};
  try {
    const a=await service(defer,dbPath);
    await a.call('plans',sample);
    await servers.shift()();
    const b=await service(defer,dbPath);
    assert.equal((await b.call('state')).plans[0].plan.name,sample.name);
  } finally {
    for(const close of servers) await close();
    rmSync(root,{recursive:true,force:true});
  }
});
test('optional PDF extraction uses a real fixture or reports missing support',async t=>{
  const {call,path}=await service(t);
  const pdf=readFileSync(new URL('../examples/facility-note.pdf',import.meta.url));
  const r=await fetch(path+'/api/pdf',{method:'POST',headers:{'Content-Type':'application/pdf'},body:pdf});
  if(!(await call('state')).service.pdf) {assert.equal(r.status,503);return;}
  const body=await r.json();assert.equal(r.status,200,body.error);
  assert.match(body.text,/Page 1/);assert.match(body.text,/Fictional/);
  assert.equal((await call('extract',body)).values.width,2.3);
});
