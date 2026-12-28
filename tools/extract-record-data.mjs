#!/usr/bin/env node
// Standalone, offline extraction of raw record fields from older, over-limit
// drawings. Never calls the editor or its readers, never grants a save path.
// This is an inventory of data, not an editable drawing or a chemistry check.
import {openSync,closeSync,fstatSync,readSync,writeSync,fsyncSync} from 'node:fs';
import {resolve,basename} from 'node:path';
import {createHash} from 'node:crypto';

const fail=message=>{throw new CheckError(message);};
class CheckError extends Error {}
const digest=()=>createHash('sha256');
const mb=1024*1024;
function local(name){
  const path=resolve(name);
  if(!name||/[\u0000-\u001f]/.test(name)||/^[/\\]{2}/.test(name)||/^[/\\]{2}/.test(path)||
     /:(?![/\\])/.test(path)||/(?:^|[/\\])(?:NUL|CON|PRN|AUX|COM[1-9]|LPT[1-9])(?:[ .]|$)/i.test(path))
    fail('请使用本机普通文件路径。');
  return path;
}
function source(path){
  const fd=openSync(path,'r');
  try{
    const st=fstatSync(fd);
    if(!st.isFile()||!st.size||st.size>64*mb)fail('仅接受不超过 64 MiB 的普通图稿文件。');
    const bytes=Buffer.alloc(st.size);
    let at=0;
    while(at<bytes.length){
      const n=readSync(fd,bytes,at,bytes.length-at,at);
      if(!n)fail('文件读取不完整。');
      at+=n;
    }
    const now=fstatSync(fd);
    if(now.size!==st.size||now.mtimeMs!==st.mtimeMs||now.ctimeMs!==st.ctimeMs)
      fail('文件读取期间内容发生了变化，请从静止副本重试。');
    return bytes;
  }finally{closeSync(fd);}
}

// Bound allocation before JSON.parse. Reject duplicate object properties,
// including escaped equivalents. Duplicate *array* field names are legal.
function guard(text){
  const stack=[];
  let nodes=0,commas=0;
  for(let i=0;i<text.length;i++){
    const c=text[i];
    if(c==='"'){
      const start=i;
      for(++i;i<text.length&&text[i]!=='"';i++)if(text[i]==='\\')i++;
      let j=i+1;
      while(j<text.length&&' \r\n\t'.includes(text[j]))j++;
      if(text[j]===':'){
        const keys=stack.at(-1);
        if(!keys||i-start>2048||keys.size>=25000)fail('对象键格式或数量超限。');
        const key=JSON.parse(text.slice(start,i+1));
        if(keys.has(key))fail('文件中有重名的 JSON 属性，无法判断应读取哪一项。');
        keys.add(key);
      }
    }else if(c==='{'||c==='['){
      if(stack.length>=80||++nodes>1400000)fail('文件嵌套或条目数量超限。');
      stack.push(c==='{'?new Set():null);
    }else if(c==='}'||c===']'){
      if(!stack.length||(c==='}')!==(stack.pop()!==null))fail('文件结构不完整。');
    }else if(c===','&&++commas>4500000)fail('文件条目过多。');
  }
  if(stack.length)fail('文件结构不完整。');
}
function inventory(bytes){
  let raw;
  try{
    const text=new TextDecoder('utf-8',{fatal:true}).decode(bytes);
    guard(text);raw=JSON.parse(text);
  }catch(e){
    if(e instanceof CheckError)throw e;
    fail('无法解码完整的 UTF-8 JSON 图稿。请先取出原始文档，勿直接使用压缩包。');
  }
  const wrapped=raw?.format==='OpenDraw.Document',d=wrapped?raw.drawing:raw;
  if(!d||!Array.isArray(d.atoms)||!Array.isArray(d.bonds)||!Array.isArray(d.records)||!d.records.length||
     (d.format!=='StructureStudio'&&(wrapped||d.format!==undefined))||
     d.version!==undefined&&![0,1,2].includes(d.version))fail('未找到可提取的 OpenDraw 图稿记录。');
  if(d.records.length>25000||d.atoms.length>320000)fail('本工具支持的记录或原子数量超限。');
  const id=n=>Number.isSafeInteger(n)&&n>=0;
  let fields=0,largest=0;
  const records=new Map();
  for(const r of d.records){
    if(!id(r?.id)||records.has(r.id)||typeof r.name!=='string'||r.name.length>4096||!Array.isArray(r.props))
      fail('记录编号、名称或字段列表不完整，不能无歧义地提取。');
    records.set(r.id,r);
    for(const p of r.props){
      if(!Array.isArray(p)||p.length!==2||p.some(s=>typeof s!=='string'||s.length>200000))
        fail('存在非文本或过长字段，请保留原件并单独核查。');
    }
    fields+=r.props.length;
    largest=Math.max(largest,r.props.length);
  }
  const links=[],atoms=new Set();
  for(const atom of d.atoms){
    if(!id(atom?.id)||atoms.has(atom.id))fail('原子编号重复或缺失。');
    atoms.add(atom.id);
    if(atom.rec==null)continue;
    if(!records.has(atom.rec))fail('原子引用的记录不存在。');
    links.push([atom.id,atom.rec]);
  }
  return {header:{type:'OpenDraw.RecordExtract',schema:1,sourceSHA256:digest().update(bytes).digest('hex'),
    sourceBytes:bytes.length,wrapped,records:records.size,fields,largest,links:links.length},records,links};
}

// Record and field positions are one-based. A large record can span rows.
// Names and values stay as JSON strings, including line breaks and formulas.
function* rows({header,records,links}){
  yield header;
  let index=0;
  for(const {id,name,props} of records.values()){
    yield {type:'record',index:++index,id,name,fields:props.length};
    for(let i=0;i<props.length;){
      const start=i;
      let chars=0;
      while(i<props.length&&i-start<500&&chars<256*1024){
        chars+=props[i][0].length+props[i][1].length;i++;
      }
      yield {type:'fields',index,id,first:start+1,pairs:props.slice(start,i)};
    }
  }
  for(let i=0;i<links.length;i+=500)yield {type:'atomRecords',pairs:links.slice(i,i+500)};
}
function writeNew(path,data){
  if(!/\.jsonl$/i.test(basename(path)))fail('请为提取结果指定新的 .jsonl 文件名。');
  let fd;
  try{fd=openSync(path,'wx+',0o600);}catch{fail('不能创建结果。请选择可写目录下尚不存在的 .jsonl 文件。');}
  try{
    let count=0,expectedBytes=0;
    const payload=digest(),whole=digest();
    const write=row=>{
      const bytes=Buffer.from(JSON.stringify(row)+'\n');
      if(expectedBytes+bytes.length>128*mb)fail('结果超过 128 MiB，请勿使用未完成的提取文件。');
      let at=0;
      while(at<bytes.length){
        const n=writeSync(fd,bytes,at,bytes.length-at,expectedBytes+at);
        if(!n)fail('结果未写完。');
        at+=n;
      }
      expectedBytes+=bytes.length;
      if(row.type!=='complete')payload.update(bytes);
      whole.update(bytes);
    };
    for(const row of rows(data)){write(row);count++;}
    write({type:'complete',rows:count,payloadSHA256:payload.digest('hex')});
    fsyncSync(fd);
    const actual=digest(),buf=Buffer.alloc(mb);
    let at=0;
    while(at<expectedBytes){
      const n=readSync(fd,buf,0,Math.min(buf.length,expectedBytes-at),at);
      if(!n)fail('结果回读不完整。');
      actual.update(buf.subarray(0,n));at+=n;
    }
    const hash=whole.digest('hex');
    if(fstatSync(fd).size!==expectedBytes||actual.digest('hex')!==hash)
      fail('结果回读校验未通过，请勿使用提取文件。');
    return hash;
  }finally{closeSync(fd);}
}

function main(args){
  if(args.length!==1&&(args.length!==3||args[1]!=='--out')){
    fail('检查用法  node extract-record-data.mjs 输入.chemdoc\n提取用法  node extract-record-data.mjs 输入.chemdoc --out 全新文件.jsonl');
  }
  const data=inventory(source(local(args[0]))),h=data.header;
  console.log('记录 '+h.records+'，字段 '+h.fields+'，单条最多 '+h.largest+'，原子关联 '+h.links+'。');
  console.log('原文件 SHA-256  '+h.sourceSHA256);
  if(args.length===1){console.log('只读检查结束。未写入文件。');return;}
  const hash=writeNew(local(args[2]),data);
  console.log('字段和关联已提取并回读。此文件不包含完整结构，不能替代图稿，请保留原件。');
  console.log('提取结果 SHA-256  '+hash);
}
try{main(process.argv.slice(2));}catch(e){
  console.error(e instanceof CheckError?e.message:'提取失败，请核对输入文件和输出目录，勿使用未完成的文件。');
  process.exitCode=1;
}
