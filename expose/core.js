import {attachGallery,attachPublishedPage} from './interactions.js';
import {encodeQR} from '../qr-code/qr.js';
import {normalizeModel,renderModel} from '../floor-planner/model.js?v=bathroom';
import {drawPlan,sceneImage,standaloneSceneScript} from '../floor-planner/scene.js?v=walkthrough';
import {attachWalkthrough, isFitting, walkableArea, walkthroughMarkup, walkthroughModel} from '../floor-planner/walkthrough.js?v=walkthrough';
export const themes={
  classic:{name:'Classic · Gelb / Anthrazit',accent:'#efc326',ink:'#383838',className:'theme-classic'},
  editorial:{name:'Editorial · reduziert',accent:'#b5a183',ink:'#353936',className:'theme-editorial'}
};
export const fields=[
 ['Objekt',[['title','Titel','text',100,''],['location','Ort / Adresse','text',100,''],['available','Verfügbar ab','text',45,''],['offer','Angebotsart','text',45,'Zu vermieten'],['area','Wohnfläche (m²)','text',15,''],['rooms','Zimmer','text',12,''],['floor','Etage','text',35,''],['year','Baujahr','text',20,''],['energy','Energieangaben','textarea',350,'']]],
 ['Mietkonditionen',[['cold','Kaltmiete','text',25,''],['utilities','Nebenkosten','text',25,''],['heating','Heizkosten','text',25,''],['warm','Warmmiete','text',25,''],['deposit','Kaution','text',25,'']]],
 ['Beschreibung',[['features','Ausstattung (eine Zeile pro Punkt)','textarea',900,''],['description','Objektbeschreibung (Website)','textarea',5000,''],['surroundings','Lage (Website)','textarea',4000,''],['summary','Kurzbeschreibung (PDF)','textarea',260,''],['summaryLocation','Kurzbeschreibung Lage (PDF)','textarea',180,''],['photoNote','Hinweis zu den Fotos','textarea',240,'']]],
 ['Kontakt und QR',[['contact','Ansprechpartner / Anbieter','text',60,''],['email','E-Mail','email',80,''],['phone','Telefon','tel',40,''],['url','Öffentliche URL des Exposés','url',500,''],['qrLabel','QR-Beschriftung','text',45,'Online-Exposé ansehen'],['shareDescription','Linkvorschau · Stichpunkte (optional)','textarea',240,''],['siteName','Name der Website (optional)','text',60,''],['homeUrl','URL der Immobilienübersicht (optional)','url',500,'']]],
 ['Gestaltung',[['theme','Design','select',0,'classic'],['accent','Akzentfarbe','color',0,'#efc326'],['qrColor','QR-Farbe','select',0,'#222222'],['qrStyle','QR-Stil','select',0,'framed']]]
];
export const photoSlots=[['cover','Titelbild'],['interior','Innenansicht'],['bath','Bad / Küche'],['plan','Grundriss'],['extra','Weiteres Foto']];
export const maxGalleryPhotos=20;
export const photoEntries=p=>[...photoSlots,...p.gallery.map(id=>[id,'Galeriefoto'])];
export const photoCaption=(p,key)=>p.photoLabels[key]||photoEntries(p).find(([id])=>id===key)?.[1]||'Immobilienfoto';
export const photoFocus=(p,key)=>p.photoCrops[key]||[50,50];
const hex=s=>typeof s==='string'&&/^#[a-f0-9]{6}$/i.test(s);
export const escape=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
export const safePhoto=s=>typeof s==='string'&&s.length<12000000&&/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(s)?s:'';
export function safeURL(s){try{const u=new URL(s);return ['http:','https:'].includes(u.protocol)&&!u.username&&!u.password?u.href:'';}catch{return '';}}
export function defaultProject(){return {version:1,fields:Object.fromEntries(fields.flatMap(([,group])=>group.map(([key,,, ,value])=>[key,value]))),photos:{},gallery:[],photoLabels:{},photoCrops:{},stockSlots:[],model:null,angle:45,elevation:34,walls:'cutaway',furnishing:'furnished',viewMode:'summary',zoom:'fit'};}
export function normalizeProject(p){
 if(!p||p.version!==1||!p.fields||typeof p.fields!=='object')throw new Error('Unbekanntes Projektformat.');
 const d=defaultProject();
 for(const [,group] of fields)for(const [key,,type,max] of group)if(typeof p.fields[key]==='string')d.fields[key]=p.fields[key].slice(0,max||100);
 if(!Object.hasOwn(themes,d.fields.theme))d.fields.theme='classic';
 if(!hex(d.fields.accent))d.fields.accent=themes[d.fields.theme].accent;
 if(!['#222222','#383838','#18364b','#294936'].includes(d.fields.qrColor))d.fields.qrColor='#222222';
 if(!['plain','framed','rounded'].includes(d.fields.qrStyle))d.fields.qrStyle='framed';
 const gallery=Array.isArray(p.gallery)?p.gallery:[];
 d.gallery=[...new Set(gallery.slice(0,maxGalleryPhotos).filter(key=>typeof key==='string'&&/^gallery-[a-z0-9-]{1,48}$/.test(key)))];
 for(const [key] of photoEntries(d)){
  const image=safePhoto(p.photos?.[key]);
  if(image)d.photos[key]=image;
  const caption=p.photoLabels?.[key];
  if(typeof caption==='string'&&caption.trim())d.photoLabels[key]=caption.trim().slice(0,120);
  const focus=p.photoCrops?.[key];
  if(Array.isArray(focus)&&focus.length===2&&focus.every(Number.isFinite)){
   d.photoCrops[key]=focus.map(value=>Math.max(0,Math.min(100,Math.round(value))));
  }
 }
 d.stockSlots=photoEntries(d).map(([key])=>key).filter(key=>d.photos[key]&&Array.isArray(p.stockSlots)&&p.stockSlots.includes(key));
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
function photo(p,key,{placeholder=false,summary=false,lazy=false}={}){
 if(!p.photos[key])return placeholder?'<div class="empty-photo">Titelbild hinzufügen</div>':'';
 const [x,y]=summary?photoFocus(p,key):key==='cover'?[50,57]:photoFocus(p,key);
 const load=lazy?' loading="lazy" decoding="async"':key==='cover'&&!summary?' fetchpriority="high"':'';
 return '<img class="photo" src="'+escape(p.photos[key])+'" alt="'+escape(photoCaption(p,key))+'" style="object-position:'+x+'% '+y+'%"'+load+'>';
}
const textBlock=(heading,s)=>s.trim()?'<section><h2>'+heading+'</h2><p>'+escape(s)+'</p></section>':'';
const costRows=f=>[['Nebenkosten',f.utilities],['Heizkosten',f.heating],['Kaution',f.deposit],['Verfügbar ab',f.available]].filter(([,v])=>v).map(([k,v])=>'<div><dt>'+k+'</dt><dd>'+escape(v)+'</dd></div>').join('');
const facts=(f,short)=>{const a=[f.location,f.floor&&'Etage: '+f.floor,f.year&&'Baujahr: '+f.year,...lines(f.features)].filter(Boolean);return a.length?'<section class="facts"'+(short?'':' id="details"')+'><h2>Eckdaten</h2><ul>'+a.slice(0,short?9:100).map(s=>'<li>'+escape(short?crop(s,70):s)+'</li>').join('')+'</ul></section>':'';};
function prices(f){
 const metrics=[f.area&&f.area+' m²',f.rooms&&f.rooms+' Zimmer'].filter(Boolean).join(' · ');
 const rent=f.cold?'<p class="total">'+escape(f.cold)+'</p><p>Kaltmiete / Monat</p>':'';
 const rows=costRows(f);
 return '<section class="price-panel"><h2>Mietkonditionen</h2>'+(metrics?'<p>'+escape(metrics)+'</p>':'')+rent+(rows?'<dl class="costs">'+rows+'</dl>':'')+(f.warm?'<p class="total">Warmmiete: '+escape(f.warm)+'</p>':'')+'</section>';
}
function contact(f){
 const url=safeURL(f.url);
 let qr='';try{qr=styledQR(url,f.qrColor,f.qrStyle);}catch{}
 const info=[f.contact,f.phone].filter(Boolean).map(s=>'<p>'+escape(s)+'</p>').join('');
 const email=f.email?'<p><a href="'+escape('mailto:'+encodeURIComponent(f.email.trim()).replace('%40','@'))+'">'+escape(f.email)+'</a></p>':'';
 if(!info&&!email&&!qr)return '';
 return '<section class="contact"><h2>'+(info||email?'Kontakt':'Online-Exposé')+'</h2>'+info+email+(qr?'<a class="qr '+(f.qrStyle==='framed'?'qr-frame':'')+'" href="'+escape(url)+'">'+qr+'</a><p class="qr-caption">'+escape(f.qrLabel)+'</p>':'')+'</section>';
}
const demoNote=p=>p.stockSlots?.length?' · Beispielbilder (Stockfotos)':'';
function cover(p,short){
 const f=p.fields;
 const tag=short?'h2':'h1',title=f.title||'Immobilienangebot';
 const available=f.available?(short?'Ab ':'Verfügbar ab ')+f.available:'Immobilienangebot';
 return '<div class="cover">'+photo(p,'cover',{placeholder:true,summary:short})+'<div class="top-band"><span>'+escape(available)+'</span><span>'+escape(f.offer)+'</span></div><'+tag+' class="title-tab">'+escape(short?crop(title,90):title)+'</'+tag+'></div>';
}
const imageFigure=(p,key,summary=false)=>'<figure>'+(summary?'<div class="visual">':'<a data-photo href="'+escape(p.photos[key])+'">')+photo(p,key,{summary,lazy:!summary})+(summary?'</div>':'</a>')+'<figcaption'+(summary?' class="visual-note"':'')+'>'+escape(photoCaption(p,key))+'</figcaption></figure>';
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
 const visuals=model?['<figure><div class="visual">'+model+'</div><figcaption class="visual-note">3D-Grundriss · schematische Darstellung</figcaption></figure>']:[];
 for(const key of ['plan','interior','bath','extra']){
  if(p.photos[key]&&!(key==='plan'&&model)&&visuals.length<3)visuals.push(imageFigure(p,key,true));
 }
 return '<article class="summary" aria-label="Druckzusammenfassung">'+cover(p,true)+'<div class="summary-body">'+facts(f,true)+prices(f)+contact(f)+'</div>'+(visuals.length?'<div class="visuals" style="--visual-count:'+visuals.length+'">'+visuals.join('')+'</div>':'')+'<div class="summary-text">'+textBlock('Objekt',crop(f.summary||f.description,260))+textBlock('Lage',crop(f.summaryLocation||f.surroundings,180))+textBlock('Energieangaben',crop(f.energy,350))+'</div><footer class="property-footer"><span>'+escape(f.photoNote||crop(f.location,100))+'</span>'+(p.stockSlots?.length?'<span>Beispielbilder (Stockfotos)</span>':'')+'</footer></article>';
}
function viewerChoice(key, legend, options, selected) {
 const buttons = options.map(([value, label]) =>
   `<label><input type="radio" name="expose-${key}" value="${value}"${value === selected ? ' checked' : ''}><span>${label}</span></label>`
 ).join('');
 return `<fieldset class="viewer-choice" data-${key}><legend>${legend}</legend><div class="viewer-choice-options">${buttons}</div></fieldset>`;
}
export function renderOnline(p,still,onlineSections=[]){
 const f=p.fields;
 const populated=photoEntries(p).filter(([key])=>p.photos[key]);
 const images=(populated.length>1?populated:populated.filter(([key])=>key!=='cover')).map(([key])=>imageFigure(p,key)).join('');
 const selected=(key,value)=>p[key]===value?' selected':'';
 const model=p.model?.items.length
   ? '<section><h2>Interaktiver 3D-Grundriss</h2><div class="viewer">'
     +'<div class="viewer-controls">'
     +viewerChoice('mode','Ansicht',[['2d','2D'],['3d','3D'],['walk','Rundgang']],'3d')
     +viewerChoice('furnishing','Möblierung',[['fixed','Nur Einbauten'],['furnished','Möbliert']],p.furnishing === 'fixed' ? 'fixed' : 'furnished')
     +'<label>Wände<select data-walls><option value="cutaway">Schnitt</option><option value="full"'+selected('walls','full')+'>Voll</option><option value="none"'+selected('walls','none')+'>Ohne</option></select></label>'
     +'<label>Drehung<input data-angle type="range" min="0" max="360" value="'+p.angle+'"></label><label>Neigung<input data-elevation type="range" min="15" max="80" value="'+p.elevation+'"></label></div>'
     +'<div data-model-view>'+(still??modelStill(p))+'</div>'+walkthroughMarkup()+'</div><p>Visualisierung zur Orientierung; keine verbindliche Bauzeichnung.</p></section>'
   : '';
 const details=contact(f);
 const gallery=images?'<section id="fotos"><h2>Einblicke in die Immobilie</h2>'+(f.photoNote?'<p class="photo-note">'+escape(f.photoNote)+'</p>':'')+'<div class="gallery">'+images+'</div><dialog class="lightbox" aria-label="Foto in Großansicht"><div class="lightbox-bar"><button type="button" data-previous aria-label="Vorheriges Foto">←</button><span data-photo-count></span><button type="button" data-next aria-label="Nächstes Foto">→</button><form method="dialog"><button type="submit" aria-label="Schließen">×</button></form></div><img alt=""><p></p></dialog></section>':'';
 return '<article class="online">'+cover(p,false)+'<div class="online-content"><div class="online-intro"><div>'+textBlock('Objekt',f.description||f.summary)+facts(f,false)+'</div>'+prices(f)+'</div>'+onlineSections.map(section=>section.html).join('')+gallery+model+textBlock('Lage',f.surroundings||f.summaryLocation)+textBlock('Energieangaben',f.energy)+(details?'<div class="online-contact" id="kontakt">'+details+'</div>':'')+'</div><footer class="property-footer"><span>'+escape(f.location)+'</span><span>'+escape(f.offer+demoNote(p))+'</span></footer></article>';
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
   const mode = controls.mode.querySelector(':checked').value;
   const model = controls.furnishing.querySelector(':checked').value === 'fixed' ? fixed : p.model;
   for (const control of [controls.angle, controls.walls, controls.elevation]) {
     control.closest('label').hidden = mode !== '3d';
   }
   if(mode === 'walk') walk.show(model);
   else {
     walk.hide();
     drawPlan(v,model,+controls.angle.value,mode,controls.walls.value,+controls.elevation.value);
   }
 };
 for(const control of Object.values(controls))control.addEventListener('input',()=>{if(!frame)frame=requestAnimationFrame(draw);});
 draw();
}
export function buildStandalone(p,css,{still,metadata='',favicon='',onlineSections=[]}={}){
 const f=p.fields;
 const home=safeURL(f.homeUrl);
 const brand=f.siteName||f.location;
 const brandMarkup=brand?(home?'<a class="listing-brand" href="'+escape(home)+'">'+escape(brand)+'</a>':'<span class="listing-brand">'+escape(brand)+'</span>'):'';
 const links=[];
 if(f.location||f.floor||f.year||f.features.trim())links.push('<a href="#details">Eckdaten</a>');
 for(const {id,label} of onlineSections)links.push('<a href="#'+escape(id)+'">'+escape(label)+'</a>');
 if(photoEntries(p).some(([key])=>key!=='cover'&&p.photos[key]))links.push('<a href="#fotos">Fotos</a>');
 if(f.contact||f.email||f.phone||safeURL(f.url))links.push('<a href="#kontakt">Kontakt</a>');
 const header='<header class="listing-nav">'+brandMarkup+'<nav aria-label="Exposé">'+links.join('')+'<button type="button" data-print>Exposé drucken</button></nav></header>';

 // JSON embedded in script must escape '<' even though all visible text is HTML escaped.
 const model=JSON.stringify({model:p.model}).replace(/</g,'\\u003c');
 const viewer=p.model?standaloneSceneScript(p.model,attachViewer,[isFitting,walkthroughModel,walkableArea,attachWalkthrough])+'\nattachViewer(document,'+model+');':'';
 const script=attachGallery.toString()+'\n'+attachPublishedPage.toString()+'\nattachGallery(document);attachPublishedPage(document);\n'+viewer;
 const ink=(themes[f.theme]||themes.classic).ink;
 return '<!doctype html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"><title>'+escape(f.title||'Immobilienangebot')+'</title>'+metadata+(favicon?'<link rel="icon" type="image/svg+xml" href="'+escape(favicon)+'">':'')+'<meta name="theme-color" content="'+ink+'"><style>'+css+'\nbody{margin:0;background:#efefed}.property .summary{display:none}</style></head><body>'+header+'<main>'+wrapProperty(p,renderOnline(p,still,onlineSections)+renderSummary(p,still))+'</main><script>(()=>{\n'+script+'\n})();</'+'script></body></html>';
}
