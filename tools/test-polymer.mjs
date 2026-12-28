import assert from 'node:assert/strict';
import {createRuntime} from './naming-major-acceptance/runtime.mjs';
import {Doc} from '../frontend/dist/js/model.js';
import {addMolToDoc,smilesToMol,docToMolfile,identifiers,completeGraph} from '../frontend/dist/js/io.js';
import {makeSdf,makeSvg} from '../frontend/dist/js/exporter.js';
import {inspectUnits} from '../frontend/dist/js/repeat-units.js';
import {defineUnit,expandRepeat,unitComposition} from '../frontend/dist/js/polymer.js';
import {parseMolfile} from '../frontend/dist/js/molfile.js';
import {chemicalIndex} from '../frontend/dist/js/series-compare.js';
import {summarize} from '../frontend/dist/js/chem.js';
import {namingSnapshot,namingGroups,namingInput} from '../frontend/dist/js/namer.js';
import {buildScene} from '../frontend/dist/js/render.js';
await createRuntime();
import {nativeText,parseDrawingText,legacyDrawing,checkedText} from '../frontend/dist/js/native-file.js';
import {officeData} from '../frontend/dist/js/office-copy.js';
const load=m=>{const d=new Doc();addMolToDoc(d,m);return d;};
const from=s=>load(smilesToMol(s));
// Legacy file and Office copies replace each SRU with a new visible bracket.
// A sparse id at the numeric ceiling must neither break conversion nor collide
// with the next shape or a low numbered atom or bond after wrapping.
for(const high of [44,Number.MAX_SAFE_INTEGER-1,Number.MAX_SAFE_INTEGER]){
  const src=from('CCCC'),fragment=new Doc();
  src.repeatUnits=[defineUnit(src,[...src.atoms.keys()].slice(1,-1),'n','HT')];
  const part=src.extract({atoms:[...src.atoms.keys()]});
  for(const dx of [0,100])fragment.insertFragment(part,dx,0);
  const data=fragment.toJSON();
  data.graphics=[{id:high,kind:'ellipse',x:0,y:20,w:4,h:6}];
  data.nextId=35; // earlier ids may have been deleted before the last save
  const d=Doc.fromJSON(data),original=nativeText(d,Doc.fromJSON);
  if(high===Number.MAX_SAFE_INTEGER)assert.equal(d.nextId,35);
  const legacy=legacyDrawing(d.toJSON());
  const ids=['atoms','bonds','graphics'].flatMap(k=>legacy[k].map(a=>a.id));
  assert.equal(new Set(ids).size,ids.length);
  assert(!ids.includes(legacy.nextId)&&[legacy.nextId,...ids].every(n=>Number.isSafeInteger(n)&&n>0));
  assert.equal(Doc.fromJSON(legacy).nextId,legacy.nextId);
  if(high===Number.MAX_SAFE_INTEGER)assert.equal(legacy.nextId,37);
  const all=d.extract({atoms:[...d.atoms.keys()],graphics:[high]});
  for(const text of [checkedText(legacy,Doc.fromJSON),officeData(d,all,{legacy:true}).doc]){
    const opened=Doc.fromJSON(parseDrawingText(text));
    assert.equal(opened.graphics.get(high).kind,'ellipse');
    assert.equal([...opened.graphics.values()].filter(g=>g.kind==='bracket'&&g.sub==='n').length,2);
    assert.equal(opened.repeatUnits.length,0);
  }
  assert.equal(nativeText(d,Doc.fromJSON),original);
}
let checked=0;
for(const s of ['CCCOC','CC(F)CC','CC(Cl)CC','CCCC','COCCOCC','CC','OCCO','CC(C)CC','CCCCCCCCCCCCCCCCCCCC','C[13CH2]COC']){
  if(s==='CC')continue;
  const d=from(s),ids=[...d.atoms.keys()],group=ids.slice(1,-1);
  for(const c of ['HT','HH','EU']){
    d.repeatUnits=[];
    const u=defineUnit(d,group,'n',c);
    d.repeatUnits=[u];d.touch();
    assert.equal(buildScene(d).repeatGeom.length,1);
    assert.equal(completeGraph(docToMolfile(d).graph),false);
    assert.equal(chemicalIndex(d,{atoms:ids}),null);
    assert.ok(!identifiers(d).smiles);
    assert.ok(Number.isNaN(summarize(d).masses.mw));
    assert.match(namingInput(d,ids).reason,/重复单元/);
    assert.match(namingSnapshot(d,namingGroups(d,ids)[0]).reason,/重复单元/);
    assert.match(makeSvg(d),/>n</);
    assert.deepEqual(Doc.fromJSON(d.toJSON()).repeatUnits,d.repeatUnits);
    const part=d.extract({atoms:ids}),fresh=new Doc();
    const envelope=parseDrawingText(nativeText(d,Doc.fromJSON));
    assert.ok(envelope.requires.includes('polymers'));
    assert.deepEqual(Doc.fromJSON(envelope).repeatUnits,d.repeatUnits);
    const legacy=Doc.fromJSON(legacyDrawing(d.toJSON()));
    assert.equal(legacy.graphics.size,1);assert.equal(legacy.repeatUnits.length,0);
    assert.match(makeSvg(legacy),/>n</);
    const office=officeData(d,part,{records:false,table:false});
    assert.deepEqual(Doc.fromJSON(parseDrawingText(office.doc)).repeatUnits,d.repeatUnits);
    assert.equal(Doc.fromJSON(parseDrawingText(officeData(d,part,{legacy:true}).doc)).graphics.size,1);
    fresh.insertFragment(part);fresh.insertFragment(part,100,0);
    assert.equal(fresh.repeatUnits.length,2);
    assert.ok(inspectUnits(fresh).every(n=>n.valid));
    assert.throws(()=>d.extract({atoms:group}),/连接原子/);
    assert.throws(()=>docToMolfile(d,group),/重复单元/);
    for(const format of ['V2000','V3000','SDF']){
      const data=format==='SDF'?makeSdf(d).split('$$$$')[0]:docToMolfile(d,null,{version:format}).molblock;
      assert.match(data,/ SRU/);
      const m=parseMolfile(data);
      assert.ok(!m.lostSgroups);assert.equal(m.repeatUnits.length,1);
      assert.equal(m.repeatUnits[0].connect,c);
      const copy=load(m);
      assert.deepEqual(unitComposition(copy,copy.repeatUnits[0].atoms),unitComposition(d,group));
      checked++;
    }
    if(c!=='HT'){assert.throws(()=>expandRepeat(d,u,2,u),/首尾/);continue;}
    for(const n of [1,2,5]){
      const copy=expandRepeat(d,u,n,u);
      assert.equal(copy.atoms.size,2+n*group.length);
      assert.equal(copy.repeatUnits.length,0);
      assert.equal(copy.fragments().length,1);
      const delta=summarize(copy).masses.mw-unitComposition(d,ids).mass;
      assert.ok(Math.abs(delta-(n-1)*unitComposition(d,group).mass)<1e-7);
    }
  }
}
{
  const d=from('CCCOC'),ids=[...d.atoms.keys()];
  const u=defineUnit(d,ids.slice(1,-1),'x','HT');d.repeatUnits=[u];
  const c=expandRepeat(d,u,3,u);assert.equal(identifiers(c).smiles,'CCCOCCOCCOC');
  assert.equal(unitComposition(d,u.atoms).formula,'C₂H₄O');
  assert.throws(()=>defineUnit(d,[1,3],'x','HT'));
  assert.throws(()=>defineUnit(d,u.atoms,'x\n','HT',u));
  assert.throws(()=>defineUnit(d,u.atoms,'x','HT'));
  assert.throws(()=>Doc.fromJSON({...d.toJSON(),repeatUnits:[u,u]}));
  for(const n of [-1,0,1.5,129])assert.throws(()=>expandRepeat(d,u,n,u));
  const {molblock}=docToMolfile(d);
  const lost=parseMolfile(molblock.replace(/^M  SBL.*$/m,''));
  assert.ok(lost.lostSgroups.includes('SRU'));
  assert.equal(lost.repeatUnits,undefined);
  d.removeAtom(ids[0]);
  assert.ok(!inspectUnits(d)[0].valid);assert.throws(()=>docToMolfile(d));
}
{
  // Inner units were drawn first. File order must still identify the
  // enclosing parent before either descendant.
  const d=from('CCCCCCCCCC'),ids=[...d.atoms.keys()];
  for(const [i,label] of [[3,'m'],[1,'n'],[2,'p']])d.repeatUnits.push(defineUnit(d,ids.slice(i,-i),label,'HT'));
  assert.deepEqual(inspectUnits(d).map(x=>x.parent?.unit.label),['p',undefined,'n']);
  assert.equal(unitComposition(d,ids.slice(1,-1)),null);
  assert.ok(unitComposition(d,ids.slice(3,-3)).mass>0);
  assert.throws(()=>defineUnit(d,ids.slice(1,5),'q','HT'));
  assert.throws(()=>expandRepeat(d,d.repeatUnits[0],2,d.repeatUnits[0]));
  for(const version of ['V2000','V3000']){
    const {molblock}=docToMolfile(d,null,{version});
    const mol=parseMolfile(molblock);
    assert.deepEqual(inspectUnits(mol).map(n=>[n.unit.label,n.members.size,n.parent?.unit.label]),[['n',8,undefined],['p',6,'n'],['m',4,'p']]);
    const broken=molblock.replace(/^M  SPL.*$/gm,'').replace(/ PARENT=\d/g,'');
    const incoherent=parseMolfile(broken);
    assert.equal(incoherent.repeatUnits,undefined);
    assert.ok(incoherent.lostSgroups.includes('SRU'));
  }
  const e=Doc.fromJSON(parseDrawingText(nativeText(d,Doc.fromJSON)));
  assert.equal(inspectUnits(e).filter(x=>x.valid).length,3);
  for(const i of [ids[2],ids[7]])e.removeAtom(i);
  assert.equal(e.repeatUnits.length,2);Doc.fromJSON(e.toJSON());
}
console.log({polymerRoundtrips:checked,scope:'native, MOL2000/3000, SDF, expansion, SVG, identifiers, warnings'});
