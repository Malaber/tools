import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fetchExamplePhotos,validJPEG} from './fetch-example-photos.mjs';
import {stockPhotos} from '../expose/example-photos.js';
test('downloads fixed stock URLs, stores JPEGs locally and reuses cache',async()=>{
 const root=await mkdtemp(join(tmpdir(),'expose-photos-'));
 const bytes=new Uint8Array(1024);bytes.set([255,216]);bytes.set([255,217],1022);
 const calls=[];
 try{
  await fetchExamplePhotos(root,async url=>{calls.push(url);return new Response(bytes,{headers:{'content-type':'image/jpeg'}});});
  assert.equal(calls.length,8);
  assert.ok(calls.every(url=>url.startsWith('https://images.pexels.com/photos/')));
  for(const p of Object.values(stockPhotos).flatMap(Object.values))assert.ok(validJPEG(await readFile(join(root,p.path))));
  await fetchExamplePhotos(root,()=>{throw new Error('Cached photos should not need network');});
  assert.equal(validJPEG(new Uint8Array([255,216,255,217])),false);
 }finally{await rm(root,{recursive:true,force:true});}
});
