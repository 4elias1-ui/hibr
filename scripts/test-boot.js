/* اختبار شبكة أمان الإقلاع (v21): يحقن أعطالاً متعمّدة في نسخة من index.html ويتأكد أن التطبيق يقلع أو تظهر شاشة الإنقاذ.
   التشغيل:  NODE_PATH=<مجلد playwright> node scripts/test-boot.js */
const http=require('http'),fs=require('fs'),path=require('path');const {chromium}=require('playwright');
const ROOT=path.join(__dirname,'..','www'),SRC=fs.readFileSync(path.join(ROOT,'index.html'),'utf8');
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript','.json':'application/json','.png':'image/png','.svg':'image/svg+xml','.webmanifest':'application/json'};
const once=(s,a,b)=>{if(s.split(a).length!==2)throw new Error('نمط غير فريد: '+a.slice(0,50));return s.replace(a,()=>b)};
const CASES={
 normal:s=>s,
 blockFail:s=>once(s,'<div class="thf" id="thf"></div>',''),                                  // يكسر كتلة v18 فقط
 syntax:s=>{const i=s.lastIndexOf('</script>');return s.slice(0,i)+'\n)))\n'+s.slice(i)},        // يكسر السكربت الرئيسي كله
 libHang:s=>once(s,"const rec=await getM('lib_v1'),","const rec=await new Promise(()=>{}),"),   // تعليق في خطوة المكتبة
 slow:s=>once(s,'await loadDocs();await Promise.race','await new Promise(r=>setTimeout(r,8500));await loadDocs();await Promise.race')};
const srv=http.createServer((q,r)=>{const u=new URL(q.url,'http://x');let f=path.join(ROOT,u.pathname==='/'?'/index.html':u.pathname);
 if(u.pathname==='/index.html'||u.pathname==='/'){r.writeHead(200,{'content-type':mime['.html']});return r.end((CASES[u.searchParams.get('case')||'normal']||CASES.normal)(SRC))}
 if(!fs.existsSync(f)||fs.statSync(f).isDirectory()){r.writeHead(404);return r.end()}r.writeHead(200,{'content-type':mime[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(r)});
let pass=0,fail=0;const T=(n,c,x)=>{if(c){pass++;console.log('  ✓',n)}else{fail++;console.log('  ✗',n,x===undefined?'':JSON.stringify(x))}};
const url=(c,extra='')=>`http://localhost:${srv.address().port}/index.html?case=${c}${extra}`;
const st=p=>p.evaluate(()=>({ready:window.__ready===true,rescue:!!document.getElementById('__rescue'),gate:(document.querySelector('#gate')||{}).className,errs:(window.__errs||[]).slice(-3),safeCls:document.documentElement.classList.contains('safe')}));
(async()=>{await new Promise(r=>srv.listen(0,r));const b=await chromium.launch();
 const ctxp=async(pre)=>{const c=await b.newContext({viewport:{width:1067,height:712}});const p=await c.newPage();p.setDefaultTimeout(15000);p.perr=[];p.on('pageerror',e=>p.perr.push(String(e)));if(pre)await p.addInitScript(pre);return[c,p]};
 console.log('1) إقلاع عادي: لا شاشة إنقاذ');
 {const[c,p]=await ctxp();await p.goto(url('normal'));await p.waitForFunction(()=>window.__ready===true);await p.waitForTimeout(8500);const s=await st(p);
  T('يقلع ولا تظهر شاشة الإنقاذ',s.ready&&!s.rescue&&s.errs.length===0,s);await c.close()}
 console.log('2) فشل إضافة اختيارية (v18) لا يمنع التشغيل');
 {const[c,p]=await ctxp();await p.goto(url('blockFail'));await p.waitForFunction(()=>window.__ready===true,null,{timeout:15000});await p.waitForTimeout(800);const s=await st(p);
  T('التطبيق يقلع رغم عطل الكتلة',s.ready&&!s.rescue,s);T('العطل مسجَّل باسم الكتلة',s.errs.some(e=>e.includes('block v18')),s.errs);
  T('شاشة الدخول تظهر',await p.evaluate(()=>!document.querySelector('#gate').classList.contains('boot')&&!!document.querySelector('#ghi').textContent));
  await p.fill('#gname','سارة');await p.click('#gok');await p.waitForTimeout(2200);
  T('الدخول يعمل ويفتح المكتبة',await p.evaluate(()=>document.querySelector('#lib').classList.contains('show')||!!cfg.name));
  await c.close()}
 console.log('3) عطل في السكربت الرئيسي: تظهر شاشة الإنقاذ');
 {const[c,p]=await ctxp();await p.goto(url('syntax'));await p.waitForTimeout(3500);
  const s=await p.evaluate(()=>{const o=document.getElementById('__rescue');return{shown:!!o,btns:o?[...o.querySelectorAll('button')].map(b=>b.textContent):[],err:o?o.querySelector('pre').textContent:''}});
  T('تظهر شاشة الإنقاذ خلال ثوانٍ مع ثلاثة أزرار',s.shown&&s.btns.length===3,s);T('تعرض سبب الخطأ',/Unexpected|Syntax/i.test(s.err),s.err);
  await p.evaluate(()=>[...document.querySelectorAll('#__rescue button')][1].click());await p.waitForTimeout(1500);
  T('زر الوضع الآمن يضبط العلم ويعيد التحميل',await p.evaluate(()=>localStorage.getItem('w:safe')==='1'&&document.documentElement.classList.contains('safe')));
  await c.close()}
 console.log('4) تعليق خطوة المكتبة لا يوقف الإقلاع');
 {const[c,p]=await ctxp();const t0=Date.now();await p.goto(url('libHang'));await p.waitForFunction(()=>window.__ready===true,null,{timeout:20000});const dt=Date.now()-t0;
  T('يقلع بعد مهلة ٦ ثوانٍ تقريباً (لا ينتظر للأبد)',dt>5500&&dt<12000,dt);await p.waitForTimeout(1500);T('شاشة الإنقاذ لا تظهر بعد نجاح الإقلاع',!(await st(p)).rescue);await c.close()}
 console.log('5) إقلاع بطيء جداً: تظهر شاشة الإنقاذ ثم تختفي وحدها');
 {const[c,p]=await ctxp();await p.goto(url('slow'));await p.waitForTimeout(8000);const a=await st(p);
  T('بعد ٧ ثوانٍ دون جاهزية تظهر شاشة الإنقاذ',!a.ready&&a.rescue,a);
  await p.waitForFunction(()=>window.__ready===true,null,{timeout:15000});await p.waitForTimeout(1500);const z=await st(p);
  T('وعند اكتمال الإقلاع تختفي وحدها',z.ready&&!z.rescue,z);await c.close()}
 console.log('6) الوضع الآمن');
 {const[c,p]=await ctxp(()=>{if(!localStorage.getItem('w:cfg'))localStorage.setItem('w:cfg',JSON.stringify({setup:true,skipGate:true,name:'سارة'}));localStorage.setItem('w:safe','1')});
  await p.goto(url('normal'));await p.waitForFunction(()=>window.__ready===true);await p.waitForFunction(()=>document.querySelector('#lib').classList.contains('show'));await p.waitForTimeout(500);
  const s=await p.evaluate(()=>({safe:document.documentElement.classList.contains('safe'),stys:document.querySelectorAll('#stys .sty').length,dash:!!document.querySelector('.dash'),tabs:document.querySelector('#ltabs').hidden,cards:document.querySelectorAll('#lgrid .card').length,hid:getComputedStyle(document.querySelector('#stySc')).display,boot:document.documentElement.classList.contains('boot')}));
  T('الإضافات الجديدة متوقفة (لا أنماط ولا لوحة ولا تبويبات) وبطاقاتها مخفية',s.safe&&s.stys===0&&!s.dash&&s.tabs&&s.hid==='none'&&!s.boot,s);
  T('بطاقات الروايات تعمل كما في v16',s.cards>=1,s);
  await p.evaluate(()=>{openSet();setTab('about')});await p.waitForTimeout(600);
  const sw=await p.evaluate(()=>{const w=document.querySelector('#safeSw');return w?{checked:w.checked}:null});T('صفحة «حول» تعرض مفتاح الوضع الآمن مفعَّلاً',!!sw&&sw.checked,sw);
  await p.evaluate(()=>document.querySelector('#safeSw').click());await p.waitForTimeout(300);
  T('إطفاؤه يحفظ القيمة ويُعاد التفعيل بعد إعادة التشغيل',await p.evaluate(()=>localStorage.getItem('w:safe')==='0'));
  T('لا أخطاء JavaScript',p.perr.length===0,p.perr);await c.close()}
 await b.close();srv.close();console.log(`\nالنتيجة: ${pass} نجح، ${fail} فشل`);process.exit(fail?1:0)})().catch(e=>{console.error(e);process.exit(2)});
