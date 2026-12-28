import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRuntime} from './naming-major-acceptance/runtime.mjs';
import {Doc} from '../frontend/dist/js/model.js';
import {addMolToDoc,parseChemText,docToMolfile} from '../frontend/dist/js/io.js';
import {parseMolfile} from '../frontend/dist/js/molfile.js';
import {makeMol,makeSdf,exportScope} from '../frontend/dist/js/exporter.js';
import {nativeText,legacyDrawing} from '../frontend/dist/js/native-file.js';
import {officeData,officeWriteText} from '../frontend/dist/js/office-copy.js';
import {prepareExchangeCheck,chemicalLoss} from '../frontend/dist/js/exchange.js';
import {atomDataError} from '../frontend/dist/js/atom-data.js';
await createRuntime();
const load=name=>readFileSync(new URL('fixtures/atom-data/'+name+'.mol',import.meta.url),'utf8');
const data=load('phen2'),other=load('ethyl3');
const d=new Doc();
for(const s of [data,other])addMolToDoc(d,parseMolfile(s));
const expected=structuredClone(d.dataGroups);
assert.equal(expected.length,4);
assert.deepEqual(expected.map(g=>g.atoms.length),[2,1,1,1]);
const all=exportScope({doc:d},false);
for(const version of ['V2000','V3000','auto']){
  for(const [ext,write] of [['mol',makeMol],['sdf',makeSdf]]){
    const check=prepareExchangeCheck(d,all,ext,{molVersion:version,atomData:true});
    const mb=write(d,all,{version,atomData:true});
    const verified=check(mb);
    assert.equal(verified.rows.find(r=>r.key==='atomData').state,'same');
    assert.deepEqual(parseChemText(mb).mols.flatMap(m=>m.dataGroups.map(g=>g.name+g.value)).sort(),
      expected.map(g=>g.name+g.value).sort());
    const bare=write(d,all,{version});
    assert.doesNotMatch(bare,/ DAT |7\.15 ppm/);
    assert(chemicalLoss(check(bare),ext),'lost data when requested');
    assert(!chemicalLoss(prepareExchangeCheck(d,all,ext) (bare),ext),'omitted intentionally');
  }
}
assert.doesNotMatch(docToMolfile(d).molblock,/ DAT |7\.15 ppm/);
const frag=d.extract({atoms:[...d.atoms.keys()]});
assert(!frag.dataGroups);
assert.equal(officeWriteText(d),null);
const out=officeData(d,{...frag,dataGroups:expected},{records:true});
assert.doesNotMatch(out.doc+out.fragment,/7\.15 ppm|dataGroups/);
assert(!legacyDrawing(d.toJSON()).dataGroups);
const snap=nativeText(d,Doc.fromJSON);
assert(JSON.parse(snap).requires.includes('atomData'));
const restore=()=>Doc.fromJSON(JSON.parse(snap));
assert.deepEqual(restore().dataGroups,expected);
for(const change of [{atoms:[]},{atoms:['1']},{atoms:[1,1]},{atoms:[99999]},{value:'a\n$$$$'},{value:'\u0000'},
    {value:'\ud800'},{value:'字'.repeat(67)},{name:'ZCH'},{name:'MRV_SMA'},{name:' '},{extra:'unknown'}]){
  const raw=JSON.parse(snap);
  Object.assign(raw.drawing.dataGroups[0],change);
  assert.throws(()=>Doc.fromJSON(raw));
}
assert(!atomDataError('标注','字'.repeat(66)+'ab'));
assert(atomDataError('Site',' '.repeat(200)));
assert.throws(()=>makeMol(d,{atoms:new Set([expected[0].atoms[0]])},{atomData:true}));
const merged=restore(),[a,b]=expected[0].atoms;
merged.removeAtom(a);
assert.deepEqual(merged.dataGroups,expected.slice(1));
const target=restore();
target.insertFragment(d.toJSON());
assert.equal(target.dataGroups.length,8);
assert(!target.dataGroups.slice(4).some(g=>g.atoms.some(i=>d.atoms.has(i))));
const simple=new Doc();
const ia=simple.addAtom(2,3,{}).id,ib=simple.addAtom(10,3,{}).id;
simple.dataGroups=[{name:'Label',value:'X',atoms:[ia,ib]}];
assert(simple.mergeAtom(ia,ib).ok);
assert.deepEqual(simple.dataGroups[0].atoms,[ib]);
assert.throws(()=>parseChemText(data.replace('NMR Label','MRV_SMA  ')));
assert.throws(()=>parseChemText(other.replace('FIELDNAME=Ref','QUERYTYPE=SMARTSQ QUERYOP==')));
assert.throws(()=>parseChemText(data.replace('NMR Label                      T','NMR Label                      T                    IQ')));
assert.throws(()=>parseMolfile(data.replace('M  SDT   1','M  SDT  12')));
assert.deepEqual(parseMolfile(data.replace('M  SED   1','M  SCD   1')).lostSgroups,['DAT']);
assert.deepEqual(parseMolfile(data.replace('M  SED   1','M  SED   1 value\nM  SED   1')).lostSgroups,['DAT']);
for(const value of ['"A"','23.4 ppm','<NMR> & <H>','α-甲基','leading -','  4.5','α'.repeat(100)]){
  const tmp=restore();tmp.dataGroups[0].value=value;
  const back=parseChemText(makeMol(tmp,null,{atomData:true,version:'V3000'})).mols[0];
  assert.equal(back.dataGroups[0].value,value);
}
console.log('Atom data: native checks, MOL/SDF, four groups in two records, atom renumbering, privacy, size and query guards passed.');
