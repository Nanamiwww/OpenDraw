// Isolated application-input regression. Independent expected names are
// committed in oracle files, not copied from this engine's output.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {createRequire} from 'node:module';
import {assessLanguage} from './contract.mjs';
const here=path.dirname(fileURLToPath(import.meta.url)),root=path.resolve(here,'../..'),req=createRequire(import.meta.url);
if(process.argv[2]&&fs.existsSync(process.argv[2]))throw Error('Existing PB/Si evidence protected');
const mod=f=>import(pathToFileURL(path.join(root,'frontend/dist/js',f)).href);
const RD=await req(path.join(root,'frontend/dist/lib/RDKit_minimal.js'))({locateFile:()=>path.join(root,'frontend/dist/lib/RDKit_minimal.wasm')});
(await mod('rdkit.js')).setRDKit(RD);
const {Doc}=await mod('model.js'),io=await mod('io.js'),{namingInputGroup,namingGroups}=await mod('namer.js'),{nameStructure}=await mod('naming.js');
const oracle={rows:fs.readdirSync(here).filter(f=>/^oracles-F05-F08.*\.json$/.test(f)).sort().flatMap(f=>JSON.parse(fs.readFileSync(path.join(here,f),'utf8')).rows)};
oracle.rows.push({id:'old-control-P-ring-external-Cl',package:'F06',smiles:'ClP1OCCO1',en:{name:'2-chloro-1,3,2-dioxaphospholane',reviewState:'verified'},zh:{name:'2-氯-1,3,2-二氧磷杂环戊烷',reviewState:'verified'},negativeAnswers:{en:[],zh:[]},control:true});
for(const[id,smiles,en,zh]of[
 ['disulfane','CSSC','(methyldisulfanyl)methane','二甲基二硫烷'],
 ['trisulfane-H','CSSS','methyltrisulfane','甲基三硫烷'],
 ['trisulfane-R','CSSSC','dimethyltrisulfane','二甲基三硫烷'],
])oracle.rows.push({id:'old-control-'+id,package:'F08',smiles,en:{name:en,reviewState:'verified'},zh:{name:zh,reviewState:'verified'},negativeAnswers:{en:[],zh:[]},control:true});
let checks=0,failures=0,seed=128056;const rows=[];
const check=(ok,label)=>{checks++;if(!ok){failures++;console.error('FAIL '+label);}};
const rnd=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
const shuffle=a=>{a=[...a];for(let i=a.length-1;i>0;i--){const j=Math.floor(rnd()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;};
const input=doc=>{const gs=namingGroups(doc,[...doc.atoms.keys()]);if(gs.length!==1)throw Error('not one naming record');const r=namingInputGroup(doc,gs[0]);if(!r.input)throw Error(r.reason||'no input');return r.input;};
for(const c of oracle.rows){
  // A draft language has no acceptance power and is not silently accepted.
  if(!['en','zh'].some(l=>c[l]?.reviewState==='verified'))continue;
  const doc=new Doc();io.addMolToDoc(doc,io.smilesToMol(c.smiles),{});
  const before=input(doc),actual={};for(const lang of ['en','zh']){
    const n=c[lang];if(n?.reviewState!=='verified')continue;
    const r=nameStructure(before,lang);actual[lang]=r;
    check(r.ok&&[n.name,...n.acceptedAlternatives||[]].includes(r.name),c.id+' '+lang+' '+JSON.stringify(r));
    const entry={languagePlan:{[lang]:{role:c.control?'control':'target',baselineStatus:c.control?'named':'refused',expectedStatus:'name',normativeExpected:n}}};
    for(const bad of c.negativeAnswers[lang]){const judged=assessLanguage(entry,lang,{ok:true,name:bad.name});check(judged.status==='wrong'&&!judged.countsAsNewSuccess,c.id+' classifier wrong-answer '+lang+' '+bad.name);}
  }
  const permutations=[];for(let k=0;k<8;k++){
    // A wedge's first atom is its stereochemical origin. Reversing that
    // directed bond would change the drawing, not just its storage order.
    const j=doc.toJSON();j.atoms=shuffle(j.atoms);j.bonds=shuffle(j.bonds).map(b=>b.stereo||rnd()<.5?b:{...b,a:b.b,b:b.a});
    const p=input(Doc.fromJSON(j));for(const lang of Object.keys(actual)){const r=nameStructure(p,lang);check(JSON.stringify([r.ok,r.name,r.reason])===JSON.stringify([actual[lang].ok,actual[lang].name,actual[lang].reason]),c.id+' reordered '+k+' '+lang);}
    permutations.push(true);
  }
  rows.push({id:c.id,smiles:c.smiles,expected:{en:c.en,zh:c.zh},actual,permutations});
}
// Raw graph mutations verify the new early hook cannot skip perception's
// hydrogen/valence/isotope/CIP obligations. Inputs are otherwise identical.
const base={atoms:[{el:'P',h:0},{el:'O',h:0},{el:'O',h:1},{el:'O',h:0,charge:-1},{el:'O',h:0},{el:'C',h:3}],bonds:[{a:0,b:1,order:2},{a:0,b:2,order:1},{a:0,b:3,order:1},{a:0,b:4,order:1},{a:4,b:5,order:1}]};
for(const[id,mut]of[
 ['P-hydrogen',g=>g.atoms[0].h=1],['negative-O-hydrogen',g=>g.atoms[3].h=1],['ester-O-hydrogen',g=>g.atoms[4].h=1],
 ['oxo-oxygen-charge',g=>g.atoms[1].charge=-1],['P-radical',g=>g.atoms[0].rad=1],['ester-carbon-valence',g=>g.atoms[5].h=4],
 ['unmapped-O-isotope',g=>g.atoms[2].iso=18],['unmapped-functional-O-stereo',g=>g.cip={atoms:[[2,'R']]}],
 ['unmapped-PO-stereo',g=>g.cip={bonds:[[0,1,'E']]}],['ester-OO-isomer',g=>g.atoms[5]={el:'O',h:1}],
]){const g=structuredClone(base);mut(g);const actual={};for(const l of ['en','zh']){actual[l]=nameStructure(g,l);check(!actual[l].ok,id+' '+l+' '+JSON.stringify(actual[l]));}rows.push({id,directInput:g,expected:'refuse',actual});}
const summary={scope:'isolated offline application input / engine; no Windows UI or Office',oracleStructures:rows.filter(r=>r.smiles).length,rawMutations:10,checks,failures};
if(process.argv[2]){fs.mkdirSync(path.dirname(path.resolve(process.argv[2])),{recursive:true});fs.writeFileSync(process.argv[2],JSON.stringify({summary,rows},null,2));}
console.log(JSON.stringify(summary));process.exitCode=failures?1:0;
