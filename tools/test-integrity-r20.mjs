// node tools/test-integrity-r20.mjs
// Synthetic structures only. Every import path must preserve the connection
// table, reject ambiguous records, or retain an unrecognized label verbatim.
import assert from 'node:assert/strict';
import { createRuntime } from './naming-major-acceptance/runtime.mjs';
import { callTool } from '../mcp/chemistry.mjs';
import { ANALYZE, BATCH, NAME, CREATE } from '../mcp/tools.mjs';
import { Doc, fieldKey, fieldValue, MAX_KEY, MAX_VALUE, MAX_ATOM_LABEL, MAX_RECORD_NAME } from '../frontend/dist/js/model.js';
import { makeSdf } from '../frontend/dist/js/exporter.js';
import { parseLabel } from '../frontend/dist/js/abbrev.js';
import { makeSrc, nameSrc, nameStale, recordStale, backfillSmiles } from '../frontend/dist/js/identity.js';
import { smilesToMol, applyLabel, addMolToDoc, parseChemText, docToMolfile, identifiers, cipLabels } from '../frontend/dist/js/io.js';
import { namingGroups, namingInputGroup } from '../frontend/dist/js/namer.js';
import { nameStructure } from '../frontend/dist/js/naming.js';

await createRuntime();
function documentOf(s) {
  const doc = new Doc();
  addMolToDoc(doc,smilesToMol(s));
  return doc;
}
function block(s,version='V2000') {
  return docToMolfile(documentOf(s),null,{version}).molblock.trimEnd();
}
const smiles=structure=>({format:'smiles',structure});
let calls=0;
async function request(tool,args,ok=true) {
  const r=await callTool(tool,args);
  calls++;
  assert.equal(!r.isError,ok,JSON.stringify(r.structuredContent).slice(0,190));
  return r.structuredContent;
}
for (const s of ['[CH260]','C[CH3+256]','[CH259][CH2]O','[Fe+258].[Cl-].[Cl-]',
  '[13CH260]','[NH3-260]','C[C@@H257](O)Cl','C[C@TH1H257](F)Cl','[99999CH4]']) {
  assert.throws(()=>smilesToMol(s), /氢数|电荷|质量数/,s);
  for (const tool of [NAME,ANALYZE,CREATE]) await request(tool,smiles(s),false);
}
for (const s of ['[NH4+]','[13CH4]','[Hg+2]','C[C@TH1H](F)Cl','[H]O[H]'])
  assert.ok(smilesToMol(s).atoms.length,s);
for (const label of ['Fe9+','CH260','H42N','S-12','NH3+256','H2N+259','H2SO4-20']) {
  assert.equal(parseLabel(label).kind,'generic',label);
  const d=new Doc(), a=d.addAtom(0,0);
  applyLabel(d,a,label);
  const copy=Doc.fromJSON(d.toJSON()).atoms.get(a.id);
  assert.deepEqual([copy.label,copy.hc,copy.charge],[label,null,0]);
}
for (const label of ['NH4+','H2N','H3C','Fe3+','NH3+2','13CH3']) assert.equal(parseLabel(label).kind,'element');
const base={format:'StructureStudio',version:1};
for (const field of [{hc:13},{hc:-1},{charge:9},{charge:-9},{charge:1.3},{rad:3},{iso:-1}])
  assert.throws(()=>Doc.fromJSON({...base,atoms:[{id:1,x:0,y:0,el:'C',...field}]}),/原子/);
for (const n of [Number.MAX_SAFE_INTEGER, Number.MAX_SAFE_INTEGER-2]) {
  const d=Doc.fromJSON({...base,nextId:n,atoms:[{id:1,x:0,y:0,el:'C'}],
    records:[{id:n,name:'A'}],checks:[{id:n,items:[{kind:'3d'}]}]});
  const ids=['C','Cl','F','O'].map((el,i)=>d.addAtom(i+1,0,{el}).id);
  d.addBond(ids[0],ids[1]); d.addText(1,1,'a'); d.addArrow(2,3,4,5);
  const all=[...d.atoms.keys(),...d.bonds.keys(),...d.texts.keys(),...d.arrows.keys()];
  assert.ok(all.every(Number.isSafeInteger));
  assert.equal(new Set(all).size,8);
  for(let i=0;i<4;i++) {
    assert.ok(Number.isSafeInteger(d.addRecord('B').id));
    assert.ok(Number.isSafeInteger(d.addCheck('',[{kind:'3d'}]).id));
  }
  const recs=[...d.records.keys()], checks=[...d.checks.keys()];
  [...d.atoms.values()].forEach((atom,i)=>{atom.rec=recs[i];atom.chk=checks[i];});
  const restored=Doc.fromJSON(d.toJSON());
  assert.equal(restored.atoms.size,5); assert.equal(restored.checks.size,5); assert.equal(restored.records.size,5);
  assert.deepEqual(ids.map(i=>restored.atoms.get(i).el),['C','Cl','F','O']);
}

// Editing a generated name during the delay before RDKit metadata is
// filled should cancel that binding, without interrupting the queue.
{
  const d=documentOf('CCO'), atoms=[...d.atoms.keys()];
  function source() {
    const src=nameSrc(d,atoms);
    delete src.smi; delete src.rd;
    return src;
  }
  const create=()=>d.addText(0,0,'乙醇',{gen:{lang:'zh',atoms,ver:19,src:source()}});
  const edited=create(), rebound=create(), deleted=create(), kept=create();
  backfillSmiles(d);
  edited.text='手工编号'; delete edited.gen;
  rebound.gen.src=source();
  d.texts.delete(deleted.id);
  d.touch();
  const deadline=performance.now()+3000;
  while (!kept.gen.src.smi && performance.now()<deadline) await new Promise(resolve=>setTimeout(resolve,25));
  assert.equal(kept.gen.src.smi,'CCO');
  assert.equal(edited.text,'手工编号');
  assert.equal(edited.gen,undefined);
  assert.equal(rebound.gen.src.smi,undefined);
  assert.equal(deleted.gen.src.smi,undefined);
}

// A name stored by another RDKit stays valid when the same molecule was
// redrawn, and is out of date for another molecule.
{
  const alanine='C[C@H](N)C(=O)O', d=documentOf(alanine), atoms=[...d.atoms.keys()];
  const t=d.addText(0,0,'L-丙氨酸',{gen:{lang:'zh',atoms,ver:21,eng:'OpenDraw',src:nameSrc(d,atoms)}});
  const rec=d.addRecord('L-丙氨酸',[['CAS','56-41-7']]);
  atoms.forEach(id=>{d.atoms.get(id).rec=rec.id;});
  rec.src=makeSrc(d,atoms,{nameAuto:true,fields:['CAS'],props:rec.props,recId:rec.id});
  const wedge=[...d.bonds.values()].find(b=>b.stereo), from=wedge.a;
  const other=[...d.bonds.values()].find(b=>b!==wedge&&b.order===1&&(b.a===from||b.b===from));
  if(other.b===from) [other.a,other.b]=[other.b,other.a];
  wedge.stereo='';
  for(const stereo of ['wedge','hashw']) { other.stereo=stereo; d.touch(); if(identifiers(d).smiles===alanine) break; }
  assert.equal(identifiers(d).smiles,alanine);
  for(const src of [t.gen.src,rec.src]) { src.smi='OC(=O)[C@@H](N)C'; src.rd='id2/2023.09.2'; }
  d.touch();
  assert.equal(nameStale(d,t),null);
  assert.equal(recordStale(d,rec),false);
  for(const src of [t.gen.src,rec.src]) src.smi='OC(=O)[C@H](N)C';
  d.touch();
  assert.equal(nameStale(d,t),'changed');
  assert.equal(recordStale(d,rec),true);
}

// A wedge drawn at an amide nitrogen or an ester oxygen gives no axis and leaves
// the name alone; between two rings it is one, which names cannot express yet.
{
  const wedged=(smiles,from,to)=>{
    const d=documentOf(smiles), ids=[...d.atoms.keys()], b=d.bondBetween(ids[from],ids[to]);
    Object.assign(b,{a:ids[from],b:ids[to],stereo:'wedge'}); d.touch(); return d;
  };
  const english=d=>{const {input,reason}=namingInputGroup(d,namingGroups(d,d.atoms.keys())[0]);return input?nameStructure(input,'en').name:reason;};
  for(const [smiles,from,to,name] of [['CC(=O)NC(C)c1ccccc1',3,4,'N-(1-phenylethyl)acetamide'],['CC(=O)Oc1ccccc1C(=O)O',3,4,'2-(acetyloxy)benzoic acid']]) {
    const d=wedged(smiles,from,to);
    assert.deepEqual([...cipLabels(d).bonds.values()],[]); assert.equal(english(d),name);
  }
  const aryl='Cc1ccccc1-n1c(C)cc2ccccc12', axis=wedged(aryl,7,8), other=wedged(aryl,7,16);
  const pair=[axis,other].map(d=>[...cipLabels(d).bonds.values()].join());
  assert.deepEqual(pair.sort(),['M','P']);
  assert.match(english(axis),/轴手性/);
}

// V2000 A is a display alias on a real atom. Never turn ethanol into
// propane, or change the charge/isotope by interpreting the alias.
const aliasBlock=(s,label)=>block(s).replace('M  END',()=>'A    3\n'+label+'\nM  END');
for (const s of ['CCO','CC[18OH]','CC[O-]']) {
  for (const label of ['Me','Et','H','O-']) {
    const arg={format:'mol',structure:aliasBlock(s,label)};
    const expected=identifiers(documentOf(s)).smiles;
    const a=await request(ANALYZE,arg), c=await request(CREATE,arg);
    assert.equal(a.smiles,expected);
    assert.equal(identifiers(Doc.fromJSON(c.document)).smiles,expected);
    for(const result of [a,c]) assert.ok(result.warnings.some(w=>w.includes('显示别名')));
    if (s==='CCO') {
      const name=await request(NAME,arg);
      assert.equal(name.names.zh,'乙醇');
      assert.ok(name.warnings.some(w=>w.includes('显示别名')));
    }
  }
}
assert.throws(()=>parseChemText(aliasBlock('CCO','Me\nA    3\nEt')),/多个别名/);
const tooLong='R'.repeat(MAX_ATOM_LABEL+1);
const overDoc=new Doc(), overAtom=overDoc.addAtom(0,0);
assert.throws(()=>applyLabel(overDoc,overAtom,tooLong),/200/);
assert.throws(()=>Doc.fromJSON({...base,atoms:[{id:1,x:0,y:0,el:'C',label:tooLong}]}),/200/);
for (const [read,limit] of [[fieldKey,MAX_KEY],[fieldValue,MAX_VALUE]]) {
  const txt='x'.repeat(limit-1);
  assert.equal(read(txt+'🧪'),txt);
  assert.equal(read(txt.slice(1)+'🧪'),txt.slice(1)+'🧪');
}
for (const version of ['V2000','V3000']) {
  // (3-Py and 1-Naphthyl are defined groups since the larger abbreviation list:
  // they are written out as atoms, see below)
  for(const label of ['3-Qx','1-Pyrenoyl','13CH260','*','R#','A','R'.repeat(198)+'🧪']) {
    const d=new Doc(), at=d.addAtom(0,0);
    applyLabel(d,at,label);
    d.addBond(at.id,d.addAtom(12,0).id);
    const structure=makeSdf(d,null,{version});
    const raw=parseChemText(structure).mols[0];
    assert.equal(raw.atoms[0].label,label);
    const copy=Doc.fromJSON((await request(CREATE,{format:'sdf',structure})).document);
    assert.equal([...copy.atoms.values()][0].label,label);
    assert.equal(copy.bonds.size,1);
  }
  for (const [label,expected] of [['3-Py','c1cccnc1C'],['1-Naphthyl','Cc1cccc2ccccc12']]) {
    const d=new Doc(), at=d.addAtom(0,0);
    applyLabel(d,at,label);
    d.addBond(at.id,d.addAtom(12,0).id);
    const raw=parseChemText(makeSdf(d,null,{version})).mols[0];
    assert.ok(raw.atoms.every(a=>!a.label),label);
    assert.equal(raw.atoms.length,expected.replace(/[^A-Za-z]/g,'').length);
  }
  const raw=block('CCO',version);
  const huge=version==='V2000' ? aliasBlock('CCO',tooLong)
    : raw.replace('M  V30 3 O ','M  V30 3 '+tooLong+' ');
  assert.throws(()=>parseChemText(huge),/200/);
  await request(CREATE,{format:'mol',structure:huge},false);
  const props=[['ID','A'],['ID','B'],['NOTE','$RGP\n$RXN\n$MDL']];
  for (const title of ['$MDL','$RXN','$RGP','$$$$','A'.repeat(MAX_RECORD_NAME)]) {
    const d=new Doc();
    const item=addMolToDoc(d,{...smilesToMol('CCO'),name:title,props});
    assert.ok(!item.truncated);
    const sdf=makeSdf(d,null,{version});
    for (const structure of new Set([sdf,...(title==='$$$$'?[]:[sdf.trimStart()])])) {
      const parsed=parseChemText(structure).mols[0];
      assert.equal(parsed.name,title);
      assert.deepEqual(parsed.props,props);
      const doc=Doc.fromJSON((await request(CREATE,{format:'sdf',structure})).document);
      const rec=[...doc.records.values()][0];
      assert.equal(rec.name,title);
      assert.deepEqual(rec.props,props);
    }
  }
  for(const [name,stored,cut] of [['A\tB','A B',false],['A'.repeat(501),'A'.repeat(500),true],
      ['A'.repeat(499)+'🧪','A'.repeat(499),true]]) {
    const structure=name+raw.slice(raw.indexOf('\n'));
    const d=new Doc(), item=addMolToDoc(d,parseChemText(structure).mols[0]);
    assert.equal(!!item.nameTruncated,cut);
    assert.equal(!!item.nameAdjusted,!cut);
    assert.equal(!!item.truncated,cut);
    assert.equal(d.records.get(item.record).name,stored);
    await request(CREATE,{format:'mol',structure},false);
  }
  for (const marker of ['$RXN','$MDL','$RGP']) {
    const container=marker+'\n\n$MOL\n'+raw;
    assert.throws(()=>parseChemText(container),/查询文件|反应文件/);
    const mixed=parseChemText(raw+'\n$$$$\n'+container+'\n$$$$\n');
    assert.equal(mixed.mols.length,1);
    assert.equal(mixed.skipped[0].n,2);
  }
  assert.throws(()=>parseChemText(raw+'\n$RGP\n  1'),/查询文件/);
}

function grouped(s,version,label) {
  const raw=block(s,version);
  if (version==='V2000') return raw.replace('M  END','M  STY  1   1 SUP\nM  SAL   1  2   2   3\nM  SBL   1  1   1\nM  SMT   1 '+label+'\nM  END');
  return raw.replace('COUNTS 3 2 0','COUNTS 3 2 1').replace('M  V30 END CTAB',
    'M  V30 BEGIN SGROUP\nM  V30 1 SUP 0 ATOMS=(2 2 3) XBONDS=(1 1) LABEL='+label+'\nM  V30 END SGROUP\nM  V30 END CTAB');
}
// Literal R and R# display as "R", just like a wildcard. Only a V3000 '*'
// written with a one-atom SUP is our escape for a clashing alias.
for (const [symbol,expected] of [['*','Me'],['R#','R'],['R','R']]) {
  const single=block('CC','V3000').replace('COUNTS 2 1 0','COUNTS 2 1 1')
    .replace('M  V30 2 C ','M  V30 2 '+symbol+' ').replace('M  V30 END CTAB',
      'M  V30 BEGIN SGROUP\nM  V30 1 SUP 0 ATOMS=(1 2) LABEL=Me\nM  V30 END SGROUP\nM  V30 END CTAB');
  const parsed=parseChemText(single).mols[0];
  assert.equal(parsed.atoms[1].label,expected);
  if (symbol !== '*') {
    assert.equal(parsed.expandedSup,1);
    await request(NAME,{format:'mol',structure:single},false);
  }
}
for (const v of ['V2000','V3000']) {
  for (const [s,label,collapsed] of [['CCO','OMe',false],['CCO','Et',false],['CCO','Me',false],
    ['CCO','Unknown',false],['COC','OMe',true],['CCC','Et',true],['CC=C','Et',false],
    ['C[13CH2]C','Et',false],['CC[O-]','OMe',false]]) {
    const structure=grouped(s,v,label);
    const m=parseChemText(structure).mols[0], d=new Doc();
    addMolToDoc(d,m);
    const expected=identifiers(documentOf(s)).smiles;
    assert.equal(d.atoms.size,collapsed?2:3,[s,v,label].join(' '));
    assert.equal(identifiers(d).smiles,expected);
    const arg={format:'mol',structure};
    const a=await request(ANALYZE,arg);
    assert.equal(a.smiles,expected);
    assert.equal(a.warnings.some(w=>w.includes('原始结构')),!collapsed);
    const doc=Doc.fromJSON((await request(CREATE,arg)).document);
    assert.equal(identifiers(doc).smiles,expected);
    if (s==='CCO') assert.equal((await request(NAME,arg)).names.zh,'乙醇');
  }
  const a=block('CCO',v), b=block('c1ccccc1',v);
  const bad=a+'\n'+b+'\n> <ID>\nB-benzene\n\n';
  assert.throws(()=>parseChemText(bad+'$$$$\n'),/多个连接表/);
  const batch=parseChemText(bad+'$$$$\n'+a+'\n> <ID>\nA\n\n$$$$\n');
  assert.equal(batch.mols.length,1); assert.equal(batch.skipped[0].n,1);
  assert.deepEqual(batch.mols[0].props,[['ID','A']]);
  const field='First\n  1  0  0  0  0  0            999 V2000\nM  END\nLast';
  assert.deepEqual(parseChemText(a+'\n> <TEXT>\n'+field+'\n\n$$$$\n').mols[0].props,[['TEXT',field]]);
}
const valid = [['CN.Cl','甲胺盐酸盐(1/1)'],['NCCN.Cl.Cl','乙-1,2-二胺盐酸盐(1/2)'],
  ['NC(=N)N.Cl','胍盐酸盐(1/1)'],['n1ccccc1.Cl','吡啶盐酸盐(1/1)'],['Nc1ccccc1.Cl','苯胺盐酸盐(1/1)']];
for (const [s,expected] of valid) assert.equal((await request(NAME,smiles(s))).names.zh,expected);
for (const s of ['C.Cl','c1ccccc1.Cl','CC(=O)O.Cl','CCN.Cl.Cl.Cl.Cl','C[Ge](C)(C)C.Cl',
  'CC(=O)N.Cl','c1cc[nH]c1.Cl','CN(C)C=O.Cl','NC(=N)N.Cl.Cl','CC(=N)N.Cl.Cl','CC#N.Cl'])
  await request(NAME,smiles(s),false);
for (const [s,lang,text,expected] of [
  ['C.Cl','zh','甲烷盐酸盐(1/1)','rules'],['C.Cl','en','methane hydrochloride','rules'],
  ['C.Cl','zh','自定义盐酸盐(1/1)',null],['CN.Cl','zh',valid[0][1],null],
]) {
  const d=documentOf(s), atoms=[...d.atoms.keys()];
  const t=d.addText(0,0,text,{gen:{lang,atoms,ver:19,eng:'OpenDraw 1.0.42',src:nameSrc(d,atoms)}});
  assert.equal(nameStale(d,t),expected,text);
  assert.equal(t.text,text);
}
for (const records of [[],Array(17).fill(smiles('CCO')),[null],[{...smiles('C'),path:'file.sdf'}],
  [smiles('C'),{...smiles('CN'),mode:'wrong'}],Array(2).fill({format:'mol',structure:'x'.repeat(65537)})])
  await request(BATCH,{records},false);
const records=Array.from({length:16},(_,i)=>smiles(['CCO','[CH260]','CN.Cl','C.Cl'][i%4]));
const batch=await request(BATCH,{records});
assert.deepEqual([batch.total,batch.succeeded,batch.failed],[16,8,8]);
assert.deepEqual(batch.rows.map(r=>[r.index,r.ok]),records.map((_,i)=>[i+1,i%2===0]));
console.log('Integrity, migration, V2000/V3000, SDF and '+calls+' MCP calls passed');
