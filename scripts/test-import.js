/* اختبار تكامل القارئ الشامل داخل التطبيق (v22): الاستيراد بالواجهة والتقرير وتبويب البيانات والتصدير والنسخ الاحتياطي.
   التشغيل:  NODE_PATH=<playwright و jszip> node scripts/test-import.js */
const http=require('http'),fs=require('fs'),path=require('path');const {chromium}=require('playwright');const JSZip=require('jszip');
const fx=require('./_fixtures');const ROOT=path.join(__dirname,'..','www');
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript','.json':'application/json','.png':'image/png','.svg':'image/svg+xml','.webmanifest':'application/json'};
const srv=http.createServer((q,r)=>{let u=decodeURIComponent(q.url.split('?')[0]);let f=path.join(ROOT,u==='/'?'/index.html':u);if(!fs.existsSync(f)||fs.statSync(f).isDirectory()){r.writeHead(404);return r.end()}r.writeHead(200,{'content-type':mime[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(r)});
let pass=0,fail=0;const T=(n,c,x)=>{if(c){pass++;console.log('  ✓',n)}else{fail++;console.log('  ✗',n,x===undefined?'':JSON.stringify(x).slice(0,300))}};
const url=()=>`http://localhost:${srv.address().port}/index.html`;
const PRE=()=>{if(!localStorage.getItem('w:cfg'))localStorage.setItem('w:cfg',JSON.stringify({setup:true,skipGate:true,name:'سارة'}))};
async function open(ctx){const p=await ctx.newPage();p.setDefaultTimeout(15000);p.errs=[];p.on('pageerror',e=>p.errs.push(String(e)));await p.addInitScript(PRE);await p.goto(url());await p.waitForFunction(()=>window.__ready===true);await p.waitForFunction(()=>document.querySelector('#lib').classList.contains('show'));await p.waitForTimeout(400);return p}
/* يبدأ الاستيراد ويضع الملف ثم ينتظر نافذة الملخص (أو رسالة خطأ) */
async function startImport(p,name,buf,type){await p.mouse.click(3,3);const[ch]=await Promise.all([p.waitForEvent('filechooser'),p.evaluate(()=>{nav={l:'novel',nv:nov[0].id};window.__imp=importMap()})]);await ch.setFiles({name,mimeType:type||'',buffer:buf});await p.waitForTimeout(100)}
const summary=async p=>{await p.waitForSelector('#mpn',{timeout:12000});return p.evaluate(()=>({rows:[...document.querySelectorAll('#mrp .rd-r')].map(r=>[r.querySelector('dt').textContent,r.querySelector('dd').textContent]),fmt:document.querySelector('#mps').textContent,warns:[...document.querySelectorAll('#mpw .note')].map(x=>x.textContent)}))};
const confirm=async p=>{await p.click('#dok');await p.waitForFunction(()=>nav.l==='map'&&MV&&MV.svg,null,{timeout:15000});await p.waitForTimeout(500)};
const getDl=async(p,click)=>{const[d]=await Promise.all([p.waitForEvent('download'),click()]);return fs.readFileSync(await d.path())};
(async()=>{await new Promise(r=>srv.listen(0,r));const b=await chromium.launch();await fx.build();const F=fx.F;
 console.log('1) استيراد GeoJSON بكل خصائصه');
 {const c=await b.newContext({viewport:{width:1067,height:712},acceptDownloads:true});const p=await open(c);
  await startImport(p,'mixed.geojson',F['mixed.geojson'],'application/geo+json');const s=await summary(p);
  T('نافذة الملخص تعرض «ما قرأتُه من الملف» بصفوفها',['الصيغة','المعالم','الطبقات','الخصائص','الارتفاعات (z)','نظام الإحداثيات'].every(k=>s.rows.some(r=>r[0]===k)),s.rows.map(r=>r[0]));
  T('وتعرض الصيغة بالاسم الجديد',s.fmt.includes('GeoJSON'),s.fmt);
  await confirm(p);
  const rec=await p.evaluate(()=>{const m=mps[mps.length-1];return{id:m.id,ds:m.ds,kind:m.kind}});
  T('تُحفظ الخريطة مع ملخص ds (٤ معالم، ٤ طبقات، حقول، z)',rec.kind==='vec'&&rec.ds&&rec.ds.f===4&&rec.ds.l.length===4&&rec.ds.fn>=5&&rec.ds.z[1]===1200,rec.ds);
  const keys=await p.evaluate(async id=>({d:!!(await getM('mpd_'+id)),o:!!(await getM('mpo_'+id)),keys:mapKeys(mps.find(m=>m.id===id)).filter(k=>/^mp[do]_/.test(k))}),rec.id);
  T('يُحفظ ملف البيانات والأصل في IndexedDB ويدخلان في mapKeys (النسخ الاحتياطي)',keys.d&&keys.o&&keys.keys.length===2,keys);
  T('عناصر SVG تحمل data-fi (فهرس المعلَم) لربطها بالبيانات',await p.evaluate(()=>[...MV.svg.querySelectorAll('[data-rg="1"]')].every(e=>e.getAttribute('data-fi')!==null)&&MV.svg.querySelectorAll('[data-fi]').length>=3));
  const rp=await p.evaluate(()=>{const el=MV.svg.querySelector('[data-fi="0"]');const o=regProps(el);return{o,dp:JSON.parse(el.getAttribute('data-p')||'{}')}});
  T('regProps تعيد الخصائص كاملة من البيانات (pop, kind, founded, capital)',rp.o.pop===1200000&&rp.o.kind==='مملكة'&&rp.o.founded==='1203-04-01'&&rp.o.capital===true,rp.o);
  await p.evaluate(()=>mapDrawer(MV,'data'));await p.waitForSelector('.ml-b [data-rdf]');
  const tab=await p.evaluate(()=>({n:document.querySelectorAll('.ml-b [data-rdf]').length,tabs:[...document.querySelectorAll('.ml-t [data-tab]')].map(b=>b.textContent),head:document.querySelector('.ml-h .mu').textContent}));
  T('تبويب «بيانات» يظهر وفيه ٤ معالم وملخص',tab.tabs.includes('بيانات')&&tab.n===4&&/٤|4/.test(tab.head),tab);
  await p.fill('.rd-q','الريح');await p.waitForTimeout(150);T('البحث في الخصائص يجد «قلعة الريح»',(await p.evaluate(()=>document.querySelectorAll('.ml-b [data-rdf]').length))===1);
  await p.fill('.rd-q','1200000');await p.waitForTimeout(150);T('والبحث بقيمة خاصية (عدد السكان) يجد المملكة',await p.evaluate(()=>document.querySelector('.ml-b [data-rdf]')&&document.querySelector('.ml-b [data-rdf]').textContent.includes('مملكة الشمال')));
  await p.fill('.rd-q','');await p.waitForTimeout(100);
  await p.evaluate(()=>document.querySelector('.ml-b [data-rdf="0"]').click());await p.waitForSelector('.rdft');
  const fm=await p.evaluate(()=>[...document.querySelectorAll('.rdft tr')].map(r=>[r.children[0].textContent,r.children[1].textContent]));
  T('نافذة المعلَم تعرض كل خصائصه حتى المتداخلة (tags) والطبقة والهندسة',fm.some(r=>r[0]==='tags'&&r[1].includes('"a":1'))&&fm.some(r=>r[0]==='الهندسة'&&r[1]==='Polygon')&&fm.some(r=>r[0]==='pop'),fm);
  T('زر «إظهار على الخريطة» موجود لهذا المعلَم',await p.evaluate(()=>!!document.querySelector('#rdsh')));
  await p.click('#rdok');await p.waitForTimeout(300);
  await p.evaluate(()=>document.querySelector('[data-rd=table]').click());await p.waitForSelector('.rdt table tbody tr');
  const tv=await p.evaluate(()=>({head:[...document.querySelectorAll('.rdt th')].map(t=>t.textContent),rows:document.querySelectorAll('.rdt tbody tr').length,sel:document.querySelector('.rdt select').options.length}));
  T('الجدول الكامل: أعمدة الخصائص كلها وطبقات للاختيار',tv.head.includes('pop')&&tv.head.includes('kind')&&tv.sel===4&&tv.rows>=1,tv);
  await p.evaluate(()=>document.querySelector('.rdt th[data-k="pop"]').click());await p.waitForTimeout(100);
  T('الترتيب بالنقر على عنوان العمود',await p.evaluate(()=>document.querySelector('.rdt th[data-k="pop"]').classList.contains('s')));
  await p.evaluate(()=>document.querySelector('.rdt-x').click());await p.waitForTimeout(150);
  const gj=JSON.parse((await getDl(p,()=>p.evaluate(()=>document.querySelector('[data-rd=gj]').click()))).toString());
  T('تصدير GeoJSON كامل: كل المعالم وخصائصها وارتفاعاتها وحقل الطبقة',gj.features.length===4&&gj.features[0].properties.pop===1200000&&gj.features[1].geometry.coordinates[2]===1200&&gj.features[0].properties._layer.includes('مضلعات'),gj.features.map(f=>f.properties));
  const csv=(await getDl(p,()=>p.evaluate(()=>document.querySelector('[data-rd=csv]').click()))).toString('utf8');
  T('تصدير CSV: BOM وترويسة وإحداثيات النقاط',csv.charCodeAt(0)===0xFEFF&&csv.split('\n')[0].includes('lon')&&csv.includes('قلعة الريح')&&csv.includes('46.5,24.5,1200'),csv.slice(0,200));
  const og=await getDl(p,()=>p.evaluate(()=>document.querySelector('[data-rd=orig]').click()));
  T('تنزيل الملف الأصلي مطابق للبايت',Buffer.compare(og,F['mixed.geojson'])===0);
  await p.evaluate(()=>document.querySelector('[data-rd=rep]').click());await p.waitForSelector('#rdok');T('زر «التقرير» يعيد عرض ما قُرئ',await p.evaluate(()=>!!document.querySelector('.rdrep')));await p.click('#rdok');
  /* النسخة الاحتياطية */
  const bak=await getDl(p,()=>p.evaluate(()=>makeBackup()));const z=await JSZip.loadAsync(bak);const names=Object.keys(z.files);
  T('النسخة الاحتياطية تحوي ملف بيانات الخريطة والأصل',names.includes('media/mpd_'+rec.id)&&names.includes('media/mpo_'+rec.id),names.filter(n=>/mp/.test(n)));
  fs.writeFileSync('/tmp/hibr-test-backup.zip',bak);
  T('لا أخطاء JavaScript',p.errs.length===0,p.errs);await c.close()}
 console.log('2) استعادة نسخة تحوي الخريطة');
 {const c=await b.newContext({viewport:{width:1067,height:712}});const p=await open(c);
  const bak=fs.readFileSync('/tmp/hibr-test-backup.zip');
  await p.evaluate(async b64=>{const bin=atob(b64),u=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);window.__r=restoreAny(new File([u],'b.zip',{type:'application/zip'}))},bak.toString('base64'));
  await p.waitForSelector('button[data-i="1"]');await p.click('button[data-i="1"]');await p.waitForTimeout(1500);
  const r=await p.evaluate(async()=>{const m=mps.find(x=>x.ds);if(!m)return null;const ds=await __rdLoad(m);return{id:m.id,feat:ds&&ds.features.length,o:!!(await getM('mpo_'+m.id)),pop:ds&&ds.features[0].p.pop}});
  T('بعد الاستعادة: بيانات الخريطة والأصل عادت وتُحمَّل بخصائصها',r&&r.feat===4&&r.o&&r.pop===1200000,r);
  T('لا أخطاء JavaScript',p.errs.length===0,p.errs);await c.close()}
 console.log('3) صيغ أخرى عبر الواجهة');
 {const c=await b.newContext({viewport:{width:1067,height:712}});const p=await open(c);
  const imp=async(name,buf,type)=>{await startImport(p,name,buf,type);const s=await summary(p);await confirm(p);const m=await p.evaluate(()=>{const m=mps[mps.length-1];return{ds:m.ds,rc:m.rc,kind:m.kind,fmt:m.fmt}});await p.evaluate(()=>{nav={l:'novel',nv:nov[0].id};renderLib()});await p.waitForTimeout(200);return{s,m}};
  let r=await imp('world.kml',F['world.kml']);T('KML: الأنماط والطبقات والخصائص تُحفظ (طبقات ≥٣، أنماط ≥٢)',r.m.ds.fmt==='kml'&&r.m.ds.l.length>=3&&r.m.ds.st>=2&&r.m.ds.z[1]===1200&&r.m.ds.ov===1,r.m.ds);
  T('وتحذّر من NetworkLink وصورة GroundOverlay المفقودة',r.s.warns.some(w=>w.includes('NetworkLink')),r.s.warns);
  r=await imp('kingdoms.zip',F['kingdoms.zip'],'application/zip');T('Shapefile (zip): صيغة جديدة تعمل: معلمان وحقول dbf',r.m.ds.fmt==='shp'&&r.m.ds.f===2&&r.m.ds.fn===4&&r.m.kind==='vec',r.m.ds);
  r=await imp('cities_ar.csv',F['cities_ar.csv'],'text/csv');T('CSV عربي بفاصلة منقوطة وأرقام هندية: نقطتان مع بياناتهما',r.m.ds.fmt==='csv'&&r.m.ds.g===2&&r.m.ds.f===3,r.m.ds);
  r=await imp('trip.gpx',F['trip.gpx'],'application/gpx+xml');T('GPX: ثلاث طبقات وارتفاعات',r.m.ds.fmt==='gpx'&&r.m.ds.l.length===3&&r.m.ds.z&&r.m.ds.z[0]===600,r.m.ds);
  r=await imp('table.svg',F['table.svg'],'image/svg+xml');T('SVG: الخريطة تُعرض بالمسار القديم مع جرد المحتوى (طبقات Inkscape وخصائص data-*)',r.m.kind==='vec'&&r.m.ds&&r.m.ds.fmt==='svg'&&r.m.ds.l.some(l=>l.n==='الأقاليم'),r.m.ds);
  /* صورة ارتفاعات */
  const png=await p.evaluate(async()=>{const c=document.createElement('canvas');c.width=64;c.height=48;const x=c.getContext('2d'),g=x.createLinearGradient(0,0,64,0);g.addColorStop(0,'#000');g.addColorStop(1,'#fff');x.fillStyle=g;x.fillRect(0,0,64,48);const b=await new Promise(r=>c.toBlob(r,'image/png'));return Array.from(new Uint8Array(await b.arrayBuffer()))});
  await startImport(p,'height.png',Buffer.from(png),'image/png');const si=await summary(p);T('صورة رمادية: التقرير يكتشف أنها خريطة ارتفاعات',si.rows.some(x=>x[0]==='تضاريس'),si.rows);await p.click('#dok');await p.waitForFunction(()=>nav.l==='map',null,{timeout:10000});
  T('وتُستورد كصورة عادية مع ds',await p.evaluate(()=>{const m=mps[mps.length-1];return m.kind==='img'&&!!m.ds&&m.ds.tr===1}));
  await p.evaluate(()=>{nav={l:'novel',nv:nov[0].id};renderLib()});await p.waitForTimeout(200);
  /* GeoTIFF: يُقرأ ويُبلَّغ لكن لا يُستورد كخريطة بعد */
  const before=await p.evaluate(()=>mps.length);await startImport(p,'dem_f32.tif',F['dem_f32.tif'],'image/tiff');await p.waitForSelector('#rdok',{timeout:10000});
  const trep=await p.evaluate(()=>[...document.querySelectorAll('.rdrep .rd-r')].map(r=>r.querySelector('dt').textContent));
  T('GeoTIFF: يظهر تقرير القراءة (الارتفاعات والإطار والنظام)',['الارتفاعات','الإطار','نظام الإحداثيات'].every(k=>trep.includes(k)),trep);
  await p.click('#rdok');await p.waitForTimeout(500);
  T('ولا تُنشأ خريطة، ويُبلَّغ المستخدم برسالة واضحة',(await p.evaluate(()=>mps.length))===before&&await p.evaluate(()=>/GeoTIFF/.test(document.querySelector('#toast').textContent)));
  /* أرشيف بلا معالم */
  const z=new JSZip();z.file('a.txt','x');const zb=await z.generateAsync({type:'nodebuffer'});await startImport(p,'x.zip',zb,'application/zip');await p.waitForTimeout(1500);
  T('أرشيف بلا ملفات خرائط: رسالة خطأ واضحة بلا خريطة',(await p.evaluate(()=>mps.length))===before&&await p.evaluate(()=>document.querySelector('#toast').textContent.length>5));
  T('لا أخطاء JavaScript',p.errs.length===0,p.errs);await c.close()}
 console.log('4) إيقاف القارئ الشامل (الطريقة القديمة)');
 {const c=await b.newContext({viewport:{width:1067,height:712}});const p=await open(c);await p.evaluate(()=>{cfg.rdOn=false;applyCfg()});
  await startImport(p,'mixed.geojson',F['mixed.geojson'],'application/geo+json');const s=await summary(p);T('لا تقرير ولا حفظ للبيانات عند الإيقاف',s.rows.length===0);await confirm(p);
  T('الخريطة تُنشأ بالمسار القديم بلا ds ولا مفاتيح إضافية',await p.evaluate(async()=>{const m=mps[mps.length-1];return m.kind==='vec'&&!m.ds&&!(await getM('mpd_'+m.id))}));
  T('ولا يظهر تبويب «بيانات»',await p.evaluate(()=>{mapDrawer(MV,'reg');return ![...document.querySelectorAll('.ml-t [data-tab]')].some(b=>b.textContent==='بيانات')}));
  T('لا أخطاء JavaScript',p.errs.length===0,p.errs);await c.close()}
 console.log('5) الحذف والاستبدال');
 {const c=await b.newContext({viewport:{width:1067,height:712}});const p=await open(c);
  await startImport(p,'mixed.geojson',F['mixed.geojson'],'application/geo+json');await summary(p);await confirm(p);const id=await p.evaluate(()=>mps[mps.length-1].id);
  await p.evaluate(()=>{const m=mps[mps.length-1];mapMediaDel(m);mps=mps.filter(x=>x!==m);saveLib()});
  T('حذف الخريطة يحذف مفاتيح البيانات والأصل أيضاً',await p.evaluate(async id=>!(await getM('mpd_'+id))&&!(await getM('mpo_'+id)),id));
  T('لا أخطاء JavaScript',p.errs.length===0,p.errs);await c.close()}
 console.log('6) الوضع الآمن وغياب ملف القارئ');
 {for(const mode of ['safe','missing']){const c=await b.newContext({viewport:{width:1067,height:712}});const p=await c.newPage();p.setDefaultTimeout(15000);p.errs=[];p.on('pageerror',e=>p.errs.push(String(e)));
   await p.addInitScript(PRE);if(mode==='safe')await p.addInitScript(()=>localStorage.setItem('w:safe','1'));if(mode==='missing')await p.route('**/js/reader.js',r=>r.abort());
   await p.goto(url());await p.waitForFunction(()=>window.__ready===true);await p.waitForFunction(()=>document.querySelector('#lib').classList.contains('show'));await p.waitForTimeout(400);
   await startImport(p,'mixed.geojson',F['mixed.geojson'],'application/geo+json');const s=await summary(p);await confirm(p);
   T(mode==='safe'?'الوضع الآمن: الاستيراد القديم يعمل بلا تقرير ولا ds':'غياب reader.js: الاستيراد القديم يعمل والتطبيق سليم',s.rows.length===0&&await p.evaluate(()=>{const m=mps[mps.length-1];return m.kind==='vec'&&!m.ds&&MV.svg.querySelectorAll('[data-rg="1"]').length>=3}));
   T('عناصر الخريطة سليمة وregProps القديمة تعمل (data-p)',await p.evaluate(()=>{const el=MV.svg.querySelector('[data-rg="1"]');return Object.keys(regProps(el)).length>0}));
   if(mode==='missing')T('الخطأ مسجَّل باسم الكتلة لا كعطل صامت',await p.evaluate(()=>window.__errs.some(e=>e.includes('block v22'))));
   T('لا أخطاء JavaScript غير مُلتقَطة',p.errs.length===0,p.errs);await c.close()}}
 await b.close();srv.close();console.log(`\nالنتيجة: ${pass} نجح، ${fail} فشل`);process.exit(fail?1:0)})().catch(e=>{console.error(e);process.exit(2)});
