// Actual SMILES -> reader -> Doc -> naming/export/JSON tests. Expected
// identities come from the untouched source SMILES, never the imported Doc.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createRuntime} from '../naming-major-acceptance/runtime.mjs';
import * as RDK from '../../frontend/dist/js/rdkit.js';
import * as io from '../../frontend/dist/js/io.js';
import {Doc} from '../../frontend/dist/js/model.js';
import {parseMolfile} from '../../frontend/dist/js/molfile.js';
import {namingGroups,namingInputGroup} from '../../frontend/dist/js/namer.js';
import {nameSrc,nameStale,nameRuleCheckPending} from '../../frontend/dist/js/identity.js';
const out=process.argv[2];if(!out||fs.existsSync(out))throw Error('Supply a fresh output directory');fs.mkdirSync(out,{recursive:true});
const R=await createRuntime(),RD=RDK.rdkit(),rows=[],failures=[];let assertions=0;
function check(ok,id,detail){assertions++;if(!ok)failures.push({id,detail});}
function inspect(s){const m=RD.get_mol(s,JSON.stringify({removeHs:false}));if(!m)throw Error('Invalid oracle input');try{return{canonical:m.get_smiles(),tags:JSON.parse(m.get_stereo_tags())};}finally{m.delete();}}
function names(d){const group=namingGroups(d,[...d.atoms.keys()])[0],r=namingInputGroup(d,group);return{prepared:r,...Object.fromEntries(['en','zh'].map(lang=>[lang,r.input?R.nameStructure(r.input,lang):{ok:false,reason:r.reason}]))};}
const cases=[];
for(const bridge of ['O','N'])for(const mark of ['@','@@']){
 const opposite=mark==='@'?'@@':'@',base=`C12C=CC(C3=CC=CC=C13)[C${mark}H](F)${bridge}2`,ref=inspect(base),st=ref.tags.CIP_atoms.find(([i])=>i===10)[1].replace(/[()]/g,'');
 const variants=[['original',base],['canonical',ref.canonical],['branch',`C12C=CC(C3=CC=CC=C13)[C${opposite}H](${bridge}2)F`],['parent',`C12C=CC([C${mark}H](F)${bridge}2)C3=CC=CC=C13`]];
 for(const[k,s]of variants){check(inspect(s).canonical===ref.canonical,`${bridge}/${mark}/${k}/input-equivalence`);cases.push({id:`${bridge}-${st}-${k}`,s,descriptor:st,bridge:true});}
}
for(const[id,s]of [
 ['alanine','N[C@H](C)C(=O)O'],['two-centres','C[C@H](O)[C@@H](C)N'],['explicit-H','[H][C@](F)(Cl)Br'],['deuterium','[2H][C@@](F)(Cl)Br'],['isotopic-F','C[C@](F)([18F])Cl'],['isotopic-C','[13CH3][C@H](O)C'],['charged','C[N@+](CC)(CCC)CCCC'],
 ['E','F/C=C/F'],['Z','F/C=C\\F'],['partial-EZ','F/C=C/C=CC'],['partial-stereo','N[C@H](C)C(O)CC=CC'],
 ['unspecified','C12C=CC(C3=CC=CC=C13)C(F)O2'],['plain','CC(O)C(=O)O'],['nonstereogenic','CC(C)O'],['Cu-zero-valence','[Cu+2].CC(=O)[O-].CC(=O)[O-]']
])cases.push({id,s});
for(const c of cases){
 try{
  const expected=inspect(c.s),d=new Doc();io.addMolToDoc(d,io.smilesToMol(c.s));const result=names(d),variants=[];
  if(c.bridge)for(const lang of ['en','zh'])check(result[lang].ok&&result[lang].name.startsWith(`(9${c.descriptor})`),c.id+'/'+lang,result[lang]);
  for(const variant of ['original','JSON','rotate','mirror','order']){
   const q=Doc.fromJSON(JSON.parse(JSON.stringify(d.toJSON())));
   if(variant==='rotate')for(const a of q.atoms.values()){const x=a.x,y=a.y;a.x=x*Math.cos(.713)-y*Math.sin(.713);a.y=x*Math.sin(.713)+y*Math.cos(.713);}
   if(variant==='mirror'){for(const a of q.atoms.values())a.x=-a.x;for(const b of q.bonds.values())if(b.stereo==='wedge'||b.stereo==='hashw')b.stereo=b.stereo==='wedge'?'hashw':'wedge';}
   if(variant==='order'){q.atoms=new Map([...q.atoms].reverse());q.bonds=new Map([...q.bonds].reverse());}
   q.touch();
   for(const version of ['V2000','V3000']){
    const text=io.docToMolfile(q,null,{version}).molblock,snap=inspect(text);check(snap.canonical===expected.canonical,`${c.id}/${variant}/${version}`,{expected,actual:snap});
    const reopened=new Doc();io.addMolToDoc(reopened,parseMolfile(text));const n=names(reopened);if(c.bridge)for(const lang of ['en','zh'])check(n[lang].ok&&n[lang].name===result[lang].name,`${c.id}/${variant}/${version}/${lang}`,n[lang]);
    variants.push({variant,version,canonical:snap.canonical});
    if(c.id==='O-S-original'&&variant==='original')fs.writeFileSync(path.join(out,'fixed-O-S.'+version+'.mol'),text);
   }
  }
  rows.push({id:c.id,smiles:c.s,expected,names:result,variants});
  if(c.id==='O-S-original')fs.writeFileSync(path.join(out,'fixed-O-S.chemdoc'),JSON.stringify(d.toJSON(),null,2));
 }catch(e){check(false,c.id+'/exception',String(e.stack||e));}
}
// Already saved, ambiguous wedges must not be named again. A valid opposite
// wedge away from the collinearity is accepted, and ordinary unspecified
// centres remain allowed. No guessed descriptor is installed in old files.
for(const mark of ['@','@@'])for(const bridge of ['O','N']){
 const s=`C12C=CC(C3=CC=CC=C13)[C${mark}H](F)${bridge}2`,m=RD.get_mol(s);m.set_new_coords(false);m.straighten_depiction();
 // This fixture exercises a known absolute stereoisomer's old, ambiguous depiction.
 const absolute=m.get_molblock().split('\n');absolute[3]=absolute[3].slice(0,12)+'  1'+absolute[3].slice(15);
 const raw=absolute.join('\n');m.delete();
 const d=new Doc();io.addMolToDoc(d,parseMolfile(raw));const bad=names(d);check(bad.prepared.code==='unreadable-wedge',`${bridge}/${mark}/old-MOL-guard`,bad);
 for(const lang of ['en','zh']){
  const text=d.addText(0,0,'old automatic text',{gen:{atoms:[...d.atoms.keys()],src:nameSrc(d,[...d.atoms.keys()]),lang,ver:13,eng:'OpenDraw 1.0.37'}});d.touch();
  check(nameStale(d,text)==='rules',`${bridge}/${mark}/${lang}/old-stale`);
  RDK.setRDKit(null);try{check(nameRuleCheckPending(text,d),`${bridge}/${mark}/${lang}/pending`);}finally{RDK.setRDKit(RD);}
  delete text.gen;d.touch();check(nameStale(d,text)===null,`${bridge}/${mark}/${lang}/user-text`);
 }
 const lines=raw.split('\n');lines[14]=lines[14].slice(0,10)+(-3.5).toFixed(4).padStart(10)+lines[14].slice(20);const control=lines.join('\n');
 const q=new Doc();io.addMolToDoc(q,parseMolfile(control));const n=names(q);check(n.en.ok&&/\(9[RS]\)/.test(n.en.name),`${bridge}/${mark}/noncollinear`,n.en);
 fs.writeFileSync(path.join(out,`old-${bridge}-${mark==='@'?'S':'R'}.mol`),raw);
}
// An existing healthy version-13 automatic name must not expire wholesale.
for(const s of ['N[C@H](C)C(=O)O','C12C=CC(C3=CC=CC=C13)C(F)O2']){
 const d=new Doc();io.addMolToDoc(d,io.smilesToMol(s));const n=names(d).en;
 const t=d.addText(0,0,n.name,{gen:{atoms:[...d.atoms.keys()],src:nameSrc(d,[...d.atoms.keys()]),lang:'en',ver:13,eng:'OpenDraw 1.0.37'}});d.touch();check(nameStale(d,t)===null,'healthy-old-name/'+s);
}
// Failure injection is only the fallback refusal contract, not chemistry
// evidence: no candidate accepted by the model validator => no import.
let attempts=0,refused=false;try{RDK.smilesToMolblock('N[C@H](C)C(=O)O',()=>{attempts++;return false;});}catch(e){refused=e.integrity&&/没有导入/.test(e.message);}check(refused&&attempts===4,'all-layouts-refused',{attempts,refused});
const summary={cases:cases.length,assertions,failures:failures.length,rdkitVersion:RD.version()};fs.writeFileSync(path.join(out,'results.json'),JSON.stringify({summary,failures,rows},null,2));console.log(JSON.stringify({summary,failures}));if(failures.length)process.exitCode=1;
