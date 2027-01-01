/* ملفات اختبار مشتركة لاختبارات القارئ: تُبنى بالبايت (Shapefile وGeoTIFF وKMZ وغيرها) */
const zlib=require('zlib'),cp=require('child_process');const JSZip=require('jszip');
/* ---------- تحويل أمامي مستقل (Snyder) للتحقق من UTM ---------- */
function tmForward(lon,lat,P){const D=Math.PI/180,a=P.a,f=P.f,e2=f*(2-f),ep2=e2/(1-e2),phi=lat*D,lam=lon*D,l0=P.lon0*D,N=a/Math.sqrt(1-e2*Math.sin(phi)**2),Tn=Math.tan(phi)**2,C=ep2*Math.cos(phi)**2,A=(lam-l0)*Math.cos(phi);
 const e4=e2*e2,e6=e4*e2,M=ph=>a*((1-e2/4-3*e4/64-5*e6/256)*ph-(3*e2/8+3*e4/32+45*e6/1024)*Math.sin(2*ph)+(15*e4/256+45*e6/1024)*Math.sin(4*ph)-(35*e6/3072)*Math.sin(6*ph));
 const x=P.k0*N*(A+(1-Tn+C)*A**3/6+(5-18*Tn+Tn*Tn+72*C-58*ep2)*A**5/120)+P.fe;
 const y=P.k0*(M(phi)-M(P.lat0*D)+N*Math.tan(phi)*(A*A/2+(5-Tn+9*C+4*C*C)*A**4/24+(61-58*Tn+Tn*Tn+600*C-330*ep2)*A**6/720))+P.fn;return[x,y]}
const UTM38={a:6378137,f:1/298.257223563,lon0:45,lat0:0,k0:.9996,fe:500000,fn:0};
const merc=(lon,lat)=>{const R=6378137;return[lon*Math.PI/180*R,Math.log(Math.tan(Math.PI/4+lat*Math.PI/360))*R]};

/* ---------- كاتبو ملفات ---------- */
const U=s=>Buffer.from(s,'utf8');
function dbfBuf(fields,rows){const nf=fields.length,rl=1+fields.reduce((s,f)=>s+f.len,0),hl=32+32*nf+1,b=Buffer.alloc(hl+rows.length*rl+1);b[0]=3;b.writeUInt32LE(rows.length,4);b.writeUInt16LE(hl,8);b.writeUInt16LE(rl,10);
 fields.forEach((f,i)=>{const o=32+i*32;Buffer.from(f.n).copy(b,o);b[o+11]=f.t.charCodeAt(0);b[o+16]=f.len;b[o+17]=f.dec||0});b[32+32*nf]=0x0D;
 rows.forEach((r,ri)=>{let o=hl+ri*rl;b[o]=r.del?0x2A:0x20;o++;fields.forEach(f=>{let v=r[f.n];let s=v==null?'':f.t==='N'?String(v):f.t==='L'?(v?'T':'F'):String(v);const bb=Buffer.from(s,'utf8');const pad=Buffer.alloc(f.len,0x20);if(f.t==='N')bb.copy(pad,f.len-bb.length);else bb.copy(pad,0,0,Math.min(bb.length,f.len));pad.copy(b,o);o+=f.len})});b[b.length-1]=0x1A;return b}
function shpBuf(type,recs){const body=[];recs.forEach((r,i)=>{const c=r.content;const h=Buffer.alloc(8);h.writeInt32BE(i+1,0);h.writeInt32BE(c.length/2,4);body.push(h,c)});const all=Buffer.concat(body),b=Buffer.alloc(100);b.writeInt32BE(9994,0);b.writeInt32BE((100+all.length)/2,24);b.writeInt32LE(1000,28);b.writeInt32LE(type,32);return Buffer.concat([b,all])}
function recPoint(x,y){const c=Buffer.alloc(20);c.writeInt32LE(1,0);c.writeDoubleLE(x,4);c.writeDoubleLE(y,12);return c}
function recPoly(type,parts,z){const pts=[].concat(...parts),np=parts.length,n=pts.length,z0=type===13||type===15;const c=Buffer.alloc(44+np*4+n*16+(z0?16+n*8:0));c.writeInt32LE(type,0);c.writeInt32LE(np,36);c.writeInt32LE(n,40);let s=0;parts.forEach((p,i)=>{c.writeInt32LE(s,44+i*4);s+=p.length});pts.forEach((p,i)=>{c.writeDoubleLE(p[0],44+np*4+i*16);c.writeDoubleLE(p[1],52+np*4+i*16)});if(z0){const zo=44+np*4+n*16;c.writeDoubleLE(Math.min(...z),zo);c.writeDoubleLE(Math.max(...z),zo+8);z.forEach((v,i)=>c.writeDoubleLE(v,zo+16+i*8))}return c}
function tiffBuf({w,h,bits,fmt,vals,comp,pred,tags,le=true}){const bytes=bits/8,rowB=w*bytes;let strips=[];const raw=Buffer.alloc(w*h*bytes);vals.forEach((v,i)=>{const o=i*bytes;if(fmt===3)raw.writeFloatLE(v,o);else if(bits===16)fmt===2?raw.writeInt16LE(v,o):raw.writeUInt16LE(v,o);else raw.writeUInt8(v,o)});
 let data=raw;if(pred===2&&bytes===2){const c=Buffer.from(raw);for(let r=0;r<h;r++)for(let x=w-1;x>=1;x--){const o=r*rowB+x*2,v=(c.readUInt16LE(o)-c.readUInt16LE(o-2))&65535;c.writeUInt16LE(v,o)}data=c}
 if(comp===8)data=zlib.deflateSync(data);else if(comp===5)data=lzwEncode(data);
 const ent=[];const add=(tag,type,vals2)=>ent.push({tag,type,vals:vals2});
 add(256,4,[w]);add(257,4,[h]);add(258,3,[bits]);add(259,3,[comp||1]);add(262,3,[1]);add(273,4,[0]);add(277,3,[1]);add(278,4,[h]);add(279,4,[data.length]);add(339,3,[fmt]);if(pred)add(317,3,[pred]);
 (tags||[]).forEach(t=>add(t[0],t[1],t[2]));ent.sort((a,b)=>a.tag-b.tag);
 const nEnt=ent.length,ifdSize=2+nEnt*12+4;let off=8+ifdSize;const extra=[];const SZ={1:1,2:1,3:2,4:4,12:8};
 const buf=Buffer.alloc(8+ifdSize);buf.write('II',0);buf.writeUInt16LE(42,2);buf.writeUInt32LE(8,4);buf.writeUInt16LE(nEnt,8);
 let dataOff=null;ent.forEach((e,i)=>{const o=10+i*12;buf.writeUInt16LE(e.tag,o);buf.writeUInt16LE(e.type,o+2);const vs=e.type===2?[...Buffer.from(e.vals[0]+'\0')]:e.vals;buf.writeUInt32LE(vs.length,o+4);const sz=SZ[e.type]*vs.length;const ib=Buffer.alloc(Math.max(sz,4));
  vs.forEach((v,k)=>{if(e.type===3)ib.writeUInt16LE(v,k*2);else if(e.type===4)ib.writeUInt32LE(v,k*4);else if(e.type===12)ib.writeDoubleLE(v,k*8);else if(e.type===2||e.type===1)ib.writeUInt8(v,k)});
  if(e.tag===273){dataOff=o+8;buf.writeUInt32LE(0,o+8)}else if(sz<=4)ib.copy(buf,o+8,0,4);else{buf.writeUInt32LE(off,o+8);extra.push(ib.subarray(0,sz));off+=sz}});
 const ex=Buffer.concat(extra);const dOff=8+ifdSize+ex.length;buf.writeUInt32LE(dOff,dataOff);return Buffer.concat([buf,ex,data])}
function lzwEncode(src){const out=[];let bits=0,nb=0;const put=(c,s)=>{bits=(bits<<s)|c;nb+=s;while(nb>=8){out.push((bits>>(nb-8))&255);nb-=8}bits&=(1<<nb)-1};let size=9,table,next;const reset=()=>{table=new Map();next=258;size=9};reset();put(256,size);let w='';
 for(const b of src){const c=String.fromCharCode(b),wc=w+c;if(wc.length===1||table.has(wc)){w=wc}else{put(w.length===1?w.charCodeAt(0):table.get(w),size);table.set(wc,next++);if(next>=4094){put(256,size);reset()}else if(next>=2047)size=12;else if(next>=1023)size=11;else if(next>=511)size=10;w=c}}
 if(w)put(w.length===1?w.charCodeAt(0):table.get(w),size);put(257,size);if(nb)put(0,8-nb);return Buffer.from(out)}

/* ---------- الملفات ---------- */
const F={};
const rect=(x,y,w,h)=>[[x,y],[x+w,y],[x+w,y+h],[x,y+h],[x,y]];
F['mixed.geojson']=U(JSON.stringify({type:'FeatureCollection',features:[
 {type:'Feature',id:'p1',properties:{name:'مملكة الشمال',pop:1200000,kind:'مملكة',founded:'1203-04-01',capital:true,tags:{a:1}},geometry:{type:'Polygon',coordinates:[rect(46,24,1,1),[[46.3,24.3],[46.4,24.3],[46.4,24.4],[46.3,24.4],[46.3,24.3]]]}},
 {type:'Feature',properties:{name:'قلعة الريح',pop:'5 000',elevation:1200},geometry:{type:'Point',coordinates:[46.5,24.5,1200]}},
 {type:'Feature',properties:{name:'طريق الملوك'},geometry:{type:'LineString',coordinates:[[46,24,100],[46.5,24.5,300],[47,25,50]]}},
 {type:'Feature',properties:null,geometry:null}]}));
const riyadh=[46.6753,24.7136];
F['utm.geojson']=U(JSON.stringify({type:'FeatureCollection',crs:{type:'name',properties:{name:'urn:ogc:def:crs:EPSG::32638'}},features:[{type:'Feature',properties:{name:'الرياض'},geometry:{type:'Point',coordinates:tmForward(riyadh[0],riyadh[1],UTM38)}}]}));
F['merc.geojson']=U(JSON.stringify({type:'FeatureCollection',features:[{type:'Feature',properties:{n:1},geometry:{type:'Point',coordinates:merc(riyadh[0],riyadh[1])}}]}));
F['local.geojson']=U(JSON.stringify({type:'FeatureCollection',features:[{type:'Feature',properties:{name:'أ'},geometry:{type:'Polygon',coordinates:[rect(100,200,900,600)]}}]}));
F['world.topojson']=U(JSON.stringify({type:'Topology',transform:{scale:[0.01,0.01],translate:[40,20]},arcs:[[[0,0],[100,0],[0,100],[-100,0],[0,-100]],[[100,0],[100,0],[0,100],[-100,0]]],objects:{countries:{type:'GeometryCollection',geometries:[{type:'Polygon',arcs:[[0]],id:'A',properties:{name:'أ',pop:10}},{type:'Polygon',arcs:[[1,-1?0:0]],properties:{name:'ب'}}]},cities:{type:'GeometryCollection',geometries:[{type:'Point',coordinates:[50,50],properties:{name:'مدينة'}}]}}}));
const KML=`<?xml version="1.0" encoding="UTF-8"?><kml xmlns="http://www.opengis.net/kml/2.2" xmlns:gx="http://www.google.com/kml/ext/2.2"><Document><name>عالمي</name>
<Style id="s1"><LineStyle><color>ff0000ff</color><width>3</width></LineStyle><PolyStyle><color>7f00ff00</color><outline>0</outline></PolyStyle></Style>
<Style id="icon1"><IconStyle><scale>1.2</scale><Icon><href>castle.png</href></Icon></IconStyle></Style>
<StyleMap id="sm"><Pair><key>normal</key><styleUrl>#s1</styleUrl></Pair><Pair><key>highlight</key><styleUrl>#icon1</styleUrl></Pair></StyleMap>
<Folder><name>الممالك</name><Placemark><name>الشمال</name><description><![CDATA[<b>مملكة</b> باردة]]></description><styleUrl>#sm</styleUrl>
<ExtendedData><Data name="pop"><value>1200</value></Data><SchemaData schemaUrl="#x"><SimpleData name="rank">1</SimpleData></SchemaData></ExtendedData>
<TimeSpan><begin>1200-01-01</begin><end>1300-01-01</end></TimeSpan>
<Polygon><extrude>1</extrude><altitudeMode>relativeToGround</altitudeMode><outerBoundaryIs><LinearRing><coordinates>46,24,100 47,24,100 47,25,100 46,25,100 46,24,100</coordinates></LinearRing></outerBoundaryIs><innerBoundaryIs><LinearRing><coordinates>46.3,24.3,100 46.4,24.3,100 46.4,24.4,100 46.3,24.4,100 46.3,24.3,100</coordinates></LinearRing></innerBoundaryIs></Polygon></Placemark></Folder>
<Folder><name>المدن</name><Folder><name>الكبرى</name><Placemark><name>قلعة</name><styleUrl>#icon1</styleUrl><Point><coordinates>46.5,24.5,1200</coordinates></Point></Placemark></Folder></Folder>
<Placemark><name>أرخبيل</name><MultiGeometry><Polygon><outerBoundaryIs><LinearRing><coordinates>48,24 48.1,24 48.1,24.1 48,24 </coordinates></LinearRing></outerBoundaryIs></Polygon><Polygon><outerBoundaryIs><LinearRing><coordinates>48.5,24 48.6,24 48.6,24.1 48.5,24</coordinates></LinearRing></outerBoundaryIs></Polygon></MultiGeometry></Placemark>
<Placemark><name>رحلة</name><gx:Track><when>2020-01-01T00:00:00Z</when><when>2020-01-01T01:00:00Z</when><gx:coord>46 24 10</gx:coord><gx:coord>46.1 24.1 20</gx:coord></gx:Track></Placemark>
<GroundOverlay><name>خريطة قديمة</name><Icon><href>files/old.png</href></Icon><LatLonBox><north>25</north><south>24</south><east>47</east><west>46</west><rotation>10</rotation></LatLonBox></GroundOverlay>
<NetworkLink><name>خارجي</name><Link><href>http://x/y.kml</href></Link></NetworkLink></Document></kml>`;
F['world.kml']=U(KML);
const GPX=`<?xml version="1.0"?><gpx version="1.1" creator="t" xmlns="http://www.topografix.com/GPX/1/1" xmlns:gpxtpx="http://www.garmin.com/xmlschemas/TrackPointExtension/v1"><metadata><name>رحلة الصحراء</name><time>2021-05-01T05:00:00Z</time></metadata>
<wpt lat="24.7" lon="46.7"><ele>612</ele><time>2021-05-01T05:00:00Z</time><name>البداية</name><sym>Flag</sym><desc>نقطة الانطلاق</desc></wpt>
<rte><name>مسار مخطط</name><rtept lat="24.7" lon="46.7"/><rtept lat="24.8" lon="46.8"/></rte>
<trk><name>الركض</name><type>running</type><trkseg><trkpt lat="24.70000" lon="46.70000"><ele>600</ele><time>2021-05-01T05:00:00Z</time><extensions><gpxtpx:TrackPointExtension><gpxtpx:hr>120</gpxtpx:hr></gpxtpx:TrackPointExtension></extensions></trkpt><trkpt lat="24.70900" lon="46.70000"><ele>650</ele><time>2021-05-01T05:10:00Z</time></trkpt><trkpt lat="24.71800" lon="46.70000"><ele>630</ele><time>2021-05-01T05:20:00Z</time></trkpt></trkseg></trk></gpx>`;
F['trip.gpx']=U(GPX);
F['cities_ar.csv']=U('\uFEFFالاسم;خط العرض;خط الطول;السكان;الارتفاع\n"الرياض، العاصمة";٢٤٫٧١٣٦;٤٦٫٦٧٥٣;"٧٬٠٠٠٬٠٠٠";612\nجدة;21,5433;39,1728;4000000;12\nبلا_موقع;;;100;\n');
F['wkt.csv']=U('id,wkt,name\n1,"POINT (46.5 24.5)",نقطة\n2,"POLYGON ((46 24, 47 24, 47 25, 46 24))",مضلع\n3,"MULTILINESTRING ((1 1, 2 2),(3 3, 4 4))",خطوط\n');
F['nocoord.csv']=U('name,pop\nأ,10\nب,20\n');
F['coords_guess.csv']=U('place,y,x\nA,24.5,46.5\nB,25.5,47.5\n');
/* cp1256 عبر Python */
F['cp1256.csv']=cp.execSync(`python3 -c "import sys;sys.stdout.buffer.write('الاسم,lat,lon\\nمدينة النور,24.5,46.5\\n'.encode('cp1256'))"`);
F['table.svg']=U(`<svg xmlns="http://www.w3.org/2000/svg" xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape" viewBox="0 0 1000 800"><defs><linearGradient id="g1"/></defs>
<g id="layer1" inkscape:groupmode="layer" inkscape:label="الأقاليم"><path id="r1" d="M0 0h100v100z" fill="#cc3300" stroke="#000"><title>إقليم الشمال</title><desc>بارد</desc></path><path id="r2" d="M200 0h100v100z" style="fill:#33aa55;stroke:#000" data-pop="500"/></g>
<g id="layer2" inkscape:groupmode="layer" inkscape:label="الطرق"><polyline id="road1" points="0,0 10,10" stroke="#888" fill="none"/></g><text id="t1" x="10" y="20" font-size="24">العاصمة</text></svg>`);
F['esri.json']=U(JSON.stringify({spatialReference:{wkid:4326},features:[{attributes:{NAME:'مدينة'},geometry:{x:46.5,y:24.5}},{attributes:{NAME:'مضلع'},geometry:{rings:[[[46,24],[46,25],[47,25],[47,24],[46,24]]]}}]}));
F['bad.json']=U('{"type": "FeatureCollection", "features": [');F['bad.kml']=U('<kml><Document><Placemark></Document>');F['empty.geojson']=U('');F['rand.bin']=Buffer.from([1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20]);F['other.json']=U('{"hello":1}');


async function build(){
 /* ملفات تحتاج JSZip */
 {const z=new JSZip();z.file('doc.kml',KML);z.file('files/old.png',Buffer.from('89504e470d0a1a0a','hex'));F['world.kmz']=await z.generateAsync({type:'nodebuffer'})}
 {const polyRing=[[46,24],[46,25],[47,25],[47,24],[46,24]],hole=[[46.3,24.3],[46.4,24.3],[46.4,24.4],[46.3,24.4],[46.3,24.3]];
  const poly=recPoly(5,[polyRing,hole]);const pts=[recPoint(46.5,24.5),recPoint(47,25)];
  const polyShp=shpBuf(5,[{content:poly},{content:recPoly(5,[[[48,24],[48,25],[49,25],[49,24],[48,24]]])},{content:recPoly(5,[[[50,24],[50,25],[51,25],[51,24],[50,24]]])}]);
  const dbf=dbfBuf([{n:'NAME',t:'C',len:30},{n:'POP',t:'N',len:12,dec:0},{n:'CAP',t:'L',len:1},{n:'BORN',t:'D',len:8}],[{NAME:'مملكة الشمال',POP:1200,CAP:true,BORN:'12030401'},{NAME:'محذوف',POP:1,del:true},{NAME:'الجنوب',POP:5,CAP:false,BORN:'12100101'}]);
  const z=new JSZip();z.file('kingdoms.shp',polyShp);z.file('kingdoms.dbf',dbf);z.file('kingdoms.cpg','UTF-8');z.file('kingdoms.prj','GEOGCS["GCS_WGS_1984",DATUM["D_WGS_1984",SPHEROID["WGS_1984",6378137.0,298.257223563]],PRIMEM["Greenwich",0.0],UNIT["Degree",0.0174532925199433]]');
  F['kingdoms.zip']=await z.generateAsync({type:'nodebuffer'});
  /* UTM مع خطوط ثلاثية الأبعاد */
  const p1=tmForward(46,24,UTM38),p2=tmForward(46.5,24.5,UTM38),p3=tmForward(47,25,UTM38);
  const lineZ=shpBuf(13,[{content:recPoly(13,[[p1,p2,p3]],[100,300,50])}]);
  const dbf2=dbfBuf([{n:'ROAD',t:'C',len:40}],[{ROAD:'طريق الملوك'}]);
  const z2=new JSZip();z2.file('roads.shp',lineZ);z2.file('roads.dbf',dbf2);z2.file('roads.cpg','UTF-8');
  z2.file('roads.prj','PROJCS["WGS_1984_UTM_Zone_38N",GEOGCS["GCS_WGS_1984",DATUM["D_WGS_1984",SPHEROID["WGS_1984",6378137.0,298.257223563]],PRIMEM["Greenwich",0.0],UNIT["Degree",0.0174532925199433]],PROJECTION["Transverse_Mercator"],PARAMETER["False_Easting",500000.0],PARAMETER["False_Northing",0.0],PARAMETER["Central_Meridian",45.0],PARAMETER["Scale_Factor",0.9996],PARAMETER["Latitude_Of_Origin",0.0],UNIT["Meter",1.0]]');
  F['roads_utm.zip']=await z2.generateAsync({type:'nodebuffer'})}
 /* GeoTIFF */
 const geoTags=[[33550,12,[0.5,0.5,0]],[33922,12,[0,0,0,46,25,0]],[34735,3,[1,1,0,3, 1024,0,1,2, 1025,0,1,1, 2048,0,1,4326]],[42113,2,['-9999']]];
 F['dem_f32.tif']=tiffBuf({w:4,h:3,bits:32,fmt:3,vals:[100,200,300,400,-9999,600,700,800,900,1000,1100,1200],comp:1,tags:geoTags});
 F['dem_f32_deflate.tif']=tiffBuf({w:4,h:3,bits:32,fmt:3,vals:[100,200,300,400,-9999,600,700,800,900,1000,1100,1200],comp:8,tags:geoTags});
 F['dem_i16_pred.tif']=tiffBuf({w:4,h:3,bits:16,fmt:2,vals:[1,2,3,4,5,6,7,8,9,10,11,12],comp:8,pred:2,tags:geoTags.slice(0,3)});
 F['dem_u8_lzw.tif']=tiffBuf({w:6,h:4,bits:8,fmt:1,vals:Array.from({length:24},(_,i)=>i*10),comp:5,tags:geoTags.slice(0,3)});

 return F}
module.exports={F,build,tmForward,UTM38,merc,riyadh,KML,GPX,U,dbfBuf,shpBuf,recPoint,recPoly,tiffBuf};
