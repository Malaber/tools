import {normalizeModel,renderModel,exampleModel,downloadFile} from './model.js';
const $=id=>document.getElementById(id);
let model={version:1,items:[]};
const presets={room:[4,3,0,'#d7c6a9'],wall:[4,.15,2.5,'#f3eee6'],door:[.9,.15,0,'#a48b69'],window:[1.2,.15,1,'#a7cdd5'],bed:[2,1.6,.55,'#c4b8ac'],sofa:[2.2,.9,.8,'#aaa59a'],table:[1.4,.8,.75,'#ad8f65'],cabinet:[1,.6,1.8,'#b6b0a7'],custom:[1,1,.6,'#b7b2a7']};
const names={room:'Raum',wall:'Wand',door:'Türöffnung',window:'Fenster',bed:'Bett',sofa:'Sofa',table:'Tisch',cabinet:'Schrank',custom:'Möbel'};
const status=s=>$('status').textContent=s;
function draw(){ $('view').innerHTML=renderModel(model,+$('angle').value,$('mode').value,$('walls').value,+$('elevation').value); $('view').classList.toggle('editable-plan',$('mode').value==='2d'); }
function refresh(){
  $('objects').replaceChildren();
  model.items.forEach((o,i)=>{
    const f=document.createElement('fieldset'), legend=document.createElement('legend'),fields=document.createElement('div');
    legend.textContent=(i+1)+' · '+names[o.kind];f.append(legend,fields);
    for(const [key,title] of Object.entries({label:'Bezeichnung',color:'Farbe',x:'X (m)',y:'Y (m)',w:'Breite (m)',d:'Tiefe (m)',h:'Höhe (m)'})){
      const l=document.createElement('label'),input=document.createElement('input');l.textContent=title;input.type=key==='color'?'color':key==='label'?'text':'number';input.value=o[key];input.maxLength=60;
      if(input.type==='number'){input.step='.05';input.min=['x','y'].includes(key)?-50:key==='h'?0:.05;input.max=['x','y'].includes(key)?50:key==='h'?6:30;}
      input.addEventListener('change',()=>{const v=input.type==='number'?input.valueAsNumber:input.value;try{const next=normalizeModel({version:1,items:model.items.map((item,j)=>i===j?{...item,[key]:v}:item)});model=next;draw();status('');}catch(e){input.value=model.items[i][key];status(e.message);}});
      l.append(input);fields.append(l);
    }
    const remove=document.createElement('button');remove.type='button';remove.textContent='Entfernen';remove.addEventListener('click',()=>{model.items.splice(i,1);refresh();});f.append(remove);$('objects').append(f);
  });draw();
}
$('add').onclick=()=>{if(model.items.length>=200){status('Maximal 200 Objekte.');return;}const kind=$('kind').value,[w,d,h,color]=presets[kind];model.items.push({kind,label:names[kind],x:0,y:0,w,d,h,color});refresh();$('objects').lastElementChild.querySelector('input').focus();};
$('sample').onclick=()=>{if(!model.items.length||confirm('Aktuelles Modell durch Beispiel ersetzen?')){model=exampleModel();refresh();}};
$('clear').onclick=()=>{if(confirm('Alle Objekte entfernen?')){model={version:1,items:[]};refresh();}};
for(const id of ['angle','mode','walls','elevation'])$(id).addEventListener('input',draw);
// Drag individual objects in the top-down plan. Keep the original SVG scale until
// release, otherwise auto-fit would change coordinates during a drag.
let drag=null;
function svgPoint(svg,event){return new DOMPoint(event.clientX,event.clientY).matrixTransform(svg.getScreenCTM().inverse());}
$('view').addEventListener('pointerdown',e=>{
 if($('mode').value!=='2d'||e.button!==0)return;
 const target=e.target.closest('[data-object]'),svg=$('view').querySelector('svg');
 if(!target||!svg?.dataset.scale)return;
 const index=Number(target.dataset.object);
 if(!model.items[index])return;
 e.preventDefault();
 drag={id:e.pointerId,index,svg,scale:Number(svg.dataset.scale),start:svgPoint(svg,e),dx:0,dy:0};
 $('view').setPointerCapture(e.pointerId);
});
$('view').addEventListener('pointermove',e=>{
 if(!drag||drag.id!==e.pointerId)return;
 const p=svgPoint(drag.svg,e);drag.dx=p.x-drag.start.x;drag.dy=p.y-drag.start.y;
 for(const el of drag.svg.querySelectorAll('[data-object="'+drag.index+'"]'))el.setAttribute('transform','translate('+drag.dx+' '+drag.dy+')');
});
function finishDrag(e,commit){
 if(!drag||drag.id!==e.pointerId)return;
 const d=drag;drag=null;
 if(commit){
  const o=model.items[d.index],snap=v=>Math.max(-50,Math.min(50,Math.round(v*20)/20));
  o.x=snap(o.x+d.dx/d.scale);o.y=snap(o.y+d.dy/d.scale);
 }
 refresh();
}
$('view').addEventListener('pointerup',e=>finishDrag(e,true));
$('view').addEventListener('pointercancel',e=>finishDrag(e,false));
$('png').onclick=async()=>{
 try{
  const svg=renderModel(model,+$('angle').value,'3d',$('walls').value,+$('elevation').value).replace('viewBox="0 0 800 520"','width="1600" height="1040" viewBox="0 0 800 520"');
  const url=URL.createObjectURL(new Blob([svg],{type:'image/svg+xml'}));
  try{
   const img=new Image();img.src=url;await img.decode();
   const c=document.createElement('canvas');c.width=1600;c.height=1040;c.getContext('2d').drawImage(img,0,0,1600,1040);
   const blob=await new Promise(resolve=>c.toBlob(resolve,'image/png'));if(!blob)throw new Error('PNG-Export fehlgeschlagen.');
   downloadFile(blob,'floor-plan.png','image/png');
  }finally{URL.revokeObjectURL(url);}
 }catch(e){status(e.message);}
};
$('save').onclick=()=>downloadFile(JSON.stringify(model,null,2),'floor-plan.json','application/json');
$('svg').onclick=()=>downloadFile(renderModel(model,+$('angle').value,'3d',$('walls').value,+$('elevation').value),'floor-plan.svg','image/svg+xml');
$('load').onchange=async e=>{try{const file=e.target.files[0];if(!file)return;if(file.size>500000)throw new Error('Datei zu groß.');model=normalizeModel(JSON.parse(await file.text()));refresh();status('Projekt geöffnet.');}catch(err){status(err.message);}finally{e.target.value='';}};
$('transfer').onclick=()=>{try{sessionStorage.setItem('malaber-floor-plan-v1',JSON.stringify({model,angle:+$('angle').value,elevation:+$('elevation').value,walls:$('walls').value}));location.href='../expose/';}catch(e){status('Browser-Speicher nicht verfügbar. Bitte JSON exportieren.');}};
refresh();
