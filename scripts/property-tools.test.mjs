import test from 'node:test';
import assert from 'node:assert/strict';
import {normalizeModel,renderModel,exampleModel} from '../floor-planner/model.js';
import {buildScene} from '../floor-planner/scene.js';
import {walkableArea,walkthroughModel} from '../floor-planner/walkthrough.js';
import {defaultProject,normalizeProject,renderSummary,buildStandalone,styledQR,safeURL} from '../expose/core.js';
test('model validation and safe SVG projection',()=>{
 const m=exampleModel();
 assert.equal(normalizeModel(m).items.length,m.items.length);
 assert.notEqual(renderModel(m,45),renderModel(m,90));
 assert.match(renderModel(m,45,'2d'),/Living/);
 assert.match(renderModel(m,45,'2d'),/data-scale="[0-9.]+"/);
 assert.match(renderModel(m,45,'2d'),/data-object="0"/);
 m.items[0].label='<script>alert(1)</script>';
 assert.doesNotMatch(renderModel(m,45,'2d'),/<script>/);
 m.items[0].w=Infinity;assert.throws(()=>normalizeModel(m));
});
test('project data validation and standalone export',()=>{
 const p=defaultProject();p.fields.title='<img onerror=alert(1)>';p.fields.url='https://example.org/expose';p.fields.accent='red; background:url(evil)';p.photos.cover='javascript:alert(1)';p.model=exampleModel();p.model.items[0].label='</script><script>alert(1)</script>';
 const q=normalizeProject(p);assert.equal(q.fields.accent,'#efc326');assert.equal(q.photos.cover,undefined);
 const html=buildStandalone(q,'');
 assert.match(html,/&lt;img onerror/);assert.doesNotMatch(html,/<script>alert/);
 assert.match(html,/data-model-view/);assert.match(html,/function renderModel/);assert.match(html,/QR-Code/);
 assert.doesNotMatch(html,/<script src=/);
 assert.match(renderSummary(q),/3D-Grundriss/);
});
test('QR options and URL handling',()=>{
 assert.equal(safeURL('javascript:alert(1)'),'');
 assert.equal(styledQR('javascript:alert(1)','#222222','plain'),'');
 const a=styledQR('https://example.org/a','#222222','plain'),b=styledQR('https://example.org/a','#18364b','rounded');
 assert.match(a,/fill="#fff"/);assert.match(b,/rx=".16"/);assert.notEqual(a,b);
});

test('version 2 supports concave floors, floor-level glazing and reusable furniture', () => {
 const floor = {kind:'room', label:'Wohnen', x:0, y:0, w:4, d:4, h:0, color:'#bda07b', material:'oak',
   outline:[[0,0],[1,0],[1,.5],[.5,.5],[.5,1],[0,1]], labelAt:[.25,.25]};
 const glazing = {kind:'window', x:0, y:0, w:.15, d:2, h:2.18, z:0, color:'#f6f5ee', panes:2, header:2.50};
 const chair = {kind:'furniture', asset:'chairCushion', x:2, y:1, w:.5, d:.5, h:.82, rotation:90, color:'#bda07b'};
 const model = normalizeModel({version:2, items:[floor,glazing,chair]});
 assert.deepEqual(model.items[0].outline, floor.outline);
 assert.equal(model.items[1].z, 0);
 assert.equal(model.items[2].asset, 'chairCushion');
 assert.match(renderModel(model,0,'2d'),/data-object="0" points="[^"]+"/);
 assert.throws(() => normalizeModel({version:2,items:[{...floor,outline:[[0,0],[1,1],[1,0],[0,1]]}]}),/Bodenkanten/);
 assert.throws(() => normalizeModel({version:2,items:[{...chair,asset:'unknown'}]}),/Möbelmodell/);
 const project=defaultProject();project.model=model;
 assert.match(buildStandalone(project,''),/const furnitureData=\{"chairCushion":/);
 assert.doesNotMatch(buildStandalone(project,''),/"bedDouble":\{/);
});

test('raised windows retain a solid sill up to the glazing in cutaway view', () => {
 const model=normalizeModel({version:2,items:[
   {kind:'window',x:0,y:0,w:.8,d:.2,z:.95,h:1.23,header:2.5,color:'#f6f5ee'},
 ]});
 const {opaque,transparent}=buildScene(model,'cutaway',{});
 const vertices=Array.from({length:opaque.length/8},(_,i)=>opaque.subarray(i*8,i*8+3));
 assert.ok(vertices.some(([x,y,z])=>x===0&&y===0&&Math.abs(z-.95)<1e-6));
 assert.ok(transparent.length>0);
});

test('the unfurnished walkthrough keeps fixtures, accommodates an open balcony leaf and stops at glazing', () => {
 const floor={kind:'room',x:0,y:0,w:4,d:2,h:0,color:'#bda07b'};
 const window={kind:'window',x:4,y:0,w:.2,d:2,h:2.1,panes:2,openPane:2,color:'#f6f5ee'};
 const bar={kind:'furniture',asset:'kitchenWorktop',x:1,y:0,w:1,d:.5,h:.9,fixed:true,color:'#bda07b'};
 const chair={...bar,asset:'chairCushion',fixed:false,x:2,y:1};
 const layout=normalizeModel({version:2,ceilingHeight:2.5,tour:[[.5,1.5],[4.5,1.5]],
   items:[floor,{...floor,x:4.2,material:'deck'},window,bar,chair]});
 const empty=walkthroughModel(layout,false);
 const inside=walkableArea(empty);
 assert.equal(empty.items.length,layout.items.length-1);
 assert.equal(inside.clear(1.5,.25),false);
 assert.equal(walkableArea(layout).clear(2.5,1.25),false);
 assert.equal(inside.clear(2.5,1.25),true);
 assert.equal(inside.clear(4.1,.5),false);
 assert.equal(inside.clear(4.1,1.5),true);
 assert.deepEqual(inside.start(),{x:.5,y:1.5,yaw:0,pitch:0});
 assert.ok(buildScene(layout,'full',{},true).ceiling.length>0);
 const project=defaultProject();project.model=layout;project.furnishing='fixed';
 assert.equal(normalizeProject(project).furnishing,'fixed');
 assert.match(buildStandalone(project,''),/function walkableArea/);
});
