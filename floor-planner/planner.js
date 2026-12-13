import {normalizeModel,renderModel,exampleModel,downloadFile} from './model.js?v=tour';
import {drawPlan,sceneImage} from './scene.js?v=tour';
import {furnitureData} from './furniture-data.js?v=bathroom';
import {attachWalkthrough, isFitting, walkthroughMarkup, walkthroughModel} from './walkthrough.js?v=stations';

const $=id=>document.getElementById(id);
const objects=$('objects');
const view=$('view');
const emptyView=$('empty-view');
view.insertAdjacentHTML('afterend',walkthroughMarkup());
const walk=attachWalkthrough(view.parentElement,view);
let displayModel;
function visibleModel() {
  const furnished=$('furnishing').value==='furnished';
  if(displayModel?.source!==model||displayModel.furnished!==furnished) {
    displayModel={source:model,furnished,plan:walkthroughModel(model,furnished)};
  }
  return displayModel.plan;
}
let model={version:2,items:[]};
const presets={
  room:[4,3,0,'#c09f78'],wall:[4,.15,2.5,'#f2eee6'],door:[.9,.15,2.08,'#c09f78'],
  window:[1.2,.15,2.15,'#f6f5ee'],railing:[2,.06,1.05,'#666c6d'],glass:[1,.06,1.95,'#92bac4'],
  bed:[1.65,2,.80,'#ad8f65'],sofa:[2.2,.9,.8,'#aaa59a'],table:[1.4,.8,.75,'#ad8f65'],
  cabinet:[1,.6,1.8,'#b6b0a7'],furniture:[.48,.55,.88,'#ad8f65'],custom:[1,1,.6,'#b7b2a7']
};
const defaultAssets={bed:'bedDouble',sofa:'loungeSofa',table:'table',cabinet:'bookcaseClosedDoors',furniture:'chairCushion'};
const names={room:'Raum',wall:'Wand',door:'Türöffnung',window:'Fenster',railing:'Geländer',glass:'Glastrennwand',bed:'Bett',sofa:'Sofa',table:'Tisch',cabinet:'Schrank',furniture:'Katalogmöbel',custom:'Quader'};
const materials={plain:'Einfarbig',oak:'Eichenholz', 'tile-light':'Helle Bodenfliesen','tile-dark':'Dunkle Bodenfliesen',deck:'Balkondielen',plaster:'Putz','wall-tile':'Wandfliesen','wall-tile-low':'Wandfliesen, halbhoch','tile-bath':'Anthrazitfliesen'};
const catalogNames={
  bedDouble:'Doppelbett',chairCushion:'Polsterstuhl',table:'Esstisch',tableCoffeeSquare:'Couchtisch',loungeChair:'Sessel',
  loungeSofa:'Sofa',loungeSofaCorner:'Sofaecke',loungeSofaLong:'Dreisitzer',cabinetBedDrawer:'Nachttisch',
  cabinetTelevisionDoors:'Sideboard',bookcaseOpen:'Regal',bookcaseClosedDoors:'Schrank',sideTableDrawers:'Beistelltisch',
  kitchenCabinetDrawer:'Küchenunterschrank mit Schubladen',kitchenCabinet:'Küchenunterschrank',
  kitchenCabinetUpperDouble:'Küchenoberschrank',kitchenFridgeBuiltIn:'Kühlschrank-Einbauschrank',kitchenFridge:'Kühlschrank',
  kitchenSink:'Küchenspüle',kitchenStoveElectric:'Kochfeld und Ofen',kitchenHobCabinet:'Unterschrank mit Induktionskochfeld',
  kitchenOvenTower:'Hochschrank mit Backofen',kitchenRun:'Einbauküche mit Spüle und Induktion',
  kitchenWorktop:'Arbeitsplatte mit drei Stützen',desk:'Arbeitstisch',washer:'Waschmaschine',
  bathroomSink:'Waschtisch',toilet:'WC',
  bathWallToilet:'Wand-WC mit Drückerplatte',bathCeramicBasin:'Keramikwaschtisch',
  bathFrontWasher:'Frontlader-Waschmaschine',bathShowerMixer:'Duscharmatur mit Handbrause',
  bathTowelRail:'Handtuchheizkörper'
};
function status(message,error=false) {
  const region=$('status');
  region.textContent=message;
  region.toggleAttribute('data-error',error);
}
let pendingFrame=0;
function draw(){
  const mode=$('mode').value;
  const walking=mode==='walk'&&model.items.length>0;
  for(const id of ['angle','walls','elevation']) $(id).disabled=walking;
  view.classList.toggle('editable-plan',mode==='2d');
  $('tour-editor').hidden=!walking;
  if(walking) {
    walk.show(visibleModel());
    return;
  }
  walk.hide();
  if(model.items.length) drawPlan(view,visibleModel(),+$('angle').value,mode,$('walls').value,+$('elevation').value);
  else if(emptyView.parentElement!==view) view.replaceChildren(emptyView);
}
function scheduleDraw(){
  if(!pendingFrame) pendingFrame=requestAnimationFrame(()=>{pendingFrame=0;draw();});
}
function changeItem(index,key,value,input) {
  try {
    model=normalizeModel({...model,version:2,items:model.items.map((item,j)=>index===j?{...item,[key]:value}:item)});
    draw();status('');
    return true;
  } catch(e) {
    status(e.message,true);
    input.value=key==='outline'?JSON.stringify(model.items[index].outline??[]):model.items[index][key]??'';
    return false;
  }
}
function expandedCards() {
  const expanded=new Set();
  for(const [index,card] of Array.from(objects.children).entries()) {
    if(card.open) expanded.add(index);
  }
  return expanded;
}
function refresh(expanded=new Set()){
  selectPoint();
  const scrollPosition=objects.scrollTop;
  const cards=document.createDocumentFragment();
  $('objects-count').textContent=model.items.length;
  $('objects-count').setAttribute('aria-label',model.items.length===1?'1 Objekt':model.items.length+' Objekte');
  model.items.forEach((o,i)=>{
    const card=document.createElement('details');
    const summary=document.createElement('summary');
    const swatch=document.createElement('span');
    const heading=document.createElement('span');
    const title=document.createElement('strong');
    const category=document.createElement('small');
    const f=document.createElement('fieldset');
    const legend=document.createElement('legend');
    const fields=document.createElement('div');
    card.className='object-card';
    card.open=expanded.has(i);
    swatch.className='object-color';
    swatch.style.backgroundColor=o.color;
    swatch.setAttribute('aria-hidden','true');
    title.className='object-title';
    category.className='object-kind';
    category.textContent=names[o.kind];
    function updateTitle(label) {
      title.textContent=label.trim()||names[o.kind];
      category.hidden=title.textContent===category.textContent;
      legend.textContent=title.textContent;
    }
    updateTitle(o.label);
    fields.className='object-fields';
    heading.append(title,category);
    summary.append(swatch,heading);
    f.append(legend,fields);
    card.append(summary,f);
    function control(key,title,options) {
      const l=document.createElement('label');
      l.textContent=title;
      const isOutline=key==='outline', input=document.createElement(options?'select':isOutline?'textarea':'input');
      if(options) for(const [value,name] of Object.entries(options)) input.add(new Option(name,value));
      else if(isOutline) {input.rows=2;input.placeholder='[[0,0],[1,0],[1,1],[0,1]]';l.className='outline-field';}
      else {
        input.type=key==='color'?'color':key==='label'?'text':key==='fixed'?'checkbox':'number';
        input.maxLength=60;
        if(input.type==='number')input.step=key==='panes'?'1':'any';
      }
      if(key==='asset') l.className='asset-field';
      if(key==='fixed') l.className='fixed-field';
      const defaults={material:'plain',rotation:0,z:model.version===1&&o.kind==='window'?.8:0,panes:1,transom:'',header:''};
      input.value=isOutline?(o.outline?JSON.stringify(o.outline):''):o[key]??defaults[key]??'';
      if(key==='fixed') input.checked=isFitting(o);
      input.addEventListener('change',()=>{
        let value=key==='fixed'?input.checked:input.value;
        if(isOutline&&value.trim()) {
          try {value=JSON.parse(value);} catch {status('Der Umriss braucht eine Liste von [x,y]-Paaren.',true);return;}
        } else if(input.type==='number'&&value!=='') value=input.valueAsNumber;
        // An empty outline, header or transom restores the default.
        if(value===''&&['outline','header','transom','openPane','tileHeight'].includes(key)) value=undefined;
        // Legacy windows use a sill height of 0.8 m. Preserve it when other properties are edited.
        if(model.version===1) model=normalizeModel({version:2,items:model.items.map(item=>item.kind==='window'?{...item,z:.8}:item)});
        if(changeItem(i,key,value,input)) {
          if(key==='label') updateTitle(model.items[i].label);
          if(key==='color') swatch.style.backgroundColor=model.items[i].color;
        }
      });
      l.append(input);fields.append(l);
    }
    for(const [key,title] of Object.entries({label:'Bezeichnung',color:'Farbe',x:'X (m)',y:'Y (m)',w:'Breite (m)',d:'Tiefe (m)',h:'Höhe (m)'})) {
      if(o.kind!=='room'||key!=='h')control(key,title);
    }
    if(['room','wall'].includes(o.kind)) control('material','Oberfläche',materials);
    if(['wall','window'].includes(o.kind)&&o.tileHeight!==undefined) control('tileHeight','Fliesenhöhe (m)');
    if(o.kind==='room') control('outline','Umriss (optional, Eckpunkte von 0 bis 1)');
    if(o.kind==='window') {
      control('z','Unterkante (m)');
      control('panes','Fensterflügel');
      control('openPane','Offener Flügel im Rundgang');
      control('transom','Querstrebe (0,15–0,85 der Höhe)');
    }
    if(['door','window'].includes(o.kind)) control('header','Wandhöhe über der Öffnung (m)');
    if(o.kind==='furniture'||Object.hasOwn(furnitureData,o.asset)) control('asset','Möbelmodell',catalogNames);
    if(['bed','sofa','table','cabinet','furniture','custom'].includes(o.kind)) {
      control('fixed','Fest eingebaut');
      control('rotation','Drehung (°)');
      control('z','Unterkante (m)');
    }
    const remove=document.createElement('button');
    remove.type='button';
    remove.className='quiet-action';
    remove.textContent='Objekt entfernen';
    remove.addEventListener('click',()=>{
      const expanded=expandedCards();
      expanded.delete(i);
      model={...model,items:model.items.filter((_,index)=>index!==i)};
      refresh(new Set([...expanded].map(index=>index>i?index-1:index)));
      const next=objects.children[Math.min(i,objects.children.length-1)];
      (next?.querySelector('summary')??$('add')).focus();
    });
    f.append(remove);
    cards.append(card);
  });
  objects.replaceChildren(cards);
  objects.scrollTop=expanded.size?scrollPosition:0;
  draw();
}
$('add').onclick=()=>{
  if(model.items.length>=200){status('Maximal 200 Objekte.',true);return;}
  const kind=$('kind').value,[w,d,h,color]=presets[kind];
  const items=model.version===1?model.items.map(item=>item.kind==='window'?{...item,z:.8}:item):model.items;
  const expanded=expandedCards();
  expanded.add(items.length);
  model={...model,version:2,items:[...items,{kind,label:names[kind],x:0,y:0,w,d,h,color,...(Object.hasOwn(defaultAssets,kind)?{asset:defaultAssets[kind]}:{})}]};
  refresh(expanded);objects.lastElementChild.querySelector('input').focus();
};
$('sample').onclick=()=>{if(!model.items.length||confirm('Aktuelles Modell durch Beispiel ersetzen?')){model=exampleModel();refresh();status('Beispiel geladen.');}};
$('clear').onclick=()=>{if(confirm('Alle Objekte entfernen?')){model={version:2,items:[]};refresh();status('Alle Objekte entfernt.');}};
for(const id of ['angle','mode','walls','elevation','furnishing'])$(id).addEventListener('input',scheduleDraw);
// Named viewpoints and transit points share one ordered list in the editor.
// Keep their indices in sync when a point is moved or removed.
const tourIndex=$('tour-index');
function tourPoints() {
  return (model.tour??[]).map(([x,y],at)=>({x,y,...model.pois?.find(p=>p.at===at)}));
}
function selectPoint(index=-1) {
  const points=tourPoints();
  tourIndex.replaceChildren(new Option('Neuer Punkt am Ende','-1'));
  points.forEach((point,i)=>tourIndex.add(new Option(`${i+1} · ${point.label??'Zwischenpunkt'}`,String(i))));
  tourIndex.value=String(index);
  $('tour-name').value=points[index]?.label??'';
  $('tour-pan').value=points[index]?.pan??0;
  $('tour-save').textContent=index<0?'Punkt hinzufügen':'Aktuelle Ansicht speichern';
  $('tour-earlier').disabled=index<=0;
  $('tour-later').disabled=index<0||index>=points.length-1;
  $('tour-remove').disabled=index<0;
  $('tour-note').textContent='';
  if(index>=0) walk.visit(index);
}
function saveTour(points,index) {
  const tour=points.map(({x,y})=>[x,y]);
  const pois=points.flatMap(({label,yaw,pitch,pan},at)=>label?[{at,label,yaw,pitch,pan}]:[]);
  const items=model.version===1?model.items.map(o=>o.kind==='window'?{...o,z:.8}:o):model.items;
  try {
    model=normalizeModel({...model,version:2,items,tour:tour.length?tour:undefined,pois:pois.length?pois:undefined});
    draw();
    selectPoint(index);
    $('tour-note').textContent=`Tour gespeichert · ${tour.length} Wegpunkte, ${pois.length} POIs`;
  } catch(error) {
    $('tour-note').textContent=error.message;
  }
}
tourIndex.onchange=()=>selectPoint(+tourIndex.value);
$('tour-form').onsubmit=event=>{
  event.preventDefault();
  const label=$('tour-name').value.trim(),pan=$('tour-pan').valueAsNumber;
  if(!label&&pan) {
    $('tour-note').textContent='Gib für einen Schwenk einen POI-Namen ein.';
    return;
  }
  const position=walk.capture();
  if(!position) {$('tour-note').textContent='Füge zuerst einen begehbaren Boden hinzu.';return;}
  const points=tourPoints(),index=+tourIndex.value;
  points[index<0?points.length:index]={...position,label,pan};
  saveTour(points,index);
};
for(const [id,delta] of [['tour-earlier',-1],['tour-later',1],['tour-remove',0]]) {
  $(id).onclick=()=>{
    const points=tourPoints(),index=+tourIndex.value;
    const [point]=points.splice(index,1);
    if(delta) points.splice(index+delta,0,point);
    saveTour(points,delta?index+delta:-1);
  };
}

// Drag individual objects in the top-down plan. Keep the original SVG scale until
// release, otherwise auto-fit would change coordinates during a drag.
let drag=null;
function svgPoint(svg,event){return new DOMPoint(event.clientX,event.clientY).matrixTransform(svg.getScreenCTM().inverse());}
$('view').addEventListener('pointerdown',e=>{
 if($('mode').value!=='2d'||e.button!==0)return;
 const target=e.target.closest('[data-object]'),svg=$('view').querySelector('svg');
 if(!target||!svg?.dataset.scale)return;
 const viewIndex=Number(target.dataset.object);
 const index=model.items.indexOf(visibleModel().items[viewIndex]);
 if(!model.items[index])return;
 e.preventDefault();
 drag={id:e.pointerId,index,viewIndex,svg,scale:Number(svg.dataset.scale),start:svgPoint(svg,e),dx:0,dy:0};
 $('view').setPointerCapture(e.pointerId);
});
$('view').addEventListener('pointermove',e=>{
 if(!drag||drag.id!==e.pointerId)return;
 const p=svgPoint(drag.svg,e);drag.dx=p.x-drag.start.x;drag.dy=p.y-drag.start.y;
 for(const el of drag.svg.querySelectorAll('[data-object="' +drag.viewIndex+'"]'))el.setAttribute('transform','translate('+drag.dx+' '+drag.dy+')');
});
function finishDrag(e,commit){
 if(!drag||drag.id!==e.pointerId)return;
 const d=drag;drag=null;
 if(commit){
  const o=model.items[d.index],snap=v=>Math.max(-50,Math.min(50,Math.round(v*20)/20));
  const moved={...o,x:snap(o.x+d.dx/d.scale),y:snap(o.y+d.dy/d.scale)};
  model={...model,items:model.items.map((item,index)=>index===d.index?moved:item)};
 }
 refresh(expandedCards());
}
$('view').addEventListener('pointerup',e=>finishDrag(e,true));
$('view').addEventListener('pointercancel',e=>finishDrag(e,false));
const image3D=()=>sceneImage(visibleModel(),+$('angle').value,$('walls').value,+$('elevation').value);
const fallbackSvg=()=>renderModel(visibleModel(),+$('angle').value,'3d',$('walls').value,+$('elevation').value);
$('png').onclick=async()=>{
 try{
  const image=image3D();
  if(image){downloadFile(await (await fetch(image)).blob(),'floor-plan.png','image/png');return;}
  const svg=fallbackSvg().replace('viewBox="0 0 800 520"','width="1600" height="1040" viewBox="0 0 800 520"');
  const url=URL.createObjectURL(new Blob([svg],{type:'image/svg+xml'}));
  try{
   const img=new Image();img.src=url;await img.decode();
   const c=document.createElement('canvas');c.width=1600;c.height=1040;c.getContext('2d').drawImage(img,0,0,1600,1040);
   const blob=await new Promise(resolve=>c.toBlob(resolve,'image/png'));if(!blob)throw new Error('PNG-Export fehlgeschlagen.');
   downloadFile(blob,'floor-plan.png','image/png');
  }finally{URL.revokeObjectURL(url);}
 }catch(e){status(e.message,true);}
};
$('save').onclick=()=>downloadFile(JSON.stringify(model,null,2),'floor-plan.json','application/json');
$('svg').onclick=()=>{
  const image=image3D();
  const svg=image?'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 1040" role="img" aria-label="3D-Grundriss"><image width="1600" height="1040" href="'+image+'"/></svg>':fallbackSvg();
  downloadFile(svg,'floor-plan.svg','image/svg+xml');
};
$('load').onchange=async e=>{try{const file=e.target.files[0];if(!file)return;if(file.size>500000)throw new Error('Datei zu groß.');model=normalizeModel(JSON.parse(await file.text()));refresh();status('Projekt geöffnet.');}catch(err){status(err.message,true);}finally{e.target.value='';}};
$('transfer').onclick=()=>{try{sessionStorage.setItem('malaber-floor-plan-v1',JSON.stringify({model,angle:+$('angle').value,elevation:+$('elevation').value,walls:$('walls').value,furnishing:$('furnishing').value}));location.href='../expose/';}catch(e){status('Browser-Speicher nicht verfügbar. Bitte JSON exportieren.',true);}};
refresh();
