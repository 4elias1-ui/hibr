/* اختبار ترحيل تخزين المكتبة (v17). للمطوّر فقط ولا يدخل في البناء.
   التشغيل:  OLD_WWW=/path/to/v16/www NODE_PATH=<مجلد playwright> node scripts/test-storage.js
   يحتاج playwright ومتصفح chromium. OLD_WWW اختياري (اختبارات الترقية من v16). */
const http=require('http'),fs=require('fs'),path=require('path');
const {chromium}=require('playwright');
const NEW=path.join(__dirname,'..','www'),OLD=process.env.OLD_WWW||'';
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript','.json':'application/json','.png':'image/png','.svg':'image/svg+xml','.webmanifest':'application/json'};
const srv=http.createServer((q,r)=>{let u=decodeURIComponent(q.url.split('?')[0]);const root=u.startsWith('/old/')?OLD:NEW;u=u.replace(/^\/(old|new)\//,'/');let f=path.join(root,u==='/'?'/index.html':u);if(!f.startsWith(root)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){r.writeHead(404);return r.end()}r.writeHead(200,{'content-type':mime[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(r)});
let pass=0,fail=0;const T=(n,c,x)=>{if(c){pass++;console.log('  ✓',n)}else{fail++;console.log('  ✗',n,x===undefined?'':JSON.stringify(x))}};
async function open(ctx,ver,init){const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(String(e)));if(init)await p.addInitScript(init);
 await p.goto(`http://localhost:${srv.address().port}/${ver}/index.html`);await p.waitForFunction(()=>window.__ready===true,null,{timeout:20000});await p.waitForTimeout(400);p.errs=errs;return p}
const state=p=>p.evaluate(()=>({mode:LIB.mode,idb:LIB.idb,libm:JSON.parse(localStorage.getItem('w:libm')||'null'),legacy:['w:nov','w:fol','w:chg','w:chr','w:geo','w:tl','w:rl','w:mp'].filter(k=>localStorage.getItem(k)!==null),nov:nov.map(x=>x.id),mps:mps.length,chr:chr.length}));
const rec=p=>p.evaluate(async()=>{const r=await getM('lib_v1');return r?{nov:r.nov.map(x=>x.id),mp:r.mp.length,chr:r.chr.length}:null});
(async()=>{await new Promise(r=>srv.listen(0,r));const b=await chromium.launch();
 console.log('1) تثبيت جديد على v17');
 {const c=await b.newContext();let p=await open(c,'new');let s=await state(p);T('يجهز بلا أخطاء',p.errs.length===0,p.errs);T('وضع dual بعد أول إقلاع',s.mode==='dual'&&s.libm==='dual',s);T('السجل موجود في IDB',!!(await rec(p)));
  await p.evaluate(()=>{nov.push({id:'N2',name:'رواية',t:1});chr.push({id:'C1',nv:'N2',name:'س',t:1});saveLib()});await p.waitForTimeout(300);await p.close();
  p=await open(c,'new');s=await state(p);T('الإقلاع الثاني: ترقية إلى idb وحذف المفاتيح القديمة',s.mode==='idb'&&s.libm==='idb'&&s.legacy.length===0,s);T('البيانات سليمة بعد الترقية',s.nov.includes('N2')&&s.chr===1,s);
  await p.close();p=await open(c,'new');s=await state(p);T('الإقلاع الثالث ثابت',s.mode==='idb'&&s.nov.includes('N2'),s);
  console.log('   خرائط ضخمة (8 ميغا) لا تؤثر على بقية التخزين');
  const big=await p.evaluate(()=>{mps.push({id:'M1',nv:'N2',name:'كبيرة',blob:'x'.repeat(8e6),t:1});saveLib();return true});await p.waitForTimeout(800);
  const cfgOk=await p.evaluate(()=>{cfg.name='اختبار';return st.set('w:cfg',cfg)});T('الكتابة في localStorage ما زالت تنجح',cfgOk===true);await p.close();
  p=await open(c,'new');s=await state(p);T('الخريطة الكبيرة محفوظة بعد إعادة التشغيل',s.mps===1&&s.mode==='idb',s);await p.close();await c.close()}
 if(OLD){console.log('2) ترقية من v16 (بيانات قديمة)');
  {const c=await b.newContext();let p=await open(c,'old');await p.evaluate(()=>{nov.push({id:'O1',name:'قديمة',t:1});chr.push({id:'CH1',nv:'O1',name:'ش',t:1});mps.push({id:'MP1',nv:'O1',name:'خ',t:1});saveLib()});await p.close();
   p=await open(c,'new');let s=await state(p);T('v17 يقرأ بيانات v16',s.nov.includes('O1')&&s.chr===1&&s.mps===1,s);T('أول إقلاع: dual والمفاتيح القديمة باقية',s.mode==='dual'&&s.legacy.length===8,s);await p.close();
   p=await open(c,'old');s=await p.evaluate(()=>({nov:nov.map(x=>x.id)}));T('الرجوع إلى v16 ما زال يرى بياناته قبل الترقية النهائية',s.nov.includes('O1'),s);await p.close();
   p=await open(c,'new');s=await state(p);T('v17 مرة ثانية: ترقية نهائية دون فقد',s.mode==='idb'&&s.nov.includes('O1')&&s.mps===1,s);await p.close();await c.close()}
  console.log('3) النسخة القديمة أحدث من سجل IDB (فشل كتابة سابق)');
  {const c=await b.newContext();let p=await open(c,'new');await p.close();
   p=await open(c,'new');await p.evaluate(()=>{localStorage.setItem('w:libm','"dual"')});await p.close();
   p=await open(c,'new');await p.evaluate(()=>{localStorage.setItem('w:libm','"dual"');localStorage.setItem('w:nov',JSON.stringify([{id:'NEWER',name:'x',t:1}]));localStorage.setItem('w:libt',String(Date.now()+1e7))});await p.close();
   p=await open(c,'new');const s=await state(p);T('تُعتمد النسخة الأحدث ولا تُفقد',s.nov.includes('NEWER'),s);await p.waitForTimeout(300);const r=await rec(p);T('وتُكتب إلى IDB',!!r&&r.nov.includes('NEWER'),r);await p.close();await c.close()}}
 console.log('4) فشل كتابة IDB');
 {const c=await b.newContext();const failPut=()=>{const o=IDBObjectStore.prototype.put;IDBObjectStore.prototype.put=function(v,k){if(k==='lib_v1'&&window.__failLib)throw new Error('quota');return o.apply(this,arguments)}};
  let p=await open(c,'new',failPut);await p.evaluate(()=>{window.__failLib=true;nov.push({id:'F1',name:'ف',t:1});saveLib()});await p.waitForTimeout(400);
  let s=await p.evaluate(()=>({mode:LIB.mode,legacy:!!localStorage.getItem('w:nov')&&localStorage.getItem('w:nov').includes('F1'),warned:LIB.warned}));T('الكتابة القديمة تحفظ البيانات وتظهر تحذيراً',s.legacy&&s.warned,s);await p.close();
  p=await open(c,'new');s=await state(p);T('الإقلاع التالي يستعيد البيانات ولا يفقدها',s.nov.includes('F1'),s);await p.close();await c.close()}
 await b.close();srv.close();console.log(`\nالنتيجة: ${pass} نجح، ${fail} فشل`);process.exit(fail?1:0)})().catch(e=>{console.error(e);process.exit(2)});
