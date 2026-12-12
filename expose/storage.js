import {defaultProject,normalizeProject} from './core.js?v=walkthrough';

const DB_NAME='malaber-expose-projects';
const STORE='projects';
export const PRESET_KEY='malaber-expose-designs-v1';
export const DESIGN_KEYS=['theme','accent','qrColor','qrStyle','qrLabel'];
export const MAX_PROJECT_FILE=60_000_000;

export function serializeProject(project){
 return JSON.stringify(normalizeProject(project),null,2);
}
export function parseProject(text){
 if(typeof text!=='string'||text.length>MAX_PROJECT_FILE)throw new Error('Projektdatei zu groß.');
 return normalizeProject(JSON.parse(text));
}
export function extractDesign(project){
 const fields=normalizeProject(project).fields;
 return Object.fromEntries(DESIGN_KEYS.map(key=>[key,fields[key]]));
}
export function applyDesign(project,design){
 const normalized=normalizeProject({...defaultProject(),fields:{...defaultProject().fields,...design}});
 return {...project,fields:{...project.fields,...extractDesign(normalized)}};
}
export function readPresets(storage){
 const raw=storage.getItem(PRESET_KEY);
 if(!raw)return [];
 const parsed=JSON.parse(raw);
 if(!Array.isArray(parsed))throw new Error('Gespeicherte Designs konnten nicht gelesen werden.');
 return parsed.filter(p=>p&&typeof p.id==='string'&&typeof p.name==='string'&&p.design&&typeof p.design==='object').map(p=>({id:p.id,name:p.name.slice(0,80),design:extractDesign(applyDesign(defaultProject(),p.design))}));
}
export function writePresets(storage,presets){
 storage.setItem(PRESET_KEY,JSON.stringify(presets));
}
function database(){
 return new Promise((resolve,reject)=>{
  const request=indexedDB.open(DB_NAME,1);
  request.onupgradeneeded=()=>request.result.createObjectStore(STORE,{keyPath:'id'});
  request.onsuccess=()=>{const db=request.result;db.onversionchange=()=>db.close();resolve(db);};
  request.onerror=()=>reject(request.error||new Error('Lokaler Projektspeicher nicht verfügbar.'));
  request.onblocked=()=>reject(new Error('Bitte andere Exposé-Tabs schließen und erneut versuchen.'));
 });
}
async function access(mode,callback){
 const db=await database();
 try{
  return await new Promise((resolve,reject)=>{
   const tx=db.transaction(STORE,mode);
   const request=callback(tx.objectStore(STORE));
   tx.oncomplete=()=>resolve(request.result);
   tx.onabort=()=>reject(tx.error||request.error||new Error('Lokales Speichern fehlgeschlagen.'));
   tx.onerror=()=>reject(tx.error||request.error);
  });
 }finally{db.close();}
}
export async function saveProject(id,project){
 const clean=normalizeProject(project);
 const entry={id,name:clean.fields.title.trim()||'Unbenanntes Exposé',updated:Date.now(),project:clean};
 await access('readwrite',store=>store.put(entry));return entry;
}
export async function listProjects(){
 // The catalogue is small and deliberately does not keep a second copy in localStorage.
 const entries=await access('readonly',store=>store.getAll());
 return entries.sort((a,b)=>b.updated-a.updated).map(({id,name,updated})=>({id,name,updated}));
}
export async function loadProject(id){
 const entry=await access('readonly',store=>store.get(id));
 if(!entry)throw new Error('Projekt nicht gefunden.');
 return normalizeProject(entry.project);
}
export async function deleteProject(id){await access('readwrite',store=>store.delete(id));}
