// Shared by the HTTP service and the offline build. Durations are integer minutes.
export class InputError extends Error {}
export function requireInput(ok, message) {
  if (!ok) throw new InputError(message);
}
export function finite(value, lo, hi, field, integer = false) {
  requireInput(Number.isFinite(value) && value >= lo && value <= hi && (!integer || Number.isInteger(value)),
    `${field} must be ${integer ? 'a whole number ' : ''}between ${lo} and ${hi}.`);
  return value;
}
export function cleanText(x, max, field) {
  requireInput(typeof x === 'string' && x.trim().length && x.length <= max && !/[\u0000-\u001F\u007F]/.test(x),
    `Enter ${field} (up to ${max} characters).`);
  return x.trim();
}
export const csvHeader = 'id,configuration,speed_mps,angle_deg,role,block';
export function readRuns(csv) {
  requireInput(typeof csv === 'string' && csv.length < 65536, 'Provide a CSV under 64 KB.');
  const lines = csv.trim().split(/\r?\n/);
  requireInput(lines.shift()?.trim() === csvHeader, 'Use this CSV header: ' + csvHeader);
  requireInput(lines.length >= 1 && lines.length <= 250, 'Use between 1 and 250 runs.');
  const ids = new Set();
  return lines.map((line, ix) => {
    const fields = line.split(',').map(x => x.trim());
    const prefix = `Line ${ix+2}`;
    requireInput(fields.length === 6, prefix + ' needs six fields. Use simple names without commas or quotes.');
    const [id, config, speed, angle, role, block] = fields;
    for (const token of [id, config, block]) {
      requireInput(/^[A-Za-z0-9][A-Za-z0-9 _.-]{0,31}$/.test(token),
        prefix+' needs an ID, configuration and block starting with a letter or digit.');
    }
    requireInput(!ids.has(id), prefix + ' repeats a run ID.');
    ids.add(id);
    requireInput(['run','repeat','control'].includes(role), prefix + ' role must be run, repeat or control.');
    requireInput(/^\d+(\.\d+)?$/.test(speed) && /^-?\d+(\.\d+)?$/.test(angle), prefix+' needs numeric speed and angle.');
    return {id, config, speed: finite(+speed,0.01,200,prefix+' speed'),
      angle: finite(+angle,-180,180,prefix+' angle'), role, block};
  });
}
export function writeRuns(rows) {
  return csvHeader+'\n'+rows.map(r=>[r.id,r.config,r.speed,r.angle,r.role,r.block].join(',')).join('\n')+'\n';
}
export const rateFields = {
  setup:'Initial setup', sample:'Measurement per run', config:'Configuration change',
  speed:'Speed change', angle:'Angle change', tunnel:'Tunnel rate', engineer:'Engineer rate',
  manual:'Manual review', assisted:'Assisted review'
};
export function validatePlan(p) {
  requireInput(p && typeof p === 'object' && p.rates, 'Provide a campaign and time assumptions.');
  const name = cleanText(p.name, 72, 'a campaign name');
  finite(p.width,0.001,50,'Overall width');
  finite(p.height,0.001,50,'Overall height');
  finite(p.area,0.000001,2500,'Projected area');
  requireInput(p.area <= p.width*p.height+1e-10, 'Projected area cannot exceed width × height.');
  finite(p.limit,0.01,100,'Blockage limit');
  requireInput([0,3,6].includes(p.balance),'Choose no balance, 3 or 6 components.');
  requireInput([p.piv,p.ground,p.reorder].every(x=>typeof x==='boolean'),'Options must be true or false.');
  const rates={};
  for (const [key,label] of Object.entries(rateFields)) {
    rates[key] = finite(p.rates[key],key==='sample'?1:0,100000,label,true);
  }
  requireInput(Array.isArray(p.omit) && p.omit.length<=250 && new Set(p.omit).size===p.omit.length,
    'Provide unique approved omissions.');
  const {width,height,area,limit,balance,piv,ground,reorder,omit,csv}=p;
  return {name,width,height,area,limit,balance,piv,ground,reorder,omit,csv,rates};
}

// Protected records and every change of block are barriers, even if a later block
// reuses the same name. Duplicate suggestions are local to one free segment.
function segments(rows) {
  const result=[];
  for (const row of rows) {
    const prev=result.at(-1);
    if (row.role!=='run'||!prev||prev[0].role!=='run'||prev[0].block!==row.block) result.push([row]);
    else prev.push(row);
  }
  return result;
}
export function duplicates(rows) {
  const result=[];
  for (const group of segments(rows)) {
    const seen=new Map();
    for (const r of group) {
      const key=JSON.stringify([r.config,r.speed,r.angle]);
      if (seen.has(key)) result.push({id:r.id,first:seen.get(key)});
      else seen.set(key,r.id);
    }
  }
  return result;
}
function transition(a,b,r) {
  if (!a||!b) return 0;
  return (a.config!==b.config?r.config:0)+(a.speed!==b.speed?r.speed:0)+(a.angle!==b.angle?r.angle:0);
}
function pathCost(xs, before, after, r) {
  let total=0, last=before;
  for(const row of xs) { total+=transition(last,row,r); last=row; }
  return total+transition(last,after,r);
}

// Exact minimum path with a fixed predecessor and successor. A state is a
// visited subset and its last run. Reconstruct via predecessor indices.
function shortest(group, before, after, rates) {
  const n=group.length, all=(1<<n)-1;
  const costs=new Float64Array((all+1)*n).fill(Infinity);
  const parent=new Int16Array(costs.length).fill(-1);
  const edges=group.map(a=>group.map(b=>transition(a,b,rates)));
  for(let i=0;i<n;i++) costs[(1<<i)*n+i]=transition(before,group[i],rates);
  for(let mask=1;mask<all;mask++) {
    for(let i=0;i<n;i++) {
      if (!(mask&(1<<i))) continue;
      for(let j=0;j<n;j++) {
        if (mask&(1<<j)) continue;
        const k=(mask|(1<<j))*n+j, trial=costs[mask*n+i]+edges[i][j];
        if(trial<costs[k]) { costs[k]=trial; parent[k]=i; }
      }
    }
  }
  let end=0, best=Infinity;
  for(let i=0;i<n;i++) {
    const v=costs[all*n+i]+transition(group[i],after,rates);
    if(v<best) { best=v; end=i; }
  }
  let mask=all;
  const path=[];
  while(mask) {
    path.push(group[end]);
    const prev=parent[mask*n+end];
    mask^=1<<end;
    end=prev;
  }
  return path.reverse();
}
function improve(group,before,after,rates) {
  if(group.length<2) return group;
  const score=xs=>pathCost(xs,before,after,rates);
  let best=group;
  const consider=xs=>{ if(score(xs)<score(best)) best=xs; };
  if(group.length<=12) consider(shortest(group,before,after,rates));
  else {
    for(const keys of ['csa','cas','sca','sac','asc','acs']) {
      const fields={c:'config',s:'speed',a:'angle'};
      const candidate=[...group].sort((x,y)=>{
        for(const key of keys) {
          const k=fields[key];
          if (x[k]!==y[k]) return x[k]<y[k]?-1:1;
        }
        return 0;
      });
      consider(candidate);
      consider([...candidate].reverse());
    }
  }
  return best;
}
function arrange(rows,rates) {
  const groups=segments(rows);
  // Optimise one segment at a time, counting both boundaries each time.
  // Each accepted change reduces total cost, even for adjacent free blocks.
  for(let i=0;i<groups.length;i++) {
    groups[i]=improve(groups[i],groups[i-1]?.at(-1),groups[i+1]?.[0],rates);
  }
  return groups.flat();
}
function duration(rows,rates) {
  const counts={setup:1,sample:rows.length,config:0,speed:0,angle:0};
  let elapsed=rates.setup;
  const steps=rows.map((r,i)=>{
    const prev=rows[i-1];
    const changes=['config','speed','angle'].filter(k=>prev && prev[k]!==r[k]);
    for(const k of changes) counts[k]++;
    const change=transition(prev,r,rates);
    const start=elapsed;
    elapsed+=change+rates.sample;
    return {...r,changes,change,start,end:elapsed};
  });
  const parts=Object.fromEntries(Object.keys(counts).map(k=>[k,counts[k]*rates[k]]));
  return {counts,parts,minutes:elapsed,steps};
}

export function screen(section,p,minSpeed,maxSpeed) {
  const s=section, checks=[];
  const add=(label,detail,ok)=>checks.push({label,detail,state:ok==null?'review':ok?'match':'outside'});
  add('Envelope',`${p.width} × ${p.height} m in ${s.width} × ${s.height} m`,p.width<s.width && p.height<s.height);
  const blockage=100*p.area/(s.width*s.height);
  add('Blockage',`${+blockage.toFixed(4)}% against a ${p.limit}% planning limit`,blockage<=p.limit+1e-10);
  add('Lowest speed',s.min==null?`Confirm the lower limit for ${minSpeed} m/s`:`${minSpeed} m/s requested, minimum ${s.min} m/s`,
    s.min==null?null:minSpeed>=s.min);
  const conflict=s.agreedMax!=null && maxSpeed>s.agreedMax && maxSpeed<=s.max;
  add('Highest speed',conflict?`Sources differ at ${s.agreedMax}–${s.max} m/s. Confirm ${maxSpeed} m/s`:
    `${maxSpeed} m/s requested, maximum ${s.max} m/s`,conflict?null:maxSpeed<=s.max);
  if(p.balance) add('Balance',s.balance==null?'Component count unconfirmed':`${s.balance} components listed, ${p.balance} requested`,
    s.balance==null?null:s.balance>=p.balance);
  if(p.piv) add('PIV',s.piv==null?'Confirm optical access and equipment':s.piv?'PIV listed':'Unavailable',s.piv);
  if(p.ground) {
    const ok=s.ground===false?false:s.ground!==true||s.groundMax==null?null:maxSpeed<=s.groundMax;
    add('Moving ground',s.ground===false?'No rolling road':s.groundMax==null?'Confirm belt and speed range':
      `Speed matching up to ${s.groundMax} m/s`,ok);
  }
  const fails=checks.filter(x=>x.state==='outside').length, unknowns=checks.filter(x=>x.state==='review').length;
  return {...s,blockage,checks,fails,unknowns,status:fails?'outside':unknowns?'review':'match'};
}

export function analyse(input,sections) {
  const p=validatePlan(input), rows=readRuns(p.csv), r=p.rates;
  const dupes=duplicates(rows);
  requireInput(p.omit.every(id=>dupes.some(d=>d.id===id)), 'Only flagged duplicates can be omitted. Check the matrix.');
  const retained=rows.filter(row=>!p.omit.includes(row.id));
  const order=p.reorder?arrange(retained,r):retained;
  const baseline=duration(rows,r), kept=duration(retained,r), proposed=duration(order,r);
  const speeds=rows.map(row=>row.speed), min=Math.min(...speeds), max=Math.max(...speeds);
  const sectionsRanked=sections.map(s=>screen(s,p,min,max)).sort((a,b)=>
    a.fails-b.fails || a.unknowns-b.unknowns || a.blockage-b.blockage || a.id.localeCompare(b.id));
  const tunnel=baseline.minutes-proposed.minutes, engineering=r.manual-r.assisted;
  const saving={tunnel,engineering,sequence:kept.minutes-proposed.minutes,omissions:baseline.minutes-kept.minutes,
    tunnelGBP:tunnel*r.tunnel/60,engineeringGBP:engineering*r.engineer/60,
    totalGBP:(tunnel*r.tunnel+engineering*r.engineer)/60};
  return {plan:p,baseline,proposed,saving,dupes,min,max,ranked:sectionsRanked,
    large:segments(retained).some(g=>g.length>12),blockCount:segments(retained).filter(g=>g[0].role==='run').length};
}
