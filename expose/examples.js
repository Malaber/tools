import {defaultProject,normalizeProject} from './core.js?v=walkthrough';
import {exampleModel} from '../floor-planner/model.js?v=walkthrough';

import {stockPhotos} from './example-photos.js';

export const examples=[
 {id:'classic',name:'Stadtwohnung · Classic',detail:'2 Zimmer · Gelb / Anthrazit',accent:'#efc326',photos:stockPhotos.classic,warm:false,
 fields:{title:'Lichtdurchflutete Stadtwohnung',location:'Musterstadt · Lindenallee 8',available:'01.04.2027',offer:'Provisionsfrei zu vermieten',area:'56',rooms:'2',floor:'2. Obergeschoss',year:'2026',cold:'1.150 €',utilities:'180 €',heating:'70 €',warm:'1.400 €',deposit:'3.450 €',features:'Einbauküche inklusive\nBalkon mit Abendsonne\nFußbodenheizung\nAufzug\nFahrradstellplatz',summary:'Großzügiges Wohnen mit offenem Koch- und Essbereich, einem ruhigen Schlafzimmer und bodentiefen Fenstern. Der Balkon erweitert den Wohnraum ins Freie.',summaryLocation:'Ruhiges Wohnquartier mit kurzen Wegen zu Einkaufsmöglichkeiten und Nahverkehr.',description:'Diese helle, modern geschnittene Wohnung verbindet einen offenen Wohn- und Essbereich mit einem separaten Schlafzimmer. Bodentiefe Fenster und natürliche Materialien schaffen eine ruhige Atmosphäre. Die Einbauküche ist im Mietpreis enthalten.',surroundings:'Das Quartier bietet kurze Wege zum Nahverkehr, Geschäften und Grünflächen.',energy:'Beispielangaben – vor Veröffentlichung durch die tatsächlichen Energieausweisdaten ersetzen.',theme:'classic'}},
 {id:'editorial',name:'Gartenwohnung · Editorial',detail:'3 Zimmer · Sand / Anthrazit',accent:'#b5a183',photos:stockPhotos.editorial,warm:true,
 fields:{title:'Wohnen mit Blick ins Grüne',location:'Musterstadt · Am Park 12',available:'01.05.2027',offer:'Zu vermieten',area:'78',rooms:'3',floor:'Erdgeschoss',year:'2024',cold:'1.390 €',utilities:'220 €',heating:'90 €',warm:'1.700 €',deposit:'4.170 €',features:'Private Terrasse\nEichenparkett\nOffene Wohnküche\nTageslichtbad\nAbstellraum',summary:'Eine großzügige Gartenwohnung mit natürlichen Materialien, offenen Blickachsen und einer privaten Terrasse. Ideal für alle, die Ruhe und kurze Wege verbinden möchten.',summaryLocation:'Grünes Wohnumfeld nahe Park, Einkaufsmöglichkeiten und öffentlichem Nahverkehr.',description:'Die Wohnung öffnet sich mit großen Fenstern zur Terrasse. Warme Holztöne und ein großzügiger Wohnbereich sorgen für eine entspannte Atmosphäre. Ein weiteres Zimmer bietet Platz für Homeoffice oder Gäste.',surroundings:'Ein ruhiges Wohnumfeld mit Parkanlagen und guter Nahversorgung.',energy:'Beispielangaben – tatsächliche Energieausweisdaten ergänzen.',theme:'editorial'}}
];
export function exampleData(id){
 const e=examples.find(x=>x.id===id);if(!e)throw new Error('Beispiel nicht gefunden.');
 const p=defaultProject();Object.assign(p.fields,e.fields,{accent:e.accent,contact:'Beispiel · kein reales Mietangebot',email:'kontakt@example.org',url:'https://example.org/expose'});
 const model=exampleModel();
 const labels={Living:'Wohnen',Bedroom:'Schlafen',Kitchen:'Küche',Hall:'Flur',Bath:'Bad',Wall:'Wand',Bed:'Bett',Sofa:'Sofa',Dining:'Esstisch','Kitchen units':'Küchenzeile'};
 for(const item of model.items)item.label=labels[item.label]||item.label;
 if(e.warm){
  model.items=model.items.map(item=>({...item,x:item.x*1.25,w:item.w*1.25}));
  model.items.push({kind:'room',label:'Arbeitszimmer',x:10,y:0,w:2,d:4,h:0,color:'#d7c6a9'},
   {kind:'wall',label:'Außenwand',x:10,y:0,w:2,d:.15,h:2.5,color:'#f3eee6'},
   {kind:'wall',label:'Außenwand',x:11.85,y:0,w:.15,d:4,h:2.5,color:'#f3eee6'},
   {kind:'wall',label:'Außenwand',x:10,y:3.85,w:2,d:.15,h:2.5,color:'#f3eee6'},
   {kind:'table',label:'Schreibtisch',x:10.3,y:.4,w:1.4,d:.65,h:.75,color:'#ad8f65'},
   {kind:'room',label:'Terrasse',x:0,y:-1.6,w:5,d:1.6,h:0,color:'#b3aa96'});
  const wall=model.items.find(item=>item.kind==='wall'&&item.x===9.8125&&item.d===7);
  if(wall){wall.d=2.8;model.items.push({...wall,y:3.8,d:3.2});}
 }
 p.model=model;
 return normalizeProject(p);
}
// Read same-origin bundled assets and embed bytes in the editable project.
export async function loadExample(id){
 const p=exampleData(id),e=examples.find(x=>x.id===id);
 const entries=await Promise.all(Object.entries(e.photos).map(async ([slot,photo])=>{
  const response=await fetch(new URL(photo.path,import.meta.url),{credentials:'same-origin'});
  if(!response.ok)throw new Error('Beispielfoto nicht verfügbar: '+photo.title);
  const blob=await response.blob();
  if(blob.type!=='image/jpeg'||blob.size>5_000_000)throw new Error('Ungültiges Beispielfoto: '+photo.title);
  const data=await new Promise((resolve,reject)=>{
   const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=()=>reject(reader.error);reader.readAsDataURL(blob);
  });
  return [slot,data];
 }));
 p.photos=Object.fromEntries(entries);p.stockSlots=entries.map(([slot])=>slot);return normalizeProject(p);
}
