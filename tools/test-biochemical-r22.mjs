// CCS 2017 printed pp. 390–410, 420–421, 423–428 and 432–439.
// Deliberately write stereocentres in a different traversal from the engine.
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {readFile} from 'node:fs/promises';
import {readName} from '../frontend/dist/js/opsin.js';
import path from 'node:path';
import {createRuntime} from './naming-major-acceptance/runtime.mjs';
import {Doc} from '../frontend/dist/js/model.js';
import {addMolToDoc,smilesToMol} from '../frontend/dist/js/io.js';
import {makeSdf} from '../frontend/dist/js/exporter.js';
import {parseMolfile} from '../frontend/dist/js/molfile.js';
import {namingInputGroup,namingGroups} from '../frontend/dist/js/namer.js';
import {biochemicalName} from '../frontend/dist/js/naming-biochemical.js';

const rt=await createRuntime(), base=process.argv[2];
let oldBio;
if(base) {
  await createRuntime(base);
  oldBio=(await import(pathToFileURL(path.resolve(base,'frontend/dist/js/naming-biochemical.js')))).biochemicalName;
}
function from(m){
  const d=new Doc();assert.ok(m);addMolToDoc(d,m);return d;
}
function prepared(d) {
  const gs=namingGroups(d,[...d.atoms.keys()]);assert.equal(gs.length,1);
  return namingInputGroup(d,gs[0],{biochemical:true});
}
const seen=new Set(), counts={},errors=[],inverse=[];
let added=0,reruns=0;
function check(family,s,zh,en,roundtrip=false) {
  try {
    const canon=rt.canonical(s);
    if(seen.has(canon))return;
    seen.add(canon);inverse.push([zh,canon]);
    const d=from(smilesToMol(s)), r=prepared(d);
    const run=r=>{
      assert.ok(r.input,r.reason);
      const a=biochemicalName(r);
      assert.ok(a.ok,a.reason);
      assert.equal(a.zh,zh);
      if(en)assert.equal(a.en,en);
      assert.ok(a.en);
      return a;
    };
    const a=run(r);
    if(oldBio&&!oldBio(r).ok)added++;
    if(roundtrip||seen.size%17===0) {
      const saved=JSON.parse(JSON.stringify(d.toJSON()));
      saved.atoms.reverse();saved.bonds.reverse();
      assert.deepEqual(run(prepared(Doc.fromJSON(saved))),a);
      assert.deepEqual(run(prepared(from(parseMolfile(makeSdf(d).split('$$$$')[0])))),a);
      reruns++;
    }
    counts[family]=(counts[family]||0)+1;
  } catch(e) {errors.push([family,s,zh,e.message]);}
}
const pages=[
 ['O=C[C@H](O)[C@@H](O)[C@H](O)[C@H](O)[C@H](O)CO','D-甘油-D-葡萄-庚糖（开链醛式）','D-glycero-D-gluco-heptose'],
 ['O=C[C@@H](O)[C@@H](O)[C@H](O)[C@H](O)[C@@H](O)[C@@H](O)[C@@H](O)CO','L-核-D-甘露-壬糖（开链醛式）','L-ribo-D-manno-nonose'],
 ['OCC(=O)[C@@H](O)[C@@H](O)[C@H](O)[C@H](O)[C@@H](O)CO','L-甘油-D-甘露-辛-2-酮糖（开链酮式）','L-glycero-D-manno-oct-2-ulose'],
 ['OCC(=O)[C@H](O)[C@@H](O)[C@H](O)CO','D-山梨糖（开链酮式）','keto-D-sorbose'],
 ['OCC(=O)[C@@H](O)[C@@H](O)[C@H](O)CO','D-塔格糖（开链酮式）','keto-D-tagatose'],
 ['OC[C@H](O)[C@@H](O)[C@H](O)CO','meso-木糖醇','xylitol'],
 ['OC[C@@H](O)[C@H](O)[C@H](O)CO','D-阿拉伯糖醇','D-arabinitol'],
 ['O=C(O)[C@H](O)[C@@H](O)[C@H](O)[C@H](O)CO','D-葡萄糖酸','D-gluconic acid'],
 ['NCC(=O)N[C@@H](C)C(=O)O','甘氨酰丙氨酸','glycyl-L-alanine'],
 ['NCC(=O)N[C@H](C)C(=O)O','甘氨酰-D-丙氨酸','glycyl-D-alanine'],
 ['N[C@@H](C)C(=O)NCC(=O)O','丙氨酰甘氨酸','L-alanylglycine'],
 ['N[C@@H](C)C(=O)N[C@@H](CC(C)C)C(=O)N[C@@H](Cc1c[nH]c2ccccc12)C(=O)O','丙氨酰亮氨酰色氨酸','L-alanyl-L-leucyl-L-tryptophan'],
 ['N[C@@H](CCCN)C(=O)NCC(=O)O','L-鸟氨酰甘氨酸','L-ornithylglycine'],
 ['O=C1NC(=O)N([C@@H]2O[C@H](COP(=O)(O)OP(=O)(O)OP(=O)(O)O)[C@@H](O)[C@H]2O)C=C1','尿苷-5′-(三磷酸四氢酯)','uridine 5′-(tetrahydrogen triphosphate)'],
 ['CCCCCCCCCCCCCCCC(=O)OC[C@H](COP(=O)([O-])OCC[N+](C)(C)C)OC(=O)CCCCCCCCCCCCCCC','1,2-二(棕榈酰基)-sn-甘油-3-磷酰胆碱','1,2-dipalmitoyl-sn-glycero-3-phosphocholine'],
 ['CCCCCCCCCCCCCCCC(=O)OC[C@H](COP(=O)(O)OCCN)OC(=O)CCCCCCCCCCCCCCC','1,2-二(棕榈酰基)-sn-甘油-3-磷酰氨基乙醇','1,2-dipalmitoyl-sn-glycero-3-phosphoethanolamine'],
 ['OC[C@H]1O[C@@](CO)(O[C@H]2O[C@H](CO[C@H]3O[C@H](CO)[C@H](O)[C@H](O)[C@H]3O)[C@@H](O)[C@H](O)[C@H]2O)[C@@H](O)[C@@H]1O',
  'α-D-吡喃半乳糖基-(1→6)-α-D-吡喃葡萄糖基-(1↔2)-β-D-呋喃果糖苷',
  'α-D-galactopyranosyl-(1→6)-α-D-glucopyranosyl-(1↔2)-β-D-fructofuranoside']
];
function cd(n) {
  let tail='';
  for(let i=n;i>=1;i--)tail='O[C@H]'+i+'O[C@H](CO)[C@@H]'+(i===n?'9':'('+tail+')')+'[C@H](O)[C@H]'+i+'O';
  return tail.replace(/^O/,'O9');
}
for(const [i,letter] of [...'αβγ'].entries())pages.push([cd(6+i),letter+'-环糊精',letter+'-cyclodextrin']);
for(const [s,z,e] of pages)check('pages',s,z,e,true);
const stems=[[],['甘油'],['赤','苏'],['核','木','阿拉伯','来苏'],['阿洛','古洛','葡萄','半乳','阿卓','艾杜','甘露','塔洛']];
for(const keto of [0,1])for(let n=7;n<=10;n++)for(let x=0;x<2**(n-2-keto);x++){
  const f=x.toString(2).padStart(n-2-keto,'0');
  const terms=f.match(/.{1,4}/g).reverse().map(b=>{
    const l=b.endsWith('1'), bits=parseInt(b,2)^(l?2**b.length-1:0);
    return (l?'L-':'D-')+stems[b.length][bits>>1];
  });
  const smi='OC'+[...f].reverse().map(b=>b==='0'?'[C@@H](O)':'[C@H](O)').join('')+(keto?'C(=O)CO':'C=O');
  check('higher',smi,terms.join('-')+'-'+'庚辛壬癸'[n-7]+(keto?'-2-酮糖（开链酮式）':'糖（开链醛式）'));
}
const words=[['',''],['C(C)=O','乙酰基'],['Cc2ccccc2','苄基'],['C','甲基']];
for(const [mark,alpha] of [['@','α'],['@@','β']])for(const [four,sugar] of [['@@','葡萄糖'],['@','半乳糖']]){
  const name=alpha+'-D-吡喃'+sugar;
  const draw=(pos,prefix='')=>prefix+'OC[C@H]1O[C'+mark+'H](O'+pos(1)+')[C@H](O'+pos(2)+')[C@@H](O'+pos(3)+')[C'+four+'H]1O'+pos(4);
  for(let code=1;code<256;code++){
    const choice=[1,2,3,4,6].map((x,i)=>i===0?0:(code>>(2*(i-1)))&3);
    const frag=x=>words[choice[[1,2,3,4,6].indexOf(x)]][0];
    const prefix=['','CC(=O)','c2ccccc2C','C'][choice[4]];
    const expected=[1,2,3].map(i=>{
      const loc=[2,3,4,6].filter((x,j)=>choice[j+1]===i);
      return loc.length?loc.join(',')+'-'+['','','二-','三-','四-'][loc.length]+'O-'+words[i][1]+'-':'';
    }).join('');
    check('protected',draw(frag,prefix),expected+name);
  }
  for(const [n,z] of [[8,'辛'],[12,'月桂'],[14,'肉豆蔻'],[16,'棕榈'],[18,'硬脂'],[20,'花生'],[22,'山嵛']]){
    for(const [m,u] of [[8,'辛'],[14,'肉豆蔻'],[16,'棕榈'],[18,'硬脂'],[20,'花生'],[22,'山嵛']]){
      const s=draw(i=>i===1?'C[C@@H](COC(=O)'+'C'.repeat(n-1)+')OC(=O)'+'C'.repeat(m-1):'');
      check('glycolipid',s,'3-O-'+name+'基-'+(n===m?'1,2-二-O-'+z+'酰基':'1-O-'+z+'酰基-2-O-'+u+'酰基')+'-sn-甘油');
    }
  }
}
for(const s of [cd(5),cd(6).replace('[C@H]2','[C@@H]2'),cd(7).replace('[C@H]2','C2'),
 'OC[C@H]1OC(OC)[C@H](O)[C@@H](O)[C@@H]1O','OC[C@H]1O[C@@H](OCF)[C@H](O)[C@@H](O)[C@@H]1O',
 'O=C[C@H](O)[C@@H](O)C(O)[C@H](O)[C@H](O)CO','NCC(=O)NC(C)C(=O)O']){
   const r=prepared(from(smilesToMol(s)));
   assert.ok(!biochemicalName(r).ok,s);
}
for(const [zh,canon] of inverse){
  const r=await readName(zh,async file=>readFile(new URL('../frontend/dist/lib/opsin/'+file,import.meta.url)));
  if(!r.smiles||r.ambiguous||rt.canonical(r.smiles)!==canon)errors.push(['inverse',zh,r.smiles]);
}
assert.equal(seen.size,1925);
console.log(JSON.stringify({counts,unique:seen.size,reverse:inverse.length,added:base?added:undefined,reruns,errors:errors.length,examples:errors.slice(0,5)}));
assert.equal(errors.length,0);
