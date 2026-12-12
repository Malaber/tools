import {footprint, triangulate} from './geometry.js';
import {furnitureData} from './furniture-data.js?v=bathroom';

export function normalizeModel(input) {
  if (!input || ![1, 2].includes(input.version) || !Array.isArray(input.items) || input.items.length > 200) {
    throw new Error('Unbekanntes Grundrissformat (Version 1 oder 2, max. 200 Objekte).');
  }
  const v2 = input.version === 2;
  const kinds = ['room', 'wall', 'door', 'window', 'bed', 'sofa', 'table', 'cabinet', 'custom'];
  if (v2) kinds.push('furniture', 'railing', 'glass');
  const num = (v, min, max) => {
    if (typeof v !== 'number' || !Number.isFinite(v) || v < min || v > max) throw new Error('Ungültiges Maß oder Position.');
    return v;
  };
  const point = p => {
    if (!Array.isArray(p) || p.length !== 2) throw new Error('Ungültiger Eckpunkt.');
    return p.map(v => num(v, 0, 1));
  };
  const model = {version: input.version, items: input.items.map(o => {
    if (!o || !kinds.includes(o.kind)) throw new Error('Unbekannter Objekttyp.');
    const item = {kind:o.kind, label:String(o.label ?? '').slice(0,60), x:num(o.x,-50,50), y:num(o.y,-50,50), w:num(o.w,.05,30), d:num(o.d,.05,30), h:num(o.h,0,6), color:/^#[0-9a-f]{6}$/i.test(o.color) ? o.color : '#d5c5a9'};
    if (!v2) return item;
    if (o.kind === 'room' && o.outline !== undefined) {
      if (!Array.isArray(o.outline) || o.outline.length < 3 || o.outline.length > 48) throw new Error('Ein Boden braucht 3 bis 48 Eckpunkte.');
      item.outline = o.outline.map(point);
      triangulate(item.outline);
    }
    if (o.kind === 'room' && o.labelAt !== undefined) item.labelAt = point(o.labelAt);
    if (o.rotation !== undefined && !['room','wall','window','door','railing','glass'].includes(o.kind)) item.rotation = num(o.rotation,-360,360);
    if (o.z !== undefined && o.kind !== 'room') item.z = num(o.z,0,6-item.h);
    if (o.header !== undefined && ['window','door'].includes(o.kind)) item.header = num(o.header,(item.z ?? 0)+item.h,6);
    if (o.panes !== undefined && o.kind === 'window') {
      item.panes = num(o.panes,1,6);
      if (!Number.isInteger(item.panes)) throw new Error('Ungültige Anzahl Fensterflügel.');
    }
    if (o.openPane !== undefined && o.kind === 'window') {
      item.panes ??= 1;
      item.openPane = num(o.openPane,1,item.panes);
      if (!Number.isInteger(item.openPane) || (item.z ?? 0) > .05) throw new Error('Ein Durchgang braucht einen bodentiefen Fensterflügel.');
    }
    if (o.transom !== undefined && o.kind === 'window') item.transom = num(o.transom,.15,.85);
    if (o.finishSide !== undefined && ['wall','room','window'].includes(o.kind)) item.finishSide = ['north','south','east','west'].includes(o.finishSide) ? o.finishSide : 'all';
    if (['plain','oak','tile-light','tile-dark','deck','plaster','wall-tile','wall-tile-low','tile-bath'].includes(o.material)) item.material = o.material;
    if (o.tileHeight !== undefined && ['wall','window'].includes(o.kind)) item.tileHeight=num(o.tileHeight,0,6);
    if (Object.hasOwn(furnitureData, o.asset) && !['room','wall','window','door','railing','glass'].includes(o.kind)) item.asset = o.asset;
    if (o.kind === 'furniture' && !item.asset) throw new Error('Unbekanntes Möbelmodell.');
    if (o.mirror === true && item.asset) item.mirror = true;
    if (typeof o.fixed === 'boolean' && ['bed','sofa','table','cabinet','custom','furniture'].includes(o.kind)) item.fixed = o.fixed;
    return item;
  })};
  if (v2 && input.ceilingHeight !== undefined) model.ceilingHeight=num(input.ceilingHeight,1.9,6);
  if (v2 && input.startView !== undefined) {
    const {yaw,pitch}=input.startView??{};
    model.startView={yaw:num(yaw,-180,180),pitch:num(pitch,-74,74)};
  }
  if (v2 && input.tour !== undefined) {
    if (!Array.isArray(input.tour) || input.tour.length < 1 || input.tour.length > 80) throw new Error('Eine Tour braucht 1 bis 80 Wegpunkte.');
    model.tour=input.tour.map(pair=>{
      if(!Array.isArray(pair)||pair.length!==2) throw new Error('Ungültiger Wegpunkt.');
      return pair.map(value=>num(value,-50,80));
    });
  }
  if (v2 && input.pois !== undefined) {
    if (!model.tour || !Array.isArray(input.pois) || input.pois.length > model.tour.length) {
      throw new Error('POIs brauchen zugehörige Wegpunkte.');
    }
    const used = new Set();
    model.pois = input.pois.map(p => {
      const {at,label,yaw,pitch,pan=0} = p ?? {};
      if (!Number.isInteger(at) || at < 0 || at >= model.tour.length || used.has(at)
          || typeof label !== 'string' || !label.trim()) throw new Error('Ungültiger Tour-POI.');
      used.add(at);
      return {at,label:label.trim().slice(0,60),yaw:num(yaw,-180,180),pitch:num(pitch,-74,74),pan:num(pan,-180,180)};
    }).sort((a,b) => a.at-b.at);
  }
  return model;
}
export function renderModel(input, angle = 45, mode = '3d', walls = 'cutaway', elevation = 34) {
  const {version, items} = normalizeModel(input);
  const esc = s => s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
  if (!items.length) return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 520" role="img" aria-label="Empty floor plan"><rect width="800" height="520" fill="#f3f1ed"/><text x="400" y="260" text-anchor="middle" fill="#555">No objects yet</text></svg>';
  const rad=(Number(angle)||0)*Math.PI/180, ca=Math.cos(rad), sa=Math.sin(rad);
  const el=Math.max(15,Math.min(80,Number(elevation)||34))*Math.PI/180;
  const se=Math.sin(el), ce=Math.cos(el);
  const project=(x,y,z)=>mode==='2d'?[x,y,0]:[x*ca-y*sa,(x*sa+y*ca)*se-z*ce,(x*sa+y*ca)*ce+z*se];
  const shade=(hex,k)=>'#'+[1,3,5].map(i=>Math.round(Math.min(255,parseInt(hex.slice(i,i+2),16)*k)).toString(16).padStart(2,'0')).join('');
  const faces=[], labels=[]; let objectIndex=-1;
  function solid(points, z, height, color, kind) {
    const top = points.map(([x, y]) => project(x, y, z + height));
    const base = points.map(([x, y]) => project(x, y, z));
    const add=(a,k)=>faces.push({p:a,depth:a.reduce((sum,v)=>sum+v[2],0)/a.length,color:shade(color,k),kind,index:objectIndex});
    add(top,1);
    if (mode === '2d' || !height) return;
    const winding = points.reduce((sum, [x,y], i) => {
      const [u,v] = points[(i+1)%points.length];
      return sum + x*v-y*u;
    },0);
    for (let i=0;i<points.length;i++) {
      const j=(i+1)%points.length;
      const [ax,ay]=points[i], [bx,by]=points[j];
      if (((by-ay)*sa-(bx-ax)*ca)*winding>0) add([base[i],base[j],top[j],top[i]],.83);
    }
  }
  for(const [index,o] of items.entries()){
    objectIndex=index;
    const {x,y,w,d,h,color,kind}=o;
    const shape=footprint(o);
    if(kind==='room'){
      solid(shape,-.12,.12,color,'room');
      const [u,v]=o.labelAt ?? [.5,.5];
      if(mode==='2d' && o.label)labels.push({p:project(x+w*u,y+d*v,0),label:o.label});
    }else if(kind==='wall'||kind==='railing'){
      const height=walls==='full'?h:walls==='none'?0:Math.min(h,.75);
      if(height>0 || mode==='2d')solid(shape,o.z??0,mode==='2d'?.02:height,color,kind);
    }else if(kind==='window'||kind==='glass'){
      if(walls!=='none'||mode==='2d')solid(shape,version===1?.8:o.z??0,mode==='2d'?.02:version===1?Math.min(h,.9):h,kind==='window'&&version===2?'#9dbbc3':color,kind);
    }else if(kind==='door'){
      solid(shape,0,.035,color,kind);
    }else solid(shape,o.z??0,h,color,kind);
  }
  if(!faces.length)return renderModel({version:1,items:[]});
  const all=faces.flatMap(f=>f.p);
  const minX=Math.min(...all.map(p=>p[0])),maxX=Math.max(...all.map(p=>p[0]));
  const minY=Math.min(...all.map(p=>p[1])),maxY=Math.max(...all.map(p=>p[1]));
  const scale=Math.min(720/Math.max(.1,maxX-minX),440/Math.max(.1,maxY-minY));
  const xy=p=>[(p[0]-(minX+maxX)/2)*scale+400,(p[1]-(minY+maxY)/2)*scale+260];
  // Floor slabs always precede raised objects; painter ordering is an approximation.
  faces.sort((a,b)=>(a.kind==='room'?0:1)-(b.kind==='room'?0:1)||a.depth-b.depth);
  const polygons=faces.map(f=>'<polygon data-object="'+f.index+'" points="'+f.p.map(p=>xy(p).map(v=>v.toFixed(2)).join(',')).join(' ')+'" fill="'+f.color+'" stroke="#514b43" stroke-opacity=".35" stroke-width=".65" stroke-linejoin="round"/>').join('');
  const texts=labels.map(l=>{const [x,y]=xy(l.p);return '<text x="'+x+'" y="'+y+'" text-anchor="middle" font-family="system-ui,sans-serif" font-size="12" fill="#302d28" stroke="#fff" stroke-width="2" paint-order="stroke" pointer-events="none">'+esc(l.label)+'</text>';}).join('');
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 520" data-scale="'+scale+'" role="img" aria-label="'+(mode==='2d'?'Floor plan':'3D floor plan illustration')+'"><rect width="800" height="520" fill="#f5f3ef"/>'+polygons+texts+'</svg>';
}
export function downloadFile(content, name, type) {
  const url=URL.createObjectURL(content instanceof Blob?content:new Blob([content],{type}));
  const a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000);
}
export function exampleModel() {
  const items=[];
  const add=(kind,label,x,y,w,d,h,color,extra={})=>items.push({kind,label,x,y,w,d,h,color,...extra});
  add('room','Living',0,0,5,4,0,'#d7c6a9');add('room','Bedroom',5,0,3,4,0,'#d7c6a9');add('room','Kitchen',0,4,4,3,0,'#e1dcd3');add('room','Hall',4,4,2,3,0,'#e6ddc9');add('room','Bath',6,4,2,3,0,'#d6e0df');
  [[0,0,8,.15],[0,6.85,8,.15],[0,0,.15,7],[7.85,0,.15,7],[5,0,.12,3],[0,4,3,.12],[4,4,.12,3],[6,5,.12,2]].forEach(([x,y,w,d])=>add('wall','Wall',x,y,w,d,2.5,'#f3eee6'));
  add('bed','Bed',5.35,.3,1.7,2,.77,'#c4b8ac',{asset:'bedDouble'});add('sofa','Sofa',.4,.4,2.4,.9,.8,'#aaa59a',{asset:'loungeSofaLong'});add('table','Dining',2.4,2.1,1.4,.85,.75,'#ad8f65',{asset:'table'});add('cabinet','Kitchen units',.2,4.2,3.5,.65,.9,'#b6b0a7');add('custom','Bath',6.25,5.3,1.4,.7,.5,'#fdfdfd');
  return {version:2,items};
}
