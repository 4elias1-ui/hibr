/* اختبار الشاشة الرئيسية وتبويبات الرواية (v19). للمطوّر فقط.
   التشغيل:  NODE_PATH=<مجلد playwright> node scripts/test-lib.js   (SHOTS=/tmp/shots لحفظ لقطات) */
const http=require('http'),fs=require('fs'),path=require('path');const {chromium}=require('playwright');
const ROOT=path.join(__dirname,'..','www'),SHOTS=process.env.SHOTS||'';
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript','.json':'application/json','.png':'image/png','.svg':'image/svg+xml','.webmanifest':'application/json'};
const srv=http.createServer((q,r)=>{let u=decodeURIComponent(q.url.split('?')[0]);let f=path.join(ROOT,u==='/'?'/index.html':u);if(!fs.existsSync(f)||fs.statSync(f).isDirectory()){r.writeHead(404);return r.end()}r.writeHead(200,{'content-type':mime[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(r)});
let pass=0,fail=0;const T=(n,c,x)=>{if(c){pass++;console.log('  ✓',n)}else{fail++;console.log('  ✗',n,x===undefined?'':JSON.stringify(x))}};
const url=()=>`http://localhost:${srv.address().port}/index.html`;
const PRE=()=>{if(!localStorage.getItem('w:cfg'))localStorage.setItem('w:cfg',JSON.stringify({setup:true,skipGate:true,name:'سارة'}))};
async function open(ctx,vp){const p=await ctx.newPage();p.setDefaultTimeout(15000);p.errs=[];p.on('pageerror',e=>p.errs.push(String(e)));if(vp)await p.setViewportSize(vp);await p.addInitScript(PRE);
 await p.goto(url());await p.waitForFunction(()=>window.__ready===true);await p.waitForFunction(()=>document.querySelector('#lib').classList.contains('show'));await p.waitForTimeout(400);return p}
const seed=p=>p.evaluate(()=>{const now=Date.now();nov.push({id:'N1',name:'رواية الاختبار',t:now,ci:0,pt:0,ct:0});fol.push({id:'F1',nv:'N1',name:'الفصول',t:now});
 const d={id:'D1',title:'الفصل الأول',html:'<p>مرحبا بالعالم هذا نص تجريبي</p>',t:now-3600e3,nv:'N1',fo:'F1'};docs.push(d);persist(d);
 chg.push({id:'G1',nv:'N1',name:'رئيسية',t:1});chr.push({id:'C1',nv:'N1',g:'G1',name:'شخصية',t:1});chr.push({id:'C2',nv:'N1',g:'G1',name:'أخرى',t:1});
 geo.push({id:'P1',nv:'N1',name:'مدينة',t:1,k:'مدينة'});tls.push({id:'T1',nv:'N1',name:'حدث',t:1});
 DAYLOG[dayKey()]=320;for(let i=1;i<=3;i++){const x=new Date();x.setDate(x.getDate()-i);DAYLOG[x.getFullYear()+'-'+String(x.getMonth()+1).padStart(2,'0')+'-'+String(x.getDate()).padStart(2,'0')]=100}
 saveLib();cur='D1';load();nav={l:'home'};openLib()});
(async()=>{await new Promise(r=>srv.listen(0,r));const b=await chromium.launch();
 console.log('1) الشاشة الرئيسية');
 {const c=await b.newContext({viewport:{width:1067,height:712}});let p=await open(c);await seed(p);await p.waitForTimeout(1600);
  const r=await p.evaluate(()=>({dash:!!document.querySelector('#lgrid>.dash'),first:document.querySelector('#lgrid').firstElementChild.className,greet:document.querySelector('.dash h2').textContent,cont:document.querySelector('.dc.cont b').textContent,words:document.querySelector('.dc.goal b').textContent,streak:document.querySelector('.dc.strk b').textContent,off:parseFloat(document.querySelector('.ring .rf').style.strokeDashoffset),bars:document.querySelectorAll('.bars i').length,cards:document.querySelectorAll('#lgrid .card').length,tabsHidden:document.querySelector('#ltabs').hidden}));
  T('اللوحة أول عنصر في الشبكة وتحيّي باسم المستخدم',r.dash&&r.first==='dash'&&r.greet.includes('سارة'),r);
  T('بطاقة المتابعة تعرض آخر عمل',r.cont==='الفصل الأول',r);
  T('كلمات اليوم والسلسلة صحيحة (٣٢٠ كلمة، ٤ أيام)',r.words==='٣٢٠'&&r.streak==='٤',r);
  T('حلقة التقدم تمتلئ بنسبة ٦٤٪ من الهدف الافتراضي',Math.abs(r.off-163.4*0.36)<1.5,r.off);
  T('سبعة أعمدة لآخر سبعة أيام',r.bars===7,r);T('بطاقات الروايات ما زالت موجودة (الافتراضية + الاختبار) والتبويبات مخفية في الرئيسية',r.cards===2&&r.tabsHidden,r);
  await p.evaluate(()=>{cfg.dayGoal=0;applyCfg();renderLib()});
  T('بدون هدف يومي يظهر رابط ضبط الهدف',await p.evaluate(()=>!!document.querySelector('[data-dash=goal]')));
  await p.evaluate(()=>{cfg.view='list';applyCfg();renderLib()});await p.waitForTimeout(300);
  const w=await p.evaluate(()=>({d:document.querySelector('.dash').getBoundingClientRect().width,g:document.querySelector('#lgrid').getBoundingClientRect().width}));
  T('اللوحة بعرض كامل في وضع القائمة',w.d>w.g*0.85,w);
  await p.evaluate(()=>{cfg.view='grid';applyCfg();renderLib()});
  await p.evaluate(()=>document.querySelector('[data-dash=cont]').click());await p.waitForTimeout(300);
  T('«تابع الكتابة» تفتح العمل وتغلق المكتبة',await p.evaluate(()=>cur==='D1'&&!document.querySelector('#lib').classList.contains('show')));
  T('لا أخطاء JavaScript',p.errs.length===0,p.errs);await c.close()}
 console.log('2) مكتبة فارغة');
 {const c=await b.newContext({viewport:{width:1067,height:712}});const p=await open(c);await p.evaluate(()=>{docs.length=0;cur=null;nav={l:'home'};openLib()});await p.waitForTimeout(500);
  T('تظهر دعوة البدء ويفتح زرّها نافذة رواية جديدة',await p.evaluate(async()=>{const b=document.querySelector('[data-dash=new]');if(!b)return false;b.click();await new Promise(r=>setTimeout(r,300));return document.querySelector('#dlg').classList.contains('show')}));
  T('لا أخطاء JavaScript',p.errs.length===0,p.errs);await c.close()}
 console.log('3) تبويبات الرواية');
 {const c=await b.newContext({viewport:{width:1067,height:712}});const p=await open(c);await seed(p);
  await p.evaluate(()=>{nav={l:'novel',nv:'N1'};renderLib()});await p.waitForTimeout(400);
  const t0=await p.evaluate(()=>({hidden:document.querySelector('#ltabs').hidden,n:document.querySelectorAll('#ltabs button').length,on:document.querySelector('#ltabs .on').dataset.tab,counts:[...document.querySelectorAll('#ltabs button')].map(b=>(b.querySelector('em')||{}).textContent||''),dash:!!document.querySelector('.dash'),tabbed:document.querySelector('#lib').classList.contains('tabbed'),dtools:(d=>d?getComputedStyle(d).display:'none')(document.querySelector('.dtools'))}));
  T('سبعة تبويبات ظاهرة والمخطوطة نشطة',!t0.hidden&&t0.n===7&&t0.on==='ms',t0);
  T('العدّادات: فصل واحد، شخصيتان، مكان، حدث',JSON.stringify(t0.counts)===JSON.stringify(['١','٢','','١','١','','']),t0.counts);
  T('لا لوحة رئيسية داخل الرواية وأزرار الأدوات الجانبية مخفية لتجنّب التكرار',!t0.dash&&t0.tabbed&&t0.dtools==='none',t0);
  const go=async k=>{await p.evaluate(k=>document.querySelector('#ltabs [data-tab="'+k+'"]').click(),k);await p.waitForTimeout(250);return p.evaluate(()=>({l:nav.l,on:document.querySelector('#ltabs .on').dataset.tab,crumb:document.querySelector('#ltitle .cur').textContent}))};
  for(const [k,l] of [['chars','chars'],['rtree','rtree'],['geo','geo'],['tl','tl'],['notes','notes'],['bk','bk'],['ms','novel']]){const r=await go(k);T('تبويب «'+k+'» ينقل إلى '+l+' ويعلّم نفسه',r.l===l&&r.on===k,r)}
  await p.evaluate(()=>{nav={l:'char',nv:'N1',ch:'C1'};renderLib()});await p.waitForTimeout(250);
  T('داخل شخصية يبقى تبويب الشخصيات نشطاً',await p.evaluate(()=>document.querySelector('#ltabs .on').dataset.tab==='chars'));
  const r2=await go('chars');T('النقر على التبويب النشط من صفحة داخلية يعود لجذر القسم',r2.l==='chars',r2);
  await p.evaluate(()=>{nav={l:'home'};renderLib()});T('الرجوع للرئيسية يخفي التبويبات',await p.evaluate(()=>document.querySelector('#ltabs').hidden));
  T('لا أخطاء JavaScript',p.errs.length===0,p.errs);await c.close()}

 console.log('5) خيارات التفعيل والتعطيل');
 {const c=await b.newContext({viewport:{width:1067,height:712}});const p=await open(c);await seed(p);await p.waitForTimeout(300);
  const q=f=>p.evaluate(f);
  const dash=()=>q(()=>({dash:!!document.querySelector('#lgrid>.dash'),hi:!!document.querySelector('.dash .dhi'),cont:!!document.querySelector('.dash .cont'),goal:!!document.querySelector('.dash .goal'),strk:!!document.querySelector('.dash .strk'),rec:!!document.querySelector('.dash .rec')}));
  let d=await dash();T('الافتراضي: كل بطاقات اللوحة ظاهرة (التحية، المتابعة، الهدف، السلسلة)',d.dash&&d.hi&&d.cont&&d.goal&&d.strk,d);
  await q(()=>{cfg.dRec=false;applyCfg()});d=await dash();T('إطفاء «آخر ما كتبت» يخفيها فقط وفوراً والمكتبة مفتوحة',d.dash&&!d.rec&&d.cont&&d.goal,d);
  await q(()=>{cfg.dCont=false;cfg.dStrk=false;applyCfg()});d=await dash();T('إطفاء المتابعة والسلسلة',d.dash&&!d.cont&&!d.strk&&d.goal&&d.hi,d);
  await q(()=>{cfg.dHi=false;cfg.dGoal=false;applyCfg()});d=await dash();T('إطفاء كل البطاقات لا يترك لوحة فارغة',!d.dash,d);
  await q(()=>{['dHi','dCont','dGoal','dStrk','dRec'].forEach(k=>cfg[k]=true);cfg.dashOn=false;applyCfg()});d=await dash();T('إطفاء اللوحة كلها يُبقي بطاقات الروايات فقط',!d.dash&&(await q(()=>document.querySelectorAll('#lgrid .card').length))===2,d);
  await q(()=>{cfg.dashOn=true;applyCfg()});d=await dash();T('إعادة تفعيلها تُظهرها',d.dash&&d.cont);
  await q(()=>{nav={l:'novel',nv:'N1'};renderLib()});await p.waitForTimeout(300);
  const nvs=()=>q(()=>{const tb=document.querySelector('#ltabs'),dt=document.querySelector('.dtools');return{tabs:!tb.hidden?tb.querySelectorAll('button').length:0,side:dt?getComputedStyle(dt).display!=='none':false}});
  let s=await nvs();T('الافتراضي: تبويبات فقط (٧) واللوحة الجانبية القديمة مخفية',s.tabs===7&&!s.side,s);
  await q(()=>{cfg.nvNav='side';applyCfg()});s=await nvs();T('«اللوحة الجانبية القديمة»: لا تبويبات وأزرار الأدوات القديمة ظاهرة',s.tabs===0&&s.side,s);
  await q(()=>{cfg.nvNav='both';applyCfg()});s=await nvs();T('«الاثنان معاً»: التبويبات والأدوات القديمة معاً',s.tabs===7&&s.side,s);
  await q(()=>{cfg.nvNav='tabs';cfg.tabsHide=['notes','bk'];applyCfg()});s=await nvs();T('إخفاء تبويبين يترك خمسة',s.tabs===5&&!s.side,s);
  T('التبويبات المخفية هي المطلوبة',await q(()=>[...document.querySelectorAll('#ltabs button')].map(b=>b.dataset.tab).join()==='ms,chars,rtree,geo,tl'));
  await q(()=>{cfg.tabsHide=['ms','chars','rtree','geo','tl','notes','bk'];applyCfg()});s=await nvs();T('إخفاء كل التبويبات لا يترك الرواية بلا تنقل (تعود الأدوات القديمة)',s.tabs===0&&s.side,s);
  await q(()=>document.querySelector('#navReset').click());s=await nvs();T('زر الاستعادة يعيد الافتراضي',s.tabs===7&&!s.side&&await q(()=>cfg.nvNav==='tabs'&&cfg.dashOn===true&&cfg.tabsHide.length===0));
  await q(()=>{openSet();setTab('view')});await p.waitForTimeout(600);
  const ui=await q(()=>({chk:document.querySelector('[data-k=dashOn]').checked,rows:document.querySelectorAll('#tabList [data-tb]').length,on:document.querySelector('.seg[data-k=nvNav] button.on').dataset.v,tabsChecked:[...document.querySelectorAll('#tabList [data-tb]')].every(i=>i.checked)}));
  T('صفحة العرض تعكس القيم (مفعّل، ٧ تبويبات بعلامة، أسلوب «تبويبات»)',ui.chk&&ui.rows===7&&ui.on==='tabs'&&ui.tabsChecked,ui);
  await q(()=>{nav={l:'home'};renderLib()});
  await p.evaluate(()=>document.querySelector('[data-k=dashOn]').click());await p.waitForTimeout(250);
  T('تبديل مربع التفعيل من الإعدادات يخفي اللوحة فعلاً',await q(()=>cfg.dashOn===false&&!document.querySelector('#lgrid>.dash')));
  await p.evaluate(()=>document.querySelector('#tabList [data-tb=tl]').click());await p.waitForTimeout(200);
  T('تبديل مربع تبويب من الإعدادات يحفظه في الإعدادات',await q(()=>cfg.tabsHide.includes('tl')));
  await p.close();const p2=await open(c);
  T('الخيارات تبقى بعد إعادة التشغيل',await p2.evaluate(()=>cfg.dashOn===false&&cfg.tabsHide.includes('tl')));
  T('لا أخطاء JavaScript',p.errs.length===0&&p2.errs.length===0,[p.errs,p2.errs]);await c.close()}
 if(SHOTS){console.log('4) لقطات');
  for(const [n,vp] of [['pad',{width:1067,height:712}],['phone',{width:400,height:860}]]){const c=await b.newContext({viewport:vp,deviceScaleFactor:1.5});const p=await open(c);await seed(p);await p.waitForTimeout(1800);
   await p.screenshot({path:`${SHOTS}/c-${n}-1-home.png`});
   await p.evaluate(()=>{nav={l:'novel',nv:'N1'};renderLib()});await p.waitForTimeout(900);await p.screenshot({path:`${SHOTS}/c-${n}-2-novel.png`});
   await p.evaluate(()=>{nav={l:'chars',nv:'N1'};renderLib()});await p.waitForTimeout(700);await p.screenshot({path:`${SHOTS}/c-${n}-3-chars.png`});await c.close()}}
 await b.close();srv.close();console.log(`\nالنتيجة: ${pass} نجح، ${fail} فشل`);process.exit(fail?1:0)})().catch(e=>{console.error(e);process.exit(2)});
