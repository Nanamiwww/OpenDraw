import assert from 'node:assert/strict';
import {createRuntime} from './naming-major-acceptance/runtime.mjs';
import {Doc} from '../frontend/dist/js/model.js';
import {docToMolfile,addMolToDoc,identifiers} from '../frontend/dist/js/io.js';
import {inkQuality} from '../frontend/dist/js/depiction-ink.js';
import {buildScene} from '../frontend/dist/js/render.js';
import {parseMolfile} from '../frontend/dist/js/molfile.js';
import {nativeText,parseDrawingText} from '../frontend/dist/js/native-file.js';
import {makeSdf,makeSvg} from '../frontend/dist/js/exporter.js';
import {unitComposition} from '../frontend/dist/js/polymer.js';
import {inspectUnits} from '../frontend/dist/js/repeat-units.js';
import {polymerUnits,polymerEnds,chainSpec,polymerNames,buildPolymer,parsePolymer} from '../frontend/dist/js/polymer-sources.js';
import {polymerPair,polymerSpec} from '../frontend/dist/js/polymer-identify.js';
import {summarize} from '../frontend/dist/js/chem.js';
import {nameSrc,nameStale} from '../frontend/dist/js/identity.js';
import {readName} from '../frontend/dist/js/opsin.js';
import {callTool} from '../mcp/chemistry.mjs';
const rt=await createRuntime();
const ids=d=>[...d.atoms.keys()];
const recognise=d=>polymerSpec(d,ids(d)),pair=d=>polymerPair(d,ids(d));
const reload=d=>Doc.fromJSON(parseDrawingText(nativeText(d,Doc.fromJSON)));
const mol=s=>{const d=new Doc();addMolToDoc(d,parseMolfile(s));return d;};
const key=d=>rt.canonical(identifiers(d).smiles);
let designs=0,lookups=0,files=0,finite=0,groups=0,stale=0,ambiguous=0;
const errors=[];
function roundtrip(d,expected){
  for(const s of [docToMolfile(d,null,{version:'V2000'}).molblock,docToMolfile(d,null,{version:'V3000'}).molblock,makeSdf(d)]){
    assert.match(s,/ SRU/);const copy=mol(s);
    assert.equal(copy.repeatUnits.length,d.repeatUnits.length);
    assert(inspectUnits(copy).every(n=>n.valid));
    if(d.repeatUnits.some(u=>u.sourceMode)){
      assert.equal(pair(copy),null);ambiguous++;
    }else assert.deepEqual(pair(copy),expected);
    files++;
  }
}
async function check(spec,full){
  const d=buildPolymer(spec),r=recognise(d),names=polymerNames(spec);
  assert.deepEqual(r,spec);assert.deepEqual(pair(reload(d)),names);
  assert.equal(d.repeatUnits.length,spec.labels.length);
  assert.equal(d.fragments().length,1);assert.ok(Number.isNaN(summarize(d).masses.mw));
  const sc=buildScene(d);
  assert.equal(sc.repeatGeom.length,d.repeatUnits.length);
  for(let i=1;i<sc.repeatGeom.length;i++){
    const b=sc.repeatGeom[i].box,p=sc.repeatGeom[i-1].box;
    assert((b.x-b.width/2)-(p.x+p.width/2)>.22*d.style.bondLength,'overlapping adjacent brackets');
  }
  const data=d.toJSON();
  for(const u of data.repeatUnits)u.atoms.reverse();
  for(const b of data.bonds)[b.a,b.b]=[b.b,b.a];
  data.atoms.reverse();data.bonds.reverse();data.repeatUnits.reverse();
  for(const a of data.atoms)a.x=-a.x;
  const copy=Doc.fromJSON(data);
  assert.deepEqual(pair(copy),names);
  for(const name of Object.values(names)){
    assert.deepEqual(parsePolymer(name),spec);
    assert.deepEqual((await readName(name)).polymer,spec);lookups++;
  }
  if(full)roundtrip(d,names);
  const counts=spec.labels.map((x,i)=>2+i%2);
  const chain=buildPolymer(spec,null,counts);
  for(const sample of [d,chain]){
    const ink=inkQuality(sample,sample.style.bondLength);
    assert.deepEqual([ink.short,ink.hidden,ink.collisions],[0,0,0]);
  }
  assert.equal(chain.repeatUnits.length,0);assert.equal(chain.fragments().length,1);
  const c=unitComposition(chain,ids(chain)),s=unitComposition(d,ids(d));
  const mass=d.repeatUnits.reduce((acc,u,i)=>acc+(counts[i]-1)*unitComposition(d,u.atoms).mass,s.mass);
  assert(Math.abs(mass-c.mass)<.000001);
  if(full){
    assert(makeSvg(d).includes('>n<'));
    const key0=key(chain);assert(key0);
    assert.equal(key(mol(docToMolfile(chain,null,{version:'V3000'}).molblock)),key0);
  }
  finite++;designs++;
}
async function audit(mode,codes,full){
  const spec=chainSpec({mode,codes,left:'Cl',right:'OH'});
  try{await check(spec,full);}
  catch(e){errors.push([mode,codes,e.message.slice(0,190),e.stack.split('\n').find(a=>a.includes('at check'))?.split('mjs:').at(-1)]);}
}
for(const [i,a] of polymerUnits.entries()){
  await audit('homo',[a.code],true);
  for(const [j,b] of polymerUnits.entries()){
    if(a===b)continue;
    await audit('block',[a.code,b.code],j===(i+1)%polymerUnits.length);
    await audit('alt',[a.code,b.code],j===(i+1)%polymerUnits.length||a.code==='PEO'&&b.code==='PE');
  }
}
for(const codes of [['PEO','PPO','PEO'],['P2VP','PS','P4VP'],['PLA','PGA','PCL','PA6'],['PS','PP','PS','PP','PS','PP']])
  await audit('block',codes,true);
for(const {code:left} of polymerEnds)for(const {code:right} of polymerEnds){
  const s=chainSpec({mode:'homo',codes:['PS'],left,right}),d=buildPolymer(s);
  assert.deepEqual(recognise(d),s);
  for(const name of Object.values(polymerNames(s)))assert.deepEqual(parsePolymer(name),s);
  if(left===right)roundtrip(d,polymerNames(s));groups++;
}
for(const [cn,en,exact] of [
  ['聚(苯乙烯)','poly(styrene)',null],
  ['α-甲基-ω-甲氧基-聚(碳酸乙烯酯)','α-methyl-ω-methoxy-poly(ethylene carbonate)','COCCOC(=O)OC'],
  ['α-甲基-ω-甲氧基-聚(碳酸丙烯酯)','α-methyl-ω-methoxy-poly(propylene carbonate)','COC(C)COC(=O)OC'],
  ['α-甲基-ω-甲氧基-聚(碳酸三亚甲酯)','α-methyl-ω-methoxy-poly(trimethylene carbonate)','COCCCOC(=O)OC'],
  ['α-甲基-ω-甲基-聚(碳酸亚乙烯酯)','α-methyl-ω-methyl-poly(vinylene carbonate)','CC1OC(=O)OC1C'],
  ['α-氯-ω-羟基-聚(苯乙烯)-嵌段-聚(甲基丙烯酸甲酯)','α-chloro-ω-hydroxy-poly(styrene)-block-poly(methyl methacrylate)','ClCC(c1ccccc1)CC(C)(C(=O)OC)O'],
  ['聚[苯乙烯-alt-马来酸酐]','poly[styrene-alt-(maleic anhydride)]',null],
  ['α-甲基-ω-羟基-聚(环氧乙烷)-嵌段-聚(环氧丙烷)-嵌段-聚(环氧乙烷)','α-methyl-ω-hydroxy-poly(oxirane)-block-poly(methyloxirane)-block-poly(oxirane)','COCCOCC(C)OCCO']
]){
  const spec=parsePolymer(en);
  assert.deepEqual(polymerNames(spec),{zh:cn,en});
  if(exact)assert.equal(key(buildPolymer(spec,null,spec.labels.map(()=>1))),rt.canonical(exact));
  const d=buildPolymer(spec),atoms=ids(d),src=nameSrc(d,atoms);
  const t=d.addText(0,10,cn,{gen:{lang:'zh',ver:22,eng:'OpenDraw 1.0.44',atoms,src}});
  assert.equal(nameStale(d,t),null);
  const copy=reload(d);assert.equal(nameStale(copy,copy.texts.get(t.id)),null);
  copy.repeatUnits[0].connect='HH';copy.touch();
  assert.equal(nameStale(copy,copy.texts.get(t.id)),'changed');
  copy.repeatUnits=[];copy.touch();assert.equal(nameStale(copy,copy.texts.get(t.id)),'changed');stale+=2;
  const m=(await callTool('opendraw_structure_from_name',{name:cn})).structuredContent;
  assert(m.polymer);assert.equal(m.smiles,null);
  const input={structure:m.mol,format:'mol'};
  const back=(await callTool('opendraw_name_structure',input)).structuredContent;
  assert.deepEqual(back.names,{zh:cn,en});
  assert((await callTool('opendraw_analyze_structure',input)).isError);
}
for(const bad of ['聚(乙烯)-嵌段-聚(乙烯)','poly[ethene-ran-propene]','poly(ethene) unknown','poly[ethene-alt-x]','α-硝基-ω-氯-聚苯乙烯'])
  assert.equal(parsePolymer(bad),undefined);
const ps=parsePolymer('聚苯乙烯');
assert.throws(()=>buildPolymer(ps,null,[2]));
const two={...ps,left:'F',right:'H'};
for(const n of [0,129,-1,1.5])assert.throws(()=>buildPolymer(two,null,[n]));
const d=buildPolymer(two);
for(const k of ['rad','charge','iso','mdlRelative']){
  const changed=reload(d);changed.atoms.values().next().value[k]=1;changed.touch();
  assert.equal(pair(changed),null);
}
console.log({designs,lookups,files,finite,endPairs:groups,stale,ambiguous,errors:errors.length});
for(const err of errors.slice(0,15))console.log(JSON.stringify(err));
assert.equal(errors.length,0);
assert.equal(polymerUnits.length,36);
assert.equal(designs,2560);
assert.equal(groups,256);
