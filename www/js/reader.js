/* حبر · القارئ الشامل لملفات الخرائط (M0)
   يقرأ كل ما في الملف (معالم، خصائص، ارتفاعات، أنماط، طبقات، صور) ويطبّعه إلى «مجموعة بيانات» واحدة
   دون تسطيحه إلى SVG. لا يعتمد على شيء سوى JSZip (لـ KMZ وShapefile) ومتصفح حديث. */
(function(root){'use strict';
const D2R=Math.PI/180;
const HR={v:1};
const ERR=m=>{const e=new Error(m);e.reader=true;return e};

/* ============================ أدوات عامة ============================ */
const extOf=n=>((String(n||'').split('?')[0].match(/\.([A-Za-z0-9]+)$/)||[])[1]||'').toLowerCase();
const baseOf=n=>String(n||'').replace(/\.[^.]+$/,'');
const AD={'٠':'0','١':'1','٢':'2','٣':'3','٤':'4','٥':'5','٦':'6','٧':'7','٨':'8','٩':'9','۰':'0','۱':'1','۲':'2','۳':'3','۴':'4','۵':'5','۶':'6','۷':'7','۸':'8','۹':'9'};
const digits=s=>String(s).replace(/[٠-٩۰-۹]/g,c=>AD[c]);
function toNum(v){if(typeof v==='number')return isFinite(v)?v:NaN;if(v==null)return NaN;let s=digits(v).trim().replace(/[٬\s]/g,'').replace(/٫/g,'.');if(!s)return NaN;if(/^-?\d+,\d+$/.test(s))s=s.replace(',','.');else s=s.replace(/,/g,'');return /^[-+]?(\d+\.?\d*|\.\d+)([eE][-+]?\d+)?$/.test(s)?parseFloat(s):NaN}
function decode(u8){
 if(u8.length>=3&&u8[0]===0xEF&&u8[1]===0xBB&&u8[2]===0xBF)return new TextDecoder('utf-8').decode(u8.subarray(3));
 if(u8.length>=2&&u8[0]===0xFF&&u8[1]===0xFE)return new TextDecoder('utf-16le').decode(u8.subarray(2));
 if(u8.length>=2&&u8[0]===0xFE&&u8[1]===0xFF)return new TextDecoder('utf-16be').decode(u8.subarray(2));
 try{return new TextDecoder('utf-8',{fatal:true}).decode(u8)}catch(e){}
 try{return new TextDecoder('windows-1256').decode(u8)}catch(e){return new TextDecoder('latin1').decode(u8)}}
const bytesOf=async f=>new Uint8Array(await f.arrayBuffer());
const textOf=async f=>decode(await bytesOf(f));
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const round=(x,d)=>{const k=Math.pow(10,d);return Math.round(x*k)/k};
async function gunzip(blob){return new Response(blob.stream().pipeThrough(new DecompressionStream('gzip'))).text()}
async function gzip(str){return new Response(new Blob([str]).stream().pipeThrough(new CompressionStream('gzip'))).blob()}
async function inflate(u8,fmt){return new Uint8Array(await new Response(new Blob([u8]).stream().pipeThrough(new DecompressionStream(fmt||'deflate'))).arrayBuffer())}

/* ============================ نظم الإحداثيات ============================ */
const ELL={wgs84:{a:6378137,f:1/298.257223563},grs80:{a:6378137,f:1/298.257222101},intl:{a:6378388,f:1/297},clarke80:{a:6378249.145,f:1/293.465},clarke66:{a:6378206.4,f:1/294.9786982}};
function tmInverse(p){const a=p.a,f=p.f,e2=f*(2-f),ep2=e2/(1-e2),k0=p.k0,lon0=p.lon0*D2R,lat0=p.lat0*D2R,e4=e2*e2,e6=e4*e2;
 const mer=phi=>a*((1-e2/4-3*e4/64-5*e6/256)*phi-(3*e2/8+3*e4/32+45*e6/1024)*Math.sin(2*phi)+(15*e4/256+45*e6/1024)*Math.sin(4*phi)-(35*e6/3072)*Math.sin(6*phi));
 const M0=mer(lat0),s1=Math.sqrt(1-e2),e1=(1-s1)/(1+s1),den=a*(1-e2/4-3*e4/64-5*e6/256);
 return(x,y)=>{const M=M0+(y-p.fn)/k0,mu=M/den;
  const phi1=mu+(3*e1/2-27*Math.pow(e1,3)/32)*Math.sin(2*mu)+(21*e1*e1/16-55*Math.pow(e1,4)/32)*Math.sin(4*mu)+(151*Math.pow(e1,3)/96)*Math.sin(6*mu)+(1097*Math.pow(e1,4)/512)*Math.sin(8*mu);
  const s=Math.sin(phi1),c=Math.cos(phi1),t=Math.tan(phi1),C1=ep2*c*c,T1=t*t,N1=a/Math.sqrt(1-e2*s*s),R1=a*(1-e2)/Math.pow(1-e2*s*s,1.5),D=(x-p.fe)/(N1*k0);
  const phi=phi1-(N1*t/R1)*(D*D/2-(5+3*T1+10*C1-4*C1*C1-9*ep2)*Math.pow(D,4)/24+(61+90*T1+298*C1+45*T1*T1-252*ep2-3*C1*C1)*Math.pow(D,6)/720);
  const lam=lon0+(D-(1+2*T1+C1)*Math.pow(D,3)/6+(5-2*C1+28*T1-3*C1*C1+8*ep2+24*T1*T1)*Math.pow(D,5)/120)/c;
  return[lam/D2R,phi/D2R]}}
const mercSph=(x,y)=>{const R=6378137;return[x/R/D2R,(2*Math.atan(Math.exp(y/R))-Math.PI/2)/D2R]};
function mercEll(a,f){const e=Math.sqrt(f*(2-f));return(x,y)=>{const t=Math.exp(-y/a);let phi=Math.PI/2-2*Math.atan(t);for(let i=0;i<8;i++){const sp=Math.sin(phi);phi=Math.PI/2-2*Math.atan(t*Math.pow((1-e*sp)/(1+e*sp),e/2))}return[x/a/D2R,phi/D2R]}}
const utm=(zone,south,el)=>({kind:'projected',name:'UTM '+zone+(south?'S':'N'),fn:tmInverse({a:(el||ELL.wgs84).a,f:(el||ELL.wgs84).f,lon0:zone*6-183,lat0:0,k0:.9996,fe:500000,fn:south?1e7:0})});
function epsgCrs(code){const c=+code;if(!c)return null;let r=null;
 if([4326,4269,4258,4283,4674,4490,4979,4617,4322,4121,4230,4181,4312,4140,4167,4756,4759].includes(c))r={kind:'geographic'};
 else if([3857,900913,3785,102100,102113].includes(c))r={kind:'projected',name:'Web Mercator',fn:mercSph};
 else if(c===3395)r={kind:'projected',name:'World Mercator',fn:mercEll(ELL.wgs84.a,ELL.wgs84.f)};
 else if(c>=32601&&c<=32660)r=utm(c-32600,false);else if(c>=32701&&c<=32760)r=utm(c-32700,true);
 else if(c>=25828&&c<=25838)r=utm(c-25800,false,ELL.grs80);
 else if(c>=26901&&c<=26923)r=utm(c-26900,false,ELL.grs80);else if(c>=26701&&c<=26723)r=utm(c-26700,false,ELL.clarke66);
 else if(c>=28348&&c<=28358)r=utm(c-28300,true,ELL.grs80);else if(c>=7846&&c<=7859)r=utm(c-7800,true,ELL.grs80);
 else if(c>=20135&&c<=20138)r=utm(c-20100,false,ELL.clarke80);
 else if(c>=20437&&c<=20439)r=utm(c-20400,false,ELL.intl);else if(c>=23028&&c<=23038)r=utm(c-23000,false,ELL.intl);
 if(r){r.epsg=c;r.name=r.name||('EPSG:'+c);r.unit=1}return r}
function wktCrs(w){w=String(w||'');if(!w.trim())return null;
 const auth=[...w.matchAll(/AUTHORITY\["EPSG","(\d+)"\]/g)].map(m=>+m[1]),isProj=/PROJCS\[/i.test(w),isGeo=/GEOGCS\[/i.test(w);
 if(isProj){const last=auth[auth.length-1],e=last&&epsgCrs(last);if(e&&e.kind==='projected')return Object.assign(e,{src:'prj',note:'من ملف prj'});}
 if(isGeo&&!isProj)return{kind:'geographic',name:(w.match(/GEOGCS\["([^"]+)"/)||[])[1]||'جغرافي',src:'prj'};
 if(!isProj)return null;
 const pj=(w.match(/PROJECTION\["([^"]+)"\]/)||[])[1]||'',par={};for(const m of w.matchAll(/PARAMETER\["([^"]+)",\s*([-\d.eE+]+)\]/g))par[m[1].toLowerCase()]=+m[2];
 const units=[...w.matchAll(/UNIT\["([^"]*)",\s*([-\d.eE+]+)/g)],uf=units.length?+units[units.length-1][2]:1;
 const sph=(w.match(/SPHEROID\["[^"]*",\s*([\d.]+),\s*([\d.]+)/)||[]),a=+sph[1]||6378137,invf=+sph[2],f=invf?1/invf:1/298.257223563;
 const pname=(w.match(/PROJCS\["([^"]+)"/)||[])[1]||pj;
 if(/transverse_mercator|gauss_kruger/i.test(pj)){return{kind:'projected',name:pname,src:'prj',unit:uf,fn:tmInverse({a,f,lon0:par.central_meridian||0,lat0:par.latitude_of_origin||0,k0:par.scale_factor!=null?par.scale_factor:1,fe:par.false_easting||0,fn:par.false_northing||0})}}
 if(/mercator_auxiliary|popular_visualisation|pseudo/i.test(pj+pname))return{kind:'projected',name:pname,src:'prj',unit:uf,fn:mercSph};
 if(/^mercator/i.test(pj))return{kind:'projected',name:pname,src:'prj',unit:uf,fn:mercEll(a,f)};
 return{kind:'unsupported',name:pname||pj,src:'prj'}}
function crsFromGeoJSON(c){if(!c)return null;let n=c.properties&&c.properties.name||c.name||'';n=String(n);
 if(/CRS84|OGC:1\.3:CRS84/i.test(n))return{kind:'geographic',name:'WGS84',src:'declared'};
 const m=n.match(/EPSG:{1,2}(\d+)/i);if(m){const r=epsgCrs(m[1]);if(r)return Object.assign(r,{src:'declared'});return{kind:'unsupported',name:'EPSG:'+m[1],src:'declared'}}return null}

/* ============================ بناء مجموعة البيانات ============================ */
function newDS(fmt,file){return{v:1,fmt,file:{name:file&&file.name||'',size:file&&file.size||0,ext:extOf(file&&file.name)},name:baseOf(file&&file.name)||'خريطة',crs:null,bbox:null,hasZ:false,zr:null,
 layers:[],features:[],styles:{},overlays:[],terrain:[],assets:[],warnings:[],info:{},stats:{}}}
const layerOf=(ds,name,geom)=>{let i=ds.layers.findIndex(l=>l.n===name);if(i<0){ds.layers.push({n:name,geom:geom||'',c:0,fields:[]});i=ds.layers.length-1}return i};
const FAM={Point:'point',MultiPoint:'point',LineString:'line',MultiLineString:'line',Polygon:'polygon',MultiPolygon:'polygon'};
function walkC(c,fn){if(typeof c[0]==='number')fn(c);else for(const x of c)walkC(x,fn)}
function geomFamily(g){if(!g)return'';if(g.type==='GeometryCollection'){const s=new Set((g.geometries||[]).map(geomFamily));return s.size===1?[...s][0]:'mixed'}return FAM[g.type]||''}
/* يضيف معلَماً: g بإحداثيات خام (تُسقَط لاحقاً في finalize) */
function addFeat(ds,layer,g,p,extra){const f=Object.assign({l:layer,p:p||{},g:g||null},extra||{});ds.features.push(f);return f}

function fieldStats(ds){
 ds.layers.forEach((L,li)=>{const cols=new Map(),feats=ds.features.filter(f=>f.l===li);L.c=feats.length;
  for(const f of feats)for(const k in f.p){let c=cols.get(k);if(!c){c={k,n:0,num:0,bool:0,date:0,min:Infinity,max:-Infinity,u:new Set(),s:[]};cols.set(k,c)}const v=f.p[k];if(v===null||v===undefined||v==='')continue;c.n++;
   if(typeof v==='number'){c.num++;if(v<c.min)c.min=v;if(v>c.max)c.max=v}else if(typeof v==='boolean')c.bool++;else if(typeof v==='string'){const t=toNum(v);if(isFinite(t)&&v.trim()!==''&&!/^0\d/.test(v.trim())){c.num++;if(t<c.min)c.min=t;if(t>c.max)c.max=t}else if(/^\d{4}-\d{2}-\d{2}([T ]\d{2}:\d{2})?/.test(v))c.date++}
   if(c.u.size<200)c.u.add(typeof v==='object'?JSON.stringify(v):v);if(c.s.length<3){const sv=typeof v==='object'?JSON.stringify(v):String(v);if(sv.length<=60&&!c.s.includes(sv))c.s.push(sv)}}
  L.fields=[...cols.values()].map(c=>({k:c.k,t:c.n&&c.bool===c.n?'bool':c.n&&c.date===c.n?'date':c.n&&c.num===c.n?'number':'text',n:c.n,u:c.u.size,a:isFinite(c.min)?c.min:undefined,b:isFinite(c.max)?c.max:undefined,s:c.s}))})}

/* إسقاط الإحداثيات إلى خط الطول/العرض عند اللزوم، وحساب الإطار والارتفاعات والإحصاءات */
function finalize(ds,declared){
 let mnx=1e300,mxx=-1e300,mny=1e300,mxy=-1e300,n=0,zmn=1e300,zmx=-1e300,zc=0;
 const scan=(fn)=>{for(const f of ds.features)if(f.g)fn(f.g)};
 const each=(g,fn)=>{if(g.type==='GeometryCollection')g.geometries.forEach(x=>each(x,fn));else if(g.coordinates)walkC(g.coordinates,fn)};
 scan(g=>each(g,p=>{if(isFinite(p[0])&&isFinite(p[1])){n++;if(p[0]<mnx)mnx=p[0];if(p[0]>mxx)mxx=p[0];if(p[1]<mny)mny=p[1];if(p[1]>mxy)mxy=p[1]}}));
 let crs=declared||ds.crs||null;
 if(n){const geo=mnx>=-180.0001&&mxx<=180.0001&&mny>=-90.0001&&mxy<=90.0001;
  if(!crs||crs.kind==='unsupported'&&geo){ if(geo){crs={kind:'geographic',name:'WGS84',src:crs&&crs.kind==='unsupported'?'assumed':'assumed'}}
   else{const big=Math.max(Math.abs(mnx),Math.abs(mxx),Math.abs(mny),Math.abs(mxy));
    if(big>1e5&&big<=20037509){crs=Object.assign(epsgCrs(3857),{src:'assumed',note:'القيم كبيرة فافتُرض Web Mercator (EPSG:3857). إن كانت خريطة مستوية فتجاهل هذا.'})}
    else crs={kind:'local',name:'مستوي محلي',src:'assumed',note:'إحداثيات مستوية بلا نظام جغرافي (خريطة مرسومة أو بكسلات).'}}}
  else if(crs.kind==='geographic'&&!geo){crs={kind:'local',name:'مستوي محلي',src:'assumed',note:'ادّعى الملف أنه جغرافي لكن القيم خارج النطاق، فعُوملت كإحداثيات مستوية.'}}}
 if(crs&&crs.kind==='unsupported'){ds.warnings.push('نظام الإحداثيات «'+crs.name+'» غير مدعوم بعد، فعُوملت الإحداثيات كمستوية.');crs={kind:'local',name:'مستوي محلي (من '+crs.name+')',src:'assumed'}}
 if(crs&&crs.kind==='projected'&&crs.fn){const fn=crs.fn,u=crs.unit||1;
  scan(g=>each(g,p=>{const r=fn(p[0]*u,p[1]*u);p[0]=r[0];p[1]=r[1]}));
  mnx=1e300;mxx=-1e300;mny=1e300;mxy=-1e300;scan(g=>each(g,p=>{if(p[0]<mnx)mnx=p[0];if(p[0]>mxx)mxx=p[0];if(p[1]<mny)mny=p[1];if(p[1]>mxy)mxy=p[1]}))}
 const dec=crs&&(crs.kind==='geographic'||crs.kind==='projected')?7:3;
 scan(g=>each(g,p=>{p[0]=round(p[0],dec);p[1]=round(p[1],dec);if(p.length>2){if(isFinite(p[2])){zc++;if(p[2]<zmn)zmn=p[2];if(p[2]>zmx)zmx=p[2];p[2]=round(p[2],2)}else p.length=2}}));
 ds.crs=crs?{kind:crs.kind==='projected'?'geographic':crs.kind,name:crs.name||'',epsg:crs.epsg||0,src:crs.src||'',note:crs.note||'',from:crs.kind==='projected'?(crs.name||'projected'):''}:null;
 ds.bbox=n?[round(mnx,dec),round(mny,dec),round(mxx,dec),round(mxy,dec)]:ds.bbox||null;
 ds.hasZ=zc>0;ds.zr=zc?[round(zmn,2),round(zmx,2)]:null;
 let pt=0,ln=0,pg=0,vx=0;ds.features.forEach(f=>{if(!f.g)return;const fm=geomFamily(f.g);if(fm==='point')pt++;else if(fm==='line')ln++;else if(fm==='polygon')pg++;else pt++;each(f.g,()=>vx++)});
 ds.stats={features:ds.features.length,points:pt,lines:ln,polygons:pg,vertices:vx,withGeom:ds.features.filter(f=>f.g).length};
 /* تحديد نوع هندسة كل طبقة */
 ds.layers.forEach((L,i)=>{const s=new Set();ds.features.forEach(f=>{if(f.l===i&&f.g)s.add(geomFamily(f.g))});L.geom=s.size===0?'table':s.size===1?[...s][0]:'mixed'});
 fieldStats(ds);return ds}

/* GeoJSON خارج: بترتيب المعالم نفسه (فهرس المعلَم = رقمه في ds.features) */
HR.toGeoJSON=function(ds,li){const feats=[];ds.features.forEach((f,i)=>{if(li!=null&&f.l!==li)return;feats.push({type:'Feature',id:f.id,properties:f.p,geometry:f.g})});return{type:'FeatureCollection',features:feats}};
HR.toGeoJSONFull=function(ds){return{type:'FeatureCollection',name:ds.name,crs:{type:'name',properties:{name:'urn:ogc:def:crs:OGC:1.3:CRS84'}},features:ds.features.map(f=>({type:'Feature',id:f.id,properties:Object.assign({},f.p,{_layer:(ds.layers[f.l]||{}).n||''}),geometry:f.g}))}};

/* ============================ GeoJSON ============================ */
const FNAME={point:'نقاط',line:'خطوط',polygon:'مضلعات',mixed:'معالم مختلطة','':'بلا موقع'};
function readGeoJSON(ds,j){
 let feats;if(j.type==='FeatureCollection')feats=Array.isArray(j.features)?j.features:[];else if(j.type==='Feature')feats=[j];else feats=[{type:'Feature',properties:{},geometry:j}];
 const declared=crsFromGeoJSON(j.crs);const fams=new Set();feats.forEach(f=>{if(f&&f.geometry)fams.add(geomFamily(f.geometry))});
 const split=fams.size>1;let skipped=0;
 feats.forEach(f=>{if(!f||typeof f!=='object'){skipped++;return}const g=f.geometry||null,fm=g?geomFamily(g):'';
  const li=layerOf(ds,split?ds.name+' · '+FNAME[fm]:ds.name);
  let p=f.properties;if(p===null||typeof p!=='object'||Array.isArray(p))p=p==null?{}:{value:p};
  addFeat(ds,li,g,p,f.id!=null?{id:f.id}:null)});
 if(skipped)ds.warnings.push('تجاهلتُ '+skipped+' عنصراً غير صالح داخل القائمة.');
 return declared}

/* ============================ TopoJSON ============================ */
function readTopo(ds,t){
 const tr=t.transform,arcs=(t.arcs||[]).map(a=>{let x=0,y=0;return a.map(p=>{if(tr){x+=p[0];y+=p[1];return[x*tr.scale[0]+tr.translate[0],y*tr.scale[1]+tr.translate[1]].concat(p.length>2?[p[2]]:[])}return p.slice()})});
 const arcPts=i=>i>=0?arcs[i]:arcs[~i].slice().reverse();
 const stitch=ix=>{const o=[];ix.forEach((i,k)=>{const a=arcPts(i);for(let j=k?1:0;j<a.length;j++)o.push(a[j].slice())});return o};
 const pt=c=>tr?[c[0]*tr.scale[0]+tr.translate[0],c[1]*tr.scale[1]+tr.translate[1]].concat(c.length>2?[c[2]]:[]):c.slice();
 const geom=g=>{if(!g)return null;switch(g.type){
  case'Point':return{type:'Point',coordinates:pt(g.coordinates)};
  case'MultiPoint':return{type:'MultiPoint',coordinates:g.coordinates.map(pt)};
  case'LineString':return{type:'LineString',coordinates:stitch(g.arcs)};
  case'MultiLineString':return{type:'MultiLineString',coordinates:g.arcs.map(stitch)};
  case'Polygon':return{type:'Polygon',coordinates:g.arcs.map(stitch)};
  case'MultiPolygon':return{type:'MultiPolygon',coordinates:g.arcs.map(r=>r.map(stitch))};
  case'GeometryCollection':return{type:'GeometryCollection',geometries:(g.geometries||[]).map(geom).filter(Boolean)};
  default:return null}};
 Object.keys(t.objects||{}).forEach(k=>{const o=t.objects[k],li=layerOf(ds,k);
  const one=g=>{const p=g.properties&&typeof g.properties==='object'?g.properties:{};addFeat(ds,li,geom(g),p,g.id!=null?{id:g.id}:null)};
  if(o.type==='GeometryCollection')(o.geometries||[]).forEach(one);else one(o)});
 return null}

/* ============================ XML مساعدات ============================ */
function xmlDoc(text,what){const d=new DOMParser().parseFromString(text,'application/xml');if(d.getElementsByTagName('parsererror').length)throw ERR('ملف '+what+' غير صالح (XML معطوب)');return d}
const kids=(el,ln)=>[...el.children].filter(c=>c.localName===ln);
const kid=(el,ln)=>[...el.children].find(c=>c.localName===ln)||null;
const ktxt=(el,ln)=>{const k=kid(el,ln);return k?k.textContent.trim():''};
const desc=(el,ln)=>[...el.getElementsByTagName('*')].filter(c=>c.localName===ln);

/* ============================ KML / KMZ ============================ */
function kmlColor(s){s=String(s||'').trim();if(!/^[0-9a-fA-F]{8}$/.test(s))return null;const a=parseInt(s.slice(0,2),16)/255,b=s.slice(2,4),g=s.slice(4,6),r=s.slice(6,8);return{c:'#'+r+g+b,o:round(a,2)}}
function kmlCoords(s){const o=[];String(s||'').trim().split(/\s+/).forEach(t=>{if(!t)return;const a=t.split(',').map(Number);if(a.length>=2&&isFinite(a[0])&&isFinite(a[1])){if(a.length>=3&&isFinite(a[2]))o.push([a[0],a[1],a[2]]);else o.push([a[0],a[1]])}});return o}
function kmlGeom(el){
 const ln=el.localName;
 const meta=e=>({am:ktxt(e,'altitudeMode')||ktxt(e,'gx:altitudeMode')||'',ex:ktxt(e,'extrude')==='1'});
 if(ln==='Point'){const c=kmlCoords(kid(el,'coordinates')&&kid(el,'coordinates').textContent);return c[0]?{g:{type:'Point',coordinates:c[0]},m:meta(el)}:null}
 if(ln==='LineString'||ln==='LinearRing'){const c=kmlCoords(ktxt(el,'coordinates'));return c.length>1?{g:{type:'LineString',coordinates:c},m:meta(el)}:null}
 if(ln==='Polygon'){const ob=kid(el,'outerBoundaryIs'),rg=[];const ring=b=>{const lr=b&&kid(b,'LinearRing');return lr?kmlCoords(ktxt(lr,'coordinates')):[]};const o=ring(ob);if(o.length<3)return null;rg.push(o);kids(el,'innerBoundaryIs').forEach(b=>{const r=ring(b);if(r.length>=3)rg.push(r)});return{g:{type:'Polygon',coordinates:rg},m:meta(el)}}
 if(ln==='Track'){const cs=[],ts=[];[...el.children].forEach(c=>{if(c.localName==='coord'){const a=c.textContent.trim().split(/\s+/).map(Number);if(a.length>=2&&isFinite(a[0])&&isFinite(a[1]))cs.push(a.length>=3&&isFinite(a[2])?[a[0],a[1],a[2]]:[a[0],a[1]])}else if(c.localName==='when')ts.push(c.textContent.trim())});return cs.length>1?{g:{type:'LineString',coordinates:cs},m:meta(el),times:ts}:null}
 if(ln==='MultiTrack'){const parts=[];let ts=[];kids(el,'Track').forEach(t=>{const r=kmlGeom(t);if(r){parts.push(r.g.coordinates);ts=ts.concat(r.times||[])}});return parts.length?{g:parts.length===1?{type:'LineString',coordinates:parts[0]}:{type:'MultiLineString',coordinates:parts},m:meta(el),times:ts}:null}
 if(ln==='MultiGeometry'){const gs=[];let m={am:'',ex:false},times=[];[...el.children].forEach(c=>{if(['Point','LineString','LinearRing','Polygon','MultiGeometry','Track','MultiTrack'].includes(c.localName)){const r=kmlGeom(c);if(r){gs.push(r.g);if(r.m.am)m=r.m;if(r.times)times=times.concat(r.times)}}});
  if(!gs.length)return null;const t=new Set(gs.map(g=>g.type));let g;
  if(gs.length===1)g=gs[0];else if(t.size===1&&t.has('Point'))g={type:'MultiPoint',coordinates:gs.map(x=>x.coordinates)};else if(t.size===1&&t.has('LineString'))g={type:'MultiLineString',coordinates:gs.map(x=>x.coordinates)};else if(t.size===1&&t.has('Polygon'))g={type:'MultiPolygon',coordinates:gs.map(x=>x.coordinates)};else g={type:'GeometryCollection',geometries:gs};
  return{g,m,times}}
 return null}
function kmlStyle(el){const s={};const ls=kid(el,'LineStyle'),ps=kid(el,'PolyStyle'),is=kid(el,'IconStyle'),lb=kid(el,'LabelStyle');
 if(ls){const c=kmlColor(ktxt(ls,'color'));if(c){s.s=c.c;s.so=c.o}const w=parseFloat(ktxt(ls,'width'));if(w)s.w=w}
 if(ps){const c=kmlColor(ktxt(ps,'color'));if(c){s.f=c.c;s.fo=c.o}if(ktxt(ps,'fill')==='0')s.pf=0;if(ktxt(ps,'outline')==='0')s.po=0}
 if(is){const ic=kid(is,'Icon');if(ic){const h=ktxt(ic,'href');if(h)s.i=h}const sc=parseFloat(ktxt(is,'scale'));if(sc)s.is=sc;const c=kmlColor(ktxt(is,'color'));if(c)s.ic=c.c}
 if(lb){const c=kmlColor(ktxt(lb,'color'));if(c)s.lc=c.c;const sc=parseFloat(ktxt(lb,'scale'));if(sc)s.ls=sc}
 return s}
async function readKML(ds,text,zip){
 const doc=xmlDoc(text,'KML'),root=doc.documentElement;let inl=0,ign={networkLinks:0,screenOverlays:0,photoOverlays:0,tours:0},placemarks=0;
 /* الأنماط */
 const st={},maps={};desc(root,'Style').forEach(e=>{const id=e.getAttribute('id');if(id)st[id]=kmlStyle(e)});
 desc(root,'StyleMap').forEach(e=>{const id=e.getAttribute('id');if(!id)return;const p=kids(e,'Pair').find(x=>ktxt(x,'key')==='normal');if(p){const u=ktxt(p,'styleUrl');if(u)maps[id]=u.replace(/^#/,'');else{const s=kid(p,'Style');if(s)st[id]=kmlStyle(s)}}});
 const resolve=id=>{let k=id,g=0;while(k&&maps[k]&&g++<5)k=maps[k];return k&&st[k]?k:null};
 const used=new Set();
 const styleOf=pm=>{const inline=kid(pm,'Style');if(inline){const id='_s'+(++inl);ds.styles[id]=kmlStyle(inline);return id}const u=ktxt(pm,'styleUrl').replace(/^.*#/,'');const k=resolve(u);if(k){ds.styles[k]=st[k];return k}return null};
 const placeP=(pm,layer)=>{placemarks++;const li=layerOf(ds,layer);const p={},nm=ktxt(pm,'name');if(nm)p.name=nm;const dsc=ktxt(pm,'description');if(dsc)p.description=dsc;
  const sn=ktxt(pm,'Snippet')||ktxt(pm,'snippet');if(sn)p.snippet=sn;const ad=ktxt(pm,'address');if(ad)p.address=ad;const ph=ktxt(pm,'phoneNumber');if(ph)p.phone=ph;
  const vis=ktxt(pm,'visibility');if(vis==='0')p.visibility=false;
  const ed=kid(pm,'ExtendedData');if(ed){kids(ed,'Data').forEach(d=>{const k=d.getAttribute('name');if(k)p[k]=ktxt(d,'value')||d.textContent.trim()});kids(ed,'SchemaData').forEach(sd=>kids(sd,'SimpleData').forEach(d=>{const k=d.getAttribute('name');if(k)p[k]=d.textContent.trim()}))}
  const al=[...pm.children].find(c=>c.localName==='link'&&c.getAttribute('href'));if(al)p.link=al.getAttribute('href');
  let tm=null;const ts=kid(pm,'TimeStamp'),tsp=kid(pm,'TimeSpan');if(ts)tm={b:ktxt(ts,'when')};else if(tsp)tm={b:ktxt(tsp,'begin'),e:ktxt(tsp,'end')};
  const gel=['Point','LineString','LinearRing','Polygon','MultiGeometry','Track','MultiTrack'].map(n=>kid(pm,n)).find(Boolean);const r=gel?kmlGeom(gel):null;
  const x={};const sid=styleOf(pm);if(sid)x.st=sid;if(tm&&(tm.b||tm.e))x.tm=tm;
  if(r&&r.m&&(r.m.am||r.m.ex))x.x={am:r.m.am||undefined,ex:r.m.ex||undefined};
  if(r&&r.times&&r.times.length){const f=r.times[0],l=r.times[r.times.length-1];x.tm={b:f,e:l}}
  addFeat(ds,li,r?r.g:null,p,x)};
 const walk=(node,folders,docName)=>{[...node.children].forEach(c=>{const n=c.localName;
   if(n==='Folder'||n==='Document'){const nm=ktxt(c,'name');walk(c,n==='Folder'&&nm?folders.concat(nm):folders,n==='Document'&&nm?nm:docName)}
   else if(n==='Placemark')placeP(c,folders.length?folders.join(' / '):(docName||ds.name));
   else if(n==='GroundOverlay'){const ic=kid(c,'Icon'),href=ic?ktxt(ic,'href'):'',b=kid(c,'LatLonBox');
    if(b){const ov={name:ktxt(c,'name')||'صورة مثبتة',bounds:[parseFloat(ktxt(b,'west')),parseFloat(ktxt(b,'south')),parseFloat(ktxt(b,'east')),parseFloat(ktxt(b,'north'))],rot:parseFloat(ktxt(b,'rotation'))||0,href};const col=kmlColor(ktxt(c,'color'));if(col)ov.o=col.o;ov.layer=folders.join(' / ')||docName||'';ds.overlays.push(ov)}}
   else if(n==='NetworkLink')ign.networkLinks++;else if(n==='ScreenOverlay')ign.screenOverlays++;else if(n==='PhotoOverlay')ign.photoOverlays++;else if(n==='Tour')ign.tours++})};
 walk(root.localName==='kml'?root:{children:[root]},[],'');
 /* صور KMZ */
 for(const [k,ov] of ds.overlays.entries()){if(!ov.href)continue;ov.remote=/^https?:/i.test(ov.href);
  if(zip&&!ov.remote){const nm=Object.keys(zip.files).find(n=>n===ov.href||n.endsWith('/'+ov.href)||decodeURIComponent(ov.href)===n);if(nm){const b=await zip.files[nm].async('blob');const id='a'+ds.assets.length;ds.assets.push({id,name:nm.split('/').pop(),type:b.type||'image/'+(extOf(nm)||'png'),blob:b});ov.asset=id}}
  if(!ov.asset)ds.warnings.push('صورة «'+ov.name+'» '+(ov.remote?'مرتبطة بعنوان خارجي ولم تُحمَّل.':'غير موجودة داخل الأرشيف.'))}
 /* أيقونات الأنماط المحلية في KMZ: نُبقي المسار فقط */
 ds.info.ignored=Object.fromEntries(Object.entries(ign).filter(([k,v])=>v));
 if(ign.networkLinks)ds.warnings.push('تجاهلتُ '+ign.networkLinks+' رابط شبكة (NetworkLink): يحتاج إنترنتاً.');
 if(!placemarks&&!ds.overlays.length)throw ERR('لا توجد أماكن (Placemark) داخل ملف KML');
 return{kind:'geographic',name:'WGS84',src:'declared'}}

/* ============================ GPX ============================ */
const hav=(a,b)=>{const R=6371008.8,dLa=(b[1]-a[1])*D2R,dLo=(b[0]-a[0])*D2R,x=Math.sin(dLa/2)**2+Math.cos(a[1]*D2R)*Math.cos(b[1]*D2R)*Math.sin(dLo/2)**2;return 2*R*Math.asin(Math.sqrt(x))};
function gpxExt(el,p){const e=kid(el,'extensions');if(!e)return;desc(e,'*').forEach(x=>{});[...e.getElementsByTagName('*')].forEach(x=>{if(x.children.length===0){const t=x.textContent.trim();if(t!==''){const k=x.localName;if(!(k in p)){const n=toNum(t);p[k]=isFinite(n)?n:t}}}})}
function gpxPt(el){const lat=parseFloat(el.getAttribute('lat')),lon=parseFloat(el.getAttribute('lon'));if(!isFinite(lat)||!isFinite(lon))return null;const e=parseFloat(ktxt(el,'ele'));return{c:isFinite(e)?[lon,lat,e]:[lon,lat],t:ktxt(el,'time')}}
function gpxProps(el,p,skip){[...el.children].forEach(c=>{const k=c.localName;if(skip.includes(k)||c.children.length&&k!=='link')return;if(k==='link'){const h=c.getAttribute('href');if(h)p.link=h;const t=ktxt(c,'text');if(t)p.link_text=t;return}const t=c.textContent.trim();if(t==='')return;const n=toNum(t);p[k]=['name','desc','cmt','src','type','sym'].includes(k)?t:isFinite(n)&&!/time/i.test(k)?n:t});gpxExt(el,p)}
function readGPX(ds,text){const doc=xmlDoc(text,'GPX'),root=doc.documentElement;if(root.localName!=='gpx')throw ERR('هذا ليس ملف GPX');
 const md=kid(root,'metadata');if(md){const n=ktxt(md,'name');if(n)ds.name=n;ds.info.meta={name:n,desc:ktxt(md,'desc'),time:ktxt(md,'time'),author:(kid(md,'author')&&ktxt(kid(md,'author'),'name'))||''}}
 const stats=pts=>{let d=0,up=0,dn=0,mn=1e9,mx=-1e9,tb='',te='';for(let i=0;i<pts.length;i++){const q=pts[i].c;if(i)d+=hav(pts[i-1].c,q);if(q.length>2){if(q[2]<mn)mn=q[2];if(q[2]>mx)mx=q[2];if(i&&pts[i-1].c.length>2){const dz=q[2]-pts[i-1].c[2];if(dz>0)up+=dz;else dn-=dz}}if(pts[i].t){if(!tb)tb=pts[i].t;te=pts[i].t}}
  const o={distance_km:round(d/1000,3),points:pts.length};if(mx>-1e9){o.ascent_m=round(up,1);o.descent_m=round(dn,1);o.ele_min=round(mn,1);o.ele_max=round(mx,1)}
  if(tb&&te&&tb!==te){const s=(Date.parse(te)-Date.parse(tb))/1000;if(isFinite(s)&&s>0){o.duration_min=round(s/60,1);o.start=tb;o.end=te}}else if(tb)o.start=tb;return{o,tb,te}};
 let n=0;
 kids(root,'wpt').forEach(w=>{const pt=gpxPt(w);if(!pt)return;n++;const p={};gpxProps(w,p,['ele','time']);if(pt.c.length>2)p.ele=pt.c[2];if(pt.t)p.time=pt.t;addFeat(ds,layerOf(ds,'نقاط الطريق'),{type:'Point',coordinates:pt.c},p,pt.t?{tm:{b:pt.t}}:null)});
 kids(root,'rte').forEach(r=>{const pts=kids(r,'rtept').map(gpxPt).filter(Boolean);if(pts.length<2)return;n++;const p={};gpxProps(r,p,['rtept']);const s=stats(pts);Object.assign(p,s.o);addFeat(ds,layerOf(ds,'المسارات المخططة'),{type:'LineString',coordinates:pts.map(q=>q.c)},p,s.tb?{tm:{b:s.tb,e:s.te}}:null)});
 kids(root,'trk').forEach(t=>{const segs=kids(t,'trkseg').map(sg=>kids(sg,'trkpt').map(gpxPt).filter(Boolean)).filter(s=>s.length>1);if(!segs.length)return;n++;const p={};gpxProps(t,p,['trkseg']);const all=[].concat(...segs),s=stats(all);Object.assign(p,s.o);if(segs.length>1)p.segments=segs.length;
  addFeat(ds,layerOf(ds,'التتبّعات'),segs.length===1?{type:'LineString',coordinates:segs[0].map(q=>q.c)}:{type:'MultiLineString',coordinates:segs.map(sg=>sg.map(q=>q.c))},p,s.tb?{tm:{b:s.tb,e:s.te}}:null)});
 if(!n)throw ERR('لا نقاط ولا مسارات داخل ملف GPX');
 return{kind:'geographic',name:'WGS84',src:'declared'}}

/* ============================ CSV / TSV ============================ */
function csvRows(t,delim){const rows=[];let row=[],f='',q=false,i=0;const n=t.length;
 for(;i<n;i++){const c=t[i];if(q){if(c==='"'){if(t[i+1]==='"'){f+='"';i++}else q=false}else f+=c}else if(c==='"'&&f==='')q=true;else if(c===delim){row.push(f);f=''}else if(c==='\n'||c==='\r'){if(c==='\r'&&t[i+1]==='\n')i++;row.push(f);f='';if(row.length>1||row[0]!=='')rows.push(row);row=[]}else f+=c}
 if(f!==''||row.length){row.push(f);if(row.length>1||row[0]!=='')rows.push(row)}return rows}
function sniffDelim(t){const lines=t.split(/\r?\n/).filter(Boolean).slice(0,8);let best=',',bs=-1;[',',';','\t','|'].forEach(d=>{const cs=lines.map(l=>csvRows(l,d)[0]?csvRows(l,d)[0].length:1);const ok=cs.length&&cs[0]>1&&cs.every(c=>c===cs[0]);const s=ok?cs[0]*10+cs.length:cs[0]>1?cs[0]:0;if(s>bs){bs=s;best=d}});return best}
const LATN=['lat','latitude','y','lat_dd','ycoord','y_coord','عرض','خط_العرض','خط العرض','العرض','خطالعرض','latitud'],LONN=['lon','lng','long','longitude','x','lon_dd','xcoord','x_coord','طول','خط_الطول','خط الطول','الطول','خطالطول','longitud'],WKTN=['wkt','geom','geometry','the_geom','shape','الشكل','الهندسة'],ELEN=['ele','elevation','alt','altitude','z','height','ارتفاع','الارتفاع'];
const colKey=s=>String(s).trim().toLowerCase().replace(/\s+/g,' ');
function wktParse(s){s=String(s||'').trim().replace(/^SRID=\d+;/i,'');const m=s.match(/^(MULTI)?(POINT|LINESTRING|POLYGON)\s*(Z|M|ZM)?\s*(.*)$/is);if(!m)return null;
 const multi=!!m[1],kind=m[2].toUpperCase();let body=m[4].trim();
 const pc=t=>{const a=t.trim().split(/\s+/).map(Number);return a.every(isFinite)&&a.length>=2?a.slice(0,3):null};
 const split=(b)=>{b=b.trim();if(b[0]==='(')b=b.slice(1,-1);const out=[];let d=0,cur='';for(const c of b){if(c==='(')d++;if(c===')')d--;if(c===','&&d===0){out.push(cur);cur=''}else cur+=c}if(cur.trim())out.push(cur);return out};
 const clean=t=>t.replace(/[()]/g,'');
 try{
  if(kind==='POINT'){if(!multi){const c=pc(clean(body));return c?{type:'Point',coordinates:c}:null}const ps=split(body).map(x=>pc(clean(x))).filter(Boolean);return ps.length?{type:'MultiPoint',coordinates:ps}:null}
  if(kind==='LINESTRING'){if(!multi){const c=split(body).map(x=>pc(clean(x))).filter(Boolean);return c.length>1?{type:'LineString',coordinates:c}:null}const ls=split(body).map(l=>split(l).map(x=>pc(clean(x))).filter(Boolean)).filter(l=>l.length>1);return ls.length?{type:'MultiLineString',coordinates:ls}:null}
  const poly=b=>split(b).map(r=>split(r).map(x=>pc(clean(x))).filter(Boolean)).filter(r=>r.length>=3);
  if(!multi){const p=poly(body);return p.length?{type:'Polygon',coordinates:p}:null}const ps=split(body).map(poly).filter(p=>p.length);return ps.length?{type:'MultiPolygon',coordinates:ps}:null}catch(e){return null}}
function readCSV(ds,text){text=text.replace(/^\uFEFF/,'');const delim=sniffDelim(text);let rows=csvRows(text,delim);if(rows.length<1)throw ERR('ملف CSV فارغ');
 let head=rows[0].map(s=>String(s).trim());const numeric=head.filter(h=>isFinite(toNum(h))).length>head.length/2;if(numeric){head=head.map((_,i)=>'عمود '+(i+1))}else rows=rows.slice(1);
 const seen={};head=head.map((h,i)=>{let k=h||('عمود '+(i+1));if(seen[k]){seen[k]++;k=k+'_'+seen[k]}else seen[k]=1;return k});
 const keys=head.map(colKey),find=names=>keys.findIndex(k=>names.includes(k));
 let ci={lat:find(LATN),lon:find(LONN),wkt:find(WKTN),ele:find(ELEN),loc:keys.findIndex(k=>['location','coordinates','coords','latlon','latlng','الموقع','الإحداثيات','احداثيات'].includes(k))};
 if(ci.lat<0||ci.lon<0){/* كشف بالقيم: عمودان رقميان أولهما بنطاق العرض والثاني بنطاق الطول */
  const sample=rows.slice(0,200),num=head.map((_,i)=>sample.map(r=>toNum(r[i])));
  const okc=i=>{const v=num[i].filter(isFinite);return v.length>=Math.max(1,sample.length*.8)?v:null};
  for(let a=0;a<head.length&&(ci.lat<0||ci.lon<0);a++){const va=okc(a);if(!va||!va.every(x=>Math.abs(x)<=90))continue;for(let b=0;b<head.length;b++){if(b===a)continue;const vb=okc(b);if(vb&&vb.every(x=>Math.abs(x)<=180)&&vb.some(x=>Math.abs(x)>90||true)&&/lat|lon|x|y|عرض|طول|coord|pos/i.test(head[a]+head[b])){ci.lat=a;ci.lon=b;ds.warnings.push('خُمِّن عمودا الإحداثيات من القيم: «'+head[a]+'» (عرض) و«'+head[b]+'» (طول).');break}}}}
 const li=layerOf(ds,ds.name);let nog=0,delimName={',':'فاصلة',';':'فاصلة منقوطة','\t':'Tab','|':'|'}[delim];ds.info.delim=delimName;ds.info.columns=head.slice();
 rows.forEach(r=>{const p={};head.forEach((h,i)=>{const raw=r[i];if(raw===undefined||String(raw).trim()==='')return;const s=String(raw).trim(),n=toNum(s);p[h]=isFinite(n)&&!/^0\d+$/.test(digits(s))&&!/^[+]/.test(s)?n:s});
  let g=null;
  if(ci.wkt>=0){g=wktParse(r[ci.wkt]);if(g){delete p[head[ci.wkt]]}}
  if(!g&&ci.lat>=0&&ci.lon>=0){const la=toNum(r[ci.lat]),lo=toNum(r[ci.lon]);if(isFinite(la)&&isFinite(lo)){const e=ci.ele>=0?toNum(r[ci.ele]):NaN;g={type:'Point',coordinates:isFinite(e)?[lo,la,e]:[lo,la]}}}
  if(!g&&ci.loc>=0){const m=digits(r[ci.loc]||'').match(/(-?\d+(?:\.\d+)?)\s*[,;]\s*(-?\d+(?:\.\d+)?)/);if(m){const a=+m[1],b=+m[2];g=Math.abs(a)<=90?{type:'Point',coordinates:[b,a]}:{type:'Point',coordinates:[a,b]}}}
  if(!g)nog++;addFeat(ds,li,g,p)});
 ds.info.cols={lat:ci.lat>=0?head[ci.lat]:'',lon:ci.lon>=0?head[ci.lon]:'',wkt:ci.wkt>=0?head[ci.wkt]:'',ele:ci.ele>=0?head[ci.ele]:''};
 if(nog===rows.length)ds.warnings.push('لم أجد أعمدة إحداثيات (مثل lat وlon أو «خط العرض» و«خط الطول» أو عمود WKT) فالملف جدول بيانات فقط.');
 else if(nog)ds.warnings.push(nf0(nog)+' صفاً بلا إحداثيات صالحة (احتُفظ ببياناتها في الجدول).');
 return{kind:'geographic',name:'WGS84',src:'assumed',note:'افتُرض WGS84 لملفات CSV.'}}
const nf0=n=>String(n).replace(/\d/g,d=>'٠١٢٣٤٥٦٧٨٩'[d]);

/* ============================ Esri JSON ============================ */
function ringArea(r){let a=0;for(let i=0,n=r.length;i<n;i++){const p=r[i],q=r[(i+1)%n];a+=p[0]*q[1]-q[0]*p[1]}return a/2}
function inRing(pt,r){let c=false;for(let i=0,j=r.length-1;i<r.length;j=i++){const a=r[i],b=r[j];if((a[1]>pt[1])!==(b[1]>pt[1])&&pt[0]<(b[0]-a[0])*(pt[1]-a[1])/(b[1]-a[1])+a[0])c=!c}return c}
/* حلقات ESRI: الخارجية باتجاه عقارب الساعة والثقوب عكسها */
function ringsToPoly(rings){const outs=[],holes=[];rings.forEach(r=>{if(r.length<4&&r.length<3)return;(ringArea(r)<=0?outs:holes).push(r)});
 if(!outs.length&&holes.length){holes.forEach(h=>outs.push(h.slice().reverse()));holes.length=0}
 const polys=outs.map(o=>[o]);holes.forEach(h=>{const t=polys.find(p=>inRing(h[0],p[0]));if(t)t.push(h);else polys.push([h.slice().reverse()])});
 if(!polys.length)return null;return polys.length===1?{type:'Polygon',coordinates:polys[0]}:{type:'MultiPolygon',coordinates:polys}}
function readEsriJSON(ds,j){const wk=j.spatialReference&&(j.spatialReference.latestWkid||j.spatialReference.wkid);const li=layerOf(ds,ds.name);
 (j.features||[]).forEach(f=>{const a=f.geometry||{};let g=null;
  if(a.x!=null&&a.y!=null)g={type:'Point',coordinates:a.z!=null?[a.x,a.y,a.z]:[a.x,a.y]};
  else if(a.points)g={type:'MultiPoint',coordinates:a.points};
  else if(a.paths)g=a.paths.length===1?{type:'LineString',coordinates:a.paths[0]}:{type:'MultiLineString',coordinates:a.paths};
  else if(a.rings)g=ringsToPoly(a.rings);
  addFeat(ds,li,g,Object.assign({},f.attributes||{}))});
 if(wk){const c=epsgCrs(wk);if(c)return Object.assign(c,{src:'declared'});return{kind:'unsupported',name:'EPSG:'+wk,src:'declared'}}return null}

/* ============================ Shapefile ============================ */
function parseSHP(buf){const dv=new DataView(buf);if(buf.byteLength<100||dv.getInt32(0,false)!==9994)throw ERR('ملف shp غير صالح');
 const out=[];let off=100;
 while(off+12<=buf.byteLength){const len=dv.getInt32(off+4,false)*2,rec=off+8;off=rec+len;const t=dv.getInt32(rec,true);if(t===0||len<4){out.push(null);continue}
  const base=t>20?t-20:t>10?t-10:t,hasZ=t>=11&&t<=18,hasM=t>=21&&t<=28||hasZ;
  if(base===1){const x=dv.getFloat64(rec+4,true),y=dv.getFloat64(rec+12,true);const z=hasZ?dv.getFloat64(rec+20,true):NaN;out.push({type:'Point',coordinates:isFinite(z)&&Math.abs(z)<1e38?[x,y,z]:[x,y]});continue}
  if(base===8){const n=dv.getInt32(rec+36,true),p=rec+40,pts=[];for(let i=0;i<n;i++)pts.push([dv.getFloat64(p+i*16,true),dv.getFloat64(p+i*16+8,true)]);
   if(hasZ){const zo=p+n*16+16;for(let i=0;i<n;i++){const z=dv.getFloat64(zo+i*8,true);if(Math.abs(z)<1e38)pts[i].push(z)}}out.push({type:'MultiPoint',coordinates:pts});continue}
  if(base===3||base===5||base===13||base===15){const np=dv.getInt32(rec+36,true),n=dv.getInt32(rec+40,true),po=rec+44,pts0=po+np*4,parts=[];for(let i=0;i<np;i++)parts.push(dv.getInt32(po+i*4,true));
   const pts=[];for(let i=0;i<n;i++)pts.push([dv.getFloat64(pts0+i*16,true),dv.getFloat64(pts0+i*16+8,true)]);
   if(hasZ){const zo=pts0+n*16+16;for(let i=0;i<n;i++){const z=dv.getFloat64(zo+i*8,true);if(Math.abs(z)<1e38)pts[i].push(z)}}
   const lines=parts.map((s,i)=>pts.slice(s,i+1<np?parts[i+1]:n));
   if(base===3||base===13||t===23)out.push(lines.length===1?{type:'LineString',coordinates:lines[0]}:{type:'MultiLineString',coordinates:lines});
   else out.push(ringsToPoly(lines));continue}
  if(t===23||t===25){/* M فقط: نفس البنية بلا z */const np=dv.getInt32(rec+36,true),n=dv.getInt32(rec+40,true),po=rec+44,pts0=po+np*4,parts=[];for(let i=0;i<np;i++)parts.push(dv.getInt32(po+i*4,true));const pts=[];for(let i=0;i<n;i++)pts.push([dv.getFloat64(pts0+i*16,true),dv.getFloat64(pts0+i*16+8,true)]);const ls=parts.map((s,i)=>pts.slice(s,i+1<np?parts[i+1]:n));out.push(t===23?(ls.length===1?{type:'LineString',coordinates:ls[0]}:{type:'MultiLineString',coordinates:ls}):ringsToPoly(ls));continue}
  out.push(null)}
 return out}
function parseDBF(buf,cpg){const dv=new DataView(buf),u8=new Uint8Array(buf);const n=dv.getUint32(4,true),hl=dv.getUint16(8,true),rl=dv.getUint16(10,true);const fields=[];
 for(let o=32;o<hl-1&&u8[o]!==0x0D;o+=32){let nm='';for(let i=0;i<11&&u8[o+i];i++)nm+=String.fromCharCode(u8[o+i]);fields.push({raw:u8.subarray(o,o+11),t:String.fromCharCode(u8[o+11]),len:u8[o+16],dec:u8[o+17]})}
 const cp=String(cpg||'').toLowerCase();let enc=/1256|arab/.test(cp)?'windows-1256':/utf/.test(cp)||!cp?'utf-8':/8859-?1|1252|latin/.test(cp)?'windows-1252':'utf-8';
 const dec=(s,strict)=>new TextDecoder(enc,{fatal:strict}).decode(s);
 /* كشف الترميز عند غياب cpg: جرّب UTF-8 ثم windows-1256 */
 let probe=u8.subarray(hl);if(!cpg){try{new TextDecoder('utf-8',{fatal:true}).decode(probe);enc='utf-8'}catch(e){enc='windows-1256'}}
 const names=fields.map(f=>{let e=f.raw.indexOf(0);if(e<0)e=11;return new TextDecoder(enc).decode(f.raw.subarray(0,e)).trim()});
 const rows=[];let o=hl;for(let r=0;r<n;r++,o+=rl){const del=u8[o]===0x2A;let p=o+1;const row={};
  fields.forEach((f,i)=>{const s=new TextDecoder(enc).decode(u8.subarray(p,p+f.len)).replace(/\0/g,'').trim();p+=f.len;let v=s;
   if(f.t==='N'||f.t==='F'){const x=parseFloat(s);v=s===''||!isFinite(x)?null:x}else if(f.t==='L')v=/^[TtYy]/.test(s)?true:/^[FfNn]/.test(s)?false:null;else if(f.t==='D')v=/^\d{8}$/.test(s)?s.slice(0,4)+'-'+s.slice(4,6)+'-'+s.slice(6,8):s||null;else if(f.t==='M')v=null;
   if(v!==null&&v!=='')row[names[i]]=v});rows.push(del?null:row)}return{rows,names,enc}}
async function readShapeZip(ds,zip){const names=Object.keys(zip.files).filter(n=>!zip.files[n].dir&&!/(^|\/)__MACOSX\//.test(n)),by=e=>names.filter(n=>extOf(n)===e);const shps=by('shp');if(!shps.length)throw ERR('لا يوجد ملف shp داخل الأرشيف');
 let crs=null,declaredAll=null,usedEnc='';
 for(const sn of shps){const b=baseOf(sn),pick=e=>names.find(n=>baseOf(n).toLowerCase()===b.toLowerCase()&&extOf(n)===e);
  const geoms=parseSHP(await zip.files[sn].async('arraybuffer'));const dn=pick('dbf');let tab=null;
  if(dn){const cn=pick('cpg');tab=parseDBF(await zip.files[dn].async('arraybuffer'),cn?await zip.files[cn].async('string'):'');usedEnc=tab.enc}else ds.warnings.push('«'+sn.split('/').pop()+'» بلا ملف dbf فلا خصائص له.');
  const pn=pick('prj');if(pn&&!crs){crs=wktCrs(await zip.files[pn].async('string'))}else if(!pn&&!crs)ds.warnings.push('لا ملف prj: نظام الإحداثيات غير معلوم فسيُخمَّن من القيم.');
  const li=layerOf(ds,shps.length>1?b.split('/').pop():ds.name);let ri=0;
  geoms.forEach((g,i)=>{const row=tab?tab.rows[i]:null;if(tab&&row===null)return;addFeat(ds,li,g,row||{})});}
 ds.info.encoding=usedEnc;return crs}

/* ============================ SVG (جرد المحتوى) ============================ */
function readSVG(ds,text){const doc=xmlDoc(text,'SVG'),root=doc.documentElement;if(root.localName!=='svg')throw ERR('هذا ليس ملف SVG');
 const vb=(root.getAttribute('viewBox')||'').trim().split(/[\s,]+/).map(Number),w=vb.length===4?vb[2]:parseFloat(root.getAttribute('width'))||0,h=vb.length===4?vb[3]:parseFloat(root.getAttribute('height'))||0;
 const SH=new Set(['path','polygon','polyline','rect','circle','ellipse','line']),SKIP=new Set(['defs','clipPath','mask','symbol','pattern','marker','linearGradient','radialGradient','metadata','style','filter']);
 const attr=(e,n)=>e.getAttribute(n)||e.getAttribute('inkscape:'+n)||'';
 const labelOf=e=>e.getAttribute('inkscape:label')||'';
 const layerEls=[...root.children].filter(c=>c.localName==='g'&&(c.getAttribute('inkscape:groupmode')==='layer'||true));
 const useInk=layerEls.some(g=>g.getAttribute('inkscape:groupmode')==='layer');
 const tops=useInk?layerEls.filter(g=>g.getAttribute('inkscape:groupmode')==='layer'):layerEls;
 const colors=new Map(),dataKeys=new Set();let shapes=0,texts=0,images=0,ids=0,gradients=0,CAP=20000,capped=false;
 const addColor=c=>{if(c&&c!=='none'&&!/^url\(/.test(c)&&!/^currentColor$/i.test(c))colors.set(c.toLowerCase(),(colors.get(c.toLowerCase())||0)+1)};
 const styleOf=e=>{const o={};(e.getAttribute('style')||'').split(';').forEach(s=>{const i=s.indexOf(':');if(i>0)o[s.slice(0,i).trim()]=s.slice(i+1).trim()});return o};
 const visit=(el,li)=>{[...el.children].forEach(c=>{const n=c.localName;if(SKIP.has(n)){if(/Gradient$/.test(n))gradients++;return}
   if(n==='g'){visit(c,li);return}
   if(n==='image'){images++;return}
   if(n==='text'){texts++;const t=c.textContent.replace(/\s+/g,' ').trim();if(t&&ds.features.length<CAP){const tl=layerOf(ds,'النصوص');const st=styleOf(c);addFeat(ds,tl,null,{text:t,id:c.getAttribute('id')||undefined,x:c.getAttribute('x')||undefined,y:c.getAttribute('y')||undefined,font_size:st['font-size']||c.getAttribute('font-size')||undefined,fill:st.fill||c.getAttribute('fill')||undefined,tag:'text'})}return}
   if(!SH.has(n))return;shapes++;if(c.getAttribute('id'))ids++;const st=styleOf(c),fill=st.fill||c.getAttribute('fill')||'',stroke=st.stroke||c.getAttribute('stroke')||'';addColor(fill);addColor(stroke);
   if(ds.features.length>=CAP){capped=true;return}
   const p={tag:n};const id=c.getAttribute('id');if(id)p.id=id;const lb=labelOf(c);if(lb)p.label=lb;const cl=c.getAttribute('class');if(cl)p.class=cl;if(fill)p.fill=fill;if(stroke)p.stroke=stroke;
   const ti=kid(c,'title'),de=kid(c,'desc');if(ti&&ti.textContent.trim())p.title=ti.textContent.trim();if(de&&de.textContent.trim())p.desc=de.textContent.trim();
   [...c.attributes].forEach(a=>{if(/^data-/.test(a.name)&&a.name!=='data-p'){dataKeys.add(a.name);p[a.name.slice(5)]=a.value}else if(a.name==='data-p'){try{Object.assign(p,JSON.parse(a.value))}catch(e){}}});
   if(p.title&&!p.name)p.name=p.title;
   addFeat(ds,li,null,p)})};
 if(tops.length&&root.children.length>tops.length+3||tops.length>1||useInk){tops.forEach((g,i)=>{const nm=labelOf(g)||g.getAttribute('id')||'طبقة '+(i+1);visit(g,layerOf(ds,nm))});
  /* أشكال خارج المجموعات العليا */ const loose=[...root.children].filter(c=>!tops.includes(c)&&(SH.has(c.localName)||c.localName==='text'||c.localName==='image'));if(loose.length){const wrap={children:loose};visit(wrap,layerOf(ds,ds.name))}}
 else visit(root,layerOf(ds,ds.name));
 const hib=desc(root,'metadata').find(m=>m.getAttribute('id')==='hibr-map');
 ds.info.svg={w:round(w,1),h:round(h,1),shapes,texts,images,ids,gradients,layers:ds.layers.filter(l=>l.n!=='النصوص').length,colors:[...colors.entries()].sort((a,b)=>b[1]-a[1]).slice(0,10).map(x=>x[0]),dataKeys:[...dataKeys].slice(0,12),hibr:!!hib};
 if(capped)ds.warnings.push('الملف يحوي أكثر من '+nf0(CAP)+' شكل؛ جُرد أول '+nf0(CAP)+' فقط.');
 if(images)ds.warnings.push('يحوي '+nf0(images)+' صورة مضمّنة (تبقى في الملف الأصلي).');
 return null}

/* ============================ صور ============================ */
async function readImage(ds,file){const head=new Uint8Array(await file.slice(0,40).arrayBuffer());let bits=0,ctype=-1;
 if(head[0]===0x89&&head[1]===0x50){bits=head[24];ctype=head[25]}
 let bmp;try{bmp=await createImageBitmap(file)}catch(e){throw ERR('تعذّر فتح الصورة (تالفة أو صيغة غير مدعومة)')}
 const w=bmp.width,h=bmp.height,k=Math.min(1,128/Math.max(w,h)),sw=Math.max(1,Math.round(w*k)),sh=Math.max(1,Math.round(h*k));
 const cv=typeof OffscreenCanvas!=='undefined'?new OffscreenCanvas(sw,sh):Object.assign(document.createElement('canvas'),{width:sw,height:sh});const cx=cv.getContext('2d',{willReadFrequently:true});cx.drawImage(bmp,0,0,sw,sh);const d=cx.getImageData(0,0,sw,sh).data;
 let gray=0,tr=0,mn=255,mx=0,sum=0;const N=sw*sh;for(let i=0;i<d.length;i+=4){const r=d[i],g=d[i+1],b=d[i+2],a=d[i+3];if(a<250)tr++;if(Math.abs(r-g)<=4&&Math.abs(g-b)<=4)gray++;const L=(r+g+b)/3;if(L<mn)mn=L;if(L>mx)mx=L;sum+=L}
 bmp.close&&bmp.close();ds.info.img={w,h,gray:round(gray/N,3),transparent:round(tr/N,3),mime:file.type||'',bits:bits||0,ctype};
 if(gray/N>=.97&&mx-mn>20){ds.terrain.push({kind:'heightmap',w,h,lum:[round(mn),round(mx),round(sum/N)],bits:bits===16?16:8,note:bits===16?'بدقة 16 بت (يلزم فك خاص عند العرض الثلاثي)':'بدقة 8 بت'});}
 return null}

/* ============================ GeoTIFF ============================ */
function lzwDecode(src){const out=[];let bits=0,nb=0,i=0,code,prev=-1;let table,size=9;const reset=()=>{table=[];for(let k=0;k<256;k++)table[k]=[k];table[256]=null;table[257]=null;size=9};reset();
 const next=()=>{while(nb<size&&i<src.length){bits=(bits<<8)|src[i++];nb+=8}if(nb<size)return-1;const c=(bits>>(nb-size))&((1<<size)-1);nb-=size;bits&=(1<<nb)-1;return c};
 while((code=next())!==-1&&code!==257){if(code===256){reset();prev=-1;continue}let ent;if(code<table.length&&table[code]){ent=table[code]}else if(prev>=0){ent=table[prev].concat(table[prev][0])}else break;
  for(let k=0;k<ent.length;k++)out.push(ent[k]);if(prev>=0)table.push(table[prev].concat(ent[0]));prev=code;const L=table.length;if(L>=4095)size=12;else if(L>=2047)size=12;else if(L>=1023)size=11;else if(L>=511)size=10;else size=9}
 return new Uint8Array(out)}
async function readTIFF(ds,u8){const dv=new DataView(u8.buffer,u8.byteOffset,u8.byteLength),le=dv.getUint16(0)===0x4949;const magic=dv.getUint16(2,le);if(magic===43)throw ERR('ملف BigTIFF غير مدعوم بعد');if(magic!==42)throw ERR('ملف TIFF غير صالح');
 const ifd=dv.getUint32(4,le),n=dv.getUint16(ifd,le),tags={};const SZ={1:1,2:1,3:2,4:4,5:8,6:1,7:1,8:2,9:4,10:8,11:4,12:8,16:8};
 for(let i=0;i<n;i++){const e=ifd+2+i*12,tag=dv.getUint16(e,le),type=dv.getUint16(e+2,le),cnt=dv.getUint32(e+4,le),sz=(SZ[type]||1)*cnt,vo=sz<=4?e+8:dv.getUint32(e+8,le);const vals=[];
  if(vo+sz<=u8.byteLength){if(type===2){let s='';for(let k=0;k<cnt;k++)s+=String.fromCharCode(dv.getUint8(vo+k));tags[tag]=s.replace(/\0+$/,'');continue}
   for(let k=0;k<Math.min(cnt,100000);k++){const o=vo+k*(SZ[type]||1);vals.push(type===3?dv.getUint16(o,le):type===4?dv.getUint32(o,le):type===1||type===7?dv.getUint8(o):type===8?dv.getInt16(o,le):type===9?dv.getInt32(o,le):type===11?dv.getFloat32(o,le):type===12?dv.getFloat64(o,le):type===5?dv.getUint32(o,le)/dv.getUint32(o+4,le):type===16?Number(dv.getBigUint64(o,le)):0)}}tags[tag]=vals}
 const g=k=>(tags[k]||[])[0],W=g(256),H=g(257),bps=g(258)||8,spp=g(277)||1,comp=g(259)||1,fmt=g(339)||1,pred=g(317)||1,planar=g(284)||1;
 if(!W||!H)throw ERR('TIFF بلا أبعاد');
 const isTile=!!tags[322],tw=isTile?g(322):W,th=isTile?g(323):(g(278)||H),offs=isTile?tags[324]:tags[273],cnts=isTile?tags[325]:tags[279];if(!offs)throw ERR('TIFF بلا بيانات صور');
 const bytes=bps/8;if(![8,16,32,64].includes(bps)||(bps===64&&fmt!==3))throw ERR('دقة '+bps+' بت غير مدعومة في TIFF');
 const nodata=tags[42113]!==undefined?parseFloat(tags[42113]):null;
 const getVal=(dvv,o)=>fmt===3?(bps===32?dvv.getFloat32(o,le):dvv.getFloat64(o,le)):fmt===2?(bps===8?dvv.getInt8(o):bps===16?dvv.getInt16(o,le):dvv.getInt32(o,le)):(bps===8?dvv.getUint8(o):bps===16?dvv.getUint16(o,le):dvv.getUint32(o,le));
 let mn=Infinity,mx=-Infinity,sum=0,cnt=0;const budget=60e6,total=W*H,stepK=total>budget?Math.ceil(total/budget):1;
 const across=Math.ceil(W/tw),down=Math.ceil(H/th),nchunks=offs.length;
 for(let ci=0;ci<nchunks;ci+=stepK){let raw=u8.subarray(offs[ci],offs[ci]+cnts[ci]);
  if(comp===8||comp===32946)raw=await inflate(raw,'deflate');else if(comp===5)raw=lzwDecode(raw);else if(comp!==1)throw ERR('ضغط TIFF رقم '+comp+' غير مدعوم (المدعوم: بلا ضغط وDeflate وLZW)');
  const cw=isTile?tw:W;const rowB=cw*spp*bytes;let buf=new Uint8Array(raw);
  if(pred===2){for(let r=0;r<buf.length/rowB;r++){const o=r*rowB;if(bytes===1){for(let x=spp;x<cw*spp;x++)buf[o+x]=(buf[o+x]+buf[o+x-spp])&255}else if(bytes===2){const v=new DataView(buf.buffer,buf.byteOffset+o,rowB);for(let x=spp;x<cw*spp;x++){v.setUint16(x*2,(v.getUint16(x*2,le)+v.getUint16((x-spp)*2,le))&65535,le)}}}}
  else if(pred===3){if(bps!==32)throw ERR('متنبّئ الفاصلة العائمة مدعوم لـ32 بت فقط');const out=new Uint8Array(buf.length);for(let r=0;r<buf.length/rowB;r++){const o=r*rowB,c=cw*spp;for(let x=spp;x<rowB;x++)buf[o+x]=(buf[o+x]+buf[o+x-spp])&255;for(let j=0;j<c;j++){const b0=buf[o+j],b1=buf[o+c+j],b2=buf[o+2*c+j],b3=buf[o+3*c+j];if(le){out[o+j*4]=b3;out[o+j*4+1]=b2;out[o+j*4+2]=b1;out[o+j*4+3]=b0}else{out[o+j*4]=b0;out[o+j*4+1]=b1;out[o+j*4+2]=b2;out[o+j*4+3]=b3}}}buf=out}
  const v=new DataView(buf.buffer,buf.byteOffset,buf.byteLength),per=spp*bytes,np=Math.floor(buf.length/per);
  for(let k=0;k<np;k++){const x=getVal(v,k*per);if(!isFinite(x)||(nodata!==null&&x===nodata)||Math.abs(x)>3e38)continue;if(x<mn)mn=x;if(x>mx)mx=x;sum+=x;cnt++}}
 /* الجغرافيا */
 let bounds=null,crs=null,unit='';const tp=tags[33922],ps=tags[33550],tm=tags[34264];let a=null;
 if(tm&&tm.length>=16)a={x0:tm[3],y0:tm[7],sx:tm[0],sy:-tm[5]};else if(tp&&ps)a={x0:tp[3]-tp[0]*ps[0],y0:tp[4]+tp[1]*ps[1],sx:ps[0],sy:ps[1]};
 const gk=tags[34735];let epsg=0;if(gk&&gk.length>=4){for(let i=0;i<gk[3];i++){const id=gk[4+i*4],loc=gk[5+i*4],v=gk[7+i*4];if(loc===0){if(id===3072&&v!==32767)epsg=v;if(id===2048&&v!==32767&&!epsg)epsg=v;if(id===3076)unit=v===9001?'m':v===9002||v===9003?'ft':''}}}
 if(epsg)crs=epsgCrs(epsg);
 if(a){const w=a.x0,n2=a.y0,e=a.x0+W*a.sx,s=a.y0-H*a.sy;let b=[w,s,e,n2];
  if(crs&&crs.kind==='projected'&&crs.fn){const p1=crs.fn(w,s),p2=crs.fn(e,n2);b=[p1[0],p1[1],p2[0],p2[1]]}
  bounds=b.map(x=>round(x,6))}
 if(!crs&&bounds&&Math.abs(bounds[0])<=180&&Math.abs(bounds[2])<=180&&Math.abs(bounds[1])<=90&&Math.abs(bounds[3])<=90)crs={kind:'geographic',name:'WGS84',src:'assumed'};
 ds.terrain.push({kind:'geotiff',w:W,h:H,bits:bps,fmt:fmt===3?'float':fmt===2?'int':'uint',bands:spp,comp,min:cnt?round(mn,3):null,max:cnt?round(mx,3):null,mean:cnt?round(sum/cnt,3):null,nodata,bounds,epsg:epsg||0,unit,sampled:stepK>1});
 ds.crs=crs?{kind:crs.kind==='projected'?'geographic':crs.kind,name:crs.name||(epsg?'EPSG:'+epsg:''),epsg:epsg||0,src:'tiff',from:crs.kind==='projected'?crs.name:''}:(a?{kind:'local',name:'مستوي محلي',src:'tiff',note:'نظام إحداثيات غير معروف'}:null);
 ds.bbox=bounds;if(!a)ds.warnings.push('لا معلومات جغرافية (GeoTIFF) داخل الملف؛ هو صورة ارتفاعات عادية.');
 return 'done'}

/* ============================ المُوجِّه الرئيسي ============================ */
const FMT={geojson:'GeoJSON',topojson:'TopoJSON',kml:'KML',kmz:'KMZ',gpx:'GPX',csv:'CSV',shp:'Shapefile',svg:'SVG',img:'صورة',tiff:'GeoTIFF',esri:'Esri JSON'};
function sniffXml(t){const m=t.slice(0,4000).match(/<(kml|gpx|svg)[\s>]/i);return m?m[1].toLowerCase():''}
async function readJSONText(ds,t,fmtSet){let j;try{j=JSON.parse(t)}catch(e){throw ERR('ملف JSON غير صالح: '+e.message.slice(0,60))}
 if(j&&j.type==='Topology'){ds.fmt='topojson';return readTopo(ds,j)}
 if(j&&(j.spatialReference||Array.isArray(j.features)&&j.features[0]&&j.features[0].attributes&&!j.features[0].properties)){ds.fmt='esri';return readEsriJSON(ds,j)}
 if(j&&(j.type==='FeatureCollection'||j.type==='Feature'||FAM[j.type]||j.type==='GeometryCollection')){ds.fmt='geojson';return readGeoJSON(ds,j)}
 throw ERR('ملف JSON ليس GeoJSON ولا TopoJSON')}
async function readZipFile(file,ds0){
 if(!root.JSZip)throw ERR('مكتبة فك الضغط غير محمّلة');let zip;try{zip=await root.JSZip.loadAsync(file)}catch(e){throw ERR('تعذّر فتح الأرشيف (تالف؟)')}
 const names=Object.keys(zip.files).filter(n=>!zip.files[n].dir&&!/(^|\/)(__MACOSX|\.)/.test(n)),by=e=>names.filter(n=>extOf(n)===e);
 const ds=ds0;let declared=null;
 if(by('shp').length){ds.fmt='shp';declared=await readShapeZip(ds,zip);return{declared}}
 const k=by('kml');if(k.length){ds.fmt='kmz';const main=k.find(n=>/(^|\/)doc\.kml$/i.test(n))||k[0];declared=await readKML(ds,decode(await zip.files[main].async('uint8array')),zip);return{declared}}
 const j=[...by('geojson'),...by('json')];if(j.length){declared=await readJSONText(ds,decode(await zip.files[j[0]].async('uint8array')));return{declared}}
 const g=by('gpx');if(g.length){ds.fmt='gpx';declared=readGPX(ds,decode(await zip.files[g[0]].async('uint8array')));return{declared}}
 const c=[...by('csv'),...by('tsv')];if(c.length){ds.fmt='csv';declared=readCSV(ds,decode(await zip.files[c[0]].async('uint8array')));return{declared}}
 const s=by('svg');if(s.length){ds.fmt='svg';declared=readSVG(ds,decode(await zip.files[s[0]].async('uint8array')));return{declared}}
 throw ERR('الأرشيف لا يحوي ملف خريطة مفهوماً (shp أو kml أو geojson أو gpx أو csv أو svg)')}
HR.read=async function(file){
 if(!file)throw ERR('لا يوجد ملف');
 const head=new Uint8Array(await file.slice(0,16).arrayBuffer()),ext=extOf(file.name),is=(...b)=>b.every((x,i)=>head[i]===x);
 const zip=is(0x50,0x4B,3,4),png=is(0x89,0x50,0x4E,0x47),jpg=is(0xFF,0xD8,0xFF),gif=is(0x47,0x49,0x46),webp=is(0x52,0x49,0x46,0x46)&&head[8]===0x57&&head[9]===0x45,bmp=is(0x42,0x4D),tiff=is(0x49,0x49,0x2A,0)||is(0x4D,0x4D,0,0x2A);
 const ds=newDS('geojson',file);let declared=null;
 if(zip){declared=(await readZipFile(file,ds)).declared}
 else if(tiff){ds.fmt='tiff';await readTIFF(ds,await bytesOf(file));ds.layers.push({n:ds.name,geom:'raster',c:0,fields:[]});finalize(ds,ds.crs);ds.fmtLabel=FMT[ds.fmt];return ds}
 else if(png||jpg||gif||webp||bmp||/^(png|jpe?g|webp|gif|bmp)$/.test(ext)){ds.fmt='img';await readImage(ds,file);finalize(ds,null);ds.fmtLabel=FMT.img;return ds}
 else if(ext==='shp'){throw ERR('ملف shp وحده لا يكفي (يلزمه dbf وprj). اضغط الملفات معاً في أرشيف zip ثم اخترها.')}
 else{const t=decode(await bytesOf(file)),s=t.trimStart(),c0=s[0];
  if(c0==='<'){const kind=sniffXml(s);if(kind==='kml'){ds.fmt='kml';declared=await readKML(ds,t,null)}else if(kind==='gpx'){ds.fmt='gpx';declared=readGPX(ds,t)}else if(kind==='svg'){ds.fmt='svg';declared=readSVG(ds,t)}else throw ERR('ملف XML غير مفهوم (المدعوم: KML وGPX وSVG)')}
  else if(c0==='{'||c0==='['){declared=await readJSONText(ds,t)}
  else if(/[\u0000-\u0008\u000E-\u001F]/.test(t.slice(0,4000)))throw ERR('صيغة الملف غير مفهومة (يبدو ملفاً ثنائياً)')
  else if(/^(csv|tsv|txt|dat)$/.test(ext)||s.includes('\n')||s.includes(',')||s.includes(';')||s.includes('\t')){ds.fmt='csv';declared=readCSV(ds,t)}
  else throw ERR('صيغة الملف غير مفهومة')}
 finalize(ds,declared);ds.fmtLabel=FMT[ds.fmt]||ds.fmt;return ds};

/* ============================ الوصف والحفظ ============================ */
const NAMEK=['name','name_ar','nameAr','name_en','name_local','arabic','title','label','النص','الاسم','اسم','العنوان','admin','NAME','NAME_AR','NAME_EN','Name','Title','shapeName','text','city','country','region','id'];
HR.featName=function(p){if(!p)return'';for(const k of NAMEK){const v=p[k];if(v!=null&&String(v).trim()!==''&&typeof v!=='object')return String(v)}for(const k in p){const v=p[k];if(typeof v==='string'&&v.length<60&&v.trim()!==''&&isNaN(toNum(v)))return v}return''};
HR.cell=function(v){if(v==null)return'';if(typeof v==='object')return JSON.stringify(v);return String(v)};
const fmtBytes=n=>n>=1048576?(n/1048576).toFixed(1).replace('.',',')+' MB':Math.max(1,Math.round(n/1024))+' KB';
const A=s=>String(s).replace(/\d/g,d=>'٠١٢٣٤٥٦٧٨٩'[d]);
const nfa=n=>A(Number(n).toLocaleString('en'));
HR.describe=function(ds){const rows=[],R=(k,v,w)=>rows.push({k,v,w:!!w});
 R('الصيغة',(ds.fmtLabel||ds.fmt)+' · '+A(fmtBytes(ds.file.size)));
 const st=ds.stats||{},fcount=st.features||0;
 if(ds.fmt==='img'){const i=ds.info.img||{};R('الأبعاد',A(i.w)+' × '+A(i.h)+' بكسل');if(ds.terrain.length)R('تضاريس','تبدو صورة ارتفاعات (رمادية). '+ds.terrain[0].note+' — تُستخدم لاحقاً في العرض الثلاثي');if(i.transparent>.02)R('الشفافية','تحوي مناطق شفافة');return rows.concat(ds.warnings.map(w=>({k:'تنبيه',v:w,w:true})))}
 if(ds.fmt==='tiff'){const t=ds.terrain[0]||{};R('الأبعاد',A(t.w)+' × '+A(t.h)+' · '+A(t.bits)+' بت · '+(t.fmt==='float'?'عشري':t.fmt==='int'?'صحيح':'صحيح موجب'));if(t.min!=null)R('الارتفاعات',A(t.min)+' إلى '+A(t.max)+' (متوسط '+A(t.mean)+')'+(t.unit==='ft'?' قدم':''));if(t.nodata!=null)R('قيمة «بلا بيانات»',A(t.nodata));if(t.bounds)R('الإطار',A(t.bounds.map(x=>round(x,4)).join(' ، ')));R('نظام الإحداثيات',ds.crs?ds.crs.name+(ds.crs.epsg?' (EPSG:'+A(ds.crs.epsg)+')':''):'غير معروف');if(t.sampled)R('ملاحظة','حُسبت الإحصاءات على عيّنة لضخامة الصورة');return rows.concat(ds.warnings.map(w=>({k:'تنبيه',v:w,w:true})))}
 if(ds.fmt==='svg'){const s=ds.info.svg||{};R('الأبعاد',A(s.w)+' × '+A(s.h));R('الأشكال',A(s.shapes)+(s.texts?' · نصوص '+A(s.texts):'')+(s.images?' · صور '+A(s.images):''));R('الطبقات (مجموعات)',A(s.layers)+(ds.layers.length?' : '+ds.layers.filter(l=>l.n!=='النصوص').slice(0,6).map(l=>l.n).join('، '):''));R('معرّفات (id)',A(s.ids));if(s.colors&&s.colors.length)R('الألوان الرئيسية',s.colors.join(' '));if(s.dataKeys&&s.dataKeys.length)R('خصائص data-*',s.dataKeys.join('، '));if(s.hibr)R('ملاحظة','ملف مُصدَّر من «حبر» (يحوي دبابيس ومناطق محفوظة)');return rows.concat(ds.warnings.map(w=>({k:'تنبيه',v:w,w:true})))}
 const parts=[];if(st.points)parts.push('نقاط '+A(st.points));if(st.lines)parts.push('خطوط '+A(st.lines));if(st.polygons)parts.push('مضلعات '+A(st.polygons));
 R('المعالم',A(fcount)+(parts.length?' ('+parts.join('، ')+')':'')+(st.vertices?' · '+A(nfa(st.vertices))+' رأساً':''));
 R('الطبقات',A(ds.layers.length)+' : '+ds.layers.slice(0,6).map(l=>l.n+' ('+A(l.c)+')').join('، ')+(ds.layers.length>6?'…':''));
 const fk=new Map();ds.layers.forEach(l=>l.fields.forEach(f=>fk.set(f.k,f)));if(fk.size)R('الخصائص',A(fk.size)+' حقلاً : '+[...fk.keys()].slice(0,8).join('، ')+(fk.size>8?'…':''));else R('الخصائص','لا خصائص مرفقة');
 if(ds.zr)R('الارتفاعات (z)','من '+A(ds.zr[0])+' إلى '+A(ds.zr[1])+' م');
 const ns=Object.keys(ds.styles).length;if(ns)R('الأنماط',A(ns)+' نمطاً (ألوان وخطوط وأيقونات)');
 const tm=ds.features.filter(f=>f.tm).length;if(tm)R('الزمن',A(tm)+' معلماً بطابع زمني');
 if(ds.overlays.length)R('صور مثبتة على الأرض',A(ds.overlays.length));
 if(ds.crs)R('نظام الإحداثيات',ds.crs.name+(ds.crs.epsg?' (EPSG:'+A(ds.crs.epsg)+')':'')+(ds.crs.from?' · حُوّل من '+ds.crs.from:'')+(ds.crs.src==='assumed'?' · مُفترَض':ds.crs.src?' · مُصرَّح':''));
 if(ds.crs&&ds.crs.note)R('ملاحظة النظام',ds.crs.note,true);
 if(ds.bbox)R('الإطار',A(ds.bbox.map(x=>round(x,4)).join(' ، ')));
 if(ds.info.encoding)R('ترميز النصوص',ds.info.encoding);
 const ig=ds.info.ignored;if(ig&&Object.keys(ig).length)R('تجاهلتُ','عناصر لا تُعرض: '+Object.entries(ig).map(([k,v])=>k+' ×'+A(v)).join('، '),true);
 return rows.concat(ds.warnings.map(w=>({k:'تنبيه',v:w,w:true})))};
HR.summary=function(ds){return{fmt:ds.fmt,fl:ds.fmtLabel,f:(ds.stats||{}).features||0,g:(ds.stats||{}).withGeom||0,l:ds.layers.map(l=>({n:l.n,g:l.geom,c:l.c})),fn:new Set([].concat(...ds.layers.map(l=>l.fields.map(f=>f.k)))).size,crs:ds.crs?{k:ds.crs.kind,n:ds.crs.name}:null,bbox:ds.bbox,z:ds.zr,st:Object.keys(ds.styles).length,ov:ds.overlays.length,tr:ds.terrain.length,as:ds.assets.map(a=>({id:a.id,n:a.name,t:a.type})),sz:ds.file.size,nm:ds.file.name,t:Date.now()}};
HR.pack=async function(ds){const o=Object.assign({},ds,{assets:ds.assets.map(a=>({id:a.id,name:a.name,type:a.type}))});const s=JSON.stringify(o);if(typeof CompressionStream!=='undefined')return gzip(s);return new Blob([s],{type:'application/json'})};
HR.unpack=async function(blob){let t;if(blob.type==='application/json')t=await blob.text();else{try{t=await gunzip(blob)}catch(e){t=await blob.text()}}return JSON.parse(t)};
HR.formats=FMT;HR.crs={epsg:epsgCrs,wkt:wktCrs,tmInverse,mercSph};
root.HibrReader=HR;
})(typeof window!=='undefined'?window:globalThis);
