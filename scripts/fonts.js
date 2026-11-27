// Bundles fonts inside the app so it works fully offline. Never fails the build.
const fs=require('fs'),path=require('path');
try{
const specs={'amiri':['400','700','400-italic'],'cairo':['400','600','700'],'tajawal':['400','500','700'],'noto-naskh-arabic':['400','600'],'markazi-text':['400','600','700'],'lora':['400','700','400-italic'],'merriweather':['400','700','400-italic'],'inter':['400','600']};
const out='www/fonts';fs.mkdirSync(out,{recursive:true});let css='',n=0;
for(const [pkg,ws] of Object.entries(specs)){
 const src=path.join('node_modules','@fontsource',pkg);if(!fs.existsSync(src)){console.log('missing',pkg);continue}
 const dst=path.join(out,pkg);fs.mkdirSync(path.join(dst,'files'),{recursive:true});
 for(const w of ws){const f=path.join(src,w+'.css');if(!fs.existsSync(f)){console.log('no css',pkg,w);continue}
  fs.copyFileSync(f,path.join(dst,w+'.css'));css+=`@import url('${pkg}/${w}.css');\n`;n++}
 for(const f of fs.readdirSync(path.join(src,'files'))){if(/\.woff2$/.test(f)&&/-(arabic|latin|latin-ext)-/.test(f))fs.copyFileSync(path.join(src,'files',f),path.join(dst,'files',f))}}
if(n){fs.writeFileSync(path.join(out,'fonts.css'),css);
 let h=fs.readFileSync('www/index.html','utf8');h=h.replace(/<link href="https:\/\/fonts\.googleapis\.com[^>]*>/,'<link rel="stylesheet" href="fonts/fonts.css">');
 fs.writeFileSync('www/index.html',h);console.log('fonts bundled:',n)}else console.log('fonts not bundled; Google Fonts link kept')
}catch(e){console.log('fonts step skipped:',e.message)}
