import {createServer} from 'node:http';
import {DatabaseSync} from 'node:sqlite';
import {Worker} from 'node:worker_threads';
import {createRequire} from 'node:module';
import {randomUUID} from 'node:crypto';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {readFileSync, mkdirSync, readdirSync} from 'node:fs';
import {join,dirname,resolve} from 'node:path';
import {analyse,InputError,requireInput} from './core/engine.mjs';
import {verifiedSection,checkTrial} from './core/evidence.mjs';
import {ask,extract,ollama} from './server/model.mjs';

const here=dirname(fileURLToPath(import.meta.url));
const read=p=>readFileSync(join(here,p),'utf8');
export const seeds=JSON.parse(read('data/sections.json'));
export const sample={...JSON.parse(read('examples/brief.json')),csv:read('examples/campaign.csv')};
const assets=new Map();
for (const dir of ['web','web/assets','core']) {
  for (const f of readdirSync(join(here,dir))) {
    const type={ttf:'font/ttf',html:'text/html',mjs:'text/javascript',css:'text/css',svg:'image/svg+xml',txt:'text/plain'}[f.split('.').at(-1)];
    if(!type) continue;
    const url=dir==='web'?'/'+f:dir==='core'?'/core/'+f:'/assets/'+f;
    assets.set(url,{type,path:join(here,dir,f)});
  }
}
const pdfEnabled=(()=>{try {createRequire(import.meta.url).resolve('pdfjs-dist/legacy/build/pdf.mjs');return true;}catch{return false;}})();
function pdfText(buf) {
  return new Promise((ok,fail)=>{
    const w=new Worker(new URL('./server/pdf-worker.mjs',import.meta.url),{workerData:buf,resourceLimits:{maxOldGenerationSizeMb:180}});
    const job=setTimeout(()=>{w.terminate();fail(new InputError('PDF processing timed out. Paste a shorter excerpt.'));},16000);
    w.once('message',v=>{clearTimeout(job);w.terminate();v.error?fail(new InputError(v.error)):ok(v);});
    w.once('error',()=>{clearTimeout(job);fail(new InputError('Cannot process this document. Paste a text excerpt.'));});
  });
}
async function body(req,pdf=false) {
  const type=req.headers['content-type']?.split(';')[0];
  requireInput(type===(pdf?'application/pdf':'application/json'),'Incorrect content type.');
  const limit=pdf?6*1024*1024:350000;
  const parts=[];
  let size=0;
  for await(const part of req) {
    size+=part.length;
    requireInput(size<=limit,'Request is too large.');
    parts.push(part);
  }
  const data=Buffer.concat(parts);
  if(pdf) {
    requireInput(data.subarray(0,5).toString()==='%PDF-','Check the file type.');
    return data;
  }
  let value;
  try { value=JSON.parse(data.toString()); }catch { throw new InputError('Send valid JSON.'); }
  requireInput(value&&typeof value==='object'&&!Array.isArray(value),'Send a JSON object.');
  return value;
}

export function app({dbPath=join(here,'.var','workspace.sqlite'),model=process.env.OLLAMA_MODEL||'',generate=ollama(model)}={}) {
  if(dbPath!==':memory:') mkdirSync(dirname(dbPath),{recursive:true});
  const db=new DatabaseSync(dbPath);
  db.exec('PRAGMA busy_timeout=3000; CREATE TABLE IF NOT EXISTS records(id TEXT PRIMARY KEY, kind TEXT NOT NULL, created TEXT NOT NULL, payload TEXT NOT NULL)');
  const list=kind=>db.prepare('SELECT * FROM records WHERE kind=? ORDER BY rowid DESC').all(kind)
    .map(row=>({...JSON.parse(row.payload),id:row.id,created:row.created}));
  const sections=()=>[...seeds,...list('sections')];
  const save=(kind,value)=>{
    const id=randomUUID(),created=new Date().toISOString();
    db.prepare('INSERT INTO records VALUES(?,?,?,?)').run(id,kind,created,JSON.stringify(value));
    return {...value,id,created};
  };
  let pdfBusy=false,modelBusy=false;
  const server=createServer(async (req,res)=>{
    const respond=(code,data)=>{
      res.writeHead(code,{'Content-Type':'application/json; charset=utf-8'});
      res.end(JSON.stringify(data));
    };
    try {
      res.setHeader('Content-Security-Policy',"default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'");
      res.setHeader('X-Content-Type-Options','nosniff');
      res.setHeader('Referrer-Policy','no-referrer');
      res.setHeader('Cache-Control','no-store');
      const host=req.headers.host||'',origin=req.headers.origin;
      if(!/^(127\.0\.0\.1|localhost|\[::1\])(:\d+)?$/i.test(host) ||
        (origin && origin!=='http://'+host) || req.headers['sec-fetch-site']==='cross-site')
        return respond(403,{error:'Local requests only.'});
      const path=req.url.split('?')[0],method=req.method;
      if(method==='GET') {
        if(path==='/api/state') return respond(200,{sample,sections:sections(),plans:list('plans'),trials:list('trials'),
          service:{storage:'SQLite',model:model||null,pdf:pdfEnabled}});
        if(path==='/api/health') return respond(200,{ok:true,version:1});
        const file=assets.get(path==='/'?'/index.html':path);
        if(file){res.writeHead(200,{'Content-Type':file.type});res.end(readFileSync(file.path));return;}
      }
      if(method==='POST' && path==='/api/pdf') {
        if(!pdfEnabled) return respond(503,{error:'Install PDF support with npm run setup:pdf or paste the source text.'});
        if(pdfBusy) return respond(429,{error:'Another document is being read.'});
        pdfBusy=true;
        try {return respond(200,await pdfText(await body(req,true)));}finally{pdfBusy=false;}
      }
      if(method==='POST') {
        const val=await body(req);
        if(path==='/api/analyse') return respond(200,analyse(val,sections()));
        if(path==='/api/plans') {
          const {plan}=analyse(val,sections());
          return respond(201,save('plans',{plan}));
        }
        if(path==='/api/trials') return respond(201,save('trials',checkTrial(val)));
        if(path==='/api/sections') {
          requireInput(list('sections').length<50,'Remove a custom section before adding another.');
          return respond(201,save('sections',verifiedSection(val)));
        }
        if(path==='/api/ask'||path==='/api/extract') {
          if(modelBusy) return respond(429,{error:'A model request is already running.'});
          modelBusy=!!generate;
          try {
            return respond(200,await (path==='/api/ask'?ask(val.question,sections(),generate):extract(val.text,generate)));
          }finally{modelBusy=false;}
        }
      }
      const remove=path.match(/^\/api\/(sections|plans|trials)\/([0-9a-f-]{36})$/);
      if(method==='DELETE'&&remove) {
        const info=db.prepare('DELETE FROM records WHERE kind=? AND id=?').run(remove[1],remove[2]);
        if(info.changes) return respond(200,{removed:true});
      }
      respond(404,{error:'Unknown route or item.'});
    } catch(error) {
      if(error instanceof InputError) respond(400,{error:error.message});
      else {console.error('Request failed:',error.name);respond(500,{error:'Local service error. Check the app log.'});}
    }
  });
  server.on('close',()=>db.close());
  return server;
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url) {
  const port=Number(process.env.PORT||7070);
  const server=app({dbPath:process.env.WT_DB||undefined});
  server.on('error',e=>{console.error('Could not start the local server.',e.message);process.exitCode=1;});
  server.listen(port,'127.0.0.1',()=>{
    console.log('Tunnel 707  ·  http://127.0.0.1:'+server.address().port+'  ·  Ctrl+C to stop');
  });
}
