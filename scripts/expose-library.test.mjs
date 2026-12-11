import test from 'node:test';
import assert from 'node:assert/strict';
import {defaultProject} from '../expose/core.js';
import {exampleModel} from '../floor-planner/model.js';
import {serializeProject,parseProject,extractDesign,applyDesign,readPresets,writePresets} from '../expose/storage.js';
import {examples,exampleData} from '../expose/examples.js';

test('single project file restores text, embedded images, model, theme, QR and preview settings',()=>{
 const p=defaultProject();
 Object.assign(p.fields,{title:'Musterwohnung',theme:'editorial',accent:'#aa8877',url:'https://example.com/property',qrStyle:'rounded',qrLabel:'Exposé'});
 p.photos.cover='data:image/png;base64,iVBORw0KGgo=';
 p.model=exampleModel();p.angle=125;p.elevation=50;p.walls='full';p.viewMode='online';p.zoom='100';
 assert.deepEqual(parseProject(serializeProject(p)),p);
 assert.equal(parseProject(JSON.stringify({...p,viewMode:undefined,zoom:undefined})).zoom,'fit');
 assert.throws(()=>parseProject('{"version":99}'));
});
test('preset storage and application leave listing information and media untouched',()=>{
 const p=defaultProject();p.fields.title='My flat';p.fields.url='https://example.com/flat';p.photos.cover='data:image/png;base64,abc=';
 const source=defaultProject();source.fields.accent='#123456';source.fields.theme='editorial';source.fields.qrStyle='rounded';
 const design=extractDesign(source);
 const memory=new Map(),storage={getItem:k=>memory.get(k)||null,setItem:(k,v)=>memory.set(k,v)};
 writePresets(storage,[{id:'one',name:'My design',design}]);
 const result=applyDesign(p,readPresets(storage)[0].design);
 assert.equal(result.fields.accent,'#123456');assert.equal(result.fields.theme,'editorial');
 assert.equal(result.fields.title,p.fields.title);assert.equal(result.fields.url,p.fields.url);assert.deepEqual(result.photos,p.photos);
 assert.ok(!Object.hasOwn(design,'url'));assert.equal(readPresets(storage)[0].name,'My design');
});
test('starter examples have editable, distinct themes, content and valid 3D models',()=>{
 assert.equal(examples.length,2);
 for(const e of examples){const p=exampleData(e.id);assert.ok(p.fields.title&&p.fields.warm&&p.fields.summary);assert.equal(p.fields.theme,e.id);assert.ok(p.model.items.length>5);assert.match(e.art,/BEISPIELVISUALISIERUNG/);}
 assert.notEqual(examples[0].art,examples[1].art);
});
