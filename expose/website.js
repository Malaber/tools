import {houseFavicon} from './favicon.js';
import {normalizeProject,escape,safeURL,buildStandalone,photoEntries,photoCaption} from './core.js?v=walkthrough';
import {renderModel} from '../floor-planner/model.js?v=bathroom';
import {sceneImage} from '../floor-planner/scene.js?v=walkthrough';
import {walkthroughModel} from '../floor-planner/walkthrough.js?v=walkthrough';

const utf8=new TextEncoder();
const extensions={jpeg:'jpg',png:'png',webp:'webp'};
function decodeImage(data){
 const match=/^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/.exec(data||'');
 if(!match)throw new Error('Ungültige Bilddatei.');
 const bytes=Uint8Array.from(atob(match[2]),char=>char.charCodeAt(0));
 return {extension:extensions[match[1]],bytes};
}
export function publicPageURL(value){
 const valid=safeURL(value);
 if(!valid)return '';
 const url=new URL(valid);
 url.hash='';
 // Bare directory slugs redirect to a trailing slash on ordinary static hosts.
 // Preserve explicit filenames such as index.html.
 if(!url.pathname.endsWith('/')&&!/\.[^/]+$/.test(url.pathname))url.pathname+='/';
 return url.href;
}
const oneLine=s=>String(s||'').trim().replace(/\s+/g,' ');
export function shareDetails(project){
 const f=project.fields;
 const title=oneLine(f.title)||'Immobilienangebot';
 const points=[
  [oneLine(f.rooms)&&oneLine(f.rooms)+' Zimmer',oneLine(f.area)&&oneLine(f.area)+' m²'].filter(Boolean).join(' · '),
  oneLine(f.cold)&&oneLine(f.cold)+' kalt',
  ...String(f.features||'').split(/\r?\n/).map(oneLine).filter(Boolean)
 ].filter(Boolean);
 const custom=f.shareDescription.split(/\r?\n/).map(s=>oneLine(s).replace(/^[•·\-]\s*/, '')).filter(Boolean);
 const available=oneLine(f.available)?'frei ab '+oneLine(f.available):'';
 const description=(custom.length?[...custom,available].filter(Boolean).join(' · '):
  [points.slice(0,2).join(' · '),available,points.slice(2).join(' · ')].filter(Boolean).join(' · ')||
  oneLine(f.summary||f.description||f.location)).slice(0,240);
 return {title,description,points};
}
export function socialMetadata(project,previewPath,dimensions,{type='',alt=photoCaption(project,'cover')}={}){
 const {title,description}=shareDetails(project),url=publicPageURL(project.fields.url);
 const image=url&&previewPath?new URL(previewPath,url).href:'';
 const meta=(key,value,type='property')=>value?'<meta '+type+'="'+escape(key)+'" content="'+escape(value)+'">':'';
 return [
  meta('description',description,'name'),
  meta('og:type','website'),meta('og:locale','de_DE'),meta('og:site_name',project.fields.siteName),meta('og:title',title),meta('og:description',description),
  url?'<link rel="canonical" href="'+escape(url)+'">':'',meta('og:url',url),
  meta('og:image',image),meta('og:image:secure_url',image.startsWith('https:')?image:''),
  meta('og:image:type',image?type:''),meta('og:image:alt',image?alt:''),
  image&&dimensions?meta('og:image:width',dimensions.width)+meta('og:image:height',dimensions.height):'',
  meta('twitter:card',image?'summary_large_image':'summary','name'),meta('twitter:title',title,'name'),
  meta('twitter:description',description,'name'),meta('twitter:image',image,'name'),meta('twitter:image:alt',image?alt:'','name')
 ].join('\n');
}
// Make a share card with the actual hero photo and a legible short facts strip.
// The metadata still carries the full editable description for clients that render it.
async function makeShareImage(project){
 if(typeof document==='undefined'||!project.photos.cover)return null;
 try{
  const image=new Image();image.src=project.photos.cover;await image.decode();
  const canvas=document.createElement('canvas');canvas.width=1200;canvas.height=630;
  const ctx=canvas.getContext('2d');if(!ctx)return null;
  const h=438,scale=Math.max(1200/image.naturalWidth,h/image.naturalHeight);
  ctx.drawImage(image,(1200-image.naturalWidth*scale)/2,(h-image.naturalHeight*scale)*.57,image.naturalWidth*scale,image.naturalHeight*scale);
  ctx.fillStyle='#333333';ctx.fillRect(0,h,1200,630-h);
  ctx.fillStyle=project.fields.accent;ctx.fillRect(0,h,1200,8);
  const {title,points,description}=shareDetails(project);
  const fit=(s,max)=>{let t=s;while(t.length>1&&ctx.measureText(t+(t===s?'':'…')).width>max)t=t.slice(0,-1);return t===s?t:t.trimEnd()+'…';};
  ctx.font='bold 46px Arial, sans-serif';ctx.fillStyle='#fff';ctx.fillText(fit(title,1110),44,502);
  ctx.font='bold 32px Arial, sans-serif';ctx.fillStyle='#fff';
  const primary=points.slice(0,2).join('  •  ');
  ctx.fillText(fit(primary||description,1110),44,553);
  ctx.font='26px Arial, sans-serif';ctx.fillStyle='#f3f3f3';
  const secondary=points.slice(2,6).join('  •  ');
  if(secondary)ctx.fillText(fit(secondary,1110),44,597);
  return decodeImage(canvas.toDataURL('image/jpeg',.91)).bytes;
 }catch{return null;}
}
export async function buildWebsiteFiles(input,css,{shareImage=makeShareImage,stillImage=sceneImage,assetNames={},previewName='social-preview',onlineSections=[]}={}){
 const project=normalizeProject(input);
 const publish={...project,fields:{...project.fields,url:publicPageURL(project.fields.url)},photos:{}};
 const files={'favicon.svg':utf8.encode(houseFavicon)};
 for(const [key] of photoEntries(project)){
  if(!project.photos[key])continue;
  const {extension,bytes}=decodeImage(project.photos[key]);
  const name=assetNames[key]||key;
  if(!/^[a-z0-9][a-z0-9-]*$/.test(name))throw new Error('Ungültiger Bildname.');
  const path='images/'+name+'.'+extension;
  if(Object.hasOwn(files,path))throw new Error('Doppelter Bildname: '+path);
  files[path]=bytes;publish.photos[key]=path;
 }
 let still='';
 if(project.model?.items.length){
  const displayed=walkthroughModel(project.model,project.furnishing!=='fixed');
  const image=stillImage(displayed,project.angle,project.walls,project.elevation);
  let path;
  if(image){
   const {extension,bytes}=decodeImage(image);path='images/floor-plan-3d.'+extension;files[path]=bytes;
  }else{
   path='images/floor-plan-3d.svg';files[path]=utf8.encode(renderModel(displayed,project.angle,'3d',project.walls,project.elevation));
  }
  still='<img class="plan-still" src="'+path+'" alt="3D-Grundriss">';
 }
 let preview=publish.photos.cover||'',dimensions;
 let type=Object.keys(extensions).find(key=>preview.endsWith('.'+extensions[key]));
 if(preview){
  const card=await shareImage(project);
  if(card instanceof Uint8Array&&card.length){
   if(!/^[a-z0-9][a-z0-9-]*$/.test(previewName))throw new Error('Ungültiger Name für das Vorschaubild.');
   preview='images/'+previewName+'.jpg';
   if(Object.hasOwn(files,preview))throw new Error('Doppelter Bildname: '+preview);
   files[preview]=card;dimensions={width:1200,height:630};type='jpeg';
  }
 }
 const metadata=socialMetadata(project,preview,dimensions,{type:type?'image/'+type:''});
 // Online sections are trusted build-time templates. Browser-exported project data is escaped by the renderer.
 // QR markup is converted to a standalone vector asset as well.
 let html=buildStandalone(publish,css,{still,metadata,favicon:'favicon.svg',onlineSections});
 let qrIndex=0;
 html=html.replace(/<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg"[^>]*aria-label="QR-Code zum Online-Exposé"[\s\S]*?<\/svg>/g,svg=>{
  const path='images/qr-code.svg';
  if(!qrIndex++)files[path]=utf8.encode(svg);
  return '<img src="'+path+'" alt="QR-Code zum Online-Exposé" style="display:block;width:100%;height:auto">';
 });
 files['index.html']=utf8.encode(html);
 return files;
}
