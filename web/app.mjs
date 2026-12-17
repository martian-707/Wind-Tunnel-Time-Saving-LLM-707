import {rateFields,writeRuns} from '../core/engine.mjs';
import {esc,icon,inline,pill,header,titleBlock,overview,facilities,detail,schedule,timePage,tabs,feedback} from './views.mjs';
import {evidencePage,answers,sourceForm,reviewForm,reviewValues,matrix,renameForm,trialForm,savedPlans,exportMenu,modeInfo} from './forms.mjs';
import {report} from './report.mjs';
import {enquiry} from './enquiry.mjs';

const $=s=>document.querySelector(s);
const dialog=$('#modal');
const offline = globalThis.embedded707 || null;
let state, analysis, page, filter='all', order='proposed', lastSearch, draftSource, toastTimer, dirty=false, busy=false;

async function request(path,value,method=value?'POST':'GET') {
  if(offline) return offline(path,value,method);
  const pdf=path==='pdf';
  const response=await fetch('/api/'+path,{method,headers:value?{'Content-Type':pdf?'application/pdf':'application/json'}:{},
    body:value?(pdf?value:JSON.stringify(value)):undefined});
  const data=await response.json();
  if(!response.ok) throw Error(data.error||'Request failed.');
  return data;
}
function toast(msg) {
  clearTimeout(toastTimer);
  $('#toast').textContent=msg;
  $('#toast').classList.add('show');
  toastTimer=setTimeout(()=>$('#toast').classList.remove('show'),3800);
}
function errorMsg(e,form) {
  const box=form?.querySelector('.form-error')||dialog.querySelector('.form-error');
  if(box && box.isConnected && (dialog.open||form?.isConnected)) {
    box.textContent=e.message;
    box.scrollIntoView({block:'nearest'});
  } else toast(e.message);
}
function draw() {
  const current=location.hash.slice(1);
  if (current.startsWith('source-') && page==='evidence') history.replaceState(null,'','#evidence');
  page=tabs.some(([key])=>key===current)?current:'overview';
  $('#top').innerHTML=header(page,state.service);
  const view=page==='overview'?overview(analysis,filter):page==='schedule'?schedule(analysis,order):
    page==='time'?timePage(analysis,state.trials):evidencePage(state,lastSearch);
  $('#content').innerHTML=titleBlock(analysis.plan)+view;
  $('#foot').innerHTML=`<span>${icon('Wind',15)} Tunnel 707 <span>·</span> Preliminary planning only</span><button data-do="mode">${icon('Database',14)} ${state.service.model?'Local LLM configured':'Retrieval only'} · ${state.service.storage} ${icon('CircleHelp',14)}</button>`;
  document.title=analysis.plan.name+' · Tunnel 707';
  dirty=false;
}
function modal(title,content) {
  dialog.innerHTML=`<div class="modal-head"><h2 id="modal-title">${esc(title)}</h2>${inline('close','Close','X')}</div><div class="modal-body">${content}</div>`;
  if(!dialog.open)dialog.showModal();
  dialog.scrollTop=0;
}
function download(name,type,content) {
  const href=URL.createObjectURL(new Blob([content],{type})),anchor=document.createElement('a');
  anchor.href=href;anchor.download=name;document.body.append(anchor);anchor.click();anchor.remove();
  setTimeout(()=>URL.revokeObjectURL(href),30000);
}
function saveJson(name,data){download(name+'.json','application/json',JSON.stringify(data,null,2));}
async function apply(p,msg,refresh=false) {
  const next=await request('analyse',p);
  if(refresh) state=await request('state');
  analysis=next;
  dialog.close();
  draw();
  if(msg) toast(msg);
}
function acceptDiscard() {
  return !dirty||confirm('Discard unapplied changes on this page?');
}
function currentSection(id) {
  return analysis.ranked.find(s=>s.id===id);
}
async function action(code) {
  const [key,arg]=code.split(':');
  const p=analysis.plan;
  if(key==='discard'){draw();return;}
  if(dirty&&!['close','reset','mode','detail','status'].includes(key)){
    toast('Apply the edited fields or restore the current inputs.'); return;
  }
  if(key==='close') dialog.close();
  if(key==='mode')modal('Workspace details',modeInfo(state.service));
  if(key==='detail'){const s=currentSection(arg);modal(s.name,detail(s));}
  if(key==='enquiry')download('facility-enquiry.txt','text/plain;charset=utf-8',enquiry(currentSection(arg),analysis));
  if(key==='matrix')modal('Edit run matrix',matrix(p));
  if(key==='trial')modal('Log a paired trial',trialForm());
  if(key==='status'){
    filter=filter===arg?'all':arg;$('#filter').value=filter;updateList();
  }
  if(key==='rename')modal('Rename campaign',renameForm(p));
  if(key==='order'){order=arg;draw();}
  if(key==='import')modal('Import a facility note',sourceForm(state.service));
  if(key==='reset' && confirm('Restore the example model dimensions and instrumentation? The run order and rates will stay unchanged.')){
    const {width,height,area,limit,balance,piv,ground}=state.sample;
    await apply({...p,width,height,area,limit,balance,piv,ground},'Example requirements restored.');
  }
  if(key==='query'){
    $('#ask input').value=arg;setTimeout(()=>$('#ask')?.requestSubmit(),0);
  }
  if(key==='clear-query'){
    lastSearch=null;$('#answers').replaceChildren();$('#ask input').value='';
    if(location.hash.startsWith('#source-')) history.replaceState(null,'','#evidence');
  }
  if(key==='saved'){state=await request('state');modal('Saved plans',savedPlans(state));}
  if(key==='save'){
    const row=await request('plans',p);state.plans.unshift(row);
    toast(state.service.storage==='Session'?'Saved for this session only. Export JSON to keep it.':'Saved a new campaign snapshot.');
  }
  if(key==='load'||key==='sample') await apply(key==='sample'?state.sample:state.plans.find(x=>x.id===arg).plan,'Plan opened.');
  if(key==='delete'&&confirm('Remove this entry from the current workspace? This cannot be undone.')){
    await request(arg,undefined,'DELETE');lastSearch=null;
    await apply(p,'Entry removed.',true);
    if(arg.startsWith('plans/'))modal('Saved plans',savedPlans(state));
  }
  if(key==='export')modal('Export campaign',exportMenu());
  if(key==='csv')download('runs-'+arg+'.csv','text/csv',writeRuns(analysis[arg].steps));
  if(key==='sample-csv')download('example-runs.csv','text/csv',state.sample.csv);
  if(key==='json')saveJson('tunnel-707-plan',p);
  if(key==='trials')saveJson('tunnel-707-trials',state.trials);
  if(key==='catalogue')saveJson('tunnel-707-catalogue',state.sections);
  if(key==='report')download('tunnel-707-report.html','text/html;charset=utf-8',report(analysis));
}
function updateList() {
  $('#shortlist').innerHTML=facilities(analysis,filter);
  document.querySelectorAll('.key').forEach(b=>b.classList.toggle('on',b.dataset.do==='status:'+filter));
}
async function submit(form) {
  const data=Object.fromEntries(new FormData(form)), p=analysis.plan;
  if(form.id==='brief') {
    filter='all';
    await apply({...p,width:+data.width,height:+data.height,area:+data.area,limit:+data.limit,balance:+data.balance,
      piv:!!data.piv,ground:!!data.ground},'Section checks updated.');
  }
  if(form.id==='matrix'){
    await apply({...p,csv:data.csv.trim()+'\n',omit:[]},'Run matrix updated.');
  }
  if(form.id==='rename') await apply({...p,name:data.name});
  if(form.id==='rates') await apply({...p,rates:Object.fromEntries(Object.keys(rateFields).map(k=>[k,+data[k]]))},'Estimates recalculated.');
  if(form.id==='trial') {
    const trial=await request('trials',{task:data.task,manual:+data.manual,assisted:+data.assisted,correct:+data.correct,judged:+data.judged});
    state.trials.unshift(trial);dialog.close();draw();toast('Measurement saved.');
  }
  if(form.id==='ask'){
    const result=await request('ask',data);
    lastSearch={...result,question:data.question};
    if($('#answers'))$('#answers').innerHTML=answers(lastSearch);
  }
  if(form.id==='import') {
    draftSource=data;
    const result=await request('extract',{text:data.text});
    if(dialog.open&&form.isConnected)modal('Review extracted fields',reviewForm(data,result));
  }
  if(form.id==='review'){
    await request('sections',{...reviewValues(data),...draftSource});
    draftSource=null;lastSearch=null;
    if(location.hash.startsWith('#source-'))history.replaceState(null,'','#evidence');
    await apply(p,'Reviewed section added.',true);
  }
}
document.addEventListener('submit',async e=>{
  e.preventDefault();
  if(busy)return;
  const form=e.target,btn=form.querySelector('button[type="submit"],button:not([type])');
  const old=btn?.innerHTML;form.querySelector('.form-error')?.replaceChildren();
  if(btn){btn.disabled=true;btn.textContent='Working…';}
  busy=true;
  try {await submit(form);}catch(err){errorMsg(err,form);}
  finally{busy=false;if(btn){btn.disabled=false;btn.innerHTML=old;}}
});
document.addEventListener('click',async e=>{
  const b=e.target.closest('[data-do]');
  if(!b||(!state))return;
  if(busy){if(b.dataset.do==='close')dialog.close();else toast('Please wait for the current update.');return;}
  busy=true;
  try{await action(b.dataset.do);}catch(err){errorMsg(err);}finally{busy=false;}
});
document.addEventListener('input',e=>{
  const f=e.target.form;
  if(f?.id==='brief'||f?.id==='rates'){
    dirty=true;f.querySelector('.form-error').innerHTML='Changes pending. Apply to update the results. <button class="textbtn" type="button" data-do="discard">Restore current inputs</button>';
  }
});
document.addEventListener('change',async e=>{
  const el=e.target;
  const file=el.files?.[0];
  try{
    if(el.id==='filter'){filter=el.value;updateList();}
    if(el.id==='reorder'||el.name==='omit') {
      if(busy){el.checked=!el.checked;return;}
      busy=true;
      try{
        const omit=Array.from(document.querySelectorAll('[name=omit]:checked'),b=>b.value);
        await apply({...analysis.plan,reorder:$('#reorder').checked,omit});
      }catch(err){el.checked=!el.checked;throw err;}
      finally{busy=false;}
    }
    if(!file) return;
    if(el.id==='sourcefile'){
      const f=el.form;
      if(file.size>6*1024*1024)throw Error('Select a file under 6 MB.');
      const pdf=file.name.toLowerCase().endsWith('.pdf');
      f.elements.label.value=file.name;
      f.elements.text.value='';
      const btn=f.querySelector('[type=submit]');
      btn.disabled=true;el.disabled=true;
      try{
        f.querySelector('.form-error').textContent='Reading file…';
        const src=pdf?(await request('pdf',file)).text:await file.text();
        if(src.length>50000)throw Error('Supply up to 50,000 characters.');
        f.elements.text.value=src;f.querySelector('.form-error').replaceChildren();
      }finally{btn.disabled=false;el.disabled=false;}
    }else{
      if(file.size>350000)throw Error('Use a smaller file.');
      if(el.id==='csvfile')el.form.elements.csv.value=await file.text();
      if(el.id==='planfile')await apply(JSON.parse(await file.text()),'Imported campaign.');
    }
  }catch(err){errorMsg(err,el.form);}
});
window.addEventListener('hashchange',()=>{
  if(!analysis)return;
  if(!acceptDiscard()){history.replaceState(null,'','#'+page);return;}
  dialog.close();
  if(location.hash.startsWith('#source-')&&page==='evidence')return;
  draw();window.scrollTo(0,0);
});
dialog.addEventListener('click',e=>{
  const r=dialog.getBoundingClientRect();
  if(e.target===dialog&&(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom))dialog.close();
});
async function start() {
  try{
    state=await request('state');analysis=await request('analyse',state.sample); draw();
  }catch(err){$('#content').innerHTML=`<section class="card pad"><h1>Could not open the workspace</h1><p>${esc(err.message)}</p><p>Run the local server or use the standalone HTML file.</p></section>`;}
}
start();
