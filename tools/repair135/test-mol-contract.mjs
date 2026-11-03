// Independent specification fixtures plus RDKit identity checks, no naming outputs used as gold.
// CTfile Formats 2020: printed pp.8-12,44-49. Unsupported queries are refused.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createRequire} from 'node:module';
import {parseMolfile,writeMolfile,writeMolfileV3000} from '../../frontend/dist/js/molfile.js';
import {parseChemText,smilesToMol,addMolToDoc,docToMolfile} from '../../frontend/dist/js/io.js';
import {Doc} from '../../frontend/dist/js/model.js';
import {makeMol,makeSdf} from '../../frontend/dist/js/exporter.js';
import {setRDKit} from '../../frontend/dist/js/rdkit.js';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
const require=createRequire(import.meta.url), lib=path.join(root,'frontend/dist/lib');
const RD=await require(path.join(lib,'RDKit_minimal.js'))({locateFile:()=>path.join(lib,'RDKit_minimal.wasm')});setRDKit(RD);
const results=[];
function test(name,fn){try{fn();results.push({name,pass:true});}catch(e){results.push({name,pass:false,error:e.stack});}}
const canon=s=>{const m=RD.get_mol(s);assert(m,'RDKit rejected input');try{return m.get_smiles();}finally{m.delete();}};
const block=(s,v3=false)=>{const m=RD.get_mol(s);assert(m);m.set_new_coords();try{return v3?m.get_v3Kmolblock():m.get_molblock();}finally{m.delete();}};
const mutateField=(mb,line,col,n,value)=>{const a=mb.split('\n'),old=a[line].padEnd(col+n,' ');a[line]=old.slice(0,col)+String(value).padStart(n,' ')+old.slice(col+n);return a.join('\n');};
const addProp=(mb,p)=>mb.replace('M  END',p+'\nM  END');
const reject=(mb,pattern)=>assert.throws(()=>parseChemText(mb),e=>(e.integrity||e.unsupported)&&(!pattern||pattern.test(e.message)));
const base=block('CO');
const groupBlock=(record,n=1)=>block('CO',true).replace('COUNTS 2 1 0','COUNTS 2 1 '+n).replace('M  V30 END CTAB',`M  V30 BEGIN SGROUP\n${record}\nM  V30 END SGROUP\nM  V30 END CTAB`);
for(const tail of ['FOO=1','XBONDS=(1 999)','CBONDS=(1 999)','PARENT=999','PARENT=1','XBONDS=(2 1 1)','ATOMS=(1 1)','PATOMS=(1 999)'])test('V3 Sgroup invalid '+tail,()=>reject(groupBlock('M  V30 1 SUP 0 ATOMS=(1 1) LABEL=C '+tail)));
for(const ext of ['-1','1.5','oops'])test('V3 Sgroup invalid external '+ext,()=>reject(groupBlock(`M  V30 1 SUP ${ext} ATOMS=(1 1) LABEL=C`)));
test('V3 Sgroup crossing must cross',()=>reject(groupBlock('M  V30 1 SUP 0 ATOMS=(2 1 2) XBONDS=(1 1) LABEL=MeOH')));
test('V3 Sgroup contained must contain',()=>reject(groupBlock('M  V30 1 DAT 0 ATOMS=(1 1) CBONDS=(1 1)')));
test('V3 Sgroup cycle',()=>reject(groupBlock('M  V30 1 GEN 0 ATOMS=(1 1) PARENT=2\nM  V30 2 GEN 0 ATOMS=(1 2) PARENT=1',2)));
test('V3 Sgroup noncontiguous bond reference',()=>assert(parseMolfile(groupBlock('M  V30 1 SUP 0 ATOMS=(1 1) XBONDS=(1 42) LABEL=Me').replace('M  V30 1 1 1 2','M  V30 42 1 1 2'))));
test('V3 Sgroup forward parent reference',()=>assert(parseMolfile(groupBlock('M  V30 1 GEN 0 ATOMS=(1 1) PARENT=2\nM  V30 2 GEN 0 ATOMS=(2 1 2)',2)).notes.includes('sgroups')));
test('V3 data group valid containment',()=>assert(parseMolfile(groupBlock('M  V30 1 DAT 0 ATOMS=(2 1 2) CBONDS=(1 1)')).notes.includes('sgroups')));
for(const value of ['(2 1 2)','(2 1 1)','(1 -1)','(1 0)','(0)','(1 1.2)'])test('V3 unsupported/invalid Rgroups '+value,()=>reject(block('CO',true).replace(/M  V30 1 C ([^\n]*)/,'M  V30 1 R# $1 RGROUPS='+value)));
test('V3 Rgroups on element refused',()=>reject(block('CO',true).replace(/(M  V30 1 C[^\n]*)/,'$1 RGROUPS=(1 1)')));
test('V3 single unconditional R label',()=>assert.equal(parseMolfile(block('CO',true).replace(/M  V30 1 C ([^\n]*)/,'M  V30 1 R# $1 RGROUPS=(1 2)')).atoms[0].label,'R2'));
const rV2=mutateField(base,4,31,3,'R#');
for(const prop of ['M  RGP  2   1   1   1   2','M  RGP  1   1   1\nM  RGP  1   1   2','M  RGP  1   1  -1','M  RGP  1   1   0'])test('V2 invalid RGP '+prop,()=>reject(addProp(rV2,prop)));
test('V2 RGP on element refused',()=>reject(addProp(base,'M  RGP  1   1   2')));
test('V2 single unconditional R label',()=>assert.equal(parseMolfile(addProp(rV2,'M  RGP  1   1   2')).atoms[0].label,'R2'));
// Independent-review finding: M ISO resets mass-difference fields, but D/T
// are element-symbol isotopes. Explicit per-atom M ISO still overrides them.
for(const sym of ['D','T'])for(const props of ['M  ISO  1   2  13','M  ISO  2   1   3   2  13','M  ISO  1   2  13\nM  ISO  1   1   2'])test(`D/T symbol ${sym} with ${props}`,()=>{
 let mb=mutateField(block('[2H][13CH2]O'),4,31,3,sym).replace(/^M  ISO.*$/m,props);
 const m=parseMolfile(mb),d=new Doc();addMolToDoc(d,m,{});assert.equal(canon(docToMolfile(d).molblock),canon(mb));
 assert.equal(m.atoms[0].iso,props.includes('   1   3')?3:props.includes('   1   2')?2:sym==='D'?2:3);
});
for(const props of ['M  RAD  1   2   2','M  CHG  1   2  -1','M  CHG  1   1   1\nM  RAD  1   2   2','M  RAD  1   2   2\nM  CHG  1   1   1']){
  test('combined precedence '+props,()=>{
    let mb=mutateField(base,4,36,3,3);mb=mutateField(mb,5,36,3,4);mb=addProp(mb,props);
    const mol=parseMolfile(mb),d=new Doc();addMolToDoc(d,mol,{});
    assert.equal(canon(docToMolfile(d).molblock),canon(mb));
  });
}
test('ISO supersedes all atom-block mass differences',()=>{
  let mb=mutateField(block('CC'),4,34,2,1);mb=addProp(mb,'M  ISO  1   2  14');
  assert.deepEqual(parseMolfile(mb).atoms.map(a=>a.iso),[0,14]);
});
test('separate CHG lines accumulate',()=>assert.deepEqual(parseMolfile(addProp(base,'M  CHG  1   1   1\nM  CHG  1   2  -1')).atoms.map(a=>a.charge),[1,-1]));
test('conflicting duplicate property rejected',()=>reject(addProp(base,'M  CHG  1   1   1\nM  CHG  1   1  -1'),/重复/));
for(const tag of ['ALS','SUB','UNS','RBC','LIN'])test('V2 query '+tag,()=>reject(addProp(base,`M  ${tag}  1   1   1`),/查询/));
for(const [col,n,val] of [[42,3,1],[45,3,1],[51,3,1]])test('V2 atom query '+col,()=>reject(mutateField(base,4,col,n,val),/查询/));
test('V2 ring-only bond',()=>reject(mutateField(base,6,15,3,1),/TOPO/));
for(const [col,n,bad] of [[34,2,'x'],[36,3,'1.9'],[36,3,8],[39,3,9],[48,3,'x'],[48,3,16],[9,1,'x']])test('V2 malformed atom '+col+':'+bad,()=>reject(mutateField(base,4,col,n,bad)));
test('V2 malformed bond stereo',()=>reject(mutateField(base,6,9,3,'x')));
test('V2 invalid stereo enum',()=>reject(mutateField(base,6,9,3,5)));
test('V2 reaction mapping refused',()=>reject(mutateField(base,4,60,3,1),/映射/));
for(const property of ['CHG=1.9','CHG=oops','CHG=16','RAD=99','RAD=1','MASS=abc','MASS=13junk','MASS=-1','MASS=0','VAL=oops','VAL=1.5','VAL=-2','VAL=15','CFG=4','CHG=1 CHG=2','CHG='])test('V3 invalid '+property,()=>reject(block('CO',true).replace(/(M  V30 1 C[^\n]*)/,'$1 '+property)));
for(const property of ['HCOUNT=1','SUBST=2','UNSAT=1','RBCNT=2','STBOX=1','ATTCHPT=1'])test('V3 query '+property,()=>reject(block('CO',true).replace(/(M  V30 1 C[^\n]*)/,'$1 '+property),/查询|属性/));
for(const symbol of ['[C,N]','NOT [C]','A','Q'])test('V3 atom list '+symbol,()=>reject(block('CO',true).replace('M  V30 1 C ','M  V30 1 '+symbol+' ')));
for(const property of ['TOPO=1','TOPO=2','CFG=7','CFG=x','CFG=1.3','RXCTR=1','ENDPTS=(2 1 2)'])test('V3 bond '+property,()=>reject(block('CO',true).replace(/(M  V30 1 1 1 2[^\n]*)/,'$1 '+property)));
for(const property of ['CHG=1','CHG=-1','MASS=13','VAL=4'])test('V3 valid '+property,()=>assert(parseMolfile(block('CO',true).replace(/(M  V30 1 C[^\n]*)/,'$1 '+property))));
test('noncontiguous V3 IDs and continuation',()=>{
  const mb=block('CO',true).replace('M  V30 1 C ','M  V30 7 C ').replace('M  V30 2 O ','M  V30 42 O ').replace('M  V30 1 1 1 2','M  V30 101 1 7 -\nM  V30 42');
  assert.deepEqual(parseMolfile(mb).bonds.map(b=>[b.a,b.b]),[[0,1]]);
});
test('V3 duplicate atom ID',()=>reject(block('CO',true).replace('M  V30 2 O ','M  V30 1 O ')));
test('V3 count mismatch',()=>reject(block('CO',true).replace('COUNTS 2 1','COUNTS 3 1')));
test('V3 numeric hexadecimal coordinate refused',()=>reject(block('CO',true).replace(/(M  V30 1 C )\S+/,'$10x10')));
test('mixed SDF keeps names, fields, ordering and exact bad-record index',()=>{
  const text='\uFEFF'+base.replace(/^[^\n]*/,'first')+'> <A>\nline1\nline2\n\n> <EMPTY>\n\n$$$$\n\n$$$$\n'+addProp(base,'M  ALS  1  2 F C N')+'$$$$\n'+block('[13CH3]O',true).replace(/^[^\n]*/,'fourth')+'> <Z>\n尾行\n\n$$$$\n';
  const r=parseChemText(text.replace(/\n/g,'\r\n'));
  assert.equal(r.mols.length,2);assert.deepEqual(r.mols.map(m=>m.name),['first','fourth']);assert.equal(r.skipped[0].n,3);
  assert.deepEqual(r.mols[0].props,[['A','line1\nline2'],['EMPTY','']]);assert.deepEqual(r.mols[1].props,[['Z','尾行']]);
});
const graph=n=>({atoms:Array.from({length:n},(_,i)=>({el:'C',x:i,y:0})),bonds:Array.from({length:Math.max(n-1,0)},(_,i)=>({a:i,b:i+1,order:1}))});
for(const n of [998,999,1000])test('atom boundary '+n,()=>{const g=graph(n);assert.match(writeMolfile(g),n>999?/V3000/:/V2000/);assert.equal(parseMolfile(writeMolfile(g)).atoms.length,n);if(n>999)assert.throws(()=>writeMolfile(g,{version:'V2000'}),/999/);});
for(const n of [999,1000])test('independent bond boundary '+n,()=>{const g=graph(500);for(let i=0;g.bonds.length<n;i++)g.bonds.push({a:i%490,b:i%490+2+Math.floor(i/490),order:1});assert.match(writeMolfile(g),n>999?/V3000/:/V2000/);});
test('coordinate overflow selects V3, forced V2 refuses',()=>{const g=graph(2);g.atoms[1].x=1e9;assert.match(writeMolfile(g),/V3000/);assert.throws(()=>writeMolfile(g,{version:'V2000'}),/坐标/);});
test('forced version propagated through MOL and SDF export',()=>{const d=new Doc();addMolToDoc(d,smilesToMol('CO'),{});assert.match(makeMol(d,null,{version:'V3000'}),/V3000/);assert.match(makeSdf(d,null,{version:'V3000'}),/V3000/);assert.match(makeMol(d,null),/V2000/);});
const identityCases=['CCO','[13CH3]O','[2H]O[2H]','C[NH2+]C','CC(=O)[O-].[Na+]','[CH3]','[CH2]','[Si]','[PH]','C[C@H](O)C(=O)O','F/C=C/F','F/C=C\\F','c1ccncc1','c1cc[nH]c1','CN1CCCC1','C1CCCCCCC1','[NH4+].[Cl-]','[18OH]C(=O)C','CC(=[18O])O'];
const oracle=[];
for(const [i,s] of identityCases.entries())for(const version of ['V2000','V3000'])test('independent identity '+i+' '+version,()=>{
  const d=new Doc();addMolToDoc(d,smilesToMol(s),{});const text=makeMol(d,null,{version});assert.equal(canon(text),canon(s));
  const m=parseMolfile(text),d2=new Doc();addMolToDoc(d2,m,{});assert.equal(canon(makeMol(d2,null,{version})),canon(s));
  oracle.push({id:`${i}-${version}`,smiles:s,canonical:canon(s),mol:text});
});
const out=process.argv[2];if(out){fs.mkdirSync(out,{recursive:true});fs.writeFileSync(path.join(out,'results.json'),JSON.stringify({rdkit:RD.version(),results},null,2));fs.writeFileSync(path.join(out,'oracle-inputs.json'),JSON.stringify(oracle,null,2));}
console.log(JSON.stringify({cases:results.length,failed:results.filter(r=>!r.pass)},null,2));if(results.some(r=>!r.pass))process.exitCode=1;
