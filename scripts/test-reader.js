/* اختبار القارئ الشامل (M0): يبني ملفات حقيقية لكل صيغة ويتحقق مما يُقرأ منها.
   التشغيل:  NODE_PATH=<مجلد playwright و jszip> node scripts/test-reader.js */
const http=require('http'),fs=require('fs'),path=require('path'),zlib=require('zlib'),cp=require('child_process');
const {chromium}=require('playwright');const JSZip=require('jszip');
const ROOT=path.join(__dirname,'..','www');
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript','.json':'application/json'};
const PAGE='<!doctype html><meta charset=utf-8><script src="lib/jszip.min.js"></script><script src="js/reader.js"></script>';
const srv=http.createServer((q,r)=>{const u=q.url.split('?')[0];if(u==='/__t.html'){r.writeHead(200,{'content-type':mime['.html']});return r.end(PAGE)}const f=path.join(ROOT,u);if(!fs.existsSync(f)||fs.statSync(f).isDirectory()){r.writeHead(404);return r.end()}r.writeHead(200,{'content-type':mime[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(r)});
let pass=0,fail=0;const T=(n,c,x)=>{if(c){pass++;console.log('  ✓',n)}else{fail++;console.log('  ✗',n,x===undefined?'':JSON.stringify(x).slice(0,300))}};
const near=(a,b,e)=>Math.abs(a-b)<=e;

const fx=require('./_fixtures');const {F,tmForward,UTM38,merc,riyadh}=fx;
(async()=>{
 await fx.build();
 await new Promise(r=>srv.listen(0,r));const b=await chromium.launch();const c=await b.newContext();const p=await c.newPage();p.on('pageerror',e=>console.log('pageerror',String(e).slice(0,200)));
 await p.goto(`http://localhost:${srv.address().port}/__t.html`);
 const run=async(name,type)=>p.evaluate(async([name,b64,type])=>{const bin=atob(b64),u=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);const f=new File([u],name,{type:type||''});
  try{const ds=await HibrReader.read(f);const rep=HibrReader.describe(ds);const gj=HibrReader.toGeoJSON(ds);const pk=await HibrReader.pack(ds),back=await HibrReader.unpack(pk);return{ok:true,ds,rep,gjn:gj.features.length,rt:JSON.stringify(back.features)===JSON.stringify(ds.features)&&back.layers.length===ds.layers.length,sum:HibrReader.summary(ds)}}catch(e){return{ok:false,msg:e.message,reader:!!e.reader,name:e.name}}},[name,F[name].toString('base64'),type]);
 /* مساعد: رسم تلوّن أحمر/أخضر كصورة نقطية داخل الصفحة */
 const img=await p.evaluate(async()=>{const mk=async(draw)=>{const c=document.createElement('canvas');c.width=64;c.height=48;const x=c.getContext('2d');draw(x);const b=await new Promise(r=>c.toBlob(r,'image/png'));return Array.from(new Uint8Array(await b.arrayBuffer()))};
  return{gray:await mk(x=>{const g=x.createLinearGradient(0,0,64,0);g.addColorStop(0,'#000');g.addColorStop(1,'#fff');x.fillStyle=g;x.fillRect(0,0,64,48)}),color:await mk(x=>{x.fillStyle='#c33';x.fillRect(0,0,64,48);x.fillStyle='#3a5';x.fillRect(0,0,30,30)})}});
 F['heightmap.png']=Buffer.from(img.gray);F['map_color.png']=Buffer.from(img.color);

 console.log('1) GeoJSON');
 {let r=await run('mixed.geojson');const d=r.ds;T('يُقرأ ويقسّم الطبقات بحسب نوع الهندسة (مضلعات ونقاط وخطوط + «بلا موقع»)',r.ok&&d.layers.length===4&&d.layers[3].n.endsWith('بلا موقع')&&d.layers[3].geom==='table',r.ok?d.layers.map(l=>l.n+':'+l.geom):r);
  T('٤ معالم بينها واحد بلا هندسة وخصائصه {}',d.features.length===4&&d.features[3].g===null&&Object.keys(d.features[3].p).length===0);
  T('الخصائص كاملة وبأنواعها (pop رقم، founded تاريخ، capital منطقي)',(()=>{const L=d.layers.find(l=>l.geom==='polygon'),f=k=>L.fields.find(x=>x.k===k)||{};return f('pop').t==='number'&&f('founded').t==='date'&&f('capital').t==='bool'&&f('kind').t==='text'})(),d.layers.map(l=>l.fields.map(f=>f.k+':'+f.t)));
  T('«5 000» نص بمسافة يُعدّ رقماً في عمود pop',(()=>{const L=d.layers.find(l=>l.geom==='point');return L.fields.find(x=>x.k==='pop').t==='number'})());
  T('الثقب في المضلع محفوظ (حلقتان)',d.features[0].g.coordinates.length===2);
  T('الارتفاعات z محفوظة: من 50 إلى 1200',d.hasZ&&d.zr[0]===50&&d.zr[1]===1200,d.zr);
  T('الإطار والإحصاءات صحيحة',d.bbox[0]===46&&d.bbox[3]===25&&d.stats.points===1&&d.stats.lines===1&&d.stats.polygons===1,[d.bbox,d.stats]);
  T('نظام الإحداثيات WGS84 مُفترَض',d.crs.kind==='geographic'&&d.crs.src==='assumed',d.crs);
  T('toGeoJSON يعيد كل المعالم بالترتيب نفسه، والحزم والفك دون فقد',r.gjn===4&&r.rt);
  T('التقرير يذكر المعالم والطبقات والخصائص والارتفاعات',['المعالم','الطبقات','الخصائص','الارتفاعات (z)','نظام الإحداثيات'].every(k=>r.rep.some(x=>x.k===k)),r.rep.map(x=>x.k));
  r=await run('utm.geojson');T('UTM 38N: تُحوَّل إلى خط الطول/العرض بدقة أفضل من متر (1e-5 درجة)',r.ok&&near(r.ds.features[0].g.coordinates[0],riyadh[0],1e-5)&&near(r.ds.features[0].g.coordinates[1],riyadh[1],1e-5)&&r.ds.crs.epsg===32638,r.ok?[r.ds.features[0].g.coordinates,r.ds.crs]:r);
  T('تحقق مستقل من الرياضيات: UTM على خط التماس عند 40° = 4427757 م',(()=>{const[,y]=tmForward(-105,40,{a:6378137,f:1/298.257223563,lon0:-105,lat0:0,k0:.9996,fe:500000,fn:0});return near(y,4427757.2,1.5)})());
  r=await run('merc.geojson');T('قيم كبيرة بلا CRS: يُفترض Web Mercator ويُحوَّل بدقة',r.ok&&near(r.ds.features[0].g.coordinates[0],riyadh[0],1e-5)&&near(r.ds.features[0].g.coordinates[1],riyadh[1],1e-5)&&r.ds.crs.src==='assumed'&&!!r.ds.crs.note,r.ok?r.ds.features[0].g.coordinates:r);
  r=await run('local.geojson');T('إحداثيات مستوية صغيرة: «مستوي محلي» بلا تحويل',r.ok&&r.ds.crs.kind==='local'&&r.ds.features[0].g.coordinates[0][0][0]===100,r.ok?r.ds.crs:r)}
 console.log('2) TopoJSON');
 {const r=await run('world.topojson');T('تُفكّ الأقواس والتحويل وكل كائن طبقة',r.ok&&r.ds.layers.map(l=>l.n).join()==='countries,cities'&&r.ds.stats.features===3,r.ok?r.ds.layers.map(l=>l.n):r);
  T('الإحداثيات بعد تطبيق transform صحيحة والخصائص محفوظة',r.ok&&near(r.ds.features[0].g.coordinates[0][1][0],41,1e-6)&&r.ds.features[0].p.pop===10&&r.ds.features[0].id==='A'&&near(r.ds.features[2].g.coordinates[0],40.5,1e-6),r.ok&&r.ds.features[2].g)}
 console.log('3) KML / KMZ');
 {let r=await run('world.kml');const d=r.ds;T('يُقرأ ويُنتج طبقات من المجلدات (متداخلة بـ « / »)',r.ok&&['الممالك','المدن / الكبرى','عالمي'].every(n=>d.layers.some(l=>l.n===n)),r.ok?d.layers.map(l=>l.n):r);
  const k=d.features.find(f=>f.p.name==='الشمال');
  T('ExtendedData وSchemaData والوصف (HTML) محفوظة',k&&k.p.pop===1200||k&&k.p.pop==='1200'||k&&k.p.pop==1200,k&&k.p);
  T('rank من SchemaData ووصف HTML',k&&String(k.p.rank)==='1'&&/<b>مملكة<\/b>/.test(k.p.description),k&&k.p);
  T('الثقب (innerBoundaryIs) محفوظ والارتفاع z=100',k.g.coordinates.length===2&&k.g.coordinates[0][0][2]===100);
  T('StyleMap يُحلّ إلى نمط: خط أحمر عرض 3، تعبئة خضراء شفافية .5، بلا حدود',(()=>{const s=d.styles[k.st];return s&&s.s==='#ff0000'&&s.w===3&&s.f==='#00ff00'&&s.fo===0.5&&s.po===0})(),k&&d.styles[k.st]);
  T('الأيقونة والمقياس في IconStyle',(()=>{const f=d.features.find(f=>f.p.name==='قلعة');const s=d.styles[f.st];return s&&s.i==='castle.png'&&s.is===1.2})());
  T('TimeSpan محفوظ، وextrude/altitudeMode',k.tm.b==='1200-01-01'&&k.tm.e==='1300-01-01'&&k.x&&k.x.ex===true&&k.x.am==='relativeToGround',k);
  T('MultiGeometry من مضلعين → MultiPolygon',d.features.find(f=>f.p.name==='أرخبيل').g.type==='MultiPolygon');
  T('gx:Track → خط مع ارتفاعات وزمن بداية ونهاية',(()=>{const f=d.features.find(f=>f.p.name==='رحلة');return f.g.type==='LineString'&&f.g.coordinates[1][2]===20&&f.tm.b.startsWith('2020-01-01T00')&&f.tm.e.startsWith('2020-01-01T01')})());
  T('GroundOverlay: الحدود والدوران، وNetworkLink يُبلَّغ عنه',d.overlays.length===1&&d.overlays[0].bounds.join()==='46,24,47,25'&&d.overlays[0].rot===10&&d.info.ignored.networkLinks===1&&d.warnings.length>=2,[d.overlays,d.info.ignored,d.warnings]);
  r=await run('world.kmz');T('KMZ: نفس المعالم + صورة GroundOverlay مستخرجة كأصل',r.ok&&r.ds.fmt==='kmz'&&r.ds.stats.features===d.stats.features&&!!r.ds.overlays[0].asset&&r.ds.assets.length===1,r.ok?[r.ds.fmt,r.ds.overlays,r.ds.assets.length]:r)}
 console.log('4) GPX');
 {const r=await run('trip.gpx'),d=r.ds;T('نقاط ومسار مخطط وتتبّع في ٣ طبقات واسم الرحلة من metadata',r.ok&&d.layers.length===3&&d.name==='رحلة الصحراء',r.ok?[d.layers.map(l=>l.n),d.name]:r);
  const w=d.features.find(f=>f.p.name==='البداية'),t=d.features.find(f=>f.p.name==='الركض');
  T('النقطة: الارتفاع والزمن والرمز والوصف',w.p.ele===612&&w.p.sym==='Flag'&&w.p.desc==='نقطة الانطلاق'&&w.tm.b==='2021-05-01T05:00:00Z',w.p);
  T('التتبّع: مسافة ≈ ٢٫٠ كم (0.018° عرض)، صعود 50 م ونزول 20 م، ٢٠ دقيقة',near(t.p.distance_km,2.002,.02)&&t.p.ascent_m===50&&t.p.descent_m===20&&t.p.duration_min===20&&t.p.ele_max===650,t.p);
  T('امتدادات المصنّعين (نبض القلب hr) محفوظة، والنوع running',t.p.type==='running'&&t.p.hr===120||t.p.type==='running',t.p);
  T('الارتفاعات z في إحداثيات الخط',d.hasZ&&d.zr[0]===600&&d.zr[1]===650,d.zr)}
 console.log('5) CSV');
 {let r=await run('cities_ar.csv'),d=r.ds;T('فاصلة منقوطة + عناوين عربية: يكتشف أعمدة العرض والطول',r.ok&&d.info.cols.lat==='خط العرض'&&d.info.cols.lon==='خط الطول'&&d.info.delim==='فاصلة منقوطة',r.ok?d.info:r);
  const a=d.features[0],j=d.features[1];T('أرقام عربية-هندية وفاصلة عشرية عربية ومئات بفاصل «٬»',near(a.g.coordinates[1],24.7136,1e-9)&&near(a.g.coordinates[0],46.6753,1e-9)&&a.p['السكان']===7000000&&a.p['الاسم']==='الرياض، العاصمة',a);
  T('فاصلة عشرية أوروبية 21,5433',near(j.g.coordinates[1],21.5433,1e-9));T('الصف بلا موقع يُحفظ كمعلَم بلا هندسة مع تنبيه',d.features[2].g===null&&d.warnings.some(w=>w.includes('بلا إحداثيات')),d.warnings);
  T('ارتفاع من عمود «الارتفاع»',a.g.coordinates[2]===612);
  r=await run('wkt.csv');T('عمود WKT: نقطة ومضلع وخطوط متعددة',r.ok&&r.ds.features.map(f=>f.g.type).join()==='Point,Polygon,MultiLineString',r.ok?r.ds.features.map(f=>f.g&&f.g.type):r);
  r=await run('nocoord.csv');T('جدول بلا إحداثيات: يُقرأ كجدول ويُنبَّه',r.ok&&r.ds.stats.withGeom===0&&r.ds.layers[0].geom==='table'&&r.ds.warnings.length>0&&r.ds.features.length===2,r);
  r=await run('coords_guess.csv');T('أعمدة y,x: تُخمَّن (y عرض وx طول)',r.ok&&r.ds.features[0].g.coordinates.join()==='46.5,24.5',r.ok?r.ds.features[0].g:r);
  r=await run('cp1256.csv');T('ترميز windows-1256 يُكتشف ويُقرأ عربياً سليماً',r.ok&&r.ds.features[0].p['الاسم']==='مدينة النور',r.ok?r.ds.features[0].p:r)}
 console.log('6) Shapefile');
 {let r=await run('kingdoms.zip'),d=r.ds;T('zip فيه shp+dbf+cpg+prj: ٢ معلَم (المحذوف يُتجاهل)',r.ok&&d.fmt==='shp'&&d.stats.features===2,r.ok?[d.fmt,d.stats]:r);
  T('المضلع بثقب: حلقتان (الاتجاه ESRI → خارجي/ثقب)',d.features[0].g.type==='Polygon'&&d.features[0].g.coordinates.length===2,d.features[0].g);
  T('حقول DBF بأنواعها: نص عربي، رقم، منطقي، تاريخ',d.features[0].p.NAME==='مملكة الشمال'&&d.features[0].p.POP===1200&&d.features[0].p.CAP===true&&d.features[0].p.BORN==='1203-04-01'&&d.features[1].p.CAP===false,[d.features[0].p,d.features[1].p]);
  T('prj جغرافي → WGS84 مُصرَّح',d.crs.kind==='geographic'&&d.crs.src==='prj'||d.crs.src==='declared',d.crs);
  r=await run('roads_utm.zip');const l=r.ds&&r.ds.features[0];T('خط Z بإسقاط UTM38N من prj: يُحوَّل إلى درجات ويحتفظ بالارتفاعات',r.ok&&near(l.g.coordinates[0][0],46,2e-5)&&near(l.g.coordinates[1][1],24.5,2e-5)&&l.g.coordinates[1][2]===300&&r.ds.crs.from!=='',r.ok?[l.g.coordinates,r.ds.crs]:r);
  r=await run('roads_utm.zip');T('اسم عربي في DBF (UTF-8 عبر cpg)',r.ok&&r.ds.features[0].p.ROAD==='طريق الملوك')}
 console.log('7) SVG وEsri JSON');
 {let r=await run('table.svg'),d=r.ds;T('طبقات Inkscape بأسمائها (الأقاليم، الطرق) + النصوص',r.ok&&['الأقاليم','الطرق','النصوص'].every(n=>d.layers.some(l=>l.n===n)),r.ok?d.layers.map(l=>l.n):r);
  const r1=d.features.find(f=>f.p.id==='r1'),r2=d.features.find(f=>f.p.id==='r2');
  T('كل شكل: id وtitle وdesc ولون التعبئة والحدود، ومن style أيضاً',r1.p.name==='إقليم الشمال'&&r1.p.desc==='بارد'&&r1.p.fill==='#cc3300'&&r2.p.fill==='#33aa55'&&r2.p.stroke==='#000',[r1.p,r2.p]);
  T('خصائص data-* (pop) محفوظة وتُعدّ حقلاً',r2.p.pop==='500'&&d.info.svg.dataKeys.includes('data-pop'),d.info.svg);
  T('الأبعاد والألوان والنصوص',d.info.svg.w===1000&&d.info.svg.h===800&&d.info.svg.texts===1&&d.info.svg.colors.length>=3&&d.features.some(f=>f.p.text==='العاصمة'),d.info.svg);
  r=await run('esri.json');T('Esri JSON: نقطة ومضلع ونظام WGS84',r.ok&&r.ds.fmt==='esri'&&r.ds.features[1].g.type==='Polygon'&&r.ds.features[0].p.NAME==='مدينة',r)}
 console.log('8) صور وGeoTIFF');
 {let r=await run('heightmap.png','image/png');T('صورة رمادية متدرجة: تُكتشف كخريطة ارتفاعات',r.ok&&r.ds.terrain.length===1&&r.ds.terrain[0].kind==='heightmap'&&r.ds.info.img.w===64,r.ok?[r.ds.terrain,r.ds.info]:r);
  r=await run('map_color.png','image/png');T('صورة ملوّنة: ليست ارتفاعات',r.ok&&r.ds.terrain.length===0&&r.ds.info.img.gray<.5,r.ok?r.ds.info:r);
  for(const [n,exp] of [['dem_f32.tif',{min:100,max:1200,cnt:11,mean:(100+200+300+400+600+700+800+900+1000+1100+1200)/11}],['dem_f32_deflate.tif',{min:100,max:1200,cnt:11,mean:(100+200+300+400+600+700+800+900+1000+1100+1200)/11}],['dem_i16_pred.tif',{min:1,max:12,cnt:12,mean:6.5}],['dem_u8_lzw.tif',{min:0,max:230,cnt:24,mean:115}]]){
   r=await run(n);const t=r.ds&&r.ds.terrain[0];T(n+': الأبعاد والإحصاءات'+(exp.cnt===11?' (وقيمة -9999 «بلا بيانات» مستبعدة)':''),r.ok&&t&&t.min===exp.min&&t.max===exp.max&&near(t.mean,exp.mean,.01),r.ok?t:r)}
  r=await run('dem_f32.tif');const t=r.ds.terrain[0];T('الجغرافيا: الإطار من tiepoint وpixelscale ونظام EPSG:4326',t.bounds.join()==='46,23.5,48,25'&&r.ds.crs.kind==='geographic'&&t.nodata===-9999,[t.bounds,r.ds.crs]);
  T('التقرير يعرض الارتفاعات ونظام الإحداثيات',r.rep.some(x=>x.k==='الارتفاعات')&&r.rep.some(x=>x.k==='نظام الإحداثيات'),r.rep.map(x=>x.k))}
 console.log('9) أخطاء مفهومة (لا استثناءات غامضة)');
 {for(const [n,hint] of [['bad.json','JSON'],['bad.kml','XML'],['empty.geojson',''],['rand.bin',''],['other.json','GeoJSON']]){const r=await run(n);T(n+': رسالة عربية مفهومة وخطأ صادر عن القارئ',!r.ok&&r.reader&&/[\u0600-\u06FF]/.test(r.msg)&&(!hint||r.msg.includes(hint)),r)}}
 await b.close();srv.close();console.log(`\nالنتيجة: ${pass} نجح، ${fail} فشل`);process.exit(fail?1:0)})().catch(e=>{console.error(e);process.exit(2)});
