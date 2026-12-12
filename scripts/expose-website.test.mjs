import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {defaultProject} from '../expose/core.js';
import {exampleModel} from '../floor-planner/model.js';
import {buildWebsiteFiles,publicPageURL,shareDetails} from '../expose/website.js';
import {createZip,crc32} from '../expose/zip.js';
const decoder=new TextDecoder();
test('website files contain no embedded listing photos, use relative assets and absolute metadata',async()=>{
 const p=defaultProject();Object.assign(p.fields,{title:'Neubau & Balkon',area:'68',rooms:'2',cold:'1.300 €',features:'Einbauküche\nStellplatz',url:'https://example.com/wohnungen/abc',shareDescription:'68 m²\nBalkon & Küche'});
 p.photos={cover:'data:image/jpeg;base64,/9j/2Q==',interior:'data:image/png;base64,iVBORw0KGgo='};
 p.model=exampleModel();
 const files=await buildWebsiteFiles(p,'',{shareImage:async()=>new Uint8Array([255,216,255,217])});
 const html=decoder.decode(files['index.html']);
 assert.ok(files['images/cover.jpg']);assert.ok(files['images/interior.png']);assert.ok(files['images/floor-plan-3d.svg']);assert.ok(files['images/qr-code.svg']);
 assert.match(html,/src="images\/cover\.jpg"/);assert.match(html,/src="images\/interior\.png"/);
 assert.doesNotMatch(html,/src="data:image\//);assert.match(html,/data-model-view/);
 assert.match(html,/property="og:image" content="https:\/\/example\.com\/wohnungen\/abc\/images\/social-preview\.jpg"/);
 assert.match(html,/content="68 m² · Balkon &amp; Küche"/);
 assert.match(html,/property="og:title" content="Neubau &amp; Balkon"/);
 assert.match(html,/name="twitter:card" content="summary_large_image"/);
 assert.equal(p.photos.cover,'data:image/jpeg;base64,/9j/2Q==');
 const fallback=await buildWebsiteFiles(p,'',{shareImage:async()=>null});
 assert.match(decoder.decode(fallback['index.html']),/property="og:image" content="https:\/\/example\.com\/wohnungen\/abc\/images\/cover\.jpg"/);
});
test('public URL resolution and default preview points',()=>{
 assert.equal(publicPageURL('https://example.com/a'),'https://example.com/a/');
 assert.equal(publicPageURL('https://example.com/a/index.html#top'),'https://example.com/a/index.html');
 assert.equal(publicPageURL('javascript:alert(1)'),'');
 const p=defaultProject();p.fields.area='68';p.fields.rooms='2';p.fields.cold='1.300 €';p.fields.features='Balkon\nKüche';
 assert.equal(shareDetails(p).description,'2 Zimmer · 68 m² · 1.300 € kalt · Balkon · Küche');
});
test('a standalone floor plan includes the controls and their stylesheet for offline use',async()=>{
 const project=defaultProject();
 project.model=exampleModel();
 project.furnishing='fixed';
 const css=await readFile(new URL('../expose/expose.css',import.meta.url),'utf8');
 const files=await buildWebsiteFiles(project,css);
 const html=decoder.decode(files['index.html']);
 assert.match(html,/<fieldset[^>]+data-mode>.*name="expose-mode" value="3d" checked/);
 assert.match(html,/<fieldset[^>]+data-furnishing>.*name="expose-furnishing" value="fixed" checked/);
 assert.match(html,/<style>[\s\S]*\.viewer-choice-options input:checked \+ span\s*\{/);
 assert.doesNotMatch(html,/<link[^>]+rel="stylesheet"/);
});
test('ZIP entries round-trip with correct CRC and directory offsets',async()=>{
 assert.equal(crc32(new TextEncoder().encode('123456789')),0xcbf43926);
 const source={'index.html':'<h1>Grüße</h1>','images/cover.jpg':new Uint8Array([0,255,20])};
 const bytes=new Uint8Array(await createZip(source).arrayBuffer()),view=new DataView(bytes.buffer);
 const end=bytes.length-22;assert.equal(view.getUint32(end,true),0x06054b50);
 assert.equal(view.getUint16(end+10,true),2);
 let offset=view.getUint32(end+16,true);
 for(const [path,value] of Object.entries(source)){
  assert.equal(view.getUint32(offset,true),0x02014b50);
  const nameLength=view.getUint16(offset+28,true),local=view.getUint32(offset+42,true);
  assert.equal(decoder.decode(bytes.subarray(offset+46,offset+46+nameLength)),path);
  assert.equal(view.getUint32(local,true),0x04034b50);
  const start=local+30+view.getUint16(local+26,true),length=view.getUint32(local+18,true);
  const actual=bytes.subarray(start,start+length),expected=typeof value==='string'?new TextEncoder().encode(value):value;
  assert.deepEqual(actual,expected);assert.equal(view.getUint32(offset+16,true),crc32(actual));
  offset+=46+nameLength;
 }
 assert.equal(offset,end);
 assert.throws(()=>createZip({'../evil':'x'}));
});

test('the published gallery and flyer retain their individual photos, framing and labels',async()=>{
 const p=defaultProject();
 Object.assign(p.fields,{
  title:'Lindenbaum',available:'01.02.2027',siteName:'Wohnen',homeUrl:'https://example.com/',
  url:'https://example.com/lindenbaum/',contact:'Daniel Schädler',email:'wohnen@example.com',
  shareDescription:'Balkon und Einbauküche'
 });
 const image='data:image/jpeg;base64,/9j/2Q==';
 p.gallery=['gallery-staircase'];
 p.photos={cover:image,interior:image,bath:image,extra:image,'gallery-staircase':image};
 p.photoLabels={extra:'Balkon seitlich','gallery-staircase':'Treppenhaus'};
 p.photoCrops={cover:[50,64],extra:[20,65]};
 const files=await buildWebsiteFiles(p,'',{
  assetNames:{extra:'balkon-seitenansicht'},
  previewName:'social-preview-123',
  onlineSections:[{id:'rundgang',label:'Rundgang',html:'<section id="rundgang">Virtual Tour</section>'}],
  shareImage:async()=>new Uint8Array([255,216,255,217])
 });
 const html=decoder.decode(files['index.html']);
 const [online,summary]=html.split('<article class="summary"');
 assert.match(online,/href="#rundgang"/);
 assert.match(online,/<section id="rundgang">Virtual Tour<\/section>/);
 assert.doesNotMatch(summary,/Virtual Tour/);
 assert.match(online,/images\/gallery-staircase.jpg/);
 assert.doesNotMatch(summary,/images\/gallery-staircase.jpg/);
 assert.match(summary,/src="images\/cover.jpg"[^>]+object-position:50% 64%/);
 assert.match(summary,/src="images\/balkon-seitenansicht.jpg" alt="Balkon seitlich" style="object-position:20% 65%"/);
 assert.match(summary,/mailto:wohnen@example.com/);
 assert.match(html,/Balkon und Einbauküche · frei ab 01\.02\.2027/);
 assert.match(html,/og:image:secure_url" content="https:\/\/example.com\/lindenbaum\/images\/social-preview-123.jpg"/);
 assert.match(html,/og:image:type" content="image\/jpeg"/);
 assert.match(html,/rel="icon"[^>]+href="favicon.svg"/);
 assert.ok(files['favicon.svg']);
});
