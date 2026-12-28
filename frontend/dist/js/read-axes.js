// Record metadata travels with the molecular graph, including in the
// worker response. A SMILES alone is not the result of a stereo lookup.
import {parseSmiles} from './smiles.js';
import {stereoPair,stereoElement} from './stereo-axes.js';
const phane='c1cc2ccc1CCc1ccc(cc1)CC2';
const arms=[
  ['氟','fluoro','F'],['氯','chloro','Cl'],['溴','bromo','Br'],['碘','iodo','I'],
  ['甲基','methyl','C'],['乙基','ethyl','CC'],['异丙基','isopropyl','CC(C)'],
  ['甲氧基','methoxy','CO'],['乙氧基','ethoxy','CCO'],['硝基','nitro','[O-][N+](=O)'],
  ['三氟甲基','trifluoromethyl','FC(F)(F)'],['乙炔基','ethynyl','C#C'],
  ['乙烯基','vinyl','C=C'],['氨基','amino','N'],['羟基','hydroxy','O'],['氰基','cyano','N#C'],
];
function special(value){
  const s=value.toLowerCase().replace(/[′’]/g,"'").replace(/[‐‑–−]/g,'-');
  if(["1,1'-联萘-2,2'-二酚","[1,1'-联萘]-2,2'-二酚","[1,1'-binaphthalene]-2,2'-diol"].includes(s))
    return 'Oc1ccc2ccccc2c1-c1c(O)ccc2ccccc12';
  const zh='1,4(1,4)-二苯杂环六蕃', en='1,4(1,4)-dibenzenacyclohexaphan';
  if([zh,en+'e','[2.2]对环芳烷','[2.2]paracyclophane'].includes(s))return phane;
  for(const [z,e,a] of arms)if(['1²-'+z+'-'+zh,'1²-'+e+'-'+en+'e',
      '4-'+z+'[2.2]对环芳烷','4-'+e+'[2.2]paracyclophane'].includes(s))return a+phane;
  for(const [z,e,a,unelided] of [['胺','amine','N'],['酚','ol','O'],['甲酸','carboxylic acid','O=C(O)',true],
      ['甲醛','carbaldehyde','O=C',true],['甲腈','carbonitrile','N#C',true]]){
    if([zh+'-1²-'+z,en+(unelided?'e':'')+'-1²-'+e].includes(s))return a+phane;
  }
}
export async function readAxes(value,readBase){
  const m=/^\(\s*([RS][ₐₚap]|P|M)\s*\)[‐‑–−-](.+)$/u.exec(value);
  const name=m?m[2]:value;
  const raw=special(name);
  if(!raw&&!m)return;
  const result=raw?{smiles:raw,ambiguous:false}:await readBase(name);
  if(!m)return result;
  const fail={smiles:'',code:'locants',rest:value};
  if(!result?.smiles||result.ambiguous||result.geometry||result.eta5||/[.@/\\|]/.test(result.smiles))return fail;
  const pair=stereoPair(m[1].replace('ₐ','a').replace('ₚ','p'));
  try {
    const {atoms,bonds,kekuleFailed}=parseSmiles(result.smiles);
    if(kekuleFailed||atoms.length>200)return fail;
    const at=atoms.map(a=>({...a,nb:[]}));
    for(const {a,b,order:o} of bonds){at[a].nb.push({to:b,o});at[b].nb.push({to:a,o});}
    const target=stereoElement({at});
    if(target&&target.field===pair[0])return {...result,axis:pair[1]};
  }catch{}
  return fail;
}
