import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {sample,seeds} from '../server.mjs';
import {analyse,InputError} from '../core/engine.mjs';
import {parseNote,verifiedSection,retrieve,totalTrials,checkTrial} from '../core/evidence.mjs';
import {ask,extract,ollama} from '../server/model.mjs';
import {report} from '../web/report.mjs';
const text=readFileSync(new URL('../examples/facility-note.txt',import.meta.url),'utf8');
const approved={name:'Fictional lab',operator:'Demo',label:'Demo source',verified:true,text,...parseNote(text)};
test('metric patterns and explicitly unknown facts',()=>{
  assert.deepEqual(parseNote(text),{width:2.3,height:1.7,min:6,max:42,balance:6,piv:true,ground:false,groundMax:null});
  assert.equal(parseNote('Pressure tests only.').piv,null);
  assert.equal(parseNote('Section: 7 x 5 ft').width,null);
  assert.equal(verifiedSection(approved).width,2.3);
});
test('confirmation and consistent fields are required',()=>{
  for(const change of [{verified:false},{url:'javascript:alert(1)'},{balance:7},{min:100},{groundMax:28},{piv:1},{name:''},{width:null}])
    assert.throws(()=>verifiedSection({...approved,...change}),InputError);
});
test('search returns passages and supports an empty result',async()=>{
  assert.match(retrieve('Cranfield',seeds)[0].operator,/Cranfield/);
  assert.equal(retrieve('xyzabcdefg',seeds).length,0);
  assert.deepEqual((await ask('PIV',seeds,null)).claims,[]);
  assert.equal((await ask('PIV',seeds,async()=>{throw Error('timeout');})).mode,'retrieval');
});
test('Ollama request and citation filter using an injected transport',async()=>{
  const fake=ollama('local-test',async(url,req)=>{
    assert.equal(url,'http://127.0.0.1:11434/api/chat');
    const body=JSON.parse(req.body);assert.equal(body.stream,false);assert.equal(body.format.type,'object');
    const source=JSON.parse(body.messages[1].content).passages[0];
    return Response.json({message:{content:JSON.stringify({claims:[
      {summary:'The source lists Cranfield.',citation:source.id,quote:source.text},
      {summary:'Max speed is 999 m/s.',citation:source.id,quote:source.text},
      {summary:'No quote.',citation:source.id,quote:'not a real quote'},
      {summary:'Missing citation.',citation:'unrelated',quote:source.text}
    ]})}});
  });
  const out=await ask('Cranfield',seeds,fake);assert.equal(out.mode,'llm');assert.equal(out.claims.length,1);
  assert.equal(out.claims[0].citation,out.hits[0].id);
});
test('model extraction cannot import unsupported numbers or skip review',async()=>{
  const got=await extract(text,async()=>({width:2.3,max:999}));
  assert.equal(got.mode,'llm');assert.equal(got.values.width,2.3);assert.equal(got.values.max,null);
  assert.equal((await extract(text,async()=>({}))).mode,'rules');
});
test('weighted review time and agreement include slower trials',()=>{
  const entries=[{task:'One',manual:10,assisted:15,judged:4,correct:3},{task:'Two',manual:30,assisted:5,judged:1,correct:1}];
  const totals=totalTrials(entries.map(checkTrial));
  assert.equal(totals.accuracy,80);assert.equal(totals.percentage,50);
  assert.equal(totalTrials([]).accuracy,null);
  assert.throws(()=>checkTrial({...entries[0],correct:5}),InputError);
});
test('export renders both schedules and escapes user-supplied markup',()=>{
  const html=report(analyse({...sample,name:'Wing <img src=x>'},seeds));
  assert.match(html,/&lt;img/);assert.doesNotMatch(html,/<img src=x>/);
  assert.match(html,/Original · 3 h 58 min/);assert.match(html,/Proposed · 2 h 42 min/);
  assert.match(html,/cranfield.ac.uk/);
});

test('enquiries reflect the campaign and identify missing information',async()=>{
  const {enquiry}=await import('../web/enquiry.mjs');
  const a=analyse({...sample,piv:true},seeds);
  const body=enquiry(a.ranked.find(s=>s.id==='soton-hs'),a);
  assert.match(body,/14 runs/);assert.match(body,/15 to 35 m\/s/);
  assert.match(body,/PIV: Confirm optical access/);
  assert.match(body,/3.81%/);
});
