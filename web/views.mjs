import {iconPaths} from './icons.mjs';
import {rigDiagram} from './diagram.mjs';
import {rateFields} from '../core/engine.mjs';
import {totalTrials} from '../core/evidence.mjs';

export const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const icon=(s,n=17)=>`<svg class="icon" width="${n}" height="${n}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${iconPaths[s]||''}</svg>`;
export const money=n=>new Intl.NumberFormat('en-GB',{style:'currency',currency:'GBP'}).format(n);
export const time=m=>`${m<0?'−':''}${Math.abs(m)>=60?Math.floor(Math.abs(m)/60)+' h ':''}${Math.abs(m)%60} min`;
export const pct=n=>(+n.toFixed(2)).toLocaleString('en-GB',{maximumFractionDigits:2})+'%';
export const stamp=s=>new Date(s).toLocaleString('en-GB',{day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'});
export const stateLabels={match:'Match',review:'Review',outside:'Outside'};
export const badge=v=>`<span class="badge ${v}"><b></b>${stateLabels[v]}</span>`;
export const pill=(text,id,ico,style='')=>`<button type="button" class="btn ${style}" data-do="${id}">${ico?icon(ico):''}${text}</button>`;
export const inline=(id,label,ico,extra='')=>`<button type="button" class="iconbtn ${extra}" data-do="${id}" title="${esc(label)}" aria-label="${esc(label)}">${icon(ico)}</button>`;
export const field=(label,key,value,unit='',attrs='')=>`<label class="field">${label}<span class="input"><input name="${key}" type="number" value="${esc(value)}" step="any" ${attrs}>${unit?`<span>${unit}</span>`:''}</span></label>`;
export const options=(pairs,value)=>pairs.map(([val,label])=>`<option value="${esc(val)}" ${String(value)===String(val)?'selected':''}>${label}</option>`).join('');
export const check=(label,key,yes,extra='')=>`<label class="tick"><input type="checkbox" name="${key}" ${yes?'checked':''} ${extra}>${label}</label>`;
export const feedback=()=>'<div class="form-error" role="alert"></div>';
export const link=(s)=>s.url?`<a target="_blank" rel="noopener noreferrer" href="${esc(s.url)}">${esc(s.label)} ${icon('ArrowUpRight',14)}</a>`:`<b>${esc(s.label)}</b>`;
export const refText=s=>`<div class="reference">${link(s)}<p>${esc(s.text)}</p></div>`;
export const speedText=s=>s.min==null?'≤ '+s.max:s.min+'–'+s.max;
export const brand=`<span class="brand"><svg viewBox="0 0 36 36" width="34" height="34" aria-hidden="true"><rect width="36" height="36" rx="10" fill="#0b4851"/><g stroke="#7bf3ce" stroke-width="2.2" fill="none" stroke-linecap="round"><path d="M6 10 C16 10 16 14 24 14 H30 M6 18 H25 M6 26 C16 26 16 22 24 22 H30"/></g></svg>Tunnel <b>707</b></span>`;
export const tabs=[['overview','Overview','LayoutDashboard'],['schedule','Run schedule','ListChecks'],['time','Time & cost','Timer'],['evidence','Evidence','BookOpen']];
export function header(page,svc) {
  return `<div class="shell nav"><a class="home" href="#overview" aria-label="Tunnel 707 overview">${brand}</a>
    <nav aria-label="Workspace">${tabs.map(([k,label,i])=>`<a href="#${k}" ${page===k?'aria-current="page"':''}>${icon(i,16)}${label}</a>`).join('')}</nav>
    <div class="actions"><span class="mode"><i></i>${svc.storage==='SQLite'?'Local server':svc.storage==='Browser'?'Offline demo':'Session only'}</span>
    ${pill('Saved plans','saved','FolderOpen','saved')}</div></div>`;
}
export function titleBlock(p) {
  return `<div class="title"><div><div class="eyebrow">Wind tunnel campaign</div><div class="heading"><h1>${esc(p.name)}</h1>${inline('rename','Rename campaign','Pencil')}</div></div>
  <div class="actions">${pill('Save plan','save','Bookmark')}${pill('Export '+icon('ChevronDown',15),'export','Download','primary')}</div></div>`;
}
function bars(a) {
  const {baseline:b,proposed:c}=a;
  return `<div class="barcompare">${[[b,'Original order'],[c,'Proposed order']].map(([v,l])=>`<div class="barline"><div>${l}<b>${time(v.minutes)}</b></div><div class="track">
    ${[v.parts.setup,v.parts.sample,v.minutes-v.parts.setup-v.parts.sample].map((x,i)=>`<i class="seg-${i}" style="width:${x/b.minutes*100}%" title="${x} min"></i>`).join('')}
    </div></div>`).join('')}<div class="legend">${['Setup','Measurement','Changes'].map((x,i)=>`<span><i class="seg-${i}"></i>${x}</span>`).join('')}</div></div>`;
}
export function hero(a) {
  const m=a.saving.tunnel, b=a.baseline, c=a.proposed;
  return `<section class="hero" aria-label="Estimated tunnel time">
    <div class="metric"><div class="metric-label">${icon('Timer',19)} Estimated tunnel time saved</div>
    <div class="big">${m>=60?`${Math.floor(m/60)}<small>h</small> `:''}${m%60}<small>min</small>
      <span class="delta">${m?icon('ArrowDown',14):''}${(100*m/b.minutes).toFixed(1)}%</span></div>
    <div class="metric-sub">${c.steps.length} of ${b.steps.length} runs retained <span>·</span> ${b.counts.config} → ${c.counts.config} configuration changes</div>
    <a href="#time">Review assumptions ${icon('ArrowRight',14)}</a></div>
    ${bars(a)}<div class="art">${rigDiagram()}</div>
  </section>`;
}
export function overview(a,filter) {
  const p=a.plan;
  return `${hero(a)}<div class="overview">
  <section class="card brief"><div class="section-title"><h2>${icon('SlidersHorizontal',19)} Test requirements</h2>
  ${inline('reset','Restore sample requirements','RotateCcw')}</div>
  <form id="brief" class="stack">
    <div class="pair">${field('Model width','width',p.width,'m','required min=".001"')}${field('Model height','height',p.height,'m','required min=".001"')}</div>
    <div class="pair">${field('Frontal area','area',p.area,'m²','required min=".000001"')}${field('Blockage limit','limit',p.limit,'%','required min=".01" max="100"')}</div>
    <label class="field">Force balance<select name="balance">${options([[0,'No requirement'],[3,'At least 3 components'],[6,'6 components']],p.balance)}</select></label>
    <div class="ticks">${check('PIV required','piv',p.piv)}${check('Moving ground','ground',p.ground)}</div>
    <div class="speed"><div><span>Airspeed range</span><strong>${a.min===a.max?a.min:a.min+'–'+a.max} m/s</strong></div>${pill('Edit runs','matrix','Pencil','slim')}</div>
    ${feedback()}<button class="btn primary wide">${icon('SearchCheck')} Screen facilities</button>
    <p class="muted tiny">Use the largest projected area and model envelope across all runs, including supports.</p>
  </form></section>
  <section class="card facilities"><div class="section-title">
  <h2>Facility shortlist <span class="count">${a.ranked.length} sections</span></h2>
  <select class="filter" aria-label="Filter by status" id="filter">${options([['all','All statuses'],...Object.entries(stateLabels)],filter)}</select></div>
  <div class="statusline">${Object.keys(stateLabels).map(k=>`<button class="key ${k} ${filter===k?'on':''}" data-do="status:${k}"><b></b>${a.ranked.filter(s=>s.status===k).length} ${({match:'matched',review:'to review',outside:'outside limits'})[k]}</button>`).join('')}</div>
  <div id="shortlist">${facilities(a,filter)}</div>
  <div class="note bottom">${icon('Info',16)}<span>Select a row to inspect checks and sources. A match is a preliminary screen. Confirm operating limits and model clearance with the facility.</span></div></section></div>`;
}
export function facilities(a,filter) {
  const rows=a.ranked.filter(s=>filter==='all'||s.status===filter);
  return `<div class="f-head f-grid"><span>Facility</span><span>Section (m)</span><span>Speed (m/s)</span><span>Blockage</span><span>Status</span><span></span></div>`+
    (rows.map(s=>`<button type="button" class="f-grid f-row" data-do="detail:${s.id}"><span class="fname"><strong>${esc(s.name)}</strong><small>${esc(s.operator)}</small></span>
    <span class="spec">${s.width} × ${s.height}</span><span class="speedcell">${speedText(s)}${s.agreedMax!=null?'*':''}</span>
    <span class="bc">${pct(s.blockage)}<span class="meter"><i class="${s.blockage>a.plan.limit?'warn':''}" style="width:${Math.min(100,100*s.blockage/a.plan.limit)}%"></i></span></span>
    <span>${badge(s.status)}</span>${icon('ChevronRight',16)}</button>`).join('')||'<div class="empty">No sections in this group. Choose another filter.</div>')+
    (rows.some(s=>s.agreedMax!=null)?'<p class="legendnote">* Published limits differ. Open the row for source details.</p>':'');
}
export function detail(s) {
  return `<p class="intro">${esc(s.operator)}</p><div class="detail-summary">${badge(s.status)} <span>${s.width} × ${s.height} m</span><span>${speedText(s)} m/s</span></div>
  <div class="between">${pill('Draft enquiry (.txt)','enquiry:'+s.id,'FileText','slim')}<span class="muted">Saves locally. No message is sent.</span></div>
  <h3>Screening checks</h3>${s.checks.map(c=>`<div class="listrow"><div><b>${c.label}</b><p>${esc(c.detail)}</p></div>${badge(c.state)}</div>`).join('')}
  <h3>Evidence</h3>${s.sources.map(refText).join('')}<div class="note">${icon('Info')}<span>Before booking, confirm support geometry, instrument ranges, minimum stable speeds and model-specific limits. The section ratio is a geometric estimate.</span></div>
  ${s.userAdded?pill('Remove this section','delete:sections/'+s.id,'Trash2','danger'):''}`;
}
function stat(label,value,meta) {return `<div class="stat"><span>${label}</span><strong>${value}</strong><small>${meta}</small></div>`;}
export function schedule(a,order) {
  const {plan:p,baseline:b,proposed:c,saving:s,dupes}=a;
  const v=order==='proposed'?c:b;
  return `<section class="stats card">${stat('Tunnel time saved',time(s.tunnel),time(b.minutes)+' → '+time(c.minutes))}${stat('Configuration changes',b.counts.config+' → '+c.counts.config,'At '+p.rates.config+' min per change')}${stat('Runs retained',c.steps.length+' / '+b.steps.length,p.omit.length+' approved omissions')}${stat('Protected runs',b.steps.filter(x=>x.role!=='run').length,'Controls and intentional repeats')}</section>
  <section class="card pad"><div class="section-title"><h2>Run order</h2>${pill('Edit matrix','matrix','Table2')}</div>
    <div class="between"><div class="segmented">${['baseline','proposed'].map(k=>`<button data-do="order:${k}" aria-pressed="${k===order}">${k==='baseline'?'Original':'Proposed'}</button>`).join('')}</div>
    ${check('Group compatible runs','reorder',p.reorder,'id="reorder"')}</div>
    <p class="intro">${p.reorder?(a.large?'Large segments use a sorting heuristic.':'Each free segment uses an exact path search with its neighbours fixed.'):'Original sequence preserved.'} Controls, repeats and block boundaries prevent runs crossing between segments. Check drift and randomisation requirements before adoption.</p>
    ${dupes.length?`<div class="notice"><div><b>Review possible duplicates</b><p>Leave unchecked to keep intentional repeats. Mark them as <code>repeat</code> in the matrix to protect their position.</p></div>
      ${dupes.map(d=>check('Omit '+esc(d.id)+' (same settings as '+esc(d.first)+')','omit',p.omit.includes(d.id),`value="${esc(d.id)}"`)).join('')}</div>`:''}
    <div class="scroll"><table><thead><tr>${['#','Run ID','Block','Configuration','Speed','Angle','Role','Changes','Elapsed'].map(x=>'<th>'+x+'</th>').join('')}</tr></thead>
    <tbody>${v.steps.map((r,i)=>`<tr><td>${i+1}</td><td><b>${esc(r.id)}</b></td><td>${esc(r.block)}</td><td>${esc(r.config)}</td><td>${r.speed} m/s</td><td>${r.angle}°</td><td>${r.role}</td><td title="${r.changes.join(', ')}">${r.change?'+'+r.change+' min':'—'}</td><td>${time(r.end)}</td></tr>`).join('')}</tbody></table></div>
    <div class="between"><span class="muted">Includes ${p.rates.setup} min setup and ${p.rates.sample} min per run.</span>${pill('Download '+(order==='proposed'?'proposed':'original')+' CSV','csv:'+order,'Download')}</div>
  </section>`;
}
export function timePage(a,trials) {
  const {plan:p,baseline:b,proposed:c,saving:s}=a, r=p.rates,t=totalTrials(trials);
  const cost=(v,k)=>money(v.minutes*r.tunnel/60+r[k]*r.engineer/60);
  const rf=k=>field(rateFields[k],k,r[k],['tunnel','engineer'].includes(k)?'£/h':'min',`required min="${k==='sample'?1:0}" max="100000"`);
  return `<section class="stats card">${stat('Tunnel time saved',time(s.tunnel),money(s.tunnelGBP)+' equivalent')}${stat('Engineering time saved',time(s.engineering),money(s.engineeringGBP)+' equivalent')}${stat('Combined cost difference',money(s.totalGBP),'Illustrative rates and minutes')}${stat('Modelled total cost',cost(c,'assisted'),'Original '+cost(b,'manual'))}</section>
  <div class="costgrid"><section class="card pad"><h2>Time and rate assumptions</h2><p class="intro">Edit the illustrative values. No facility tariffs are implied.</p>
  <form id="rates" class="stack"><div class="pair">${['setup','sample','config','speed','angle','tunnel','engineer','manual','assisted'].map(rf).join('')}</div>${feedback()}
  <button class="btn primary">Recalculate estimates</button></form></section>
  <section class="card pad"><h2>Changeover analysis</h2><p class="intro">The initial setup includes the first condition. Each later change adds the stated minutes.</p>
  <div class="scroll"><table><thead><tr><th>Activity</th><th>Original</th><th>Proposed</th><th>Saved</th></tr></thead>
  <tbody>${Object.keys(b.parts).map(k=>`<tr><td>${rateFields[k]}</td><td>${b.counts[k]} × ${r[k]}</td><td>${c.counts[k]} × ${r[k]}</td><td>${b.parts[k]-c.parts[k]} min</td></tr>`).join('')}
  <tr class="strong"><td>Tunnel total</td><td>${b.minutes} min</td><td>${c.minutes} min</td><td>${s.tunnel} min</td></tr>
  <tr><td>Engineering review</td><td>${r.manual} min</td><td>${r.assisted} min</td><td>${s.engineering} min</td></tr></tbody></table></div>
  <div class="note">${icon('Info')}<span>Reordering accounts for ${s.sequence} min. Approved omissions account for ${s.omissions} min. Engineering review is estimated separately. Costs assume linear rates and exclude booking minimums and fixed charges.</span></div></section></div>
  <section class="card pad"><div class="section-title"><h2>Measured engineering trials</h2>${pill('Log trial','trial','Plus')}</div>
  <p class="intro">Record actual time spent reviewing the same brief manually and with assistance. Include checking and correction time. These entries stay separate from the estimates above and cover all saved work.</p>
  ${!trials.length?'<div class="empty">No measurements logged yet.</div>':`<div class="notice">${trials.length} trial(s) · ${pct(t.percentage)} total time saved · ${t.correct}/${t.judged} decisions agreed with the reference (${pct(t.accuracy)})</div>
  <div class="scroll"><table><thead><tr><th>Task</th><th>Manual</th><th>Assisted</th><th>Correct</th><th></th></tr></thead><tbody>${trials.map(row=>`<tr><td>${esc(row.task)}</td><td>${row.manual} min</td><td>${row.assisted} min</td><td>${row.correct}/${row.judged}</td><td>${inline('delete:trials/'+row.id,'Remove trial','Trash2')}</td></tr>`).join('')}</tbody></table></div>${pill('Export trials','trials','FileDown')}`}</section>`;
}
