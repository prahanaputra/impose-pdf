const fs=require('fs'),R=f=>fs.readFileSync(f,'utf8').replace(/<\/script/gi,'<\\/script').replace(/\/\/# sourceMappingURL.*/g,'');
let h=fs.readFileSync('src/app.html','utf8');
const m='node_modules/';
for(const [k,f] of [['PDFLIB',m+'pdf-lib/dist/pdf-lib.min.js'],['PDFJS',m+'pdfjs-dist/legacy/build/pdf.min.js'],['WORKER',m+'pdfjs-dist/legacy/build/pdf.worker.min.js'],['APP','src/app.js']]){
 const t=R(f); if(t.includes('<!--'))console.log('warn <!--',k); h=h.replace('/*'+k+'*/',()=>t);}
fs.writeFileSync('impose-pdf.html',h);console.log(h.length);
