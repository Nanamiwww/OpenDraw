// Offline cross-reader check. Pass the packaged OpenDraw-3D directory.
// Input files remain untouched. Neither test profiles nor personal files are read.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolve, join} from 'node:path';
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {createRuntime,permuteInput} from './naming-major-acceptance/runtime.mjs';
import {Doc} from '../frontend/dist/js/model.js';
import {nativeText,parseDrawingText} from '../frontend/dist/js/native-file.js';
import {addMolToDoc,checkSdfFields,parseChemText} from '../frontend/dist/js/io.js';
import {makeSdf} from '../frontend/dist/js/exporter.js';
import {namePreparedStructure} from '../frontend/dist/js/naming.js';
import {readName} from '../frontend/dist/js/opsin.js';

assert(process.argv[2],'Pass the trusted portable OpenDraw-3D directory as the sole argument.');
const runtime=resolve(process.argv[2]),rt=await createRuntime();
const sample=file=>{
  const data=readFileSync(join(runtime,'rdkit',file));
  console.log(file,createHash('sha256').update(data).digest('hex'));
  return data.toString('utf8');
};
const rows=[];
for(const path of ['Data/NCI/first_200.props.sdf','Contrib/Fastcluster/testdata/cdk2.sdf',
  'Contrib/FreeWilson/data/cmet_ligands.sdf','Contrib/PBF/testData/egfr.sdf']){
  const records=sample(path).replace(/\r/g,'').split(/^\$\$\$\$[ \t]*$/gm);
  let count=0,fields=0,projected=0;
  for(const [i,r]of records.entries()){
    const original=i?r.replace(/^\n/,''):r;
    if(!original.trim())continue;
    const {mols}=parseChemText(original);
    assert.equal(mols.length,1);
    checkSdfFields(mols);
    const d=new Doc(),m=mols[0];
    addMolToDoc(d,m);
    if(m.notes?.includes('3d')){
      projected++;
      const saved=Doc.fromJSON(parseDrawingText(nativeText(d,Doc.fromJSON)));
      for(const doc of [d,saved])assert([...doc.checks.values()].some(c=>c.items.some(it=>it.kind==='3d')));
    }
    const copies=[];
    for(const version of ['V2000','V3000']){
      const text=makeSdf(d,null,{version}),parsed=parseChemText(text).mols;
      assert.equal(parsed.length,1);
      assert.deepEqual([parsed[0].name,parsed[0].props],[m.name,m.props]);
      copies.push(text);
    }
    fields+=m.props.length;count++;
    rows.push([path,i+1,original,copies]);
  }
  console.log({count,fields,projected});
}
// Use the Python CTfile reader on both raw source and output. Compare the
// finite 2D graph separately from 3D-inferred stereo and from SD fields.
const check=String.raw`from rdkit import Chem,rdBase
from rdkit.Chem import rdMolDescriptors
from collections import Counter
import io,json,sys
def read(text):
    data=(text.partition('$$$$')[0].rstrip()+'\n\n$$$$\n').encode()
    mol=next(Chem.ForwardSDMolSupplier(io.BytesIO(data),strictParsing=True))
    assert mol is not None
    return mol
def graph(m):
    mol=Chem.Mol(m)
    Chem.RemoveStereochemistry(mol)
    return (Chem.MolToSmiles(mol),rdMolDescriptors.CalcMolFormula(mol),
            Chem.GetFormalCharge(mol),m.GetProp('_Name').strip(),[(k,m.GetProp(k))for k in m.GetPropNames()])
counts=Counter()
differences={}
for file,i,original,copies in json.load(sys.stdin.buffer):
    a=read(original)
    key=graph(a)
    dim='3D' if a.GetConformer().Is3D() else '2D'
    for v,s in enumerate(copies):
        b=read(s)
        assert key==graph(b),(file,i,v)
        same=Chem.MolToSmiles(a)==Chem.MolToSmiles(b)
        assert same or dim=='3D',(file,i,v,'unexpected 2D stereo change')
        if not same: differences.setdefault(file,set()).add(i)
        counts[dim+' '+('same' if same else 'stereo differs')]+=1
print(json.dumps({'version':rdBase.rdkitVersion,'checks':counts,
    '3D records with a stereo difference':{k:len(v) for k,v in differences.items()}}))`;
const result=spawnSync(join(runtime,'python.exe'),['-I','-B','-c',check],{input:JSON.stringify(rows),
  encoding:'utf8',timeout:120000,maxBuffer:4*1024*1024});
assert.equal(result.status,0,result.stderr||String(result.error));
console.log(result.stdout.trim());
const bytes=async file=>new Uint8Array(readFileSync(new URL('../frontend/dist/lib/opsin/'+file,import.meta.url)));
const records=sample('Data/NCI/first_5K.smi').trim().split(/\r?\n/);
const refused=[],notNamed=[],lookup={en:new Map(),zh:new Map()};
for(const [index,line] of records.entries()){
  const [s,id]=line.trim().split(/\s+/);
  let prepared;
  try{prepared=rt.input(s);}catch(e){
    if(!/Invalid independent SMILES/.test(e.message))throw e;
    refused.push(id);continue;
  }
  if(!prepared.input){notNamed.push(id);continue;}
  const altered={...prepared,input:permuteInput(prepared.input,20864+index)};
  const canon=rt.canonical(s);
  let named=false;
  for(const lang of ['zh','en']){
    const a=namePreparedStructure(prepared,lang),b=namePreparedStructure(altered,lang);
    assert.equal(!!a.ok,!!b.ok,id);assert.equal(a.name,b.name,id);
    if(a.ok){
      named=true;
      assert(!lookup[lang].has(a.name)||lookup[lang].get(a.name)===canon,id);
      lookup[lang].set(a.name,canon);
    }
  }
  if(!named)notNamed.push(id);
}
console.log({lines:records.length,refused,notNamed:notNamed.length,named:records.length-refused.length-notNamed.length});
for(const lang of ['en','zh']){
  let matched=0,unparsed=0,ambiguous=0;
  for(const [name,canon] of lookup[lang]){
    const hit=await readName(name,bytes);
    if(hit.ambiguous){ambiguous++;continue;}
    if(!hit.smiles){unparsed++;continue;}
    assert.equal(rt.canonical(hit.smiles),canon,name);
    matched++;
  }
  console.log({lang,distinct:lookup[lang].size,matched,unparsed,ambiguous});
}
