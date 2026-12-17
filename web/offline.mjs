// Embedded only in the no-server HTML. Same scoring, scheduling and search code.
function offlineAdapter(seed) {
  let db={sections:[],plans:[],trials:[]};
  const key='wt707-v1';
  let storage='Browser';
  try{
    const old=localStorage.getItem(key);
    if(old) db=JSON.parse(old);
    localStorage.setItem(key,JSON.stringify(db));
  }catch{storage='Session';}
  const all=()=>[...seed.sections,...db.sections];
  return async (path,value,method)=>{
    const kind=path.split('/')[0];
    if(path==='state')return structuredClone({...db,sections:all(),sample:seed.sample,service:{storage,model:null,pdf:false}});
    if(path==='analyse')return analyse(value,all());
    if(path==='extract')return {mode:'rules',values:parseNote(value.text)};
    if(path==='ask')return {mode:'retrieval',claims:[],hits:retrieve(value.question,all())};
    const copy=structuredClone(db);
    let result;
    if(!['plans','sections','trials'].includes(kind))throw Error('Unknown data type.');
    if(method==='DELETE'){
      db[kind]=db[kind].filter(r=>r.id!==path.split('/')[1]);
      result={removed:true};
    }else{
      if(kind==='sections'&&db.sections.length>=50) throw Error('Remove a custom section before adding another.');
      const data=kind==='plans'?{plan:analyse(value,all()).plan}:kind==='trials'?checkTrial(value):verifiedSection(value);
      result={...data,id:crypto.randomUUID(),created:new Date().toISOString()};
      db[kind].unshift(structuredClone(result));
    }
    try{if(storage==='Browser')localStorage.setItem(key,JSON.stringify(db));}
    catch{db=copy;throw Error('Browser storage is full. Export your plan and remove older copies.');}
    return result;
  };
}
