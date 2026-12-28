// Independently authored structures. An @ placeholder is one donor bond.
import assert from 'node:assert/strict';
import { createRuntime, permuteInput } from './naming-major-acceptance/runtime.mjs';
import { Doc } from '../frontend/dist/js/model.js';
import { addMolToDoc, smilesToMol } from '../frontend/dist/js/io.js';
import { makeSdf } from '../frontend/dist/js/exporter.js';
import { namingGroups, namingInputGroup, namingSnapshot } from '../frontend/dist/js/namer.js';
import { buildScene } from '../frontend/dist/js/render.js';
import { geometryMark, recordPtGeometry } from '../frontend/dist/js/pt-geometry.js';
import { callTool } from '../mcp/chemistry.mjs';

const rt=await createRuntime();
function build(m,...ls){
  let n=0;const parts=ls.map(l=>l.replaceAll('@',()=>'->'+(++n)));
  return '['+m+']'+'123456'.slice(0,n)+'.'+parts.join('.');
}
const ir=(...ls)=>build('Ir+3',...ls);
const p='[c-]@7ccccc7-c7ccccn@7', f='[c-]@7cc(F)cc(F)c7-c7ccccn@7', a='CC(=O@)C=C([O-]@)C',
  q='[c-]@7ccccc7-c7ccc8ccccc8n@7', pic='[O-]@C(=O)c7ccccn@7', bpy='n@7ccccc7-c7ccccn@7';
const ppy=ir(p,p,p), red=ir(q,q,q), blue=ir(f,f,pic);
const field='OPENDRAW_COORD_GEOMETRY';
const doc=(s,tag)=>{
  const d=new Doc(),mol=smilesToMol(s);
  if(tag)mol.props=[[field,tag]];
  addMolToDoc(d,mol);
  return d;
};
function read(d){
  const g=namingGroups(d,[...d.atoms.keys()]);assert.equal(g.length,1);
  const r=namingSnapshot(d,g[0]); if(!r.snapshot)return r;
  return namingInputGroup(Doc.fromJSON(r.snapshot),r.group);
}
let count=0;
function check(d,en,zh){
  const {input,reason}=read(d);assert.ok(input,reason);
  for(const g of [input,permuteInput(input,29),permuteInput(input,431)])for(const lang of ['en','zh']){
    const r=rt.nameStructure(g,lang);assert.ok(r.ok,r.reason);assert.equal(r.name,lang==='en'?en:zh);
  }
  count++;
}
const enz='tris[2-(pyridin-2-yl)phenyl-κ²C¹,N]iridium(III)', zhz='三[2-(吡啶-2-基)苯基-κ²C¹,N]合铱(III)';
check(doc(ppy),enz,zhz);
check(doc(red),enz.replace('pyridin','quinolin'),zhz.replace('吡啶','喹啉'));
check(doc(blue),'bis[3,5-difluoro-2-(pyridin-2-yl)phenyl-κ²C¹,N](pyridine-2-carboxylato-κ²N,O)iridium(III)',
  '二[3,5-二氟-2-(吡啶-2-基)苯基-κ²C¹,N]·(吡啶-2-羧酸根-κ²N,O)合铱(III)');
const withAc=doc(ir(p,p,a));
const before=JSON.stringify(withAc.toJSON());
check(withAc,'(pentane-2,4-dionato)bis[2-(pyridin-2-yl)phenyl-κ²C¹,N]iridium(III)',
  '二[2-(吡啶-2-基)苯基-κ²C¹,N]·乙酰丙酮根合铱(III)');
assert.equal(JSON.stringify(withAc.toJSON()),before);
assert.ok([...withAc.bonds.values()].some(b=>b.stereo==='either'));
assert.ok(rt.nameStructure(read(withAc).input,'en').meta.chelateResonance);
check(doc(build('Pt+2',p,a)),'(pentane-2,4-dionato)[2-(pyridin-2-yl)phenyl-κ²C¹,N]platinum(II)',
  '[2-(吡啶-2-基)苯基-κ²C¹,N]·乙酰丙酮根合铂(II)');
for(const [key,en,zh] of [['fac','fac','面'],['mer','mer','经'],['delta','Δ','Δ'],['lambda','Λ','Λ'],
  ['fac-delta','fac-Δ','面-Δ'],['fac-lambda','fac-Λ','面-Λ'],['mer-delta','mer-Δ','经-Δ'],['mer-lambda','mer-Λ','经-Λ']]){
  const d=doc(ppy,key),names={en:en+'-'+enz,zh:zh+'-'+zhz};
  assert.equal(geometryMark(key),en);
  assert.ok(buildScene(d).items.some(it=>it.s===en+'-'),key);
  for(const atom of d.atoms.values())atom.x=-atom.x;
  d.touch();
  check(Doc.fromJSON(JSON.parse(JSON.stringify(d.toJSON()))),names.en,names.zh);
  const inverse=await callTool('opendraw_structure_from_name',{name:names.zh});
  assert.equal(inverse.structuredContent?.mol,null,JSON.stringify(inverse.content).slice(0,200));
  const back=inverse.structuredContent.sdf;
  assert.ok(back.includes('>  <OPENDRAW_COORD_GEOMETRY>\n'+key+'\n'));
  assert.deepEqual((await callTool('opendraw_name_structure',{format:'sdf',structure:back})).structuredContent?.names,names);
  const sdf=makeSdf(d);
  assert.deepEqual((await callTool('opendraw_name_structure',{format:'sdf',structure:sdf})).structuredContent.names,names);
}
let refused=0;
function reject(d){
  const {input,reason}=read(d);
  if(input)for(const lang of ['en','zh']){
    const r=rt.nameStructure(input,lang);assert.equal(r.ok,false,r.name);assert.ok(!r.error,r.reason);
  }else assert.ok(reason);
  refused++;
}
for(const d of [doc(ir(p,p,p.replace('c-','c'))),doc(ir(p,p,p.replace('n@7','n7'))),
  doc(ir(p,p,p.replace('ccccn@7','cccn@c7'))),doc(ppy,'oct-cis'),doc(blue,'fac-delta'),
  doc(build('Ru+2',bpy,bpy,bpy),'fac'),doc(ppy,'fac+delta'),doc(ppy,'square-cis')])reject(d);
const rev=doc(ppy,'fac');
const arrow=[...rev.bonds.values()].find(b=>b.order===9);
[arrow.a,arrow.b]=[arrow.b,arrow.a];rev.touch();reject(rev);
assert.ok(!buildScene(rev).items.some(it=>it.s==='fac-'));
const mixed=doc(ppy,'fac');[...mixed.records.values()][0].props.push([field,'mer']);mixed.touch();reject(mixed);
assert.equal(recordPtGeometry({props:[[field,'fac-delta'],['OPENDRAW_PT_GEOMETRY','cis']]}),'invalid');
const crossed=doc(ppy);[...crossed.bonds.values()].find(b=>b.order===2).stereo='either';crossed.touch();reject(crossed);
console.log({named:count,refused,sdfAndNative:8});
