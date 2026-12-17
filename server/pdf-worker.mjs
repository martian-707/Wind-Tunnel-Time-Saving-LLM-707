import {parentPort,workerData} from 'node:worker_threads';
import {createRequire} from 'node:module';

const require=createRequire(import.meta.url);
try {
  const pdfjs = require('pdfjs-dist/legacy/build/pdf.mjs');
  const doc = await pdfjs.getDocument({data:new Uint8Array(workerData),isEvalSupported:false,
    useSystemFonts:false,disableFontFace:true,stopAtErrors:true,verbosity:0}).promise;
  if(doc.numPages>40) throw Error('long');
  let text='';
  for (let i=1;i<=doc.numPages;i++) {
    const page=await doc.getPage(i);
    const items=(await page.getTextContent()).items;
    const block=items.map(t=>(t.str||'')+(t.hasEOL?'\n':' ')).join('').trim();
    if(block) text+='[Page '+i+']\n'+block+'\n\n';
    if(text.length>50000) throw Error('long');
    page.cleanup();
  }
  await doc.destroy();
  parentPort.postMessage(text?{text:text.trim()}:{error:'No embedded text. Use OCR first or paste a checked excerpt.'});
} catch(err) {
  parentPort.postMessage({error:err.message==='long'?'Provide up to 40 pages and 50,000 characters.':'Cannot read this PDF. Paste the text of an unencrypted document.'});
}
