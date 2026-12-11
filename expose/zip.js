// Small dependency-free ZIP writer. Stored entries (method 0) are appropriate
// for already compressed JPEG, PNG and WebP files. UTF-8 filenames, CRC32.
const encoder=new TextEncoder();
const table=Uint32Array.from({length:256},(_,i)=>{
 let crc=i;for(let n=0;n<8;n++)crc=crc&1?0xedb88320^(crc>>>1):crc>>>1;return crc>>>0;
});
export function crc32(bytes){
 let c=0xffffffff;
 for(const byte of bytes)c=table[(c^byte)&255]^(c>>>8);
 return (c^0xffffffff)>>>0;
}
function header(size,signature){const bytes=new Uint8Array(size),view=new DataView(bytes.buffer);view.setUint32(0,signature,true);return [bytes,view];}
export function createZip(files){
 const entries=Object.entries(files);
 if(entries.length>65535)throw new Error('Zu viele ZIP-Dateien.');
 const chunks=[],central=[];let offset=0,centralSize=0;
 for(const [path,data] of entries){
  if(!/^[a-zA-Z0-9_.-]+(?:\/[a-zA-Z0-9_.-]+)*$/.test(path)||path.split('/').some(s=>s==='.'||s==='..'))throw new Error('Ungültiger ZIP-Pfad.');
  const name=encoder.encode(path),bytes=typeof data==='string'?encoder.encode(data):data;
  if(!(bytes instanceof Uint8Array)||name.length>65535||bytes.length>0xffffffff)throw new Error('Ungültige ZIP-Datei.');
  const checksum=crc32(bytes);
  const [local,l]=header(30,0x04034b50);
  l.setUint16(4,20,true);l.setUint16(6,0x0800,true);l.setUint16(12,33,true);
  l.setUint32(14,checksum,true);l.setUint32(18,bytes.length,true);l.setUint32(22,bytes.length,true);l.setUint16(26,name.length,true);
  const [record,c]=header(46,0x02014b50);
  c.setUint16(4,20,true);c.setUint16(6,20,true);c.setUint16(8,0x0800,true);c.setUint16(14,33,true);
  c.setUint32(16,checksum,true);c.setUint32(20,bytes.length,true);c.setUint32(24,bytes.length,true);c.setUint16(28,name.length,true);c.setUint32(42,offset,true);
  chunks.push(local,name,bytes);central.push(record,name);
  offset+=local.length+name.length+bytes.length;centralSize+=record.length+name.length;
  if(offset+centralSize+22>0xffffffff)throw new Error('ZIP-Datei zu groß.');
 }
 const [end,e]=header(22,0x06054b50);
 e.setUint16(8,entries.length,true);e.setUint16(10,entries.length,true);e.setUint32(12,centralSize,true);e.setUint32(16,offset,true);
 return new Blob([...chunks,...central,end],{type:'application/zip'});
}
