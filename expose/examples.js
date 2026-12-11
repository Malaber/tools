import {defaultProject,normalizeProject} from './core.js';
import {exampleModel} from '../floor-planner/model.js';

// Original, deliberately illustrative artwork; no stock photo downloads or external URLs.
const svg=(body)=>'<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="675" viewBox="0 0 1200 675">'+body+'<g font-family="Arial,sans-serif" font-size="15" letter-spacing="2"><rect x="22" y="630" width="267" height="27" rx="3" fill="#222" opacity=".8"/><text x="34" y="649" fill="white">BEISPIELVISUALISIERUNG</text></g></svg>';
const exterior=(warm)=>svg(
 '<defs><linearGradient id="sky" x2="0" y2="1"><stop stop-color="#b6c8cf"/><stop offset="1" stop-color="#f0e9d8"/></linearGradient><linearGradient id="glass" x2="1" y2="1"><stop stop-color="#566d75"/><stop offset=".55" stop-color="#b5c5c6"/><stop offset=".6" stop-color="#789395"/><stop offset="1" stop-color="#394d54"/></linearGradient></defs>'+
 '<rect width="1200" height="675" fill="url(#sky)"/><path d="M0 425 Q180 340 350 420 T690 405 T1200 395 V675 H0" fill="#8f9b84"/><path d="M0 540 L1200 510 V675 H0" fill="#c5beb0"/><path d="M0 595 L1200 570 V675 H0" fill="#a5a49d"/>'+
 '<path d="M180 190 L820 106 1080 225 1080 540 820 592 180 535Z" fill="'+(warm?'#b9a58f':'#696c6d')+'"/><path d="M180 190 L820 106 V592 L180 535Z" fill="'+(warm?'#e4d9c8':'#deddda')+'"/><path d="M165 183 L819 95 1097 216 1080 235 820 119 165 208Z" fill="#414748"/>'+
 Array.from({length:3},(_,r)=>Array.from({length:4},(_,i)=>{
 const x=218+i*143,y=220+r*99-i*13;return '<path d="M'+x+' '+y+' l112 -12 v78 l-112 10Z" fill="#343a3b"/><path d="M'+(x+6)+' '+(y+5)+' l100 -11 v66 l-100 10Z" fill="url(#glass)"/><path d="M'+(x+56)+' '+(y-5)+' v77" stroke="#424c50" stroke-width="4"/>';
 }).join('')).join('')+
 '<path d="M850 232 l175 68 v70 l-175 -59z M850 340 l175 59 v70 l-175 -47z" fill="url(#glass)" stroke="#464d4b" stroke-width="7"/>'+
 '<path d="M180 485 L820 525 1080 483 V540 L820 592 180 535Z" fill="'+(warm?'#b6a48c':'#55585a')+'"/><path d="M470 430 l122 -4 v114 l-122 -10z" fill="#584c40"/><path d="M482 441 l98 -4 v89 l-98 -9z" fill="#969f9a"/><path d="M450 542 l170 11 72 45 -246 -14z" fill="#ddd7ce"/>'+
 '<g fill="#4d6353"><ellipse cx="104" cy="370" rx="84" ry="115"/><ellipse cx="1140" cy="343" rx="93" ry="124"/></g><g stroke="#7b6e5d" stroke-width="12"><path d="M104 455v105M1140 450v110"/></g><path d="M20 554q75-75 135 0M1010 560q70-83 160 0" fill="#82906c"/>'
);
const interior=(warm,bath=false)=>svg(
 '<defs><linearGradient id="light" x2="0" y2="1"><stop stop-color="#f8f6f0"/><stop offset="1" stop-color="#d8d1c5"/></linearGradient><linearGradient id="floor" x2="0" y2="1"><stop stop-color="#c1a17f"/><stop offset="1" stop-color="#e1c9a9"/></linearGradient></defs>'+
 '<rect width="1200" height="675" fill="#e1dbd1"/><path d="M0 0 H1200 L1010 113 H227Z" fill="#f3f0e9"/><path d="M227 113 H1010 V440 H227Z" fill="url(#light)"/><path d="M0 0 L227 113 V440 L0 675Z" fill="#c9c1b6"/><path d="M1010 113 L1200 0 V675 L1010 440Z" fill="#eee9e0"/><path d="M0 675 L227 440 H1010 L1200 675Z" fill="url(#floor)"/>'+
 '<g stroke="#a98968" opacity=".5">'+Array.from({length:12},(_,i)=>'<path d="M'+(210+i*72)+' 440 L'+(-180+i*142)+' 675"/>').join('')+'</g>'+
 '<rect x="342" y="152" width="380" height="250" rx="1" fill="#414b4c"/><rect x="353" y="163" width="358" height="228" fill="#bdd0d3"/><path d="M353 327 L420 278 495 317 565 245 711 330 V391 H353" fill="#869b86"/><path d="M533 160V397M350 275H715" stroke="#eee9df" stroke-width="8"/>'+
 (bath?'<path d="M790 290 H967 V428 H790Z" fill="#c2afa0"/><rect x="775" y="280" width="203" height="20" rx="3" fill="#f9f8f5"/><ellipse cx="877" cy="285" rx="50" ry="11" fill="#bebcb6"/><path d="M877 277v-27q0-12 16-12v13" stroke="#666" fill="none" stroke-width="5"/><circle cx="877" cy="212" r="52" fill="#b9c9c9" stroke="#726b62" stroke-width="5"/><path d="M260 425 L490 425 555 487 225 487Z" fill="#fff"/><path d="M225 487 H555 V565 H225Z" fill="#eeeae4"/><path d="M780 310H975M780 365H975" stroke="#a09284" stroke-width="2"/>':
 '<path d="M277 443 H740 L855 570 213 570Z" fill="'+(warm?'#b7ac98':'#d0cfc4')+'"/><rect x="269" y="365" width="335" height="90" rx="20" fill="#a69e8c"/><rect x="242" y="425" width="400" height="83" rx="18" fill="#bcb4a5"/><rect x="261" y="417" width="165" height="52" rx="10" fill="#ded7c9"/><rect x="437" y="417" width="165" height="52" rx="10" fill="#ded7c9"/><path d="M270 508v25M610 508v25" stroke="#5d5145" stroke-width="10"/><ellipse cx="535" cy="544" rx="113" ry="39" fill="#6c5340"/><ellipse cx="535" cy="530" rx="113" ry="39" fill="#a88660"/><path d="M489 559v38M580 559v38" stroke="#6c5340" stroke-width="9"/><rect x="839" y="270" width="100" height="159" fill="#967a5c"/><rect x="850" y="282" width="78" height="66" fill="#f0e9df"/><path d="M849 362h80" stroke="#decbb5" stroke-width="4"/>')+
 '<g fill="#657b61"><ellipse cx="1030" cy="340" rx="30" ry="64" transform="rotate(-20 1030 340)"/><ellipse cx="1080" cy="345" rx="30" ry="64" transform="rotate(24 1080 345)"/></g><path d="M1054 355v92" stroke="#5d7258" stroke-width="5"/><path d="M1016 425h76l-14 73h-49z" fill="#a58d73"/>'
);
export const examples=[
 {id:'classic',name:'Stadtwohnung · Classic',detail:'2 Zimmer · Gelb / Anthrazit',accent:'#efc326',art:exterior(false),warm:false,
 fields:{title:'Lichtdurchflutete Stadtwohnung',location:'Musterstadt · Lindenallee 8',available:'01.04.2027',offer:'Provisionsfrei zu vermieten',area:'56',rooms:'2',floor:'2. Obergeschoss',year:'2026',cold:'1.150 €',utilities:'180 €',heating:'70 €',warm:'1.400 €',deposit:'3.450 €',features:'Einbauküche inklusive\nBalkon mit Abendsonne\nFußbodenheizung\nAufzug\nFahrradstellplatz',summary:'Großzügiges Wohnen mit offenem Koch- und Essbereich, einem ruhigen Schlafzimmer und bodentiefen Fenstern. Der Balkon erweitert den Wohnraum ins Freie.',summaryLocation:'Ruhiges Wohnquartier mit kurzen Wegen zu Einkaufsmöglichkeiten und Nahverkehr.',description:'Diese helle, modern geschnittene Wohnung verbindet einen offenen Wohn- und Essbereich mit einem separaten Schlafzimmer. Bodentiefe Fenster und natürliche Materialien schaffen eine ruhige Atmosphäre. Die Einbauküche ist im Mietpreis enthalten.',surroundings:'Das Quartier bietet kurze Wege zum Nahverkehr, Geschäften und Grünflächen.',energy:'Beispielangaben – vor Veröffentlichung durch die tatsächlichen Energieausweisdaten ersetzen.',theme:'classic'}},
 {id:'editorial',name:'Gartenwohnung · Editorial',detail:'3 Zimmer · Sand / Anthrazit',accent:'#b5a183',art:exterior(true),warm:true,
 fields:{title:'Wohnen mit Blick ins Grüne',location:'Musterstadt · Am Park 12',available:'01.05.2027',offer:'Zu vermieten',area:'78',rooms:'3',floor:'Erdgeschoss',year:'2024',cold:'1.390 €',utilities:'220 €',heating:'90 €',warm:'1.700 €',deposit:'4.170 €',features:'Private Terrasse\nEichenparkett\nOffene Wohnküche\nTageslichtbad\nAbstellraum',summary:'Eine großzügige Gartenwohnung mit natürlichen Materialien, offenen Blickachsen und einer privaten Terrasse. Ideal für alle, die Ruhe und kurze Wege verbinden möchten.',summaryLocation:'Grünes Wohnumfeld nahe Park, Einkaufsmöglichkeiten und öffentlichem Nahverkehr.',description:'Die Wohnung öffnet sich mit großen Fenstern zur Terrasse. Warme Holztöne und ein großzügiger Wohnbereich sorgen für eine entspannte Atmosphäre. Ein weiteres Zimmer bietet Platz für Homeoffice oder Gäste.',surroundings:'Ein ruhiges Wohnumfeld mit Parkanlagen und guter Nahversorgung.',energy:'Beispielangaben – tatsächliche Energieausweisdaten ergänzen.',theme:'editorial'}}
];
async function rasterize(markup){
 const url=URL.createObjectURL(new Blob([markup],{type:'image/svg+xml'}));
 try{
  const image=new Image();image.src=url;await image.decode();
  const canvas=document.createElement('canvas');canvas.width=1200;canvas.height=675;
  canvas.getContext('2d').drawImage(image,0,0,1200,675);return canvas.toDataURL('image/jpeg',.92);
 }finally{URL.revokeObjectURL(url);}
}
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
export async function loadExample(id){
 const e=examples.find(x=>x.id===id);const p=exampleData(id);
 const [cover,inside,bath]=await Promise.all([rasterize(e.art),rasterize(interior(e.warm)),rasterize(interior(e.warm,true))]);
 p.photos={cover,interior:inside,bath};return normalizeProject(p);
}
