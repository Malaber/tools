import {attachGallery} from './interactions.js';
import {fields,photoSlots,photoEntries,photoFocus,maxGalleryPhotos,themes,defaultProject,normalizeProject,safeURL,styledQR,renderSummary,renderOnline,wrapProperty,attachViewer} from './core.js?v=stations';
import {normalizeModel,downloadFile} from '../floor-planner/model.js?v=tour';
import {serializeProject,parseProject,extractDesign,applyDesign,readPresets,writePresets,saveProject,listProjects,loadProject,deleteProject,MAX_PROJECT_FILE} from './storage.js?v=tour';
import {examples,loadExample} from './examples.js?v=tour';
import {buildWebsiteFiles,publicPageURL,shareDetails} from './website.js?v=stations';
import {createZip} from './zip.js';
const $=id=>document.getElementById(id);
let p=defaultProject(),currentId=null,savedSnapshot=null,cleanRevision=0,revision=0,libraryGeneration=0,activeSection='object';
const projectStatus=s=>$('project-status').textContent=s;
const controls=new Map(), photoInputs=new Map(), photoStatus=new Map(), photoThumbs=new Map();
const options={theme:Object.entries(themes).map(([k,t])=>[k,t.name]),qrColor:[['#222222','Schwarz'],['#383838','Anthrazit'],['#18364b','Marineblau'],['#294936','Dunkelgrün']],qrStyle:[['framed','Akzentrahmen'],['plain','Klassisch'],['rounded','Sanft gerundete Module']]};
const status=s=>$('status').textContent=s;
function fitPreview(){
 const width=Math.max(1,$('preview').clientWidth-8);const scale=$('zoom').value==='fit'?Math.min(1,width/(210*96/25.4)):1;
 $('preview').style.setProperty('--preview-zoom',String(scale));
}
function identity(){
 $('project-title').textContent=p.fields.title.trim()||'Unbenanntes Exposé';
 $('dirty-status').textContent=currentId&&savedSnapshot===revision?'Lokal gespeichert':revision!==cleanRevision?'Ungespeicherte Änderungen':'Noch nicht lokal gespeichert';
}
function changed(){revision++;identity();}
function render(){
 const online=$('view-mode').value==='online';
 $('preview').innerHTML=wrapProperty(p,(online?renderOnline(p):'')+renderSummary(p));
 $('preview').querySelector('.summary').hidden=online;
 if(online){attachViewer($('preview'),p);attachGallery($('preview'));}
 $('model-status').textContent=p.model?p.model.items.length+' Objekte im Modell.':'Kein Modell geladen.';
 for(const [key,node] of photoStatus){
  node.textContent=p.photos[key]?(p.stockSlots.includes(key)?'Stockfoto · vor Veröffentlichung ersetzen':'Bild geladen'):'Kein Bild';const thumb=photoThumbs.get(key),src=p.photos[key];
  thumb.hidden=!src;if(src&&thumb.getAttribute('src')!==src)thumb.src=src;else if(!src)thumb.removeAttribute('src');
 }
 fitPreview();identity();
 const share=shareDetails(p);$('share-title').textContent=share.title;$('share-description').textContent=share.description||'Eckdaten ergänzen, um eine Linkvorschau zu erstellen.';
 $('share-image').hidden=!p.photos.cover;if(p.photos.cover)$('share-image').src=p.photos.cover;else $('share-image').removeAttribute('src');
 $('share-url').textContent=publicPageURL(p.fields.url)||'Öffentliche URL noch nicht angegeben';
}
function sync(){
 for(const [key,node] of controls)node.value=p.fields[key];
 for(const key of ['angle','elevation','walls','furnishing'])$(key).value=p[key];
 renderPhotoControls();
 $('view-mode').value=p.viewMode;$('zoom').value=p.zoom;
 render();
}
const sections=[['object','Objekt'],['cost','Miete'],['description','Texte'],['contact','Kontakt'],['design','Design'],['media','Bilder & 3D']];
const sectionIds=['object','cost','description','contact','design'];
for(const [i,[title,group]] of fields.entries()){
 const fs=document.createElement('fieldset'),legend=document.createElement('legend'),grid=document.createElement('div');legend.textContent=title;fs.dataset.section=sectionIds[i];grid.className='form-grid';fs.append(legend,grid);
 for(const [key,label,type,max] of group){
  const l=document.createElement('label'),input=document.createElement(type==='textarea'?'textarea':type==='select'?'select':'input');l.textContent=label;
  if(type==='textarea'||['title','location','url','email','contact'].includes(key))l.className='wide';
  if(input.tagName==='INPUT')input.type=type;if(max)input.maxLength=max;
  if(type==='select')for(const [v,t] of options[key])input.add(new Option(t,v));
  input.name=key;controls.set(key,input);l.append(input);grid.append(l);
  input.addEventListener('input',()=>{p.fields[key]=input.value;if(key==='theme'){p.fields.accent=themes[input.value].accent;controls.get('accent').value=p.fields.accent;}changed();render();status('');});
 }$('fields').append(fs);
}
async function loadPhoto(file){
 if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>30000000)throw new Error('Bitte JPG, PNG oder WebP unter 30 MB wählen.');
 const bitmap=await createImageBitmap(file);
 try{const c=document.createElement('canvas'),s=Math.min(1,1800/Math.max(bitmap.width,bitmap.height));c.width=Math.max(1,Math.round(bitmap.width*s));c.height=Math.max(1,Math.round(bitmap.height*s));const ctx=c.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(bitmap,0,0,c.width,c.height);return c.toDataURL('image/jpeg',.9);}finally{bitmap.close();}
}
function renderPhotoControls(){
 const container=$('photos');
 container.replaceChildren();
 photoInputs.clear();photoStatus.clear();photoThumbs.clear();
 for(const [key,title] of photoEntries(p)){
  const row=document.createElement('div'),label=document.createElement('label'),input=document.createElement('input'),note=document.createElement('small'),remove=document.createElement('button'),thumb=document.createElement('img');
  row.className='photo-row';label.textContent=title;input.type='file';input.accept='image/jpeg,image/png,image/webp';label.append(input);
  remove.type='button';remove.textContent='Entfernen';thumb.className='photo-thumb';thumb.alt=title;thumb.hidden=true;
  const caption=document.createElement('label'),captionInput=document.createElement('input');
  caption.textContent='Bildbeschriftung';captionInput.value=p.photoLabels[key]||'';captionInput.maxLength=120;caption.append(captionInput);
  captionInput.addEventListener('input',()=>{
   p.photoLabels[key]=captionInput.value;
   changed();render();
  });
  row.append(thumb,label,note,caption);
  if(photoSlots.some(([id])=>id===key)){
   const crop=document.createElement('div');crop.className='photo-crop';
   for(const [index,name] of ['Horizontal','Vertikal'].entries()){
    const axis=document.createElement('label'),position=document.createElement('input');
    axis.textContent='Ausschnitt '+name;
    position.type='range';position.min=0;position.max=100;position.value=photoFocus(p,key)[index];
    position.addEventListener('input',()=>{
     const focus=[...photoFocus(p,key)];focus[index]=+position.value;p.photoCrops[key]=focus;
     changed();render();
    });
    axis.append(position);crop.append(axis);
   }
   row.append(crop);
  }
  row.append(remove);container.append(row);
  photoInputs.set(key,input);photoStatus.set(key,note);photoThumbs.set(key,thumb);
  let generation=0;
  input.onchange=async()=>{
   const token=++generation,project=p;
   try{
    const file=input.files[0];if(!file)return;
    const data=await loadPhoto(file);
    if(token!==generation||project!==p||!input.isConnected)return;
    p.photos[key]=data;p.stockSlots=p.stockSlots.filter(slot=>slot!==key);
    changed();render();status('Bild geladen.');
   }catch(e){if(token===generation&&input.isConnected)status(e.message);}
   finally{if(token===generation)input.value='';}
  };
  remove.onclick=()=>{
   generation++;delete p.photos[key];p.stockSlots=p.stockSlots.filter(slot=>slot!==key);input.value='';
   if(p.gallery.includes(key)){
    p.gallery=p.gallery.filter(id=>id!==key);delete p.photoLabels[key];delete p.photoCrops[key];
    renderPhotoControls();
    $('add-gallery-photo').focus();
   }
   changed();render();
  };
 }
 $('add-gallery-photo').disabled=p.gallery.length>=maxGalleryPhotos;
}
$('add-gallery-photo').onclick=()=>{
 const id='gallery-'+crypto.randomUUID();
 p.gallery.push(id);changed();renderPhotoControls();render();photoInputs.get(id).focus();
};
$('editor').addEventListener('submit',e=>e.preventDefault());
for(const key of ['angle','elevation','walls','furnishing'])$(key).addEventListener('input',()=>{p[key]=['walls','furnishing'].includes(key)?$(key).value:+$(key).value;changed();render();});
$('view-mode').onchange=()=>{p.viewMode=$('view-mode').value;changed();render();};
$('zoom').onchange=()=>{p.zoom=$('zoom').value;changed();fitPreview();};
if(typeof ResizeObserver==='function')new ResizeObserver(fitPreview).observe($('preview'));else window.addEventListener('resize',fitPreview);
$('model-file').onchange=async e=>{try{const f=e.target.files[0];if(!f)return;if(f.size>500000)throw new Error('Modell zu groß.');const project=p,model=normalizeModel(JSON.parse(await f.text()));if(project!==p)return;p.model=model;changed();render();status('Modell geladen.');}catch(err){status(err.message);}finally{e.target.value='';}};
$('remove-model').onclick=()=>{p.model=null;changed();render();};
$('save').onclick=()=>{try{downloadFile(serializeProject(p),'expose-project.json','application/json');projectStatus('Vollständiges Projekt als JSON exportiert.');}catch(e){projectStatus(e.message);}};
function canReplace(){return savedSnapshot===revision||cleanRevision===revision||confirm('Ungespeicherte Änderungen verwerfen? Du kannst das Projekt vorher lokal speichern oder als JSON exportieren.');}
function replaceProject(project,id=null,saved=false){
 p=normalizeProject(project);currentId=id;revision++;savedSnapshot=saved?revision:null;cleanRevision=saved?revision:-1;sync();
}
$('load').onchange=async e=>{try{
 const file=e.target.files[0];if(!file)return;if(file.size>MAX_PROJECT_FILE)throw new Error('Projektdatei zu groß.');
 const next=parseProject(await file.text());if(!canReplace())return;
 replaceProject(next);projectStatus('Projekt vollständig importiert. Lokal speichern, um es in die Bibliothek aufzunehmen.');
 }catch(err){projectStatus(err.message);}finally{e.target.value='';}};
$('new-project').onclick=()=>{if(canReplace()){replaceProject(defaultProject());cleanRevision=revision;identity();projectStatus('Neues Projekt erstellt.');}};
function selectSection(id){
 activeSection=id;
 for(const el of $('editor').querySelectorAll('[data-section]'))el.hidden=el.dataset.section!==id;
 for(const b of $('section-nav').querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.dataset.target===id));
}
for(const [id,title] of sections){const b=document.createElement('button');b.type='button';b.textContent=title;b.dataset.target=id;b.onclick=()=>selectSection(id);$('section-nav').append(b);}
selectSection(activeSection);
function card(title,detail){
 const node=document.createElement('article');node.className='library-card';
 const h=document.createElement('h3'),p=document.createElement('p');h.textContent=title;p.textContent=detail;node.append(h,p);return node;
}
function action(text,fn,primary=false){const b=document.createElement('button');b.type='button';b.textContent=text;if(primary)b.className='primary';b.onclick=fn;return b;}
function toggleLibrary(open){$('library').hidden=!open;$('library-toggle').setAttribute('aria-expanded',String(open));if(open)refreshLibrary();}
$('library-toggle').onclick=()=>toggleLibrary($('library').hidden);
$('library-close').onclick=()=>{toggleLibrary(false);$('library-toggle').focus();};
async function refreshLibrary(){
 const generation=++libraryGeneration;
 const root=$('saved-projects');
 try{
  const items=await listProjects();if(generation!==libraryGeneration)return;root.replaceChildren();
  if(!items.length){const empty=document.createElement('p');empty.className='field-help';empty.textContent='Noch keine lokal gespeicherten Projekte.';root.append(empty);}
  for(const item of items){
   const node=card(item.name,new Date(item.updated).toLocaleString('de-DE',{dateStyle:'medium',timeStyle:'short'}));
   const buttons=document.createElement('div');buttons.className='buttons';
   buttons.append(action('Öffnen',async()=>{try{const project=await loadProject(item.id);if(!canReplace())return;replaceProject(project,item.id,true);projectStatus('Projekt geöffnet.');toggleLibrary(false);}catch(e){projectStatus(e.message);}},true),
   action('Duplizieren',async()=>{try{const project=await loadProject(item.id);project.fields.title=(project.fields.title+' – Kopie').slice(0,100);await saveProject(crypto.randomUUID(),project);await refreshLibrary();projectStatus('Projekt dupliziert.');}catch(e){projectStatus(e.message);}}),
   action('Löschen',async()=>{if(!confirm('Dieses gespeicherte Projekt löschen?'))return;try{await deleteProject(item.id);if(currentId===item.id){currentId=null;savedSnapshot=null;cleanRevision=-1;identity();}await refreshLibrary();projectStatus('Projekt gelöscht.');}catch(e){projectStatus(e.message);}}));
   node.append(buttons);root.append(node);
  }
 }catch(e){if(generation!==libraryGeneration)return;root.textContent='Lokale Projektbibliothek nicht verfügbar. JSON-Import und -Export funktionieren weiterhin.';projectStatus(e.message);}
}
$('save-local').onclick=async()=>{
 const b=$('save-local');b.disabled=true;
 const project=p,rev=revision;
 try{
  const id=currentId||crypto.randomUUID();
  await saveProject(id,project);
  if(p===project){currentId=id;savedSnapshot=rev;cleanRevision=rev;identity();}
  projectStatus('Projekt lokal gespeichert. JSON-Export als zusätzliche Sicherung empfohlen.');
  if(!$('library').hidden)await refreshLibrary();
 }catch(e){projectStatus('Lokales Speichern fehlgeschlagen. Bitte als JSON sichern. '+e.message);}
 finally{b.disabled=false;}
};
for(const example of examples){
 const node=card(example.name,example.detail),art=document.createElement('div');art.className='example-art';const image=document.createElement('img');image.src=new URL(example.photos.cover.path,import.meta.url).href;image.alt=example.photos.cover.title;image.loading='lazy';art.append(image);
 node.prepend(art);node.style.setProperty('--example-accent',example.accent);node.querySelector('h3').className='example-label';
 const button=action('Beispiel bearbeiten',async()=>{
  button.disabled=true;const original=p,rev=revision;
  try{const next=await loadExample(example.id);if(p!==original||revision!==rev){projectStatus('Projekt wurde inzwischen geändert. Beispiel erneut auswählen.');return;}if(!canReplace())return;replaceProject(next);projectStatus('Beispiel geladen. Fiktive Angaben und Stockfotos vor Veröffentlichung ersetzen.');toggleLibrary(false);}
  catch(e){projectStatus(e.message);}finally{button.disabled=false;}
 },true);
 node.append(button);$('examples').append(node);
}
let presets=[];
const presetStatus=s=>$('preset-status').textContent=s;
function refreshPresets(){
 try{
  presets=readPresets(localStorage);
  const select=$('preset-list'),previous=select.value;select.replaceChildren(new Option('Design auswählen',''));
  for(const preset of presets)select.add(new Option(preset.name,preset.id));
  select.value=presets.some(x=>x.id===previous)?previous:'';
 }catch(e){presetStatus('Lokale Designvorlagen nicht verfügbar: '+e.message);}
}
$('preset-save').onclick=()=>{
 const name=$('preset-name').value.trim();if(!name){presetStatus('Bitte einen Namen eingeben.');return;}
 try{
  const all=readPresets(localStorage),existing=all.find(x=>x.name===name);
  if(existing&&!confirm('Gespeichertes Design überschreiben?'))return;
  const entry={id:existing?.id||crypto.randomUUID(),name,design:extractDesign(p)};
  writePresets(localStorage,[...all.filter(x=>x.id!==entry.id),entry]);refreshPresets();$('preset-list').value=entry.id;presetStatus('Design lokal gespeichert.');
 }catch(e){presetStatus(e.message);}
};
$('preset-apply').onclick=()=>{
 const preset=presets.find(x=>x.id===$('preset-list').value);if(!preset)return;
 p=applyDesign(p,preset.design);changed();sync();presetStatus('Design angewendet. Objektdaten unverändert.');
};
$('preset-delete').onclick=()=>{
 const id=$('preset-list').value;if(!id||!confirm('Dieses Design löschen?'))return;
 try{writePresets(localStorage,readPresets(localStorage).filter(x=>x.id!==id));refreshPresets();presetStatus('Design gelöscht.');}catch(e){presetStatus(e.message);}
};
refreshPresets();
window.addEventListener('storage',e=>{if(e.key==='malaber-expose-designs-v1')refreshPresets();});
function validateExport(){
 if(p.fields.url&&!safeURL(p.fields.url))throw new Error('Bitte eine gültige öffentliche HTTP(S)-Adresse für den QR-Code angeben.');
 if(p.fields.url)styledQR(p.fields.url,p.fields.qrColor,p.fields.qrStyle);
 if(!p.fields.title.trim())throw new Error('Bitte einen Titel eingeben.');
 if((p.stockSlots.length||p.fields.contact.includes('kein reales Mietangebot')||safeURL(p.fields.url).startsWith('https://example.org/'))&&!confirm('Dieses Projekt enthält Beispieldaten. Trotzdem exportieren?'))return false;
 if(!p.photos.cover&&!confirm('Ohne Titelbild exportieren?'))return false;
 if(!p.fields.url&&!confirm('Ohne QR-Code exportieren?'))return false;
 return true;
}
$('print').onclick=async()=>{try{if(!validateExport())return;const summary=$('preview').querySelector('.summary');const hidden=summary.hidden;summary.hidden=false;try{await Promise.all([...summary.querySelectorAll('img')].map(img=>img.decode().catch(()=>{})));if(summary.scrollHeight>1123+2){if(!confirm('Die Zusammenfassung könnte länger als eine A4-Seite sein. Trotzdem drucken?'))return;}window.print();}finally{summary.hidden=hidden;}}catch(e){status(e.message);}};
$('download').onclick=async()=>{
 const button=$('download');button.disabled=true;
 try{
  if(!validateExport())return;
  const url=publicPageURL(p.fields.url);
  if(!url&&!confirm('Ohne öffentliche URL kann das Vorschaubild nicht zuverlässig in Messengern angezeigt werden. Trotzdem exportieren?'))return;
  const snapshot=normalizeProject(p);
  const styles=await Promise.all(['./expose.css?v=stations','../floor-planner/stations.css'].map(async path=>{
   const response=await fetch(path);
   if(!response.ok)throw new Error('Design konnte nicht geladen werden.');
   return response.text();
  }));
  const files=await buildWebsiteFiles(snapshot,styles.join('\n'));
  downloadFile(createZip(files),'expose-website.zip','application/zip');
  status('Website-ZIP heruntergeladen. Entpacke alle Dateien zusammen auf deinem Webspace; die URL im Kontaktbereich muss der tatsächlichen öffentlichen Adresse entsprechen.');
 }catch(e){status(e.message);}finally{button.disabled=false;}
};
try{const transfer=sessionStorage.getItem('malaber-floor-plan-v1');if(transfer){const data=JSON.parse(transfer);p=normalizeProject({...p,...data});sessionStorage.removeItem('malaber-floor-plan-v1');changed();status('3D-Modell vom Wohnungsplaner übernommen.');}}catch(e){status('Modell konnte nicht übernommen werden: '+e.message);}
sync();
// Show starter examples on first visit, without replacing an in-progress project.
if(revision===0)toggleLibrary(true);
window.addEventListener('beforeunload',event=>{if(revision!==cleanRevision){event.preventDefault();event.returnValue='';}});
