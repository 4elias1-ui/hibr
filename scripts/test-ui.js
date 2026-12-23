/* اختبار واجهة المظهر (v18): الأنماط والثيمات والحركة. للمطوّر فقط.
   التشغيل:  NODE_PATH=<مجلد playwright> node scripts/test-ui.js   (SHOTS=/tmp/shots لحفظ لقطات) */
const http=require('http'),fs=require('fs'),path=require('path');const {chromium}=require('playwright');
const ROOT=path.join(__dirname,'..','www'),SHOTS=process.env.SHOTS||'';
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript','.json':'application/json','.png':'image/png','.svg':'image/svg+xml','.webmanifest':'application/json'};
const srv=http.createServer((q,r)=>{let u=decodeURIComponent(q.url.split('?')[0]);let f=path.join(ROOT,u==='/'?'/index.html':u);if(!fs.existsSync(f)||fs.statSync(f).isDirectory()){r.writeHead(404);return r.end()}r.writeHead(200,{'content-type':mime[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(r)});
let pass=0,fail=0;const T=(n,c,x)=>{if(c){pass++;console.log('  ✓',n)}else{fail++;console.log('  ✗',n,x===undefined?'':JSON.stringify(x))}};
const url=()=>`http://localhost:${srv.address().port}/index.html`;
async function open(ctx,vp,pre){const p=await ctx.newPage();p.setDefaultTimeout(15000);p.errs=[];p.on('pageerror',e=>p.errs.push(String(e)));if(vp)await p.setViewportSize(vp);if(pre)await p.addInitScript(pre);
 await p.goto(url());await p.waitForFunction(()=>window.__ready===true);await p.waitForTimeout(300);return p}
const openLook=async p=>{await p.evaluate(()=>{openSet();setTab('look')});await p.waitForTimeout(700)};
(async()=>{await new Promise(r=>srv.listen(0,r));const b=await chromium.launch();
 console.log('1) البنية الأساسية');
 {const c=await b.newContext({viewport:{width:1067,height:712}});let p=await open(c);
  T('يقلع بلا أخطاء JavaScript',p.errs.length===0,p.errs);
  const n=await p.evaluate(()=>({th:Object.keys(TH).length,sty:document.querySelectorAll('#stys .sty').length,thc:document.querySelectorAll('#themes .thc').length,flt:document.querySelectorAll('#thf button').length,navsvg:document.querySelectorAll('#setn button i svg').length,navbtn:document.querySelectorAll('#setn button').length,ngl:document.querySelectorAll('#setn .ngl').length,hr:document.querySelectorAll('#setn hr').length}));
  T('53 ثيماً',n.th===53,n);T('10 أنماط جاهزة',n.sty===10,n);T('بطاقة لكل ثيم',n.thc===n.th,n);T('10 مرشحات ثيمات',n.flt===10,n);
  T('كل أيقونات القائمة SVG وبلا إيموجي',n.navsvg===n.navbtn,n);T('ثلاثة عناوين مجموعات وبلا hr',n.ngl===3&&n.hr===0,n);
  const bad=await p.evaluate(()=>{const hx=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)),rl=c=>{c/=255;return c<=.03928?c/12.92:Math.pow((c+.055)/1.055,2.4)},lum=h=>{const[r,g,b]=hx(h);return .2126*rl(r)+.7152*rl(g)+.0722*rl(b)},ra=(a,b)=>{const x=lum(a),y=lum(b);return(Math.max(x,y)+.05)/(Math.min(x,y)+.05)};
   return Object.entries(TH).filter(([k,v])=>ra(v[2],v[1])<4.5||ra(v[2],v[0])<4.5||ra(v[3],v[1])<2.5).map(([k,v])=>k)});
  T('كل الثيمات بتباين نص مقبول (AA) وتمييز مقروء',bad.length===0,bad);
  await c.close()}
 console.log('2) الأنماط');
 {const c=await b.newContext({viewport:{width:1067,height:712}});let p=await open(c);
  const ids=await p.evaluate(()=>[...document.querySelectorAll('#stys .sty')].map(x=>x.dataset.sty));let allOk=true,det=[];
  for(const id of ids){await p.evaluate(id=>document.querySelector('#stys .sty[data-sty="'+id+'"]').click(),id);await p.waitForTimeout(120);
   const r=await p.evaluate(id=>{const s=document.querySelector('#stys .sty[data-sty="'+id+'"]');return{on:s.classList.contains('on'),th:cfg.theme,bs:cfg.bs,bodyBs:document.body.dataset.bs,r:getComputedStyle(document.documentElement).getPropertyValue('--r')}},id);
   if(!r.on||r.bodyBs!==r.bs){allOk=false;det.push([id,r])}}
  T('تطبيق كل نمط يعمل ويتعلّم كنشط',allOk,det);T('لا أخطاء أثناء تبديل الأنماط',p.errs.length===0,p.errs);
  await p.evaluate(()=>document.querySelector('#stys .sty[data-sty="lib"]').click());await p.waitForTimeout(100);
  await p.evaluate(()=>document.querySelector('#stys .sty[data-sty="press"]').click());await p.waitForTimeout(100);
  const before=await p.evaluate(()=>cfg.theme);await p.evaluate(()=>document.querySelector('#styUndo').click());await p.waitForTimeout(100);
  const after=await p.evaluate(()=>({th:cfg.theme,bs:cfg.bs,hid:document.querySelector('#styUndo').hidden}));
  T('التراجع يعيد النمط السابق',before==='newsprint'&&after.th==='lib'&&after.bs==='soft'&&after.hid===true,{before,after});
  await p.evaluate(()=>{window.askText=async()=>'نمط تجريبي'});
  const saved=await p.evaluate(async()=>{const o=window.askText;cfg.theme='ocean';cfg.radius=9;applyCfg();
   const real=askText;return true});
  await p.close();await c.close()}
 console.log('3) حفظ نمط خاص وبقاؤه');
 {const c=await b.newContext({viewport:{width:1067,height:712}});let p=await open(c);
  await p.evaluate(()=>{cfg.theme='ocean';cfg.radius=9;cfg.bs='sharp';applyCfg();cfg.mine.push({id:'mine1',n:'نمط تجريبي',d:'نمطي الخاص',p:Object.fromEntries(['theme','radius','bs','ms','paper','dens','grain','fx','bgp','cs','mo','motion','dimp','tw'].map(k=>[k,cfg[k]]))});st.set('w:cfg',cfg);});
  await p.close();p=await open(c);
  const r=await p.evaluate(()=>({n:document.querySelectorAll('#stys .sty').length,mine:!!document.querySelector('#stys .sty[data-sty="mine1"]'),on:document.querySelector('#stys .sty[data-sty="mine1"]').classList.contains('on'),del:!!document.querySelector('#stys .sty[data-sty="mine1"] .del')}));
  T('النمط الخاص يظهر بعد إعادة التشغيل ومعلَّم كنشط وبزر حذف',r.n===11&&r.mine&&r.on&&r.del,r);
  await p.evaluate(()=>{cfg.theme='lib';applyCfg();document.querySelector('#stys .sty[data-sty="mine1"]').click()});await p.waitForTimeout(150);
  T('تطبيق النمط الخاص يعيد ألوانه',await p.evaluate(()=>cfg.theme==='ocean'&&cfg.bs==='sharp'&&cfg.radius===9));
  await c.close()}
 console.log('4) منتقي الثيمات');
 {const c=await b.newContext({viewport:{width:1067,height:712}});let p=await open(c);
  const cnt=async f=>{await p.evaluate(f=>document.querySelector('#thf [data-f="'+f+'"]').click(),f);return p.evaluate(()=>document.querySelectorAll('#themes .thc').length)};
  const dark=await cnt('dark'),light=await cnt('light'),all=await cnt('all');
  T('تصنيف ليلي/فاتح يغطي كل الثيمات',dark+light===all&&dark>10&&light>10,{dark,light,all});
  T('مرشح «دافئة» وغيره يعمل',(await cnt('warm'))>3&&(await cnt('cool'))>3&&(await cnt('green'))>2);
  await cnt('all');
  await p.evaluate(()=>document.querySelector('#themes .thc[data-t="navy"] .fv').click());await p.waitForTimeout(100);
  T('إضافة ثيم للمفضلة',(await cnt('fav'))===1);
  await p.evaluate(()=>document.querySelector('#themes .thc[data-t="navy"]').click());await p.waitForTimeout(150);
  await p.evaluate(()=>document.querySelector('#thf [data-f="all"]').click());
  await p.evaluate(()=>document.querySelector('#themes .thc[data-t="sky"]').click());await p.waitForTimeout(150);
  const r=await p.evaluate(()=>({th:cfg.theme,rec:cfg.rec.slice(0,2),on:document.querySelector('#themes .thc.on').dataset.t}));
  T('اختيار ثيم يغيّره ويسجّله في «الأخيرة» ويعلّمه',r.th==='sky'&&r.rec[0]==='sky'&&r.rec[1]==='navy'&&r.on==='sky',r);
  await p.close();p=await open(c);
  T('المفضلة والأخيرة تبقيان بعد إعادة التشغيل',await p.evaluate(()=>cfg.favs.includes('navy')&&cfg.rec[0]==='sky'));
  await c.close()}
 console.log('5) الحركة');
 {const c=await b.newContext({viewport:{width:1067,height:712}});let p=await open(c);
  await p.evaluate(()=>{cfg.theme='lib';applyCfg()});await p.waitForTimeout(800);
  const s0=await p.evaluate(()=>getComputedStyle(document.documentElement).getPropertyValue('--bg').trim());
  await p.evaluate(()=>{cfg.theme='frost';applyCfg()});await p.waitForTimeout(150);
  const mid=await p.evaluate(()=>getComputedStyle(document.documentElement).getPropertyValue('--bg').trim());await p.waitForTimeout(900);
  const end=await p.evaluate(()=>getComputedStyle(document.documentElement).getPropertyValue('--bg').trim());
  T('تبديل الثيم ينتقل تدريجياً (لون وسطي مختلف عن البداية والنهاية)',mid!==s0&&mid!==end&&s0!==end,{s0,mid,end});
  await p.evaluate(()=>{cfg.motion=false;applyCfg();cfg.theme='lib';applyCfg()});await p.waitForTimeout(60);
  const off=await p.evaluate(()=>getComputedStyle(document.documentElement).getPropertyValue('--bg').trim());
  T('عند إيقاف الحركات يكون التبديل فورياً',off==='rgb(26, 20, 16)'||off==='#1a1410',off);
  await p.evaluate(()=>{cfg.motion=true;applyCfg()});await p.close();
  const c2=await b.newContext({viewport:{width:1067,height:712}});
  const p2=await open(c2,null,()=>{localStorage.setItem('w:cfg',JSON.stringify({theme:'navy',setup:true,skipGate:true,name:'س'}))});
  const first=await p2.evaluate(()=>getComputedStyle(document.documentElement).getPropertyValue('--bg').trim());
  T('الإقلاع بثيم محفوظ بلا وميض من الثيم الافتراضي',first==='rgb(12, 17, 31)'||first==='#0c111f',first);
  await c2.close();await c.close()}
 console.log('6) مؤشر أزرار الاختيار');
 {const c=await b.newContext({viewport:{width:1067,height:712}});let p=await open(c);await openLook(p);
  await p.evaluate(()=>{setTab('shape')});await p.waitForTimeout(800);
  const r=await p.evaluate(()=>{const s=document.querySelector('.sp.on .seg[data-k="bs"]'),i=s&&s.querySelector('.sgi'),on=s&&s.querySelector('button.on');if(!i||!on)return null;const m=/translate\(([\d.]+)px,\s*([\d.]+)px\)/.exec(i.style.transform)||[];return{x:+m[1],y:+m[2],ox:on.offsetLeft,oy:on.offsetTop,w:parseInt(i.style.width)===on.offsetWidth}});
  T('المؤشر موجود ومطابق لموضع الزر النشط',!!r&&Math.abs(r.x-r.ox)<1&&Math.abs(r.y-r.oy)<1&&r.w,r);
  await p.evaluate(()=>document.querySelector('.sp.on .seg[data-k="bs"] button[data-v="pill"]').click());await p.waitForTimeout(700);
  const r2=await p.evaluate(()=>{const s=document.querySelector('.sp.on .seg[data-k="bs"]'),i=s.querySelector('.sgi'),on=s.querySelector('button.on');const m=/translate\(([\d.]+)px,\s*([\d.]+)px\)/.exec(i.style.transform);return{same:Math.abs(+m[1]-on.offsetLeft)<1&&Math.abs(+m[2]-on.offsetTop)<1,v:on.dataset.v}});
  T('المؤشر ينتقل عند تغيير الخيار',r2.same&&r2.v==='pill',r2);
  T('لا أخطاء JavaScript',p.errs.length===0,p.errs);await c.close()}
 if(SHOTS){console.log('7) لقطات');
  for(const [n,vp] of [['pad',{width:1067,height:712}],['phone',{width:400,height:860}]]){
   const c=await b.newContext({viewport:vp,deviceScaleFactor:1.5});const p=await open(c,null,()=>{localStorage.setItem('w:cfg',JSON.stringify({setup:true,skipGate:true,name:'سارة'}))});
   await p.evaluate(()=>openSet());await p.waitForTimeout(900);await p.screenshot({path:`${SHOTS}/b-${n}-1-menu.png`});
   await p.evaluate(()=>setTab('look'));await p.waitForTimeout(900);await p.screenshot({path:`${SHOTS}/b-${n}-2-look.png`});
   await p.evaluate(()=>document.querySelector('#setc').scrollTo(0,520));await p.waitForTimeout(400);await p.screenshot({path:`${SHOTS}/b-${n}-3-look-b.png`});
   await p.evaluate(()=>document.querySelector('#setc').scrollTo(0,1200));await p.waitForTimeout(400);await p.screenshot({path:`${SHOTS}/b-${n}-4-look-c.png`});
   await p.evaluate(()=>{document.querySelector('#stys .sty[data-sty="glass"]').click()});await p.waitForTimeout(1100);await p.evaluate(()=>document.querySelector('#setc').scrollTo(0,0));await p.waitForTimeout(300);await p.screenshot({path:`${SHOTS}/b-${n}-5-glass.png`});
   await p.evaluate(()=>{document.querySelector('#stys .sty[data-sty="paper"]').click()});await p.waitForTimeout(1100);await p.screenshot({path:`${SHOTS}/b-${n}-6-paper.png`});
   await c.close()}}
 await b.close();srv.close();console.log(`\nالنتيجة: ${pass} نجح، ${fail} فشل`);process.exit(fail?1:0)})().catch(e=>{console.error(e);process.exit(2)});
