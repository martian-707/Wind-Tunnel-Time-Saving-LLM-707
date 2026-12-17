import {writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {sample,seeds} from '../server.mjs';
import {analyse,writeRuns,screen} from '../core/engine.mjs';
import {retrieve} from '../core/evidence.mjs';
import {report} from '../web/report.mjs';
import {rigDiagram} from '../web/diagram.mjs';
process.chdir(fileURLToPath(new URL('../',import.meta.url)));
const a=analyse(sample,seeds);
const checks=[
  ['cranfield',5,45,{},'match'],['cranfield',5,46,{},'review'],['cranfield',5,51,{},'outside'],
  ['cranfield',15,35,{area:0.216},'match'],['cranfield',15,35,{area:0.217},'outside'],
  ['soton-hs',4,45,{},'match'],['soton-hs',4,41,{ground:true},'outside'],
  ['soton-hs',5,35,{piv:true},'review'],['soton-hs',5,35,{balance:6},'outside'],
  ['soton-ls',6,11,{},'review'],['mitchell',5,41,{},'outside'],['imperial',15,32,{},'review'],
  ['glasgow',20,55,{},'review'],['gaster',10,30,{},'outside'],['lboro',20,51,{},'outside']
].map(([section,min,max,edits,expected])=>{
  const actual=screen(seeds.find(s=>s.id===section),{...sample,...edits},min,max).status;
  return {section,min,max,edits,expected,actual};
});
const queries=[
  ['Gaster hot-wire','gaster'],['Glasgow stereo PIV','glasgow'],['Cranfield speed limits','cranfield'],
  ['Mitchell rolling road','mitchell'],['Imperial lower section','imperial'],['Loughborough automotive','lboro'],
  ['Southampton pitching moment','soton-hs'],['Southampton return section 11','soton-ls']
].map(([question,section])=>{
  const results=retrieve(question,seeds,3).map(h=>h.id);
  const rank=results.findIndex(id=>id.startsWith(section+'-'));
  return {question,section,results,rank:rank===-1?null:rank+1};
});
const sensitivity=[0,4,8,12,16,20].map(config=>{
  const x=analyse({...sample,rates:{...sample.rates,config}},seeds);
  return [config,x.baseline.minutes,x.proposed.minutes,x.saving.tunnel,(100*x.saving.tunnel/x.baseline.minutes).toFixed(2)];
});
const summary={
  note:'Deterministic fixture checks only. The assumed time and cost inputs are illustrative. No physical trials or model evaluations.',
  runs:a.proposed.steps.length,baselineMinutes:a.baseline.minutes,proposedMinutes:a.proposed.minutes,tunnelMinutesSaved:a.saving.tunnel,
  labelChecks:checks.length,labelsAgreed:checks.filter(x=>x.expected===x.actual).length,
  queries:queries.length,top1:queries.filter(x=>x.rank===1).length,top3:queries.filter(x=>x.rank).length
};
console.log(summary);
writeFileSync('examples/benchmark.json',JSON.stringify({summary,checks,queries},null,2)+'\n');
writeFileSync('examples/proposed-runs.csv',writeRuns(a.proposed.steps));
writeFileSync('examples/plan.json',JSON.stringify(sample,null,2)+'\n');
writeFileSync('examples/sensitivity.csv',['configuration_minutes,baseline_minutes,proposed_minutes,saved_minutes,saved_percent',...sensitivity.map(x=>x.join(','))].join('\n')+'\n');
writeFileSync('examples/Screening-report.html',report(a));
const rig=rigDiagram().replace('<svg class="rig"', '<svg x="722" y="34" width="460" height="220"');
const bar=(v,y,title)=>{
  let cursor=45;
  const rect=(w,colour)=>{
    const width=w/a.baseline.minutes*470;
    const result=`<rect x="${cursor}" y="${y}" width="${width}" height="12" fill="${colour}"/>`;
    cursor+=width;return result;
  };
  return `<text x="45" y="${y-11}" font-size="16" fill="#cee4e7">${title}</text><text x="537" y="${y+11}" font-size="19" font-weight="bold" fill="#fff">${v.minutes} min</text>
    <rect x="45" y="${y}" width="470" height="12" fill="#274855"/>${rect(v.parts.setup,'#84adc6')}${rect(v.parts.sample,'#64ddc1')}${rect(v.minutes-v.parts.setup-v.parts.sample,'#ffac6b')}`;
};
writeFileSync('docs/overview.svg',`<svg width="1200" height="365" viewBox="0 0 1200 365" xmlns="http://www.w3.org/2000/svg" font-family="Arial, sans-serif">
<title>Tunnel 707. Example schedule comparison with all ${summary.runs} runs retained.</title>
<defs><pattern id="sq" width="24" height="24" patternUnits="userSpaceOnUse"><path d="M0 24 V0 H24" fill="none" stroke="#33525d" stroke-width="0.8"/></pattern></defs>
<rect width="1200" height="365" fill="#103340" rx="20"/>
<rect x="675" width="525" height="365" rx="20" fill="url(#sq)"/>
<text x="44" y="53" fill="#7ee7cd" font-size="17" font-weight="bold" letter-spacing="2">TUNNEL 707    /    EXAMPLE CAMPAIGN</text>
<text x="42" y="113" fill="white" font-size="43" letter-spacing="-1.6" font-weight="bold">${summary.runs} runs. ${summary.tunnelMinutesSaved} fewer minutes.</text>
<text x="45" y="148" fill="#cce1e5" font-size="19">Estimated tunnel time with the same test points in a different order</text>
${bar(a.baseline,207,'Original sequence')}${bar(a.proposed,273,'Proposed sequence')}
${['Setup','Measurement','Changes'].map((s,i)=>`<rect x="${[45,155,337][i]}" y="319" width="13" height="13" rx="3" fill="${['#84adc6','#64ddc1','#ffac6b'][i]}"/><text x="${[67,177,359][i]}" y="331" font-size="16" fill="#e3f3f4">${s}</text>`).join('')}
${rig}<text x="946" y="290" font-weight="bold" text-anchor="middle" font-size="26" fill="#ffffff">${a.baseline.counts.config} → ${a.proposed.counts.config} configuration changes</text>
<text x="946" y="324" text-anchor="middle" font-size="16" fill="#c1d9df">Illustrative setup and measurement times</text></svg>\n`);
if(summary.labelsAgreed!==checks.length)process.exitCode=1;
