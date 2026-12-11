import test from 'node:test';
import assert from 'node:assert/strict';
import {normalizeModel,renderModel,exampleModel} from '../floor-planner/model.js';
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
