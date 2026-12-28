// No network or application state. Only unique, synthetic temporary files.
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {mkdtempSync,readFileSync,writeFileSync,existsSync,rmdirSync,unlinkSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
const script=fileURLToPath(new URL('extract-record-data.mjs',import.meta.url));
const dir=mkdtempSync(join(tmpdir(),'opendraw-records-'));
const file=join(dir,'样本 β.chemdoc'),result=join(dir,'独立记录.jsonl'),second=join(dir,'other.jsonl');
const sha=b=>createHash('sha256').update(b).digest('hex');
function run(ok,...args){
  const p=spawnSync(process.execPath,[script,file,...args],{encoding:'utf8',timeout:20000,windowsHide:true});
  assert.ifError(p.error);
  assert.equal(p.status,ok?0:1,p.stderr);
  assert.doesNotMatch(p.stdout+p.stderr,/私有实验记录|not-shared|[A-Za-z]:\\/);
  return p.stdout;
}
function exported(input){
  const stdout=run(true,'--out',result);
  const out=readFileSync(result);
  const lines=out.toString().trimEnd().split('\n'),last=JSON.parse(lines.pop());
  assert.equal(last.type,'complete');assert.equal(last.rows,lines.length);
  assert.equal(last.payloadSHA256,sha(lines.join('\n')+'\n'));
  const h=JSON.parse(lines[0]);
  assert.equal(h.sourceSHA256,sha(input));assert.ok(stdout.includes(sha(out)));
  assert.equal(sha(readFileSync(file)),sha(input));
  run(false,'--out',result);assert.deepEqual(readFileSync(result),out);
  unlinkSync(result);
  return lines.map(line=>JSON.parse(line));
}
try{
  const props=Array.from({length:501},(_,i)=>[i%2?'β':'β','值 '+i]);
  props[0]=['__proto__','not-shared\n\t\0🎨'];props[1]=['"key\\','+1,=2'];
  props[2]=['β','x'.repeat(100000)];props[3]=['β','ρ'.repeat(100000)];
  props[4]=['β','z'.repeat(90000)];props[500]=['β','尾'];
  const plain={format:'StructureStudio',version:2,atoms:[{id:12,rec:2},{id:13},{id:14,rec:8}],bonds:[],
    records:[{id:8,name:'私有实验记录',props},{id:2,name:'',props:[]}]};
  const wrapped={format:'OpenDraw.Document',drawing:plain,requires:['editing']};
  for(const d of [plain,wrapped]){
    const input=Buffer.from('\ufeff'+JSON.stringify(d));
    writeFileSync(file,input,{flag:'wx'});run(true);
    assert(!existsSync(result));
    const rows=exported(input);
    assert.deepEqual(rows.slice(1).filter(x=>x.type==='record').map(x=>[x.index,x.id,x.name,x.fields]),
      [[1,8,'私有实验记录',501],[2,2,'',0]]);
    const split=rows.filter(x=>x.type==='fields');
    assert(split.length>1);assert.equal(split[0].first,1);
    assert.equal(split[1].first,split[0].pairs.length+1);
    assert.deepEqual(split.flatMap(x=>x.pairs),props);
    assert.deepEqual(rows.at(-1).pairs,[[12,2],[14,8]]);
    assert.equal(rows[0].wrapped,d===wrapped);
    run(false,'--out',file);assert.deepEqual(readFileSync(file),input);unlinkSync(file);
  }
  const damaged=[Buffer.from([0xff,0xfe]),'{not-shared','PK\x03\x04',JSON.stringify({format:'Other',drawing:plain}),
    '['.repeat(90)+']'.repeat(90),JSON.stringify(plain).replace('"records":','"\\u0072ecords":[],"records":'),
    JSON.stringify({...plain,records:[plain.records[1],plain.records[1]]}),
    JSON.stringify({...plain,atoms:[{id:1,rec:99}]}),
    JSON.stringify({...plain,records:[{id:8,name:'x',props:[['only-key']]}]})];
  for(const content of damaged){
    writeFileSync(file,content,{flag:'wx'});run(false,'--out',second);
    assert(!existsSync(second));assert.equal(sha(readFileSync(file)),sha(content));unlinkSync(file);
  }
  // Same shape as a historical save exceeding the combined entity budget by one.
  if(process.env.OPENDRAW_TEST_RECORD_MILLION==='1'){
    const fields=Array.from({length:500},(_,i)=>['F'+i,'1']);
    const records=Array.from({length:1992},(_,i)=>({id:i+1,name:'r'+i,props:fields}));
    const atoms=Array.from({length:2009},(_,i)=>({id:i+1,...(i<1992?{rec:i+1}:{})}));
    const input=JSON.stringify({...plain,atoms,records});
    writeFileSync(file,input,{flag:'wx'});
    const rows=exported(input);
    assert.equal(rows[0].fields,996000);assert.equal(rows[0].links,1992);
    assert.equal(rows.filter(v=>v.type==='fields').length,1992);
    for(const row of rows)if(row.type==='fields')assert.deepEqual(row.pairs,fields);
    unlinkSync(file);console.log('Verified 996,000 field pairs at 1,000,001 combined entities.');
  }
  console.log('Read-only field extraction passed. UTF-8, envelope, duplicates, positions, links, exclusive create, readback and nine malformed inputs.');
}finally{
  for(const p of [file,result,second])if(existsSync(p))unlinkSync(p);
  rmdirSync(dir);
}
