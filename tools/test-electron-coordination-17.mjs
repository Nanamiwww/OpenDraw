import assert from 'node:assert/strict';
import {createRuntime,permuteInput} from './naming-major-acceptance/runtime.mjs';
import {Doc} from '../frontend/dist/js/model.js';
import {addMolToDoc,smilesToMol} from '../frontend/dist/js/io.js';
import {parseMolfile} from '../frontend/dist/js/molfile.js';
import {makeMol,makeSdf,makeSmiles,makeCdxml,makeSvg,makeEmf} from '../frontend/dist/js/exporter.js';
import {namingGroups,namingSnapshot,namingInputGroup} from '../frontend/dist/js/namer.js';
import {COORD_GEOMETRY_FIELD} from '../frontend/dist/js/pt-geometry.js';
import {structureKey} from '../frontend/dist/js/identity.js';
import {buildScene} from '../frontend/dist/js/render.js';
import {cleanDocument} from '../frontend/dist/js/cleanup.js';

const rt=await createRuntime();
const load=mol=>{const d=new Doc();addMolToDoc(d,mol);return d;};
function input(d) {
  const ids=[...d.atoms.keys()],g=namingGroups(d,ids);
  assert.equal(g.length,1);
  const s=namingSnapshot(d,g[0]);
  assert.ok(s.snapshot,s.reason);
  return namingInputGroup(Doc.fromJSON(s.snapshot),s.group);
}
let passed=0;
function exact(doc,en,zh) {
  const reference=[en,zh];
  for(const d of [doc,Doc.fromJSON(doc.toJSON()),load(parseMolfile(makeSdf(doc)))]) {
    const p=input(d);assert.ok(p.input,p.reason);
    for(const src of [p.input,permuteInput(p.input,7889)]) {
      const result=['en','zh'].map(l=>rt.nameStructure(src,l));
      assert.deepEqual(result.map(r=>r.name),reference,JSON.stringify(result));
    }
  }
  passed++;
}
const rows=[
  ['CC1(C)CCC(C)(C)N1O','2,2,5,5-tetramethylpyrrolidin-1-ol','2,2,5,5-四甲基吡咯烷-1-醇'],
  ['c1ccc(S)cc1','benzenethiol','苯硫酚'],['[S-]c1ccccc1','benzenethiolate','苯硫酚根离子'],
  ['[S]c1ccccc1','phenylsulfanyl radical','苯硫基自由基'],
  ['O=C(c1ccccc1)c1ccccc1','diphenylmethanone','二苯基甲酮'],['OC(c1ccccc1)c1ccccc1','diphenylmethanol','二苯基甲醇'],
  ['N(c1ccccc1)(c1ccccc1)c1ccccc1','N,N-diphenylaniline','N,N-二苯基苯胺'],
  ['[NH+](c1ccccc1)(c1ccccc1)c1ccccc1','N,N-diphenylanilinium','N,N-二苯基苯铵'],
  ['C[n+]1ccc(-c2cc[n+](C)cc2)cc1','1,1′-dimethyl[4,4′-bipyridine]-1,1′-diium','1,1′-二甲基[4,4′-联吡啶]-1,1′-双正离子'],
  ['CN1C=CC(=C2C=CN(C)C=C2)C=C1','1-methyl-4-(1-methylpyridin-4(1H)-ylidene)-1,4-dihydropyridine','1-甲基-4-(1-甲基吡啶-4(1H)-亚基)-1,4-二氢吡啶'],
  ['Cc1ccc(C)cc1','1,4-dimethylbenzene','1,4-二甲基苯'],['[CH2]c1ccc(C)cc1','4-methylbenzyl radical','4-甲基苄基自由基'],
  ['CC1(C)CCC(C)(C)N1[O]','2,2,5,5-tetramethylpyrrolidin-1-oxyl','(2,2,5,5-四甲基吡咯烷-1-基)氧基自由基'],
  ['CC1(C)C[C@@H](O)C(C)(C)N1[O]','(3R)-3-hydroxy-2,2,5,5-tetramethylpyrrolidin-1-oxyl','(3R)-(3-羟基-2,2,5,5-四甲基吡咯烷-1-基)氧基自由基'],
  ['CC1(C)C[C@H](O)C(C)(C)N1[O]','(3S)-3-hydroxy-2,2,5,5-tetramethylpyrrolidin-1-oxyl','(3S)-(3-羟基-2,2,5,5-四甲基吡咯烷-1-基)氧基自由基'],
  ['CC1(C)CCC(C)(C)[15N]1[O]','2,2,5,5-tetramethyl(1-¹⁵N)pyrrolidin-1-oxyl','(2,2,5,5-四甲基(1-¹⁵N)吡咯烷-1-基)氧基自由基'],
  ['[CH2]c1ccccc1','benzyl radical','苄基自由基'],
  ['[CH](c1ccccc1)c1ccccc1','diphenylmethyl radical','二苯基甲基自由基'],
  ['[C](c1c(Cl)cc(Cl)cc1Cl)(c1c(Cl)cc(Cl)cc1Cl)c1c(Cl)cc(Cl)cc1Cl','tris(2,4,6-trichlorophenyl)methyl radical','三(2,4,6-三氯苯基)甲基自由基'],
  ['[S]c1ccc(Cl)cc1','4-chlorophenylsulfanyl radical','4-氯苯硫基自由基'],
  ['[O]c1ccccc1','phenoxyl','苯氧自由基'],['O=C1[CH]C=CC=C1','phenoxyl','苯氧自由基'],
  ['[O-][C](c1ccccc1)c1ccccc1','diphenylmethanone radical anion','二苯基甲酮自由基阴离子'],
  ['O[C](c1ccccc1)c1ccccc1','hydroxydiphenylmethyl radical','羟基二苯基甲基自由基'],
  ['[O-]C1=C[CH]C(=O)C=C1','cyclohexa-2,5-diene-1,4-dione radical anion','环己-2,5-二烯-1,4-二酮自由基阴离子'],
  ['[O-]C1=C2[CH]C=CC=C2C(=O)N1C','2-methyl-1H-isoindole-1,3(2H)-dione radical anion','2-甲基-1H-异吲哚-1,3(2H)-二酮自由基阴离子'],
  ['[N+](c1ccccc1)(c1ccccc1)c1ccccc1','N,N-diphenylaniline radical cation','N,N-二苯基苯胺自由基阳离子'],
  ['[NH+]1c2ccccc2Sc2ccccc21','10H-phenothiazine radical cation','10H-吩噻嗪自由基阳离子'],
  ['C[n+]1ccc([C]2C=CN(C)C=C2)cc1','methyl viologen radical cation','甲基紫精自由基阳离子'],
  ['[C]1(SC=CS1)C2=[S+]C=CS2','tetrathiafulvalene radical cation','四硫富瓦烯自由基阳离子'],
  ['[C-](C#N)(C#N)c1ccc([C](C#N)C#N)cc1','7,7,8,8-tetracyanoquinodimethane radical anion','7,7,8,8-四氰基对苯醌二甲烷自由基阴离子'],
  ['[CH2]c1ccc([CH2])cc1','benzene-1,4-diylbis(methyl radical)','1,4-苯二基双(甲基自由基)'],
  ['[CH2]C[CH2]','propane-1,3-diyl','丙烷-1,3-二基'],
  ['N->[Cu+2](<-N)(<-N)<-N','tetraamminecopper(II)','四氨合铜(II)离子'],
  ['N->[Zn+2](<-N)(<-N)<-O','triammineaquazinc(II)','三氨·水合锌(II)离子'],
  ['N->[Co+3](<-N)(<-N)(<-N)(<-N)<-[Cl-]','pentaamminechloridocobalt(III)','氯·五氨合钴(III)离子'],
  ['O->[Fe+2](<-O)(<-O)(<-O)(<-O)<-O','hexaaquairon(II)','六水合铁(II)离子'],
  ['O->[Cr+3](<-O)(<-O)(<-O)(<-O)<-O','hexaaquachromium(III)','六水合铬(III)离子'],
  ['[Zn+2]12(<-n3ccccc3-c3ccccn3->1)<-n3ccccc3-c3ccccn3->2','bis(2,2′-bipyridine)zinc(II)','二(2,2′-联吡啶)合锌(II)离子'],
  ['[Zn+2]12(<-NCC(=O)[O-]->1)<-NCC(=O)[O-]->2','bis(glycinato)zinc(II)','二(甘氨酸根)合锌(II)'],
  ['[Zn+2]12(<-O=C(C)[O-]->1)<-O=C(C)[O-]->2','bis(acetato-κ²O,O′)zinc(II)','二(乙酸根-κ²O,O′)合锌(II)'],
  ['C[P](C)(C)->[Ag+]<-P(C)(C)C','bis(trimethylphosphane)silver(I)','二(三甲基膦)合银(I)离子'],
  ['[Ru+2]123(<-n4ccccc4-c4ccccn4->1)(<-n4ccccc4-c4ccccn4->2)<-n4ccccc4-c4ccccn4->3','tris(2,2′-bipyridine)ruthenium(II)','三(2,2′-联吡啶)合钌(II)离子'],
  ['[Fe+3]123(<-[O-]C(=O)C(=O)[O-]->1)(<-[O-]C(=O)C(=O)[O-]->2)<-[O-]C(=O)C(=O)[O-]->3','tris(oxalato)ferrate(III)','三(草酸根)合铁(III)酸根离子'],
];
for(const [s,en,zh] of rows) exact(load(smilesToMol(s)),en,zh);
// Starting from the independently checked 1.0.41 NDI/PDI carbonyl fixtures,
// move the one electron along two alternating carbon bonds while keeping all
// charges, H and sigma connectivity. The neutral-parent names must still agree.
for (const s of [
  'CCN1[C]([O-])c2cc(Br)c3c4c(cc(I)c(c24)C1=O)C(=O)N(C)C3=O',
  'CCN1[C]([O-])c2ccc3c4ccc5c6c(ccc(c7ccc(c2c37)C1=O)c46)C(=O)N(C)C5=O',
]) {
  const d=load(smilesToMol(s)), at=id=>d.atoms.get(id);
  const [en,zh]=['en','zh'].map(l=>rt.name(s,l).name);assert.ok(en&&zh);
  const r=[...d.atoms.values()].find(a=>a.rad===1);
  const other=(b,id)=>b.a===id?b.b:b.a;
  const adjacent=id=>d.bondIdsOf(id).map(i=>d.bonds.get(i));
  const first=adjacent(r.id).find(b=>b.order===1 && at(other(b,r.id)).el==='C');
  const n=other(first,r.id),second=adjacent(n).find(b=>b.order===2 && at(other(b,n)).el==='C');
  assert.ok(first&&second);
  first.order=2;second.order=1;r.rad=0;at(other(second,n)).rad=1;d.touch();
  exact(d,en,zh);
}
for(const [s,el,n,en,zh] of [
  ['n1cccc2ccc3cccnc3c12','N',2,'bis(1,10-phenanthroline)zinc(II)','二(1,10-菲咯啉)合锌(II)离子'],
  ['CC(=O)C=C([O-])C','O',2,'bis(pentane-2,4-dionato)zinc(II)','二(乙酰丙酮根)合锌(II)'],
]) {
  const d=new Doc(), zn=d.addAtom(0,0,{el:'Zn',charge:2});
  for(let i=0;i<n;i++) {
    const ligand=smilesToMol(s);
    // Build the actual chelate drawing. The acac ring double bond is a
    // plain ring bond, unlike RDKit's crossed alkene in the free ligand.
    for(const b of ligand.bonds) if(b.stereo==='either') b.stereo='';
    const frag=addMolToDoc(d,ligand,{record:false,center:{x:100*(2*i-1),y:0}});
    for(const id of frag.atoms.filter(id=>d.atoms.get(id).el===el)) d.addBond(id,zn.id,{order:9});
  }
  exact(d,en,zh);
  const bond=[...d.bonds.values()].find(e=>e.order===9);d.removeBond(bond.id);
  const incomplete=input(d);assert.ok(incomplete.reason||!rt.nameStructure(incomplete.input,'en').ok);
}
const copper=load(smilesToMol(rows.find(([s])=>s.includes('Cu+2'))[0]));
const cu=[...copper.atoms.values()].find(a=>a.el==='Cu');
// RDKit 2026 no longer marks the odd d electron of a coordinated ion. Drawings
// made with earlier versions carry the mark and are named the same.
assert.equal(cu.rad,0);
cu.rad=1;copper.touch();
exact(copper,'tetraamminecopper(II)','四氨合铜(II)离子');
const stored=load(parseMolfile(makeSdf(copper)));
assert.equal([...stored.atoms.values()].find(a=>a.el==='Cu').rad,1);
cu.rad=0;copper.touch();
exact(copper,'tetraamminecopper(II)','四氨合铜(II)离子');
for(const [s,en,zh] of [['N(=O)[O-]','nitrito-κN','亚硝酸根-κN'],['[O-]N=O','nitrito-κO','亚硝酸根-κO'],['N#C[S-]','thiocyanato-κN','硫氰酸根-κN'],['[S-]C#N','thiocyanato-κS','硫氰酸根-κS']])
  exact(load(smilesToMol('N->[Co+3](<-N)(<-N)(<-N)(<-N)<-'+s)),'pentaammine('+en+')cobalt(III)','('+zh+')·五氨合钴(III)离子');
const fixtures=[
  ['N->[Pd+2](<-N)(<-[Cl-])<-[Cl-]', ['square-cis','square-trans'],'diamminedichloridopalladium(II)','二氯·二氨合钯(II)',['cis','trans'],['顺','反']],
  ['N->[Co+3](<-N)(<-N)(<-N)(<-[Cl-])<-[Cl-]', ['oct-cis','oct-trans'],'tetraamminedichloridocobalt(III)','二氯·四氨合钴(III)离子',['cis','trans'],['顺','反']],
  ['N->[Co+3](<-N)(<-N)(<-[Cl-])(<-[Cl-])<-[Cl-]', ['fac','mer'],'triamminetrichloridocobalt(III)','三氯·三氨合钴(III)',['fac','mer'],['面','经']],
  ['[Co+3]123(<-NCCN->1)(<-NCCN->2)<-NCCN->3',['delta','lambda'],'tris(ethane-1,2-diamine)cobalt(III)','三(乙二胺)合钴(III)离子',['Δ','Λ'],['Δ','Λ']],
];
function checkPrinted(doc,tag,shown,only=null) {
  assert.equal(buildScene(doc,{only}).items.some(item=>item.s===tag+'-'),shown);
  assert.equal(makeSvg(doc,only).includes('>'+tag+'-<'),shown);
  assert.equal(Buffer.from(makeEmf(doc,only)).includes(Buffer.from(tag+'-','utf16le')),shown);
}
for(const [s,values,en,zh,enTags,zhTags] of fixtures) {
  const mol=smilesToMol(s), keys=[];
  for(const [i,value] of values.entries()) {
    mol.props=[[COORD_GEOMETRY_FIELD,value]];
    const doc=load(mol), ids=[...doc.atoms.keys()];
    const check=d=>exact(d,enTags[i]+'-'+en,zhTags[i]+'-'+zh);
    check(doc);
    keys.push(structureKey(doc,ids));
    checkPrinted(doc,enTags[i],true);
    const bond=[...doc.bonds.values()].find(b=>b.order===9);
    checkPrinted(doc,enTags[i],false,{atoms:new Set(ids),bonds:new Set([...doc.bonds.keys()].filter(id=>id!==bond.id)),texts:new Set(),arrows:new Set()});
    [bond.a,bond.b]=[bond.b,bond.a];doc.touch();
    checkPrinted(doc,enTags[i],false);assert.equal(doc.records.values().next().value.props[0][1],value);
    [bond.a,bond.b]=[bond.b,bond.a];doc.touch();
    checkPrinted(doc,enTags[i],true);
    const missing=doc.clone();missing.removeBond(bond.id);
    checkPrinted(missing,enTags[i],false);
    const wrongLigand=doc.clone(), donor=wrongLigand.atoms.get(bond.a);
    donor.el=donor.el==='N'?'O':'N';donor.hc=null;wrongLigand.touch();
    checkPrinted(wrongLigand,enTags[i],false);
    assert.deepEqual(wrongLigand.records.values().next().value.props,[[COORD_GEOMETRY_FIELD,value]]);
    const frag=doc.extract({atoms:ids}),copy=new Doc();copy.insertFragment(frag);check(copy);
    const incomplete=ids.slice(1);
    assert.throws(()=>doc.extract({atoms:incomplete}),/完整/);
    assert.throws(()=>makeMol(doc),/几何/);assert.throws(()=>makeSmiles(doc),/几何/);assert.throws(()=>makeCdxml(doc),/几何/);
    const clean=cleanDocument(doc,doc.fragments());assert.equal(clean.failed.length,0);assert.equal(clean.changed+clean.unchanged,1);check(doc);
  }
  assert.notEqual(keys[0],keys[1]);
  mol.props=[];exact(load(mol),en,zh);
  const wrong=values[0]==='fac'?'delta':'fac';
  mol.props=[[COORD_GEOMETRY_FIELD,wrong]];
  const mismatched=load(mol);
  checkPrinted(mismatched,wrong==='delta'?'Δ':wrong,false);
  assert.equal(mismatched.records.values().next().value.props[0][1],wrong);
  mol.props=[[COORD_GEOMETRY_FIELD,'unrecognised']]; assert.ok(input(load(mol)).reason);
}
for(const s of ['[O]c1ccccc1[O]','[13CH2]c1ccccc1','[O-]C[CH2]','CC1(C)CC([15NH2])CC(C)(C)N1[O]','[15NH3]->[Ag+]<-N',
  'N->[Zn+2](<-N)<-O','N->[Co+3](<-N)(<-N)(<-N)(<-N)<-N[O]']) {
  for(const lang of ['zh','en']) assert.equal(rt.name(s,lang).ok,false,s);
}

// The isolated ion and its complete salt are different drawing selections.
// Check formula-unit charge directly and repeat the names after record I/O.
const feOx = ox => '[Fe+'+ox+']123(<-[O-]C(=O)C(=O)[O-]->1)(<-[O-]C(=O)C(=O)[O-]->2)<-[O-]C(=O)C(=O)[O-]->3';
const saltCases=[
  {host:'[Ru+2]123(<-n4ccccc4-c4ccccn4->1)(<-n4ccccc4-c4ccccn4->2)<-n4ccccc4-c4ccccn4->3',counter:'F[P-](F)(F)(F)(F)F',charge:2,
   ion:['tris(2,2′-bipyridine)ruthenium(II)','三(2,2′-联吡啶)合钌(II)离子'],
   salt:['tris(2,2′-bipyridine)ruthenium(II) bis(hexafluorophosphate)','六氟磷酸三(2,2′-联吡啶)合钌(II)']},
  {host:feOx(3),counter:'[K+]',charge:-3,ion:['tris(oxalato)ferrate(III)','三(草酸根)合铁(III)酸根离子'],
   salt:['tripotassium tris(oxalato)ferrate(III)','三(草酸根)合铁(III)酸三钾']},
  {host:feOx(2),counter:'[K+]',charge:-4,ion:['tris(oxalato)ferrate(II)','三(草酸根)合铁(II)酸根离子'],
   salt:['tetrapotassium tris(oxalato)ferrate(II)','三(草酸根)合铁(II)酸四钾']},
  {host:'[C]1(SC=CS1)C2=[S+]C=CS2',counter:'[Cl-]',charge:1,ion:['tetrathiafulvalene radical cation','四硫富瓦烯自由基阳离子'],
   salt:['tetrathiafulvalene radical cation—chloride (1/1)','四硫富瓦烯自由基阳离子·氯离子(1/1)']},
  {host:'[C-](C#N)(C#N)c1ccc([C](C#N)C#N)cc1',counter:'[Na+]',charge:-1,
   ion:['7,7,8,8-tetracyanoquinodimethane radical anion','7,7,8,8-四氰基对苯醌二甲烷自由基阴离子'],
   salt:['sodium—7,7,8,8-tetracyanoquinodimethane radical anion (1/1)','钠离子·7,7,8,8-四氰基对苯醌二甲烷自由基阴离子(1/1)']},
];
const net=atoms=>atoms.reduce((n,a)=>n+a.charge,0);
for(const {host,counter,charge,ion,salt} of saltCases) {
  const n=Math.abs(charge), parent=load(smilesToMol(host));
  assert.equal(net([...parent.atoms.values()]),charge);
  exact(parent,...ion);
  const document=load(smilesToMol(host+('.'+counter).repeat(n)));
  const components=input(document).input.components;
  assert.equal(components.length,n+1);
  assert.equal(components.reduce((q,c)=>q+net(c.atoms),0),0);
  assert.deepEqual(components.map(c=>net(c.atoms)).sort((a,b)=>a-b),
    [charge,...Array(n).fill(-Math.sign(charge))].sort((a,b)=>a-b));
  exact(document,...salt);
  for(const wrong of [n-1,n+1].filter(x=>x>0)) {
    const doc=load(smilesToMol(host+('.'+counter).repeat(wrong)));
    assert.notEqual(net([...doc.atoms.values()]),0);
    for(const lang of ['en','zh']) assert.match(rt.nameStructure(input(doc).input,lang).reason,/电荷之和不为零/);
  }
}
const tcnq=saltCases.at(-1);
const magnesiumSalt=load(smilesToMol('[Mg+2].'+tcnq.host+'.'+tcnq.host));
exact(magnesiumSalt,'magnesium—'+tcnq.ion[0]+' (1/2)','镁离子·'+tcnq.ion[1]+'(1/2)');
for(const s of ['[Mg+2].'+tcnq.host,'[Mg+2].'+tcnq.host+'.'+tcnq.host+'.'+tcnq.host,
  'C1=CSC(=C2SC=CS2)S1.[Cl-]','N#CC(C#N)=C1C=CC(=C(C#N)C#N)C=C1.[Na+]']) {
  for(const lang of ['en','zh']) assert.equal(rt.name(s,lang).ok,false,s);
}
// In glycinato compare two genuinely different donor arrangements on
// exactly the same ligand and at the same total charge/coordination number.
const glycinate='[Zn+2]12(<-NCC(=O)[O-]->1)<-NCC(=O)[O-]->2';
const ooGlycinate='[Zn+2]12(<-O=C(CN)[O-]->1)<-O=C(CN)[O-]->2';
for (const [s,expectedDonors,accepted] of [[glycinate,'N,N,O,O',true],[ooGlycinate,'O,O,O,O',false]]) {
  const d=load(smilesToMol(s)),g=input(d).input;
  assert.equal(net(g.atoms),0);
  assert.equal(g.bonds.filter(b=>b.order===9).map(b=>g.atoms[b.a].el).sort().join(','),expectedDonors);
  assert.deepEqual(g.atoms.map(a=>a.el).sort(),['C','C','C','C','N','N','O','O','O','O','Zn']);
  for(const l of ['en','zh']) assert.equal(rt.nameStructure(g,l).ok,accepted);
}
console.log(passed+' bilingual structure/geometry cases through native, SDF, worker payload and reordered atom/bond graphs; unsupported and incomplete inputs refused.');
