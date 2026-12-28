import { crc32 } from './util.js';
import { safeBase } from './publication-data.js';
import { tr } from './locale-core.js';

// ZIP STORE, flat UTF-8 names only. One native Save As dialog and one
// atomic write. Nothing is extracted or executed by OpenDraw.
export function pictureArchive(files){
  const encoder=new TextEncoder(),names=new Set();
  const parts=[],index=[];
  let offset=0,centralSize=0;
  if(!files.length||files.length>512)throw Error(tr('请核对出图区域、文件名和尺寸。'));
  for(const f of files){
    if(!safeBase(f.name)||names.has(f.name.toLowerCase()))throw Error(tr('请核对出图区域、文件名和尺寸。'));
    names.add(f.name.toLowerCase());
    const name=encoder.encode(f.name),data=typeof f.data==='string'?encoder.encode(f.data):f.data;
    if(!(data instanceof Uint8Array)||!data.length||data.length+offset>96*1024*1024)
      throw Error(tr('图片总量过大，请分批导出。'));
    const crc=crc32(data);
    for(const directory of [false,true]){
      const n=directory?46:30,p=directory?6:4;
      const raw=new Uint8Array(n+name.length),view=new DataView(raw.buffer);
      const u16=(i,v)=>view.setUint16(i,v,true),u32=(i,v)=>view.setUint32(i,v,true);
      u32(0,directory?0x02014b50:0x04034b50);
      if(directory){u16(4,20);u32(42,offset);}
      u16(p,20);u16(p+2,0x800);u16(p+8,33);
      u32(p+10,crc);u32(p+14,data.length);u32(p+18,data.length);u16(p+22,name.length);
      raw.set(name,n);
      if(directory){index.push(raw);centralSize+=raw.length;}else parts.push(raw,data);
    }
    offset+=30+name.length+data.length;
  }
  const bytes=new Uint8Array(offset+centralSize+22);
  let pos=0;
  for(const part of parts.concat(index)){bytes.set(part,pos);pos+=part.length;}
  const v=new DataView(bytes.buffer,pos);
  v.setUint32(0,0x06054b50,true);v.setUint16(8,files.length,true);v.setUint16(10,files.length,true);
  v.setUint32(12,centralSize,true);v.setUint32(16,offset,true);
  return bytes;
}

// Read only an unmodified STORE archive produced by pictureArchive().
// No decompression or filesystem extraction. Regenerating the byte stream
// also checks central directory offsets, CRCs and the end record.
export function checkedBackup(bytes,entry,limit=24*1024*1024){
  const bad=()=>Error(tr('备份文件不完整或格式不符。'));
  if(!(bytes instanceof Uint8Array)||bytes.length>limit)throw bad();
  const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.length);
  const decoder=new TextDecoder('utf-8',{fatal:true}),files=[];
  let offset=0;
  while(offset+30<=bytes.length&&v.getUint32(offset,true)===0x04034b50){
    const size=v.getUint32(offset+18,true),n=v.getUint16(offset+26,true);
    const start=offset+30+n,end=start+size;
    if(!n||n>512||!size||end>bytes.length||files.length>=512)throw bad();
    const name=decoder.decode(bytes.subarray(offset+30,start));
    if(!files.length&&name!==entry)throw bad();
    files.push({name,data:bytes.subarray(start,end)});
    offset=end;
  }
  if(!files.length)throw bad();
  const expected=pictureArchive(files);
  if(bytes.length!==expected.length||bytes.some((v,i)=>v!==expected[i]))throw bad();
  return decoder.decode(files[0].data);
}
