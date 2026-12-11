import {fields,photoSlots,themes,defaultProject,normalizeProject,safeURL,styledQR,renderSummary,renderOnline,wrapProperty,attachViewer,buildStandalone} from './core.js';
import {normalizeModel,downloadFile} from '../floor-planner/model.js';
const $=id=>document.getElementById(id);
let p=defaultProject();
const controls=new Map(), photoInputs=new Map(), photoStatus=new Map();
const options={theme:Object.entries(themes).map(([k,t])=>[k,t.name]),qrColor:[['#222222','Schwarz'],['#383838','Anthrazit'],['#18364b','Marineblau'],['#294936','Dunkelgrün']],qrStyle:[['framed','Akzentrahmen'],['plain','Klassisch'],['rounded','Sanft gerundete Module']]};
const status=s=>$('status').textContent=s;
function render(){
 const online=$('view-mode').value==='online';
 $('preview').innerHTML=wrapProperty(p,(online?renderOnline(p):'')+renderSummary(p));
 $('preview').querySelector('.summary').hidden=online;
 if(online)attachViewer($('preview'),p);
 $('model-status').textContent=p.model?p.model.items.length+' Objekte im Modell.':'Kein Modell geladen.';
 for(const [key,node] of photoStatus)node.textContent=p.photos[key]?'Bild geladen':'Kein Bild';
}
function sync(){
 for(const [key,node] of controls)node.value=p.fields[key];
 for(const key of ['angle','elevation','walls'])$(key).value=p[key];
 for(const node of photoInputs.values())node.value='';
 render();
}
for(const [title,group] of fields){
 const fs=document.createElement('fieldset'),legend=document.createElement('legend'),grid=document.createElement('div');legend.textContent=title;grid.className='form-grid';fs.append(legend,grid);
 for(const [key,label,type,max] of group){
  const l=document.createElement('label'),input=document.createElement(type==='textarea'?'textarea':type==='select'?'select':'input');l.textContent=label;
  if(type==='textarea'||['title','location','url','email','contact'].includes(key))l.className='wide';
  if(input.tagName==='INPUT')input.type=type;if(max)input.maxLength=max;
  if(type==='select')for(const [v,t] of options[key])input.add(new Option(t,v));
  input.name=key;controls.set(key,input);l.append(input);grid.append(l);
  input.addEventListener('input',()=>{p.fields[key]=input.value;if(key==='theme'){p.fields.accent=themes[input.value].accent;controls.get('accent').value=p.fields.accent;}render();status('');});
 }$('fields').append(fs);
}
async function loadPhoto(file){
 if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>30000000)throw new Error('Bitte JPG, PNG oder WebP unter 30 MB wählen.');
 const bitmap=await createImageBitmap(file);
 try{const c=document.createElement('canvas'),s=Math.min(1,1800/Math.max(bitmap.width,bitmap.height));c.width=Math.max(1,Math.round(bitmap.width*s));c.height=Math.max(1,Math.round(bitmap.height*s));const ctx=c.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(bitmap,0,0,c.width,c.height);return c.toDataURL('image/jpeg',.9);}finally{bitmap.close();}
}
for(const [key,title] of photoSlots){
 const row=document.createElement('div'),label=document.createElement('label'),input=document.createElement('input'),note=document.createElement('small'),remove=document.createElement('button');row.className='photo-row';label.textContent=title;input.type='file';input.accept='image/jpeg,image/png,image/webp';label.append(input);remove.type='button';remove.textContent='Entfernen';row.append(label,note,document.createElement('br'),remove);$('photos').append(row);photoInputs.set(key,input);photoStatus.set(key,note);
 let generation=0;
 input.onchange=async()=>{const token=++generation,project=p;try{const file=input.files[0];if(!file)return;const data=await loadPhoto(file);if(token!==generation||project!==p)return;p.photos[key]=data;render();status('Bild geladen.');}catch(e){status(e.message);}finally{if(token===generation)input.value='';}};
 remove.onclick=()=>{generation++;delete p.photos[key];input.value='';render();};
}
$('editor').addEventListener('submit',e=>e.preventDefault());
for(const key of ['angle','elevation','walls'])$(key).addEventListener('input',()=>{p[key]=key==='walls'?$(key).value:+$(key).value;render();});
$('view-mode').onchange=render;
$('model-file').onchange=async e=>{try{const f=e.target.files[0];if(!f)return;if(f.size>500000)throw new Error('Modell zu groß.');p.model=normalizeModel(JSON.parse(await f.text()));render();status('Modell geladen.');}catch(err){status(err.message);}finally{e.target.value='';}};
$('remove-model').onclick=()=>{p.model=null;render();};
$('save').onclick=()=>downloadFile(JSON.stringify(p,null,2),'expose-project.json','application/json');
$('load').onchange=async e=>{try{const f=e.target.files[0];if(!f)return;if(f.size>60000000)throw new Error('Projekt zu groß.');p=normalizeProject(JSON.parse(await f.text()));sync();status('Projekt geöffnet.');}catch(err){status(err.message);}finally{e.target.value='';}};
function validateExport(){
 if(p.fields.url&&!safeURL(p.fields.url))throw new Error('Bitte eine gültige öffentliche HTTP(S)-Adresse für den QR-Code angeben.');
 if(p.fields.url)styledQR(p.fields.url,p.fields.qrColor,p.fields.qrStyle);
 if(!p.fields.title.trim())throw new Error('Bitte einen Titel eingeben.');
 if(!p.photos.cover&&!confirm('Ohne Titelbild exportieren?'))return false;
 if(!p.fields.url&&!confirm('Ohne QR-Code exportieren?'))return false;
 return true;
}
$('print').onclick=async()=>{try{if(!validateExport())return;const summary=$('preview').querySelector('.summary');const hidden=summary.hidden;summary.hidden=false;try{await Promise.all([...summary.querySelectorAll('img')].map(img=>img.decode().catch(()=>{})));if(summary.scrollHeight>1123+2){if(!confirm('Die Zusammenfassung könnte länger als eine A4-Seite sein. Trotzdem drucken?'))return;}window.print();}finally{summary.hidden=hidden;}}catch(e){status(e.message);}};
$('download').onclick=async()=>{try{if(!validateExport())return;const response=await fetch('./expose.css');if(!response.ok)throw new Error('Design konnte nicht geladen werden.');downloadFile(buildStandalone(normalizeProject(p),await response.text()),'expose.html','text/html;charset=utf-8');status('HTML heruntergeladen. Lade die Datei auf deinen Webspace hoch.');}catch(e){status(e.message);}};
try{const transfer=sessionStorage.getItem('malaber-floor-plan-v1');if(transfer){const data=JSON.parse(transfer);p=normalizeProject({...p,...data});sessionStorage.removeItem('malaber-floor-plan-v1');status('3D-Modell vom Wohnungsplaner übernommen.');}}catch(e){status('Modell konnte nicht übernommen werden: '+e.message);}
sync();
