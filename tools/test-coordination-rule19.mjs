import assert from 'node:assert/strict';
import { createRuntime, permuteInput } from './naming-major-acceptance/runtime.mjs';
import { Doc } from '../frontend/dist/js/model.js';
import { addMolToDoc, parseChemText, smilesToMol } from '../frontend/dist/js/io.js';
import { makeSdf } from '../frontend/dist/js/exporter.js';
import { namingGroups, namingInputGroup, namingSnapshot } from '../frontend/dist/js/namer.js';
import { buildScene } from '../frontend/dist/js/render.js';
import { callTool } from '../mcp/chemistry.mjs';

// Each arrow in a free ligand closes one numbered ring to the same metal.
// Other ring closures in these independent inputs start at 7.
function complex(centre, ...ligands) {
  let sites = 0;
  const parts = ligands.map(s => s.replaceAll('@', () => '->' + (++sites)));
  return '[' + centre + ']' + '123456'.slice(0, sites) + '.' + parts.join('.');
}
const copies = (n, ligand) => Array(n).fill(ligand);
const CN = 'N#[C-]@', water = 'O@', ammonia = 'N@', chlorido = '[Cl-]@';
const nitrate = 'O=[N+]([O-])[O-]', edta = 'N@(CC(=O)[O-]@)(CC(=O)[O-]@)CCN@(CC(=O)[O-]@)CC(=O)[O-]@';
const edtaEn = '[2,2′,2″,2‴-(ethane-1,2-diyldinitrilo-κ²N)tetraacetato-κ⁴O]';
const edtaZh = '(乙二胺四乙酸根-κ⁶N,N′,O,O′,O″,O‴)';
const pic = '[O-]@C(=O)c7ccccn@7', dipic = '[O-]@C(=O)c7cccc(C(=O)[O-]@)n@7';
const terpy = 'c7ccn@c(-c8cccc(-c9ccccn@9)n@8)c7';
const sulfoxideO = 'CS(C)=O@', sulfoxideS = 'C[S]@(C)=O';
const dien = 'N@CCN@CCN@';
const cobaltCarbonate = complex('Co+3', ...copies(4,ammonia), '[O-]@C(=O)[O-]@');
const zImidazole = complex('Zn+2','[nH]7cn@cc7','n@7c[nH]cc7','[O-]@[N+]([O-])=O','[O-][N+]([O-])=O@');

const cases = [];
function positive(s, en, zh) { cases.push({s,en,zh}); }
for (const [centre, n, count, metal, zhMetal, potassium] of [
  ['Ag+',2,'di','argentate(I)','银(I)',1], ['Cu+',2,'di','cuprate(I)','铜(I)',1],
  ['Ni+2',4,'tetra','nickelate(II)','镍(II)',2], ['Zn+2',4,'tetra','zincate(II)','锌(II)',2],
  ['Pd+2',4,'tetra','palladate(II)','钯(II)',2], ['Pt+2',4,'tetra','platinate(II)','铂(II)',2],
  ['Fe+2',6,'hexa','ferrate(II)','铁(II)',4], ['Fe+3',6,'hexa','ferrate(III)','铁(III)',3],
  ['Co+3',6,'hexa','cobaltate(III)','钴(III)',3], ['Cr+3',6,'hexa','chromate(III)','铬(III)',3],
]) {
  const ion = complex(centre, ...copies(n, CN));
  const en = count + 'cyanido' + metal, zh = ({2:'二',4:'四',6:'六'})[n] + '氰合' + zhMetal + '酸';
  positive(ion,en,zh+'根离子');
  positive(ion + '.[K+]'.repeat(potassium), ['','potassium','dipotassium','tripotassium','tetrapotassium'][potassium]+' '+en,zh+'钾');
}
for (const [label, zhLabel, mono, bis] of [
  ['carbonato','碳酸根','[O-]@C([O-])=O','[O-]@C(=O)[O-]@'],
  ['nitrato','硝酸根','[O-]@[N+]([O-])=O','[O-]@[N+](=O)[O-]@'],
  ['sulfato','硫酸根','[O-]@S([O-])(=O)=O','[O-]@S(=O)(=O)[O-]@'],
]) {
  positive(complex('Co+3',...copies(5,ammonia),mono),'pentaammine('+label+'-κO)cobalt(III)','('+zhLabel+'-κO)·五氨合钴(III)离子');
  positive(complex('Co+3',...copies(4,ammonia),bis),'tetraammine('+label+'-κ²O,O′)cobalt(III)','('+zhLabel+'-κ²O,O′)·四氨合钴(III)离子');
}
positive(cobaltCarbonate+'.'+nitrate,'tetraammine(carbonato-κ²O,O′)cobalt(III) nitrate','硝酸(碳酸根-κ²O,O′)·四氨合钴(III)');
positive(zImidazole,'bis(imidazole-κN³)bis(nitrato-κO)zinc(II)','二(硝酸根-κO)·二(咪唑-κN³)合锌(II)');
positive(complex('Ru+2',chlorido,chlorido,sulfoxideO,...copies(3,sulfoxideS)),
  'dichlorido(dimethyl sulfoxide-κO)tris(dimethyl sulfoxide-κS)ruthenium(II)','二氯·(二甲基亚砜-κO)·三(二甲基亚砜-κS)合钌(II)');
positive(complex('Ru+2',water,water,chlorido,sulfoxideS,pic),'diaquachlorido(dimethyl sulfoxide-κS)(pyridine-2-carboxylato-κ²N,O)ruthenium(II)',
  '氯·二水·(吡啶-2-羧酸根-κ²N,O)·(二甲基亚砜-κS)合钌(II)');
for (const [locant, ring] of [['2','Cc7ccccn@7'],['3','Cc7cccn@c7'],['4','Cc7ccn@cc7'],['2,6','Cc7cccc(C)n@7'],['3,5','Cc7cn@cc(C)c7']]) {
  const dimethyl = locant.includes(',') ? 'di' : '', diZh = dimethyl ? '二' : '';
  positive(complex('Zn+2',chlorido,chlorido,ring,ring),
    'dichloridobis('+locant+'-'+dimethyl+'methylpyridine-κN)zinc(II)','二氯·二('+locant+'-'+diZh+'甲基吡啶-κN)合锌(II)');
}
positive(complex('Ag+','Cc7ccn@cc7','Cc7ccccn@7'),'(2-methylpyridine-κN)(4-methylpyridine-κN)silver(I)',
  '(2-甲基吡啶-κN)·(4-甲基吡啶-κN)合银(I)离子');
positive(complex('Fe+2',terpy,terpy)+'.[Cl-].[Cl-]','bis(2,2′:6′,2″-terpyridine-κ³N,N′,N″)iron(II) dichloride','氯化二(2,2′:6′,2″-三联吡啶-κ³N,N′,N″)合铁(II)');
positive(complex('Zn+2',water,water,pic,pic),'diaquabis(pyridine-2-carboxylato-κ²N,O)zinc(II)','二水·二(吡啶-2-羧酸根-κ²N,O)合锌(II)');
positive(complex('Cr+3',dipic,dipic)+'.[NH4+]','ammonium bis(pyridine-2,6-dicarboxylato-κ³O,N,O′)chromate(III)','二(吡啶-2,6-二羧酸根-κ³O,N,O′)合铬(III)酸铵');
positive(complex('Ni+2',dien,dien),'bis(diethylenetriamine-κ³N)nickel(II)','二(二乙烯三胺-κ³N)合镍(II)离子');
positive(complex('Cu+2','N@CCN@CCN@CCN@'),'(triethylenetetramine-κ⁴N)copper(II)','(三乙烯四胺-κ⁴N)合铜(II)离子');
positive(complex('Ni+2','N@CCN@(CCN@)CCN@',water,water),'diaqua[tris(2-aminoethyl)amine-κ⁴N]nickel(II)','二水·[三(2-氨基乙基)胺-κ⁴N]合镍(II)离子');
for (const [chain, label, zh] of [
  ['N@7CCN@CCN@CCN@CC7','1,4,7,10-tetraazacyclododecane','1,4,7,10-四氮杂环十二烷'],
  ['N@7CCN@CCCN@CCN@CCC7','1,4,8,11-tetraazacyclotetradecane','1,4,8,11-四氮杂环十四烷'],
]) positive(complex('Ni+2',chain),'('+label+'-κ⁴N)nickel(II)','('+zh+'-κ⁴N)合镍(II)离子');
positive(complex('Co+3','[O-]@C(=O)CN@CC(=O)[O-]@',dien),'(diethylenetriamine-κ³N)(iminodiacetato-κ³O,N,O′)cobalt(III)',
  '(亚氨基二乙酸根-κ³O,N,O′)·(二乙烯三胺-κ³N)合钴(III)离子');
positive(complex('Cu+2','N@(CC(=O)[O-]@)(CC(=O)[O-]@)CC(=O)[O-]@')+'.[Na+]',
  'sodium (nitrilotriacetato-κ⁴N,O,O′,O″)cuprate(II)','(氨三乙酸根-κ⁴N,O,O′,O″)合铜(II)酸钠');
for (const [centre,en,zh,k] of [['Co+3','cobaltate(III)','钴(III)',1],['Zn+2','zincate(II)','锌(II)',2],['Ni+2','nickelate(II)','镍(II)',2]]) {
  const ion = complex(centre,edta);
  positive(ion,edtaEn+en,edtaZh+'合'+zh+'酸根离子');
  positive(ion+'.[Na+]'.repeat(k),(k===1?'sodium':'disodium')+' '+edtaEn+en,edtaZh+'合'+zh+'酸'+(k===1?'':'二')+'钠');
}

const baseline = process.argv[2] ? await createRuntime(process.argv[2]) : null;
const rt = await createRuntime();
const NAME = 'opendraw_name_structure';
function document(mol) { const d = new Doc(); addMolToDoc(d,mol); return d; }
function workerInput(doc) {
  const groups = namingGroups(doc,[...doc.atoms.keys()]);
  assert.equal(groups.length,1);
  const snapshot = namingSnapshot(doc,groups[0]);
  assert.ok(snapshot.snapshot,snapshot.reason);
  return namingInputGroup(Doc.fromJSON(snapshot.snapshot),snapshot.group);
}
function checkInput(input,names,label) {
  for (const lang of ['en','zh']) {
    const result = rt.nameStructure(input,lang);
    assert.equal(result.name,names[lang],label+' '+(result.reason || result.name));
  }
}
async function mcp(format,structure) { return callTool(NAME,{format,structure}); }
async function checkCase({s,en,zh}) {
  const expected = {en,zh}, doc = document(smilesToMol(s));
  const prepared = workerInput(doc);
  assert.ok(prepared.input,prepared.reason || s);
  checkInput(prepared.input,expected,s);
  checkInput(permuteInput(prepared.input,11919),expected,s);
  const sdf = makeSdf(doc);
  checkInput(workerInput(document(parseChemText(sdf).mols[0])).input,expected,s);
  for (const [format,structure] of [['smiles',s],['sdf',sdf]]) {
    const response = await mcp(format,structure);
    assert.deepEqual(response.structuredContent.names,expected,JSON.stringify(response.structuredContent)+' '+s);
  }
}
for (const row of cases) await checkCase(row);
await checkCase({s:complex('Pt+2',chlorido,chlorido,'N@CCN@'),
  en:'dichlorido(ethane-1,2-diamine)platinum(II)',zh:'二氯·乙二胺合铂(II)'});
await checkCase({s:complex('Co+3',...copies(4,ammonia),'n@7ccccc7-c7ccccn@7'),
  en:'tetraammine(2,2′-bipyridine)cobalt(III)',zh:'四氨·2,2′-联吡啶合钴(III)离子'});

// Build a donor arrow with the same model operations used by the editor,
// then move its donor end from S to O and make one methyl H explicit.
const native = new Doc();
const add = (x,y,el,charge=0) => native.addAtom(x,y,{el,charge}).id;
const silver = add(0,0,'Ag',1), aqua = add(-30,0,'O'), sulfur = add(30,0,'S');
const oxygen = add(50,-20,'O'), methyl = add(50,20,'C'), methyl2 = add(15,25,'C');
native.addBond(aqua,silver,{order:9});
const movable = native.addBond(sulfur,silver,{order:9});
native.addBond(sulfur,oxygen,{order:2});
native.addBond(sulfur,methyl); native.addBond(sulfur,methyl2);
for (const [donor,letter] of [[sulfur,'S'],[oxygen,'O']]) {
  movable.a=donor;
  native.touch();
  const expected={en:'aqua(dimethyl sulfoxide-κ'+letter+')silver(I)',zh:'水·(二甲基亚砜-κ'+letter+')合银(I)离子'};
  checkInput(workerInput(native).input,expected,'drawn DMSO '+letter);
  if (letter==='S') native.addBond(methyl,add(80,35,'H'));
}

const geometryCases = [
  [complex('Pd+2',chlorido,chlorido,'Cc7ccn@cc7','Cc7ccn@cc7'),
    'dichloridobis(4-methylpyridine-κN)palladium(II)','二氯·二(4-甲基吡啶-κN)合钯(II)',
    [['square-cis','cis','顺'],['square-trans','trans','反']]],
  [complex('Cr+3',pic,pic,pic),'tris(pyridine-2-carboxylato-κ²N,O)chromium(III)','三(吡啶-2-羧酸根-κ²N,O)合铬(III)',
    [['delta','Δ','Δ'],['lambda','Λ','Λ']]],
];
for (const [s,en,zh,declarations] of geometryCases) {
  checkInput(workerInput(document(smilesToMol(s))).input,{en,zh},'undeclared geometry');
  for (const [value,eng,chn] of declarations) {
    const mol=smilesToMol(s);
    mol.props=[['OPENDRAW_COORD_GEOMETRY',value]];
    const doc=document(mol), names={en:eng+'-'+en,zh:chn+'-'+zh};
    assert.ok(buildScene(doc).items.some(item=>item.s===eng+'-'),value);
    for (const atom of doc.atoms.values()) atom.x=-atom.x;
    doc.touch();
    checkInput(workerInput(doc).input,names,value);
    assert.deepEqual((await mcp('sdf',makeSdf(doc))).structuredContent.names,names);
  }
}

const equivalent = [
  [cobaltCarbonate,complex('Co+3',...copies(4,ammonia),'O@=C([O-]@)[O-]')],
  [complex('Co+3',...copies(4,ammonia),'[O-]@[N+](=O)[O-]@'),complex('Co+3',...copies(4,ammonia),'O@=[N+]([O-]@)[O-]')],
  [complex('Co+3',...copies(4,ammonia),'[O-]@S(=O)(=O)[O-]@'),complex('Co+3',...copies(4,ammonia),'O@=S(=O@)([O-])[O-]')],
  [complex('Co+3',...copies(4,ammonia),'[O-]@S(=O)(=O)[O-]@'),complex('Co+3',...copies(4,ammonia),'[O-]@[S+2]([O-])([O-])[O-]@')],
  [complex('Co+3',...copies(4,ammonia),'[O-]@S(=O)(=O)[O-]@'),complex('Co+3',...copies(4,ammonia),'[O-]@[S+]([O-])(=O@)[O-]')],
  [complex('Co+3',edta),complex('Co+3',edta.replaceAll('C(=O)[O-]@','C(=O@)[O-]'))],
  [complex('Ru+2',chlorido,chlorido,sulfoxideO,...copies(3,sulfoxideS)),complex('Ru+2',chlorido,chlorido,'C[S+](C)[O-]@',...copies(3,'C[S+]@(C)[O-]'))],
];
for (const [reference, other] of equivalent) {
  const row = cases.find(c => c.s===reference);
  assert.ok(row,reference);
  await checkCase({...row,s:other});
}

const rejected = [
  complex('Ag+','[C-]#N@','[C-]#N@'), // N-bound CN, different attachment
  complex('Ag+',CN,'N#C@'), // neutral HCN
  complex('Ag+',CN,'N#[13C-]@'),
  complex('Fe+3',...copies(5,CN)), // incomplete sphere
  complex('Fe+2',...copies(6,CN))+'.[K+].[K+].[K+]', // missing fourth cation
  complex('Zn+2','N@CCNCCN@',water,water), // partially coordinated dien
  complex('Cu+2',edta.replace('CC(=O)[O-]@','CC(=O)O@')),
  complex('Ni+2','N@(CC(=O)[O-]@)(CC(=O)[O-])CCN@(CC(=O)[O-]@)CC(=O)[O-]@',water),
  complex('Ag+','[nH+]@7ccccc7',water),
  complex('Co+3',...copies(4,ammonia),'O=C(O@)[O-]@'), // bicarbonate
  complex('Zn+2',...copies(3,water),'[O-]S(=O)(=O)O@'), // hydrogen sulfate
  complex('Zn+2',...copies(3,water),'[O-]S(=O)(=O)OC@'), // sulfate ester via carbon
  complex('Zn+2',...copies(3,water),'O=C(C)[NH2]@'),
  complex('Zn+2',...copies(3,water),'CS(=O)C@'), // methyl C instead of O or S
  complex('Pt+2',chlorido,sulfoxideS,pic), // four unlike donors, unresolved Pt stereochemical unit
  'N#[C-]->[Ag+]<-N#C->[Ag+]<-[C-]#N', // shared two-centre component
  '[Ag+]12.N#[C-]->1.N#[C-]<-2', // reversed arrow
];
for (const s of rejected) {
  const response = await mcp('smiles',s);
  assert.ok(response.isError,'unexpectedly named '+s+' '+JSON.stringify(response.structuredContent));
}
// A record field cannot confer tris(bidentate) helicity on one hexadentate
// ligand. Arbitrary isotope or ligand-radical labels also invalidate the template.
for (const [s,field,value] of [
  [complex('Co+3',edta),'OPENDRAW_COORD_GEOMETRY','delta'],
  [cobaltCarbonate,'OPENDRAW_COORD_GEOMETRY','fac'],
]) {
  const mol = smilesToMol(s); mol.props = [[field,value]];
  assert.ok((await mcp('sdf',makeSdf(document(mol)))).isError);
}
const drawn = document(smilesToMol(complex('Co+3',edta)));
const atom = [...drawn.atoms.values()].find(a=>a.el==='C');
for (const [key,value] of [['iso',13],['rad',1]]) {
  const copy = Doc.fromJSON(drawn.toJSON());
  copy.atoms.get(atom.id)[key] = value; copy.touch();
  const r = workerInput(copy);
  assert.ok(r.reason || !rt.nameStructure(r.input,'en').ok);
}
const deuterated=Doc.fromJSON(native.toJSON());
[...deuterated.atoms.values()].find(a=>a.el==='H').iso=2;
deuterated.touch();
assert.ok((await mcp('sdf',makeSdf(deuterated))).isError);
for (const stereoLigand of ['CC(F)(Cl)C#N->[Ag+]<-O','C[C@](F)(Cl)C#N->[Ag+]<-O']) {
  const doc=document(smilesToMol(stereoLigand));
  const methyl=[...doc.atoms.values()].find(a=>a.el==='C' && doc.neighbors(a.id).length===1);
  doc.addBond(methyl.id,doc.addAtom(methyl.x+26,methyl.y+18,{el:'H'}).id);
  const prepared=workerInput(doc);
  if (stereoLigand.includes('@')) assert.match(prepared.reason,/立体/);
  else {
    assert.ok(prepared.input.cip.atoms.some(([i,tag])=>prepared.input.atoms[i].el==='C' && tag.includes('?')));
    assert.equal(rt.nameStructure(prepared.input,'en').ok,false);
  }
  assert.ok((await mcp('sdf',makeSdf(doc))).isError);
}
if (baseline) {
  assert.equal(baseline.name('CCO','en').version,18,'expected released rule 18 source');
  for (const {s} of cases) for (const lang of ['en','zh']) assert.equal(baseline.name(s,lang).ok,false,s);
}
console.log(cases.length+' distinct ion, complex or salt fixtures; 2 native donor edits; 2 additional complexes with 4 explicit geometries; '+equivalent.length+' equivalent Lewis drawings; '+
  (rejected.length+7)+' refusal checks; desktop worker input, atom/bond permutations, SDF and MCP verified'+(baseline?' against rule 18':''));
