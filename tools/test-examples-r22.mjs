// Four public exercises. Rebuild the drawing with --write, then verify
// the drawing, the independent reference structures and the inverse path.
import {readFileSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {createRuntime} from './naming-major-acceptance/runtime.mjs';
import {Doc} from '../frontend/dist/js/model.js';
import {TEMPLATE_GROUPS} from '../frontend/dist/js/templates.js';
import {addMolToDoc,smilesToMol,docToMolfile} from '../frontend/dist/js/io.js';
import {nativeText,parseDrawingText} from '../frontend/dist/js/native-file.js';
import {namingGroups,namingInputGroup} from '../frontend/dist/js/namer.js';
import {bilingualName} from '../frontend/dist/js/naming-pair.js';
import {textRanges} from '../frontend/dist/js/name-ranges.js';
import {nameStale} from '../frontend/dist/js/identity.js';
import {readName} from '../frontend/dist/js/opsin.js';
import {callTool} from '../mcp/chemistry.mjs';

const {canonical}=await createRuntime();
const read=file=>readFileSync(new URL(file,import.meta.url),'utf8');
const refs=JSON.parse(read('rule22/showcase.json'));
const guide=read('../docs/naming-144-r22.md');
const dyes=TEMPLATE_GROUPS.find(g=>g.id==='dyes').items;
const dye=key=>structuredClone(dyes.find(t=>t.name.includes(key)));
function thioPdi(){
  const shape=dye('PDI');
  for(const a of shape.atoms)if(a.el==='O'&&a.x>0)a.el='S';
  const alkyl=(side,chain)=>{
    let start=shape.atoms.findIndex(a=>a.el==='N'&&Math.sign(a.x)===side);
    for(const [x,y] of chain){
      const next=shape.atoms.push({el:'C',x,y})-1;
      shape.bonds.push({a:start,b:next,order:1});
      start=next;
    }
  };
  alkyl(-1,[[-5,0]]);alkyl(1,[[5,0],[5.5,-.866]]);
  return shape;
}
const d=new Doc(),file='../examples/rule-22.chemdoc';
const shapes=[dye('罗丹明 B（两性离子）'),thioPdi(),dye('卟啉'),smilesToMol(refs[3].smiles)];
const order=shapes.map((shape,i)=>addMolToDoc(d,shape,{center:{x:i%2?100:-100,y:i<2?-65:65}}).atoms);
const raw=nativeText(d,Doc.fromJSON);
if(process.argv.includes('--write'))writeFileSync(new URL(file,import.meta.url),raw+'\n');
const saved=read(file).trim();
assert.deepEqual(JSON.parse(saved),JSON.parse(raw));
const doc=Doc.fromJSON(parseDrawingText(saved));
assert.equal(namingGroups(doc,doc.atoms.keys()).length,4);
for(const [i,{id,zh,en,smiles}] of refs.entries()){
  assert.ok(guide.includes('| '+zh+' | '+en+' |'),id+' in the bilingual documentation');
  const atoms=order[i],target=canonical(smiles);
  assert.equal(canonical(docToMolfile(doc,atoms).molblock),target,id+' drawing');
  const group=namingGroups(doc,atoms)[0];
  const {names}=bilingualName(namingInputGroup(doc,group),false);
  assert.deepEqual(names,{zh,en},id);
  for(const name of [zh,en]){
    const answer=await readName(name,async file=>readFileSync(new URL('../frontend/dist/lib/opsin/'+file,import.meta.url)));
    assert.ok(answer.smiles&&!answer.ambiguous,id+' '+name);
    assert.equal(canonical(answer.smiles),target,name);
  }
  const mcp=await callTool('opendraw_name_structure',{format:'smiles',structure:smiles});
  assert.deepEqual(mcp.structuredContent.names,{zh,en},id+' via MCP');
}
console.log('Four drawings, bilingual results, eight inverse structures and MCP verified.');

const links=Doc.fromJSON(parseDrawingText(read('../examples/name-links.chemdoc')));
const packet=bilingualName(namingInputGroup(links,namingGroups(links,links.atoms.keys())[0]),false,true);
assert.equal(links.atoms.size,31);
assert.equal(links.texts.size,2);
assert.equal(packet.names.zh,'2,7-二溴-9,9-二辛基-9H-芴');
assert.equal(packet.names.en,'2,7-dibromo-9,9-dioctyl-9H-fluorene');
for(const t of links.texts.values()){
  assert.equal(t.text,packet.names[t.gen.lang]);
  assert.equal(nameStale(links,t),null);
  const parts=textRanges(t.text,packet.assignments[t.gen.lang],t.gen.lang);
  const counts=Object.fromEntries(parts.map(part=>[part.label,part.ids.length]));
  const zh=t.gen.lang==='zh';
  assert.equal(counts['2,7-'],2);
  assert.equal(counts[zh?'二溴':'dibromo'],2);
  assert.equal(counts['9,9-'],1);
  assert.equal(counts[zh?'二辛基':'dioctyl'],16);
  assert.equal(counts[zh?'芴':'fluorene'],13);
}
console.log('Saved fluorene: both captions, parent, locants and branches verified.');

import {layoutText} from '../frontend/dist/js/caption-layout.js';
// Two optoelectronic compounds from 10.1021/jacs.4c06997, SI p. 7–8.
// Captured with offline name entry, captions and native Save. Changes to
// the generated output must not alter these stored reference names.
const pair=Doc.fromJSON(parseDrawingText(read('../examples/nbn-series.chemdoc')));
const pairGroups=namingGroups(pair,pair.atoms.keys());
assert.deepEqual([pair.atoms.size,pair.texts.size,pairGroups.length],[70,4,2]);
const positions=[];
for(const group of pairGroups){
  const info=namingInputGroup(pair,group);
  const {names,assignments}=bilingualName(info,false,true);
  const central=info.input.atoms.filter(a=>a.el==='B').map(a=>a.origin.docId)
    .find(id=>pair.neighbors(id).some(n=>n.atom.el==='N'));
  const b=pair.atoms.get(central);
  const c=pair.neighbors(central).find(n=>n.atom.el==='C').atom;
  positions.push([b.y,c.y]);
  assert.ok(c.y>b.y&&Math.abs(b.x-c.x)<.003);
  for(const lang of ['zh','en']){
    const t=[...pair.texts.values()].find(t=>t.gen.lang===lang&&t.gen.atoms.includes(central));
    assert.equal(t.text,names[lang]);
    assert.equal(nameStale(pair,t),null);
    const ranges=textRanges(t.text,assignments[lang],lang);
    assert.equal(ranges.find(r=>r.kind==='parent').ids.length,21);
    assert.equal(ranges.find(r=>r.label==='8H,9H').ids.length,2);
    const count=info.input.atoms.length===27?2:18;
    assert.equal(ranges.find(r=>/二氯|四甲基|dichloro|tetramethyl/.test(r.label)).ids.length,count);
    const lines=layoutText(pair,t).lines.map(row=>row.runs.map(r=>r.s).join(''));
    assert.equal(lines.length,2);
    assert.ok(lines[1].startsWith('8H,9H-'));
    assert.equal(lines.join(''),names[lang]);
  }
}
assert.ok(positions[0].every((v,i)=>Math.abs(v-positions[1][i])<.003));
console.log('N–B–N pair: core alignment, four live captions, locants, groups and line breaks.');
