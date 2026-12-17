import {cleanText, finite, requireInput} from './engine.mjs';

export const pickFields=['width','height','min','max','balance','piv','ground','groundMax'];
export function parseNote(source) {
  requireInput(typeof source==='string' && source.trim().length>0 && source.length<=50000,'Use 1–50,000 characters of source text.');
  const text=source.replace(/\r/g,'').replace(/[ \t]+/g,' ');
  const dims=text.match(/(?:section|dimensions|size)[ :\s]*(\d+(?:\.\d+)?)\s*m?\s*[x×]\s*(\d+(?:\.\d+)?)\s*m\b/i);
  const speeds=text.match(/(\d+(?:\.\d+)?)\s*(?:m\/s)?\s*(?:to|[-–—])\s*(\d+(?:\.\d+)?)\s*m\/s\b/i);
  const max=text.match(/(?:max(?:imum)?\s*(?:air|flow|wind)?\s*speed)\D{0,10}(\d+(?:\.\d+)?)\s*m\/s/i);
  const axes=text.match(/(\d+)[\s-]*(?:axes|axis|components?)/i);
  const yn=m=>m?m[1].toLowerCase()==='yes':null;
  return {
    width:dims?+dims[1]:null,height:dims?+dims[2]:null,
    min:speeds?+speeds[1]:null,max:speeds?+speeds[2]:max?+max[1]:null,
    balance:axes?+axes[1]:null,piv:yn(text.match(/\bPIV:\s*(yes|no)\b/i)),
    ground:yn(text.match(/moving ground:\s*(yes|no)\b/i)),groundMax:null
  };
}

export function verifiedSection(input) {
  requireInput(input?.verified===true,'Review all fields against the original source before adding a section.');
  const name=cleanText(input.name,70,'a section name'), operator=cleanText(input.operator,80,'an operator');
  const label=cleanText(input.label,120,'a source or filename');
  requireInput(input.url==null||typeof input.url==='string','Supply a source URL as plain text.');
  const url=input.url?.trim()||'';
  requireInput(typeof url==='string' && url.length<=600 && (!url || (/^https:\/\//i.test(url) && URL.canParse(url) && !new URL(url).username)),'Use an HTTPS source link or leave it blank.');
  parseNote(input.text);
  const s={name,operator,userAdded:true,sources:[{label,url,text:input.text.trim()}]};
  for(const key of pickFields) {
    const v=input[key]??null;
    if(key==='piv'||key==='ground') requireInput(v==null||typeof v==='boolean','Choose yes, no or unknown.');
    else if(key==='balance') requireInput([null,0,1,2,3,4,5,6].includes(v),'Invalid balance capacity.');
    else if(v!==null||['width','height','max'].includes(key)) finite(v,key==='min'?0:0.001,500,key);
    s[key]=v;
  }
  requireInput(s.min==null||s.min<=s.max,'The minimum cannot exceed the maximum speed.');
  requireInput(s.groundMax==null||s.ground===true,'Belt speed requires a moving ground.');
  return s;
}

const stopWords=new Set('and the can for this which that have with has any does are list tell me about section sections wind tunnel tunnels available provide there'.split(' '));
function terms(str) {
  return (str.toLowerCase().replace(/particle image velocimetry/g,'piv').replace(/moving (ground|belt)/g,'rolling road')
    .replace(/velocity|airspeed|speeds/g,'speed').replace(/balances/g,'balance').replace(/six/g,'6').replace(/three/g,'3')
    .match(/[a-z]+|\d+(?:\.\d+)?/g)||[]).filter(w=>!stopWords.has(w));
}
export function passages(sections) {
  const result=[];
  for (const s of sections) {
    for (const [i,source] of s.sources.entries()) {
      const blocks=source.text.split(/(?=\[Page \d+\])/);
      let n=0;
      for(const block of blocks) {
        const page=block.match(/^\[Page (\d+)\]/)?.[1];
        for(let at=0;at<block.length;at+=620) {
          const text=block.slice(at,at+720).trim();
          if(text) result.push({id:s.id+'-'+(i+1)+'-'+(++n),name:s.name,operator:s.operator,
            text,url:source.url,label:source.label+(page?' · p. '+page:'')});
        }
      }
    }
  }
  return result;
}
// BM25 over first-party source notes and reviewed user text. No embeddings or network.
export function retrieve(query,sections,k=5) {
  const keys=[...new Set(terms(cleanText(query,400,'a question')))];
  if (!keys.length) return [];
  const docs=passages(sections).map(hit=>{
    const words=terms([hit.name,hit.operator,hit.text].join(' ')),freq=new Map();
    for (const word of words) freq.set(word,(freq.get(word)||0)+1);
    return {hit,freq,len:words.length};
  });
  const N=docs.length,avg=docs.reduce((a,b)=>a+b.len,0)/N||1;
  const idf=keys.map(key=>{
    const frequency=docs.filter(d=>d.freq.has(key)).length;
    return Math.log(1+(N-frequency+0.5)/(frequency+0.5));
  });
  return docs.map(({hit,len,freq})=>{
    const score=keys.reduce((sum,key,i)=>{
      const f=freq.get(key)||0;
      return sum+idf[i]*f*2.2/(f+1.2*(0.25+0.75*len/avg));
    },0);
    return {...hit,score};
  }).filter(d=>d.score>0).sort((a,b)=>b.score-a.score).slice(0,k);
}

export function checkTrial(t) {
  requireInput(t && typeof t==='object','Provide one paired benchmark.');
  const task=cleanText(t.task,80,'a task label');
  const manual=finite(t.manual,0.01,100000,'Manual minutes'), assisted=finite(t.assisted,0,100000,'Assisted minutes');
  const judged=finite(t.judged,1,100000,'Decisions checked',true), correct=finite(t.correct,0,judged,'Correct decisions',true);
  return {task,manual,assisted,correct,judged};
}
export function totalTrials(trials) {
  const t={manual:0,assisted:0,correct:0,judged:0};
  for(const row of trials) for(const k of Object.keys(t)) t[k]+=row[k];
  return {...t,percentage:t.manual?100*(t.manual-t.assisted)/t.manual:null,accuracy:t.judged?100*t.correct/t.judged:null};
}
