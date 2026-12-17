// Zero-install standalone demo. Each input is also served as an ES module.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
process.chdir(fileURLToPath(new URL('../',import.meta.url)));
const read=f=>readFileSync(f,'utf8');
const sections=JSON.parse(read('data/sections.json'));
const sample={...JSON.parse(read('examples/brief.json')),csv:read('examples/campaign.csv')};
const files=['core/engine','core/evidence','web/icons','web/diagram','web/views','web/forms','web/report','web/enquiry','web/offline','web/app'];
const source=files.map(f=>read(f+'.mjs').replace(/^import .*;[ \t]*$/gm,'').replace(/^export /gm,'')).join('\n');
const licences=['DM-Sans-OFL','DM-Mono-OFL','LUCIDE-LICENSE'].map(f=>read('web/assets/'+f+'.txt')).join('\n').replaceAll('*/','* /');
const script='/*\n'+licences+'\n*/\n"use strict";\n'+
  'globalThis.embedded707=offlineAdapter('+JSON.stringify({sections,sample})+');\n'+source;
const css=read('web/style.css').replace(/url\('(assets\/[^']+\.ttf)'\)/g,(_,path)=>
  "url('data:font/ttf;base64,"+readFileSync('web/'+path).toString('base64')+"')");
const html=read('web/index.html').replace('<link rel="stylesheet" href="style.css">',()=>'<style>'+css+'</style>')
  .replace('<script type="module" src="app.mjs"></script>',()=>'<script type="module">'+script.replace(/<\/script/gi,'<\\/script')+'</script>');
mkdirSync('dist',{recursive:true});
writeFileSync('dist/Tunnel-707.html',html);
console.log('Built dist/Tunnel-707.html · '+Buffer.byteLength(html)+' bytes');
