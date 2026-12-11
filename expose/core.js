import {encodeQR} from '../qr-code/qr.js';
import {normalizeModel,renderModel} from '../floor-planner/model.js?v=bathroom';
import {drawPlan,sceneImage,standaloneSceneScript} from '../floor-planner/scene.js?v=bathroom';
import {attachWalkthrough, isFitting, walkableArea, walkthroughMarkup, walkthroughModel} from '../floor-planner/walkthrough.js';
export const themes={
  classic:{name:'Classic · Gelb / Anthrazit',accent:'#efc326',ink:'#383838',className:'theme-classic'},
  editorial:{name:'Editorial · reduziert',accent:'#b5a183',ink:'#353936',className:'theme-editorial'}
};
export const fields=[
 ['Objekt',[['title','Titel','text',100,''],['location','Ort / Adresse','text',100,''],['available','Verfügbar ab','text',45,''],['offer','Angebotsart','text',45,'Zu vermieten'],['area','Wohnfläche (m²)','text',15,''],['rooms','Zimmer','text',12,''],['floor','Etage','text',35,''],['year','Baujahr','text',20,''],['energy','Energieangaben','textarea',350,'']]],
 ['Mietkonditionen',[['cold','Kaltmiete','text',25,''],['utilities','Nebenkosten','text',25,''],['heating','Heizkosten','text',25,''],['warm','Warmmiete','text',25,''],['deposit','Kaution','text',25,'']]],
 ['Beschreibung',[['features','Ausstattung (eine Zeile pro Punkt)','textarea',900,''],['description','Objektbeschreibung (Website)','textarea',5000,''],['surroundings','Lage (Website)','textarea',4000,''],['summary','Kurzbeschreibung (PDF)','textarea',260,''],['summaryLocation','Kurzbeschreibung Lage (PDF)','textarea',180,'']]],
 ['Kontakt und QR',[['contact','Ansprechpartner / Anbieter','text',60,''],['email','E-Mail','email',80,''],['phone','Telefon','tel',40,''],['url','Öffentliche URL des Exposés','url',500,''],['qrLabel','QR-Beschriftung','text',45,'Online-Exposé ansehen'],['shareDescription','Linkvorschau · Stichpunkte (optional)','textarea',240,'']]],
 ['Gestaltung',[['theme','Design','select',0,'classic'],['accent','Akzentfarbe','color',0,'#efc326'],['qrColor','QR-Farbe','select',0,'#222222'],['qrStyle','QR-Stil','select',0,'framed']]]
];
export const photoSlots=[['cover','Titelbild'],['interior','Innenansicht'],['bath','Bad / Küche'],['plan','Grundriss'],['extra','Weiteres Foto']];
const hex=s=>typeof s==='string'&&/^#[a-f0-9]{6}$/i.test(s);
export const escape=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
export const safePhoto=s=>typeof s==='string'&&s.length<12000000&&/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(s)?s:'';
export function safeURL(s){try{const u=new URL(s);return ['http:','https:'].includes(u.protocol)&&!u.username&&!u.password?u.href:'';}catch{return '';}}
export function defaultProject(){return {version:1,fields:Object.fromEntries(fields.flatMap(([,group])=>group.map(([key,,, ,value])=>[key,value]))),photos:{},stockSlots:[],model:null,angle:45,elevation:34,walls:'cutaway',furnishing:'furnished',viewMode:'summary',zoom:'fit'};}
export function normalizeProject(p){
 if(!p||p.version!==1||!p.fields||typeof p.fields!=='object')throw new Error('Unbekanntes Projektformat.');
 const d=defaultProject();
 for(const [,group] of fields)for(const [key,,type,max] of group)if(typeof p.fields[key]==='string')d.fields[key]=p.fields[key].slice(0,max||100);
 if(!Object.hasOwn(themes,d.fields.theme))d.fields.theme='classic';
 if(!hex(d.fields.accent))d.fields.accent=themes[d.fields.theme].accent;
 if(!['#222222','#383838','#18364b','#294936'].includes(d.fields.qrColor))d.fields.qrColor='#222222';
 if(!['plain','framed','rounded'].includes(d.fields.qrStyle))d.fields.qrStyle='framed';
 for(const [key] of photoSlots){const image=safePhoto(p.photos?.[key]);if(image)d.photos[key]=image;}
 d.stockSlots=photoSlots.map(([key])=>key).filter(key=>d.photos[key]&&Array.isArray(p.stockSlots)&&p.stockSlots.includes(key));
 if(p.model)d.model=normalizeModel(p.model);
 d.angle=Number.isFinite(p.angle)?Math.min(360,Math.max(0,p.angle)):45;
 d.elevation=Number.isFinite(p.elevation)?Math.min(80,Math.max(15,p.elevation)):34;
 d.walls=['cutaway','full','none'].includes(p.walls)?p.walls:'cutaway';
 d.furnishing=p.furnishing==='fixed'?'fixed':'furnished';
 d.viewMode=p.viewMode==='online'?'online':'summary';
 d.zoom=p.zoom==='100'?'100':'fit';
 return d;
}
export function styledQR(url,color,style){
 const safe=safeURL(url);if(!safe)return '';
 const qr=encodeQR(safe),n=qr.getModuleCount(),size=n+8;
 color=['#222222','#383838','#18364b','#294936'].includes(color)?color:'#222222';
 let parts='';
 for(let y=0;y<n;y++)for(let x=0;x<n;x++)if(qr.isDark(y,x)){
   const finder=(x<9&&y<9)||(x>=n-8&&y<9)||(x<9&&y>=n-8);
   const rounded=style==='rounded'&&!finder&&x!==6&&y!==6;
   parts+='<rect x="'+(x+4)+'" y="'+(y+4)+'" width="1" height="1"'+(rounded?' rx=".16"':'')+'/>';
 }
 return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+size+' '+size+'" role="img" aria-label="QR-Code zum Online-Exposé"><rect width="'+size+'" height="'+size+'" fill="#fff"/><g fill="'+color+'">'+parts+'</g></svg>';
}
const crop=(s,max)=>s.length>max?s.slice(0,max-1).trimEnd()+'…':s;
const lines=s=>s.split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
const photo=(p,key,placeholder=false)=>p.photos[key]?'<img class="photo" src="'+escape(p.photos[key])+'" alt="'+escape(photoSlots.find(s=>s[0]===key)?.[1]||'Immobilienfoto')+'">':placeholder?'<div class="empty-photo">Titelbild hinzufügen</div>':'';
const textBlock=(heading,s)=>s.trim()?'<section><h2>'+heading+'</h2><p>'+escape(s)+'</p></section>':'';
const costRows=f=>[['Kaltmiete',f.cold],['Nebenkosten',f.utilities],['Heizkosten',f.heating],['Kaution',f.deposit]].filter(([,v])=>v).map(([k,v])=>'<div><dt>'+k+'</dt><dd>'+escape(v)+'</dd></div>').join('');
const facts=(f,short)=>{const a=[f.location,f.floor&&'Etage: '+f.floor,f.year&&'Baujahr: '+f.year,...lines(f.features)].filter(Boolean);return a.length?'<section class="facts"><h2>Eckdaten</h2><ul>'+a.slice(0,short?7:100).map(s=>'<li>'+escape(short?crop(s,45):s)+'</li>').join('')+'</ul></section>':'';};
const prices=f=>'<section class="price-panel"><h2>'+escape([f.rooms&&f.rooms+' Zimmer',f.area&&f.area+' m²'].filter(Boolean).join(' · ')||'Mietkonditionen')+'</h2><dl class="costs">'+costRows(f)+'</dl>'+(f.warm?'<p class="total">Warmmiete: '+escape(f.warm)+'</p>':f.cold?'<p class="total">'+escape(f.cold)+'</p>':'')+'</section>';
const contact=(f,short)=>{let qr='';try{qr=styledQR(f.url,f.qrColor,f.qrStyle);}catch{} const url=safeURL(f.url);
 return '<section class="contact"><h2>Kontakt</h2>'+[f.contact,f.phone,f.email].filter(Boolean).map(s=>'<p>'+escape(short?crop(s,60):s)+'</p>').join('')+(qr?'<a class="qr '+(f.qrStyle==='framed'?'qr-frame':'')+'" href="'+escape(url)+'">'+qr+'</a><p class="qr-caption">'+escape(f.qrLabel)+'</p>':'')+'</section>';};
const demoNote=p=>p.stockSlots?.length?' · Beispielbilder (Stockfotos)':'';
const cover=(p,short)=>'<div class="cover">'+photo(p,'cover',true)+'<div class="top-band"><span>'+escape(p.fields.available?'Verfügbar ab '+p.fields.available:'Immobilienangebot')+'</span><span>'+escape(p.fields.offer)+'</span></div><div class="title-tab">'+escape(short?crop(p.fields.title||'Immobilienangebot',90):p.fields.title||'Immobilienangebot')+'</div></div>';
const fixedStills=new WeakMap();
function modelStill(p){
 if(!p.model?.items.length)return '';
 if(p.furnishing==='fixed'&&!fixedStills.has(p.model)) fixedStills.set(p.model,walkthroughModel(p.model,false));
 const model=p.furnishing==='fixed'?fixedStills.get(p.model):p.model;
 const image=sceneImage(model,p.angle,p.walls,p.elevation);
 return image?'<img class="plan-still" src="'+image+'" alt="3D-Grundriss">':renderModel(model,p.angle,'3d',p.walls,p.elevation);
}
export function renderSummary(p,still){
 const f=p.fields;
 const model=still??modelStill(p);
 const visuals=[model?'<figure><div class="visual">'+model+'</div><figcaption class="visual-note">3D-Grundriss · schematische Darstellung</figcaption></figure>':p.photos.plan?'<figure><div class="visual">'+photo(p,'plan')+'</div><figcaption class="visual-note">Grundriss</figcaption></figure>':'',p.photos.interior?'<figure><div class="visual">'+photo(p,'interior')+'</div><figcaption class="visual-note">Innenansicht</figcaption></figure>':p.photos.bath?'<figure><div class="visual">'+photo(p,'bath')+'</div><figcaption class="visual-note">Weitere Ansicht</figcaption></figure>':''].filter(Boolean);
 return '<article class="summary">'+cover(p,true)+'<div class="summary-body">'+facts(f,true)+' '+prices(f)+contact(f,true)+'</div>'+(visuals.length?'<div class="visuals">'+visuals.join('')+'</div>':'')+'<div class="summary-text">'+textBlock('Objektbeschreibung',crop(f.summary||f.description,260))+textBlock('Lage',crop(f.summaryLocation||f.surroundings,180))+textBlock('Energieangaben',crop(f.energy,350))+'</div><footer class="property-footer"><span>'+escape(crop(f.location,100))+'</span><span>'+escape(crop(f.offer,45)+demoNote(p))+'</span></footer></article>';
}
export function renderOnline(p,still){
 const f=p.fields;const images=photoSlots.filter(([key])=>key!=='cover'&&p.photos[key]).map(([key,label])=>'<figure>'+photo(p,key)+'<figcaption>'+escape(label)+'</figcaption></figure>').join('');
 const selected=(key,value)=>p[key]===value?' selected':'';
 const model=p.model?.items.length
   ? '<section><h2>Interaktiver 3D-Grundriss</h2><div class="viewer">'
     +'<div class="viewer-controls"><label>Ansicht<select data-mode><option value="3d">3D</option><option value="2d">2D</option><option value="walk">Rundgang</option></select></label>'
     +'<label>Möblierung<select data-furnishing><option value="furnished">Möbliert</option><option value="fixed"'+selected('furnishing','fixed')+'>Nur Einbauten</option></select></label>'
     +'<label>Wände<select data-walls><option value="cutaway">Schnitt</option><option value="full"'+selected('walls','full')+'>Voll</option><option value="none"'+selected('walls','none')+'>Ohne</option></select></label>'
     +'<label>Drehung<input data-angle type="range" min="0" max="360" value="'+p.angle+'"></label><label>Neigung<input data-elevation type="range" min="15" max="80" value="'+p.elevation+'"></label></div>'
     +'<div data-model-view>'+(still??modelStill(p))+'</div>'+walkthroughMarkup()+'</div><p>Visualisierung zur Orientierung; keine verbindliche Bauzeichnung.</p></section>'
   : '';
 return '<article class="online">'+cover(p,false)+'<div class="online-content"><div class="online-intro"><div>'+textBlock('Objekt',f.description||f.summary)+facts(f,false)+'</div>'+prices(f)+'</div>'+(images?'<section><h2>Einblicke</h2><div class="gallery">'+images+'</div></section>':'')+model+textBlock('Lage',f.surroundings||f.summaryLocation)+textBlock('Energieangaben',f.energy)+'<div class="online-contact">'+contact(f,false)+'</div></div><footer class="property-footer"><span>'+escape(f.location)+'</span><span>'+escape(f.offer+demoNote(p))+'</span></footer></article>';
}
export function wrapProperty(p,markup){const t=themes[p.fields.theme]||themes.classic;return '<div class="property"><div class="'+t.className+'" style="--accent:'+p.fields.accent+';--ink:'+t.ink+'">'+markup+'</div></div>';}
export function attachViewer(root,p){
 const v=root.querySelector('[data-model-view]');if(!v||!p.model)return;
 const panel=v.parentElement;
 const get=k=>panel.querySelector('[data-'+k+']');
 const controls=Object.fromEntries(['angle','mode','walls','elevation','furnishing'].map(key=>[key,get(key)]));
 const walk=attachWalkthrough(panel,v);
 const fixed=walkthroughModel(p.model,false);
 let frame=0;
 const draw=()=>{
   frame=0;
   const mode=controls.mode.value, walking=mode==='walk';
   const model=controls.furnishing.value==='fixed'?fixed:p.model;
   for(const name of ['angle','walls','elevation']) controls[name].disabled=walking;
   if(walking) walk.show(model);
   else {
     walk.hide();
     drawPlan(v,model,+controls.angle.value,mode,controls.walls.value,+controls.elevation.value);
   }
 };
 for(const control of Object.values(controls))control.addEventListener('input',()=>{if(!frame)frame=requestAnimationFrame(draw);});
 draw();
}
export function buildStandalone(p,css,{still,metadata=''}={}){
 // All user text is HTML escaped; JSON embedded in script must also escape '<'.
 const model=JSON.stringify({model:p.model}).replace(/</g,'\\u003c');
 const script=p.model?standaloneSceneScript(p.model,attachViewer,[isFitting,walkthroughModel,walkableArea,attachWalkthrough])+'\nattachViewer(document,'+model+');':'';
 return '<!doctype html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"><title>'+escape(p.fields.title||'Immobilienangebot')+'</title>'+metadata+'<style>'+css+'\nbody{margin:0;background:#efefed}.property .summary{display:none}@media print{.property .summary{display:flex!important}}</style></head><body><main>'+wrapProperty(p,renderOnline(p,still)+renderSummary(p,still))+'</main>'+(script?'<script>'+script+'</'+'script>':'')+'</body></html>';
}
