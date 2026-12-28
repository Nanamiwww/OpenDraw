// Compare indexed atoms and CIP before/after a new depiction, then check
// the actual exported native, V2000 and V3000 drawings after reading them.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRuntime} from './naming-major-acceptance/runtime.mjs';
import {readName} from '../frontend/dist/js/opsin.js';
import {Doc} from '../frontend/dist/js/model.js';
import {parseMolfile} from '../frontend/dist/js/molfile.js';
import {docToMolfile,smilesToMol,addMolToDoc} from '../frontend/dist/js/io.js';
import {inkQuality} from '../frontend/dist/js/depiction-ink.js';
import {depictionQuality} from '../frontend/dist/js/depiction.js';
import {cleanCoordinates} from '../frontend/dist/js/cleanup-core.js';
import {nativeText,parseDrawingText} from '../frontend/dist/js/native-file.js';
import * as RDK from '../frontend/dist/js/rdkit.js';
const rt=await createRuntime(),bytes=async f=>new Uint8Array(readFileSync(new URL('../frontend/dist/lib/opsin/'+f,import.meta.url)));
const from=mol=>{const doc=new Doc();addMolToDoc(doc,mol);return doc;};
const key=(doc,version)=>RDK.mappedDepictionIdentity(docToMolfile(doc,null,{version}).molblock);
const samples=[...'αβγ'].map(c=>[c+'-环糊精','Cyclodextrin']);
for(let i=4;i<=10;i++){
  for(const p of ['','对叔丁基','对溴'])samples.push([p+'杯['+i+']芳烃','Calixarene']);
  if(i>=5)for(const p of ['全甲氧基','全羟基','全乙氧基'])samples.push([p+'柱['+i+']芳烃','Pillararene']);
}
for(const k of ['TTM-1Cz','PTM','TTM'])samples.push([k,'Triarylmethyl']);
samples.push(['4CzIPN','Carbazoles']);
for(const arms of [[0,1],[0,1,2],[0,2,4],[0,1,3,4],[0,1,2,3],[0,1,2,3,4],[0,1,2,3,4,5],[0,3],[0,1,3]]){
  const s=[0,1,2,3,4,5].map(i=>'c'+(i?'':'1')+(arms.includes(i)?'(-n2c3ccccc3c3ccccc32)':'(C#N)')).join('')+'1';
  samples.push(['Cz'+arms.join(''),'Carbazoles',s]);
}
let checked=0,orders=0,centres=0,cleanup=0;
const issues=[];
function visual(d){
  const ink=inkQuality(d,d.style.bondLength);
  assert.deepEqual([ink.collisions,ink.hidden,ink.short],[0,0,0],JSON.stringify(ink));
}
for(const [label,f,structure]of samples){
  const s=structure||(await readName(label,bytes)).smiles;
  assert(s,label);
  const alt=rt.canonical(s);
  for(const [j,a]of [...new Set([s,alt,RDK.withMol(s,m=>m.get_smiles('{"doRandom":true}'))])].entries()){
    try{
      const raw=RDK.smilesToMolblock(a);
      const id=RDK.mappedDepictionIdentity(raw);
      const m=smilesToMol(a);assert.equal(m?.framework,f);
      const d=from(m);
      visual(d);
      const copy=Doc.fromJSON(parseDrawingText(nativeText(d,Doc.fromJSON)));
      if(f!=='Carbazoles')assert(depictionQuality(m)<6);
      assert.equal(key(copy,'V2000'),id);
      assert.equal(key(copy,'V3000'),id);
      if(f==='Cyclodextrin'){
        const n=JSON.parse(id).atomsCIP.length;
        assert.equal(n,5*[6,7,8]['αβγ'.indexOf(label[0])]);
        assert.equal(m.bonds.filter(b=>['hashw','wedge'].includes(b.stereo)).length,n);centres+=n;
      }
      if(!j){
        checked++;
        const distorted=from(parseMolfile(raw,{smilesDepiction:true}));
        const result=cleanCoordinates(distorted,distorted.fragments(),docToMolfile);
        assert.equal(result.failed.length,0);
        assert.equal(key(distorted,'V3000'),id);visual(distorted);cleanup++;
      }
      orders++;
    }catch(e){issues.push([label,j,e.message.slice(0,170)]);}
  }
}
console.log({samples:samples.length,checked,orders,centres,cleanup,errors:issues.length});
for(const issue of issues)console.log(JSON.stringify(issue));
assert.equal(issues.length,0);
