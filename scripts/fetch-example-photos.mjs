import {mkdir,readFile,writeFile,rename,rm} from 'node:fs/promises';
import {dirname,join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {stockPhotos} from '../expose/example-photos.js';

const root=fileURLToPath(new URL('../expose/',import.meta.url));
export function validJPEG(bytes){
 return bytes.length>=1024&&bytes.length<=5_000_000&&bytes[0]===0xff&&bytes[1]===0xd8&&bytes.at(-2)===0xff&&bytes.at(-1)===0xd9;
}
export async function fetchExamplePhotos(directory=root,fetcher=fetch){
 for(const photo of Object.values(stockPhotos).flatMap(Object.values)){
  const target=join(directory,photo.path);
  const cached=await readFile(target).catch(()=>null);
  if(cached&&validJPEG(cached))continue;
  await mkdir(dirname(target),{recursive:true});
  const response=await fetcher(photo.url,{signal:AbortSignal.timeout(30000),redirect:'error',headers:{Accept:'image/jpeg'}});
  if(!response.ok||!response.headers.get('content-type')?.startsWith('image/jpeg'))throw new Error('Stock photo '+photo.id+' unavailable (HTTP '+response.status+'). Retry npm run fetch:example-photos.');
  const bytes=new Uint8Array(await response.arrayBuffer());
  if(!validJPEG(bytes))throw new Error('Invalid JPEG for stock photo '+photo.id);
  const tmp=target+'.tmp';
  try{await writeFile(tmp,bytes);await rename(tmp,target);}finally{await rm(tmp,{force:true});}
  console.log('Downloaded '+photo.path+' ('+photo.credit+')');
 }
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))await fetchExamplePhotos();
