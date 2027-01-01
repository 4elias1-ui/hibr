#!/usr/bin/env node
/* فحص ذاتي سريع قبل كل رفع:  node scripts/check.js   (بلا أي اعتماديات)
   أخطاء (تُفشل الفحص): صياغة JS، JSON غير صالح، تباين رقم الإصدار، نسخة workflow غير مطابقة.
   تحذيرات (للمراجعة): دوال مكررة، معرّفات DOM غير موجودة في أي مكان من الملف. */
const fs=require('fs'),path=require('path'),vm=require('vm');
const R=p=>path.join(__dirname,'..',p);let errors=0,warns=0;
const ok=m=>console.log('  ✓',m),bad=m=>{errors++;console.log('  ✗',m)},warn=m=>{warns++;console.log('  !',m)};
const html=fs.readFileSync(R('www/index.html'),'utf8');
const SC=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m=>m[1]);const js=SC[SC.length-1];
console.log('الصياغة والبنية');
SC.forEach((s,i)=>{try{new vm.Script(s,{filename:'index.html#script'+(i+1)});ok('صياغة السكربت '+(i+1)+' من '+SC.length+' سليمة ('+Math.round(s.length/1024)+' KB)')}catch(e){bad('خطأ صياغة في السكربت '+(i+1)+': '+e.message)}});
const names={};for(const m of js.matchAll(/(?:async\s+)?function\s+([A-Za-z_$][\w$]*)\s*\(/g))names[m[1]]=(names[m[1]]||0)+1;
const dups=Object.keys(names).filter(k=>names[k]>1);
const KNOWN=['loop','arm'];const newDups=dups.filter(k=>!KNOWN.includes(k));
newDups.length?warn('دوال مكررة جديدة: '+newDups.join(', ')):ok('لا دوال مكررة جديدة (المعروفة سابقاً: '+KNOWN.join(', ')+')');
const ids=new Set([...html.matchAll(/\bid=\\?["']([\w-]+)\\?["']/g)].map(m=>m[1]));
const refs=new Set([...js.matchAll(/\$\('#([\w-]+)'\)/g)].map(m=>m[1]).concat([...js.matchAll(/getElementById\('([\w-]+)'\)/g)].map(m=>m[1])));
const miss=[...refs].filter(i=>!ids.has(i));miss.length?warn('معرّفات مُشار إليها وغير موجودة: '+miss.join(', ')):ok('كل معرّفات DOM المُشار إليها موجودة ('+refs.size+')');
try{for(const f of fs.readdirSync(R('www/js')).filter(x=>x.endsWith('.js'))){const s=fs.readFileSync(R('www/js/'+f),'utf8');try{new vm.Script(s,{filename:f});ok('صياغة js/'+f+' سليمة ('+Math.round(s.length/1024)+' KB)')}catch(e){bad('خطأ صياغة في js/'+f+': '+e.message)}if(!html.includes('src="js/'+f+'"'))bad('js/'+f+' غير مُحمَّل في index.html');}}catch(e){}
console.log('الإصدار');
const appv=+(/APPV=(\d+)/.exec(js)||[])[1];const ar=s=>+s.replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d));
const news=/const NEWS=\[\['الإصدار ([٠-٩\d]+)'/.exec(js);
appv&&news&&ar(news[1])===appv?ok('APPV = '+appv+' ويطابق أول مدخل في «ما الجديد»'):bad('APPV لا يطابق أول مدخل في NEWS ('+appv+' / '+(news&&news[1])+')');
const sw=fs.readFileSync(R('www/sw.js'),'utf8');/const C='hibr-v\d+'/.test(sw)?ok('اسم كاش sw.js: '+/const C='(hibr-v\d+)'/.exec(sw)[1]+' (ارفعه مع كل إصدار)'):bad('اسم الكاش غير موجود في sw.js');
console.log('الإعدادات');
for(const f of ['package.json','capacitor.config.json','www/manifest.webmanifest']){try{JSON.parse(fs.readFileSync(R(f),'utf8'));ok(f+' صالح')}catch(e){bad(f+': '+e.message)}}
try{const y=fs.readFileSync(R('.github/workflows/build-apk.yml'),'utf8'),t=fs.readFileSync(R('build-apk.yml.txt'),'utf8');y===t?ok('workflow مطابق لـ build-apk.yml.txt'):bad('build-apk.yml.txt لا يطابق .github/workflows/build-apk.yml')}catch(e){warn('تعذّرت مقارنة workflow: '+e.message)}
console.log('\n'+(errors?'فشل: ':'نجح: ')+errors+' أخطاء، '+warns+' تحذيرات');process.exit(errors?1:0);
