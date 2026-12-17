import {esc,icon,inline,pill,field,check,options,stamp,feedback,link,refText} from './views.mjs';
import {pickFields} from '../core/evidence.mjs';

export function evidencePage(state,last) {
  const {service:s,sections}=state;
  const mode=s.model?'Local model · '+esc(s.model):'Source search';
  return `<section class="card pad ask"><div class="section-title"><h2>${icon('BookOpenText',20)} Search facility evidence</h2>${pill('Add section','import','Plus','primary')}</div>
    <p class="intro">${s.model?'The configured model can draft answers using retrieved passages. Check every claim against the source.':'Search indexed source notes and reviewed documents. This mode returns matched passages without generating text.'}</p>
    <form id="ask"><div class="searchbar">${icon('Search',20)}<input aria-label="Question about wind tunnels" name="question" value="${esc(last?.question)}" maxlength="400" required placeholder="Which facilities list a six-component balance and PIV?"><button class="btn primary">Search</button></div>
    ${feedback()}</form><div class="examples">${['Cranfield speed limits','Rolling road','Stereo PIV'].map(q=>`<button class="topic" data-do="query:${q}">${q}</button>`).join('')}<button class="textbtn" data-do="mode">${icon('Info',15)} ${mode}</button></div>
    <div id="answers" aria-live="polite">${last?answers(last):''}</div>
  </section>
  <section class="card pad"><div class="section-title"><h2>Section catalogue <span class="count">${sections.length} sections</span></h2>${pill('Export data','catalogue','Download','slim')}</div>
  <p class="intro">Published specifications are a dated snapshot. Choose a section to inspect its source or review a discrepancy.</p>
  <div class="catalogue">${sections.map(s=>`<button class="catalogue-row" data-do="detail:${s.id}">${icon('FileText',20)}<span><b>${esc(s.name)}</b><small>${esc(s.operator)}</small><small>${s.userAdded?'Reviewed import · '+stamp(s.created):'Public sources · 17 Dec 2026'} · ${s.sources.length} source${s.sources.length===1?'':'s'}</small></span>${icon('ChevronRight',16)}</button>`).join('')}</div></section>`;
}
export function answers(result) {
  return `<div class="answer"><div class="section-title"><h3>${result.mode==='llm'?'Generated draft · verify against the excerpts':'Retrieved passages'}</h3>${inline('clear-query','Clear results','X')}</div>
  ${result.notice?`<div class="notice">${esc(result.notice)}</div>`:''}
  ${result.claims.map(c=>`<p>${esc(c.summary)} <a href="#source-${esc(c.citation)}">[${result.hits.findIndex(h=>h.id===c.citation)+1}]</a></p><blockquote>${esc(c.quote)}</blockquote>`).join('')}
  ${result.hits.map((h,i)=>`<div class="hit" id="source-${h.id}"><b>[${i+1}] ${esc(h.name)}</b><p>${esc(h.text)}</p>${link(h)}</div>`).join('')||'<p>No matching passages. Use a facility name or a term such as PIV.</p>'}</div>`;
}
const stringField=(name,label,value='',max=72,required=true)=>`<label class="field">${label}<input name="${name}" maxlength="${max}" value="${esc(value)}" ${required?'required':''}></label>`;
const submitBtn=(label)=>`${feedback()}<button class="btn primary" type="submit">${label}</button>`;
const choice=(key,label,v)=>`<label class="field">${label}<select name="${key}">${options([['','Unknown'],['true','Yes'],['false','No']],v??'')}</select></label>`;
export function sourceForm(s) {
  return `<form class="stack" id="import"><p class="intro">Paste a single section specification or choose a text file${s.pdf?' or text-based PDF':''}. Include metric units. Only use documents you can store locally.</p>
    <label class="field">Source file<input type="file" id="sourcefile" accept=".txt,.md${s.pdf?',.pdf':''}"></label>
    ${!s.pdf?'<small class="muted">For PDFs, paste an excerpt or enable PDF support in the local server.</small>':''}
    ${stringField('label','Source title or filename','',120)}
    ${stringField('url','Source link (optional HTTPS)','',600,false)}
    <label class="field">Source text<textarea name="text" rows="7" maxlength="50000" required placeholder="Section: 2.30 x 1.70 m&#10;Speed: 6 to 42 m/s&#10;Balance: 6 components"></textarea></label>
    <small class="muted">${s.model?'Extraction will send up to 12,000 characters to your configured local model.':'Uses metric pattern matching. No model is active.'}</small>
    ${submitBtn('Extract specifications')}</form>`;
}
export function reviewForm(document,res) {
  const v=res.values;
  return `<p class="intro">${res.mode==='llm'?'Local LLM draft':'Pattern extraction'} · Check each field. Leave missing optional values blank.</p>
  ${res.notice?`<p class="notice">${esc(res.notice)}</p>`:''}
  <pre class="excerpt">${esc(document.text)}</pre>
  <form id="review" class="stack">${stringField('name','Test section','',70)}${stringField('operator','Operator','',80)}
    <div class="pair">${field('Width','width',v.width,'m','required')}${field('Height','height',v.height,'m','required')}
    ${field('Minimum speed','min',v.min,'m/s')}${field('Maximum speed','max',v.max,'m/s','required')}
    ${field('Balance components','balance',v.balance,'','min="0" max="6"')}${choice('piv','PIV available',v.piv)}
    ${choice('ground','Moving ground',v.ground)}${field('Belt limit','groundMax',v.groundMax,'m/s')}</div>
    ${check('I checked the specifications and source text.','verified',false,'required')}
    ${submitBtn('Add reviewed section')}</form>`;
}
export function reviewValues(data) {
  const values={name:data.name,operator:data.operator,verified:data.verified==='on'};
  for(const k of pickFields) values[k]=data[k]===''?null:['ground','piv'].includes(k)?data[k]==='true':Number(data[k]);
  return values;
}
export function matrix(p) {
  return `<form id="matrix" class="stack">
  <p class="intro">One row per run. Set the configuration, airspeed (m/s) and angle (degrees). A change of block creates a new ordering boundary.</p>
  <div class="note">${icon('Info')}<span>Use <code>run</code> to allow regrouping. Use <code>control</code> or <code>repeat</code> to hold a run in sequence. Editing the matrix clears prior omission approvals.</span></div>
  <label class="field">Load CSV<input id="csvfile" type="file" accept=".csv,text/csv"></label>
  <label class="field">Test matrix<textarea rows="15" class="csv" name="csv" spellcheck="false" required maxlength="65535" wrap="off">${esc(p.csv)}</textarea></label>
  <div class="between">${pill('Sample CSV','sample-csv','Download','slim')}<span>1–250 rows</span></div>
  ${submitBtn('Apply test matrix')}</form>`;
}
export const renameForm=p=>`<form class="stack" id="rename">${stringField('name','Campaign name',p.name)}${submitBtn('Update name')}</form>`;
export const trialForm=()=>`<form id="trial" class="stack"><p class="intro">Use the same brief, scope and reference decisions for both timed reviews. Count every checked decision, including incomplete answers.</p>
  ${stringField('task','Task or trial ID','',80)}
  <div class="pair">${field('Manual time','manual','','min','required min="0.01"')}${field('Assisted time','assisted','','min','required min="0"')}
  ${field('Decisions checked','judged','','','required min="1"')}${field('Correct decisions','correct','','','required min="0"')}</div>
  ${submitBtn('Save measurement')}</form>`;
export function savedPlans(state) {
  return `<p class="intro">Save creates a new snapshot of the campaign inputs. Reopening a plan screens it against the current catalogue. Export a report to freeze the findings.</p>
    <div class="between">${pill('Load sample','sample','RotateCcw')}<label class="btn filebutton">${icon('Upload')} Open JSON<input type="file" id="planfile" accept=".json"></label></div>
    ${feedback()}<h3>Saved in ${state.service.storage==='SQLite'?'this workspace':state.service.storage==='Browser'?'this browser':'this session'}</h3>
    ${state.plans.map(({id,plan:p,created})=>`<div class="listrow"><div><b>${esc(p.name)}</b><p>${stamp(created)}</p></div><div class="actions">${pill('Open','load:'+id,'','slim')}${inline('delete:plans/'+id,'Delete saved plan','Trash2')}</div></div>`).join('')||'<p class="empty">No saved plans yet.</p>'}`;
}
export function exportMenu() {
  return `<div class="stack">${[['report','FileText','Screening report','Standalone HTML with assumptions, sources and both schedules. Open to print or save as PDF.'],
    ['csv:proposed','Table2','Proposed run order','CSV in the same format as the input matrix.'],
    ['csv:baseline','History','Original run order','CSV before any omissions or regrouping.'],
    ['json','Download','Campaign inputs','JSON to reopen in the offline demo or full server.'],
    ['catalogue','Database','Facility catalogue','JSON with source extracts, including your reviewed imports.']].map(([key,i,h,t])=>`<button class="exportrow" data-do="${key}">${icon(i,22)}<span><b>${h}</b><small>${t}</small></span>${icon('ArrowDownToLine')}</button>`).join('')}</div>`;
}
export function modeInfo(s) {
  return `<p>Workspace storage · ${s.storage}</p><p>PDF import · ${s.pdf?'Available':'Not enabled'}</p>
    <p>Language model · ${esc(s.model||'Off')}</p>
    <p>Search uses BM25 keyword ranking on source notes and your reviewed imports. Relevance does not imply eligibility. Always check the screening results.</p>
    <p>${s.model?'Questions and selected passages are sent to Ollama on this machine. Generated statements need an exact quote and citation. Check their meaning independently.':'Run the full project with a local Ollama model to enable cited answer drafts and model-assisted data extraction. See the README for setup.'}</p>
    <p>Published catalogue reviewed 17 December 2026. Dimensions and speed ranges describe test sections. Booking, instrument suitability and operational approval remain with the facility.</p>`;
}
