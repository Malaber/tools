// Versioned, metre-based, rectangular geometry. No network or WebGL required.
export function normalizeModel(input) {
  if (!input || input.version !== 1 || !Array.isArray(input.items) || input.items.length > 200) throw new Error('Unsupported floor plan (version 1, max. 200 objects).');
  const kinds = ['room','wall','door','window','bed','sofa','table','cabinet','custom'];
  const num = (v, min, max) => {
    if (typeof v !== 'number' || !Number.isFinite(v) || v < min || v > max) throw new Error('Invalid dimension or position.');
    return v;
  };
  return {version:1, items: input.items.map(o => {
    if (!o || !kinds.includes(o.kind)) throw new Error('Unknown object type.');
    return {kind:o.kind, label:String(o.label ?? '').slice(0,60), x:num(o.x,-50,50), y:num(o.y,-50,50), w:num(o.w,.05,30), d:num(o.d,.05,30), h:num(o.h,0,6), color:/^#[0-9a-f]{6}$/i.test(o.color) ? o.color : '#d5c5a9'};
  })};
}
export function renderModel(input, angle = 45, mode = '3d', walls = 'cutaway', elevation = 34) {
  const {items} = normalizeModel(input);
  const esc = s => s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
  if (!items.length) return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 520" role="img" aria-label="Empty floor plan"><rect width="800" height="520" fill="#f3f1ed"/><text x="400" y="260" text-anchor="middle" fill="#555">No objects yet</text></svg>';
  const rad=(Number(angle)||0)*Math.PI/180, ca=Math.cos(rad), sa=Math.sin(rad);
  const el=Math.max(15,Math.min(80,Number(elevation)||34))*Math.PI/180;
  const se=Math.sin(el), ce=Math.cos(el);
  const project=(x,y,z)=>mode==='2d'?[x,y,0]:[x*ca-y*sa,(x*sa+y*ca)*se-z*ce,(x*sa+y*ca)*ce+z*se];
  const shade=(hex,k)=>'#'+[1,3,5].map(i=>Math.round(Math.min(255,parseInt(hex.slice(i,i+2),16)*k)).toString(16).padStart(2,'0')).join('');
  const faces=[], labels=[]; let objectIndex=-1;
  function box(x,y,z,w,d,h,color,kind) {
    const p=[[x,y,z],[x+w,y,z],[x+w,y+d,z],[x,y+d,z],[x,y,z+h],[x+w,y,z+h],[x+w,y+d,z+h],[x,y+d,z+h]].map(v=>project(...v));
    const add=(ids,k)=>{const a=ids.map(i=>p[i]);faces.push({p:a,depth:a.reduce((s,v)=>s+v[2],0)/a.length,color:shade(color,k),kind,index:objectIndex});};
    add([4,5,6,7],1);
    if(mode!=='2d'){
      if(sa<0)add([0,1,5,4],.82);else add([3,2,6,7],.82);
      if(ca<0)add([0,3,7,4],.91);else add([1,2,6,5],.91);
    }
  }
  for(const [index,o] of items.entries()){
    objectIndex=index;
    const {x,y,w,d,h,color,kind}=o;
    if(kind==='room'){
      box(x,y,-.12,w,d,.12,color,'room');
      if(mode==='2d' && o.label)labels.push({p:project(x+w/2,y+d/2,0),label:o.label});
    }else if(kind==='wall'){
      const height=walls==='full'?h:walls==='none'?0:Math.min(h,.75);
      if(height>0 || mode==='2d')box(x,y,0,w,d,mode==='2d'?.02:height,color,kind);
    }else if(kind==='window'){
      if(walls!=='none'||mode==='2d')box(x,y,mode==='2d'?0:.8,w,d,mode==='2d'?.02:Math.min(h,.9),color,kind);
    }else if(kind==='door'){
      // Door marker occupies the opening, rather than filling it with an opaque wall.
      box(x,y,0,w,d,.035,color,kind);
    }else box(x,y,0,w,d,h,color,kind);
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
  const add=(kind,label,x,y,w,d,h,color)=>items.push({kind,label,x,y,w,d,h,color});
  add('room','Living',0,0,5,4,0,'#d7c6a9');add('room','Bedroom',5,0,3,4,0,'#d7c6a9');add('room','Kitchen',0,4,4,3,0,'#e1dcd3');add('room','Hall',4,4,2,3,0,'#e6ddc9');add('room','Bath',6,4,2,3,0,'#d6e0df');
  [[0,0,8,.15],[0,6.85,8,.15],[0,0,.15,7],[7.85,0,.15,7],[5,0,.12,3],[0,4,3,.12],[4,4,.12,3],[6,5,.12,2]].forEach(([x,y,w,d])=>add('wall','Wall',x,y,w,d,2.5,'#f3eee6'));
  add('bed','Bed',5.35,.3,2,1.65,.55,'#c4b8ac');add('sofa','Sofa',.4,.4,2.4,.9,.8,'#aaa59a');add('table','Dining',2.4,2.1,1.4,.85,.75,'#ad8f65');add('cabinet','Kitchen units',.2,4.2,3.5,.65,.9,'#b6b0a7');add('custom','Bath',6.25,5.3,1.4,.7,.5,'#fdfdfd');
  return {version:1,items};
}
