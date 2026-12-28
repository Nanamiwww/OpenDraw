import assert from 'node:assert/strict';
import {createRuntime} from './naming-major-acceptance/runtime.mjs';
import {rdkit} from '../frontend/dist/js/rdkit.js';
import {queryFileOnly,queryRecords,writeQueries} from '../frontend/dist/js/mdl-query.js';
await createRuntime();const rd=rdkit();
const test=(s,fn)=>{const q=rd.get_qmol(s);try{return fn(q);}finally{q?.delete();}};
const match=(smarts,s)=>test(smarts,q=>{
  const m=rd.get_mol(s);
  try{return !!JSON.parse(m.get_substruct_match(q)).atoms?.length;}finally{m.delete();}
});
const queries=[
  ['c1ccccc1','c1ccccc1','C1CCCCC1'],
  ['[N,O]~[#6]','CCN','n1ccccc1'],
  ['[!#6;!#1]','CCO','CC'],
  ['[NX3][CX3](=[OX1])','CNC(=O)C','CC(=O)O'],
  ['[#6]-;@[#6]','C1CC1','CC'],
  ['[#6]-,=[#7]','C=N','C#N'],
  ['[C;r6]','C1CCCCC1','C1CC1'],
  ['[C;R]~O','OC1CC1','CO'],
  ['[C,N]~O','CCO','O=c1[nH]cccc1'],
  ['[#6,#7]~[#8]','O=N(=O)O','CC'],
  ['[#6;+0]-[F,Cl,Br]','CCl','CI'],
  ['[#6;D2;R0]','CCC','C1CC1'],
  ['[c;H1]','c1ccccc1','C1CCCCC1']
];
const source=queries.map(([s])=>s),out=writeQueries(rd,source);
assert.ok(queryFileOnly({Name:'query.sdf',Text:out}));
assert.ok(out.includes('QUERYTYPE=SMARTSQ'));
assert.ok(!out.includes('PRIVATE'));
const imported=queryRecords(rd,out);
assert.equal(imported.length,queries.length);
queries.forEach(([s,pos,neg],i)=>{
  assert.equal(imported[i],test(s,q=>q.get_smarts()));
  for(const x of [imported[i],s]){
    assert.ok(match(x,pos),x+' should match '+pos);assert.ok(!match(x,neg),x+' matched '+neg);
  }
});
for(const f of ['get_v3Kmolblock','get_molblock']){
  const file=test('[#6,#7]~[#8]',q=>q[f]());
  assert.ok(queryFileOnly({Name:'data.mol',Text:file}));
  const [smarts]=queryRecords(rd,file);
  assert.equal(smarts,'[#6,#7]~[#8]');
  const annotated=file+'>  <Private>\nPRIVATE\n\n$$$$\n';
  const next=writeQueries(rd,queryRecords(rd,annotated));
  assert.ok(!next.includes('PRIVATE'));
}
const v=test('[#6]~[#7]',q=>q.get_v3Kmolblock());
for(const [attr,expected] of [['HCOUNT=1','h{1-}'],['SUBST=2','D2'],['UNSAT=1','$('],['RBCNT=1','x1']]){
  const file=v.replace(/M  V30 1 C [^\n]+/,s=>s+' '+attr);
  const [sm]=queryRecords(rd,file);
  assert.ok(sm.includes(expected),sm);
}
const plain=test('[#6]-[#7]',q=>q.get_v3Kmolblock());
assert.equal(queryFileOnly({Name:'sample.mol',Text:plain}),false);
for(const title of ['HCOUNT=1 text','M  ALS example','QUERYTYPE=SMARTSQ','{test}','<CDXML>']){
  assert.equal(queryFileOnly({Name:'sample.mol',Text:plain.replace(/^[^\n]*/,()=>title)}),false,title);
}
for(const title of ['M  END','$RXN','{test}','<CDXML>']){
  const text=v.replace(/^[^\n]*/,()=>title);
  assert.equal(queryFileOnly({Name:'sample.mol',Text:text}),true,title);
  assert.deepEqual(queryRecords(rd,text),queryRecords(rd,v));
}

assert.equal(queryFileOnly({Name:'mix.sdf',Text:plain+'$$$$\n'+v+'$$$$\n'}),false);
for(const invalid of [v.replace('2 1 0','7 1 0'),v.replace('M  END',''),v.repeat(2),v.replace('M  V30 END CTAB','M  V30 LINKNODE 1 2\nM  V30 END CTAB'),out.replace('SMARTSQ','OTHER'),out.replace('QUERYOP==','QUERYOP=<>'),
  v.replace('BEGIN ATOM','BEGIN ATOM\nM  V30 1 Q 0 0 0 0'),v.replace('1 8 1 2','1 8 1 2 TOPO=2 TOPO=1'),
  v.replace('1 8 1 2','1 8 1 2 TOPO=9'),v.replace('1 8 1 2','1 8 1 2 STBOX=1'),
  v.replace('1 8 1 2','1 8 1 2 UNKNOWN=1'),'x'.repeat(2097153)]){
  assert.throws(()=>queryRecords(rd,invalid));
}
for(const s of ['C(','A'.repeat(129),'C\nCC','C|text','[#6]>>[#8]'])assert.throws(()=>writeQueries(rd,[s]),s);
assert.throws(()=>writeQueries(rd,Array(65).fill('C')));
console.log(queries.length,'query pairs matched and excluded, V2000/V3000 atom lists, topology, DAT SMARTSQ, hydrogen, degree, ring, unsaturation, SDF privacy and size limits passed.');
