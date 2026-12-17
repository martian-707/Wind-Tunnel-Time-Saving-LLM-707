import {esc,money,time,pct,stateLabels,speedText,link} from './views.mjs';
import {rateFields} from '../core/engine.mjs';

export function report(a) {
  const {plan:p,baseline:b,proposed:c,saving:s,ranked}=a, r=p.rates;
  const table=(hs,rows)=>`<table><thead><tr>${hs.map(h=>`<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.map(row=>`<tr>${row.map(v=>`<td>${v}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
  const created=new Date().toLocaleDateString('en-GB',{day:'numeric',month:'long',year:'numeric'});
  const section=(name,content)=>`<section><header><b>TUNNEL 707</b><span>${created}  /  Screening report</span></header><h1>${esc(name)}</h1>${content}</section>`;
  const order=v=>table(['ID','Block','Configuration','m/s','Angle','Role','Change','Elapsed'],v.steps.map(t=>[
    esc(t.id),esc(t.block),esc(t.config),t.speed,t.angle+'°',t.role,t.change+' min',t.end+' min']));
  const issues=row=>row.checks.filter(k=>k.state!=='match').map(k=>k.label).join(', ')||'All requested checks passed';
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
    <title>${esc(p.name)} · Tunnel 707</title><style>
    *{box-sizing:border-box}body{background:#e8eeef;color:#142e39;font:14px/1.42 system-ui,sans-serif;margin:0}section{background:white;margin:24px auto;max-width:940px;padding:45px}
    header{border-bottom:2px solid #0a796e;display:flex;justify-content:space-between;padding-bottom:12px;font-size:.86em}header b{letter-spacing:.1em;color:#056b60}
    h1{font-size:2em;line-height:1.15;letter-spacing:-.035em;margin:.9em 0 .5em}h2{font-size:1.22em;margin:1.15em 0 .45em}
    h3{font-size:1em;margin:.9em 0 .18em}p{margin:.5em 0}small{color:#46606c;display:block}a{color:#006d63;overflow-wrap:anywhere}
    .metrics{display:flex;background:#103440;color:white;padding:1.2em 1.5em;margin:1.2em 0;gap:2em}.metrics div{flex:1}.metrics strong{display:block;color:#81ecd2;font-size:1.9em;letter-spacing:-.03em}
    aside{padding:1em;border-left:3px solid #168377;background:#ecf6f3;margin:1.2em 0}
    table{border-collapse:collapse;width:100%;font-size:.92em}th,td{text-align:left;padding:.53em .58em;border-bottom:1px solid #d9e4e7}th{background:#edf3f5}
    tr,article{break-inside:avoid}td{overflow-wrap:anywhere}article{border-bottom:1px solid #dbe4e7;padding:0 0 .45em}article p{font-size:.94em}
    .match{color:#007160}.review{color:#92530c}.outside{color:#8b3941}h2,h3{break-after:avoid}
    @page{size:A4;margin:13mm 14mm 15mm;@bottom-right{content:counter(page);font:9pt sans-serif;color:#496471}}
    @media print{body{font-size:10pt;background:white}section{margin:0;padding:0;max-width:none;break-before:page}section:first-child{break-before:auto}*{print-color-adjust:exact}th,td{padding:.4em .49em}}
    @media(max-width:650px){body{font-size:12px}section{overflow:auto;padding:16px}.metrics{flex-wrap:wrap;gap:1em}}
    </style></head><body>
    ${section(p.name,`<p>Preliminary facility screening and run-order comparison. All times and costs are planning estimates.</p>
    <div class="metrics"><div>Tunnel time saved<strong>${time(s.tunnel)}</strong></div><div>Engineering time saved<strong>${time(s.engineering)}</strong></div><div>Cost difference<strong>${money(s.totalGBP)}</strong></div></div>
    <h2>Screening requirements</h2><p>Envelope ${p.width} × ${p.height} m · Projected area ${p.area} m² · Blockage limit ${p.limit}% · Airspeed ${a.min}–${a.max} m/s</p>
    <p>Balance ${p.balance?p.balance+' components or more':'not required'} · PIV ${p.piv?'required':'optional'} · Speed-matched moving ground ${p.ground?'required':'optional'}</p>
    <h2>Facility shortlist</h2>
    ${table(['Section','Screen','Blockage','Outside limits or to verify'],ranked.map((k,i)=>[`<b>${i+1}. ${esc(k.name)}</b><small>${esc(k.operator)}</small>`,`<strong class="${k.status}">${stateLabels[k.status]}</strong>`,pct(k.blockage),issues(k)]))}
    <aside>Match means the recorded checks passed. Review means at least one requirement needs confirmation. Outside means at least one recorded limit failed. Confirm availability, model clearance, supports and load ranges with the operator before booking.</aside>
    <p>Blockage is 100 × projected area divided by section width and height. The chosen threshold is a planning assumption. Matches are ordered by lower geometric blockage, without any estimate of data quality or price.</p>`)}
    ${section('Time and cost assumptions',`<p>${esc(p.name)} · ${b.steps.length} original runs and ${c.steps.length} proposed runs.</p>
    <h2>Time comparison in minutes</h2>${table(['Activity','Unit time','Original','Proposed','Saved'],[
    ...Object.keys(b.parts).map(k=>[rateFields[k],r[k],b.counts[k]+' × '+r[k],c.counts[k]+' × '+r[k],b.parts[k]-c.parts[k]]),
    ['Tunnel total','',b.minutes,c.minutes,s.tunnel],['Engineering review','',r.manual,r.assisted,s.engineering]])}
    <h2>Illustrative cost comparison</h2>${table(['Resource','Per hour','Original','Proposed','Difference'],[
    ['Tunnel',money(r.tunnel),money(b.minutes*r.tunnel/60),money(c.minutes*r.tunnel/60),money(s.tunnelGBP)],
    ['Engineering',money(r.engineer),money(r.manual*r.engineer/60),money(r.assisted*r.engineer/60),money(s.engineeringGBP)],
    ['Total','',money((b.minutes*r.tunnel+r.manual*r.engineer)/60),money((c.minutes*r.tunnel+r.assisted*r.engineer)/60),money(s.totalGBP)]])}
    <p>Rates are scenario inputs. They exclude setup fees beyond the stated time, booking minimums, overtime and cancellation rules. Engineering review is costed separately from tunnel use.</p>
    <h2>How the schedule changed</h2>
    <p>Approved omissions saved ${s.omissions} min. Regrouping the retained runs saved ${s.sequence} min. Changes in configuration, speed and angle add time independently. The first configuration is covered by setup.</p>
    <p>${!p.reorder?'Reordering disabled.':a.large?'The solver compared candidate sorts for segments larger than 12 runs. Smaller segments use minimum-cost paths.':'Each segment uses a minimum-cost path with the neighbouring endpoints held fixed.'} Repeats, controls and block boundaries divide the sequence. A global minimum across blocks is not assumed.</p>
    <p>Flagged duplicates: ${a.dupes.map(d=>esc(d.id)+' matches '+esc(d.first)).join(', ')||'none'}. Approved omissions: ${p.omit.map(esc).join(', ')||'none'}.</p>
    <aside>Check order effects, drift, calibration needs and intentional replication with the test lead. Time differences are calculated from the inputs. They are not measured savings.</aside>`)}
    ${section('Run schedule',`<h2>Original · ${time(b.minutes)}</h2>${order(b)}<h2>Proposed · ${time(c.minutes)}</h2>${order(c)}`)}
    ${section('Evidence and limits',`<p>Public source notes reviewed 17 December 2026. User imports are labelled separately. Confirm current conditions with the facility.</p>`+
    ranked.map((k,i)=>`<article><h3>${i+1}. ${esc(k.name)} · ${esc(k.operator)} ${k.userAdded?'(reviewed import)':''}</h3><small>${k.width} × ${k.height} m · ${speedText(k)} m/s · ${k.balance??'Unknown'} balance components</small>
    ${k.sources.map(src=>`<p>${link(src)} · ${esc(src.text.slice(0,360))}${src.text.length>360?'…':''}</p>`).join('')}
    ${k.checks.filter(q=>q.state!=='match').map(q=>`<small>${q.label} · ${esc(q.detail)}</small>`).join('')}</article>`).join(''))}
    </body></html>`;
}
