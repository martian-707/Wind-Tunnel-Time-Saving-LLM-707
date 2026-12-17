import test from 'node:test';
import assert from 'node:assert/strict';
import {sample,seeds} from '../server.mjs';
import {analyse,readRuns,writeRuns,csvHeader,duplicates,InputError,screen} from '../core/engine.mjs';
const run=(changes={})=>analyse({...sample,...changes},seeds);
const csvOf=lines=>[csvHeader,...lines].join('\n');
const ids=steps=>steps.map(x=>x.id);
test('base case reconciles independently with the stated minute rates',()=>{
  const {baseline:b,proposed:p,saving:s}=run();
  assert.equal(b.minutes,50+14*5+8*12+6*3+4);
  assert.equal(p.minutes,50+14*5+2*12+4*3+6);
  assert.equal(s.tunnel,76);
  assert.equal(s.engineering,70);
  assert.equal(s.tunnelGBP,76*420/60);
  assert.equal(s.totalGBP,(76*420+70*65)/60);
  assert.deepEqual(ids(p.steps).sort(),ids(b.steps).sort());
  assert.equal(p.steps[0].id,'R01');assert.equal(p.steps.at(-1).id,'R14');
});
test('all 8 candidate sections are screened, including absent measurements',()=>{
  const {ranked}=run();
  assert.deepEqual(ranked.filter(x=>x.status==='match').map(x=>x.id),['cranfield','soton-hs']);
  assert.equal(ranked.filter(x=>x.status==='review').length,3);
  assert.equal(ranked.filter(x=>x.status==='outside').length,3);
  assert.equal(run({balance:6}).ranked.find(s=>s.id==='soton-hs').status,'outside');
  assert.equal(run({piv:true}).ranked.find(s=>s.id==='soton-hs').status,'review');
});
test('speed boundaries, source conflicts, clearance and blockage thresholds',()=>{
  const c=seeds[0];
  const check=(low,high,changes={})=>screen(c,{...sample,...changes},low,high).status;
  assert.equal(check(5,45),'match');assert.equal(check(4.99,45),'outside');
  assert.equal(check(5,46),'review');assert.equal(check(5,50.1),'outside');
  assert.equal(check(5,25,{width:c.width}),'outside');
  assert.equal(check(5,25,{area:0.216}),'match');
  assert.equal(check(5,25,{area:0.217}),'outside');
  assert.equal(check(5,25,{ground:true}),'review');
  const belt=seeds.find(s=>s.id==='soton-hs');
  assert.equal(screen(belt,{...sample,ground:true},10,41).status,'outside');
});
test('invalid numbers, CSV syntax, labels and roles fail closed',()=>{
  for(const changes of [{area:4},{height:0},{width:Infinity},{area:NaN},{width:'1'},{limit:0},{piv:1},{balance:4},
    {rates:{...sample.rates,angle:-1}},{rates:{...sample.rates,sample:0}},{rates:{}},{name:' '},{name:'a\nb'}])
    assert.throws(()=>run(changes),InputError);
  for(const bad of ['','a,b','1,f,-1,0,run,a','1,f,20,0,secret,A','1,f,20,00,run,=formula','1,f,20,0,run,A\n1,f,20,0,run,A',
    '1,f,20,181,run,a','1,f,5,0,run,a,','1,f,0x20,0,run,a'])
    assert.throws(()=>readRuns(csvOf([bad])),InputError);
  assert.deepEqual(readRuns(writeRuns(readRuns(sample.csv))),readRuns(sample.csv));
});
test('a single reading has setup and measurement only',()=>{
  const a=run({csv:csvOf(['A1,Wing,15,-4,run,A'])});
  assert.equal(a.baseline.minutes,55);assert.equal(a.saving.tunnel,0);
});
test('only later, identical, freely reorderable runs can be approved for omission',()=>{
  assert.deepEqual(run().dupes,[{id:'R13',first:'R04'}]);
  const a=run({omit:['R13']});
  assert.equal(a.proposed.steps.length,13);
  assert.equal(a.saving.sequence+a.saving.omissions,a.saving.tunnel);
  for(const omit of [['R14'],['R01'],['R04'],['R13','R13'],['bad']])assert.throws(()=>run({omit}),InputError);
  assert.equal(run({reorder:false}).saving.tunnel,0);
});
test('repeat, control and block boundaries are not crossed',()=>{
  const rows=readRuns(csvOf(['a,X,20,0,run,1','b,X,20,0,repeat,1','c,X,20,0,run,1',
    'd,X,20,0,run,2','e,X,20,0,control,2','f,X,20,0,run,2','g,X,20,0,run,1']));
  assert.equal(duplicates(rows).length,0);
  assert.deepEqual(ids(run({csv:writeRuns(rows)}).proposed.steps),ids(rows));
});
test('the exact solution matches exhaustive search including fixed entry and exit',()=>{
  const all=readRuns(sample.csv),free=all.slice(1,7),left=all[0],right=all.at(-1);
  function* permutations(rows) {
    if(!rows.length){yield [];return;}
    for(const row of rows)for(const next of permutations(rows.filter(r=>r!==row)))yield [row,...next];
  }
  const cost=order=>order.slice(1).reduce((sum,v,i)=>sum+12*(v.config!==order[i].config)+3*(v.speed!==order[i].speed)+(v.angle!==order[i].angle),0);
  const best=Math.min(...Array.from(permutations(free),xs=>cost([left,...xs,right])));
  const out=run({csv:writeRuns([left,...free,right])});
  assert.equal(cost(out.proposed.steps),best);
});
test('large matrices keep all runs, do not increase cost and are deterministic',()=>{
  for(const n of [13,41,250]){
    const csv=csvOf(Array.from({length:n},(_,i)=>[i,'M'+(i%3),10+i%4,i%5,'run','A'].join(',')));
    const a=run({csv});assert.ok(a.large);assert.ok(a.saving.tunnel>=0);
    assert.deepEqual(ids(a.proposed.steps).sort(),ids(a.baseline.steps).sort());
    assert.equal(writeRuns(a.proposed.steps),writeRuns(run({csv}).proposed.steps));
  }
});
test('sensitivity includes negative engineering savings and zero transition times',()=>{
  const a=run({rates:{...sample.rates,config:0,speed:0,angle:0,assisted:160}});
  assert.equal(a.saving.tunnel,0);assert.equal(a.saving.engineering,-40);assert.ok(a.saving.totalGBP<0);
  assert.deepEqual(a.proposed,a.baseline);
});

test('the worked sensitivity case changes time without deleting any records',()=>{
  const a=run({rates:{...sample.rates,config:4}});
  assert.equal(a.baseline.minutes,174);
  assert.equal(a.proposed.minutes,146);
  assert.equal(a.saving.tunnel,28);
  assert.equal(a.proposed.steps.length,14);
});
