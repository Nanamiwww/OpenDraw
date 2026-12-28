// Deterministic, locally enumerated R-site matrices. Each row is a complete
// copy of the seed. All occurrences of the same R label use the same group.
import {tr} from './locale-core.js';
import {constrain,splitChoices} from './markush.js';
import {rSites,seriesProducts,substituent} from './substituents.js';
import {makeQuery,fields} from './analysis-rdkit.js';
import {propertyValues,propertyFields} from './aqueous.js';
import {rdkit} from './rdkit.js';
import {docToMolfile} from './io.js';
import {summarize,siFormulaText} from './chem.js';
import {namingInput} from './namer.js';
import {bilingualName} from './naming-pair.js';

export const MAX_COMBINATIONS=4096;
export const MAX_CANVAS=64;
export function combinations(columns,values,stem='S',rules=[]){
  if(!columns.length||columns.length>12||values.length!==columns.length||
    !columns.every(k=>/^R(?:[1-9]\d{0,2})?$/.test(k))||new Set(columns).size!==columns.length)
    throw Error(tr('请核对 R 基位点'));
  if(!/^[\p{L}][\p{L}\p{N}._-]{0,15}$/u.test(stem))throw Error(tr('编号前缀须以字母或汉字开头，最多 16 个字符'));
  const lists=values.map(splitChoices);
  const size=lists.reduce((n,a)=>n*a.length,1);
  if(!size||size>MAX_COMBINATIONS)throw Error(tr('请输入 1 至 4096 组组合'));
  const keep=constrain(columns,lists,rules),rows=[],len=Math.max(3,String(size).length);
  let index=0;
  const visit=(path,i)=>{
    if(i===lists.length){
      // Keep product IDs stable when restrictions are changed.
      index++;
      if(keep(path))rows.push([stem+String(index).padStart(len,'0'),...path]);
    }
    else for(const value of lists[i])visit([...path,value],i+1);
  };
  visit([],0);
  return {columns,lists,rows,excluded:size-rows.length};
}
export function seedColumns(doc,ids){
  return [...new Set(rSites(doc,ids).map(s=>s.label))].sort((a,b)=>a.localeCompare(b,'en',{numeric:true}));
}
const descriptors=fields.map(f=>f[0]);
function describe(smiles,query,exclude,model){
  const mol=rdkit().get_mol(smiles);
  if(!mol)throw Error(tr('无法核对生成的结构，请检查连接位置和价态。'));
  try{
    if(query){
      const hit=JSON.parse(mol.get_substruct_match(query));
      if(!!hit?.atoms?.length===exclude)return null;
    }
    const data=JSON.parse(mol.get_descriptors()),values={};
    if(model)Object.assign(data,propertyValues(mol,model,data));
    for(const name of descriptors)values[name]=Number.isFinite(data[name])?data[name]:null;
    return values;
  }finally{mol.delete();}
}
function fixed(x,n){return Number.isFinite(x)?Number(x.toFixed(n)):null;}
export function designLibrary(doc,ids,options,progress=()=>{}){
  const {values,stem,smarts='',exclude=false,names=true}=options,columns=seedColumns(doc,ids);
  if(columns.join('\t')!==options.columns.join('\t'))throw Error(tr('请核对 R 基位点'));
  const {rows,lists,excluded}=combinations(columns,values,stem,options.rules);
  if(ids.length>320)throw Error(tr('请选择一个母核结构。'));
  for(const a of lists)for(const v of a)substituent(v);
  const query=smarts?makeQuery(rdkit(),'SMARTS',smarts):null;
  if(smarts&&!query)throw Error(tr('SMARTS 表达式无效'));
  const unique=new Map(),products=[],duplicates=[];
  let skipped=0,volume=0;
  try{
    for(let i=0;i<rows.length;i+=8){
      const batch=rows.slice(i,i+8);
      const series=seriesProducts(doc,ids,batch.map(row=>row.join('\t')).join('\n'));
      for(const product of series){
        const {code,key,values,doc:d,atoms,smiles,crowded}=product;
        const desc=describe(key,query,exclude,options.model);
        if(!desc){skipped++;continue;}
        if(unique.has(key)){duplicates.push({code,values,first:unique.get(key)});continue;}
        unique.set(key,code);
        const summary=summarize(d),comp=summary.total;
        if(comp.unknown.length||comp.isoMissing.length||summary.errors.length||!Number.isFinite(summary.masses.mw))
          throw Error(tr('无法核对生成的结构，请检查连接位置和价态。'));
        const {molblock}=docToMolfile(d,null,{name:code});
        volume+=molblock.length;
        if(volume>32000000)throw Error(tr('结构库过大，请减少取代基组合'));
        let zh='',en='';
        if(names){
          const prepared=namingInput(d,atoms);
          if(prepared.input){
            const result=bilingualName(prepared);
            zh=result.names.zh||'';en=result.names.en||'';
          }
        }
        products.push({code,values,smiles,crowded,formula:siFormulaText(comp.counts,comp.isoMass),
          charge:comp.charge,exact:summary.masses.exact,mw:summary.masses.mw,...desc,zh,en,molblock});
      }
      progress({processed:i+batch.length,total:rows.length,kept:products.length});
    }
  }finally{query?.delete();}
  return {products,columns,duplicates,skipped,excluded,total:rows.length};
}
export const designFields=['MOL_FORMULA','NET_CHARGE','MOLAR_MASS','EXACT_MASS','CLOGP','TPSA',
  'HBD','HBA','ROTATABLE_BONDS','RINGS','AROMATIC_RINGS','FSP3','PRED_PKA_HA_AQ1','PRED_PKA_BH_AQ1','PRED_LOGS_AQ1','SMILES','NAME_ZH','NAME_EN','CHECK_LAYOUT'];
export function productFields(p){
  return [p.formula,p.charge,fixed(p.mw,5),fixed(p.exact,7),...fields.map(([key,,n])=>fixed(p[key],propertyFields.some(([k])=>k===key)?6:Math.max(n,4))),
    p.smiles,p.zh,p.en,p.crowded?1:0];
}
export function catalogTable(columns,rows){
  return [['ID',...columns,...designFields],...rows.map(p=>[p.code,...p.values,...productFields(p)])];
}
export function catalogSdf(columns,rows){
  const keys=[...columns,...designFields];
  return rows.map(row=>{
    const vals=[...row.values,...productFields(row)];
    return row.molblock.trimEnd()+'\n'+keys.map((k,i)=>{
      const x=vals[i];
      if(x==null||x==='')return '';
      const s=String(x).replace(/[\r\n\x00-\x1f\x7f]/g,' ');
      if(!/^[A-Z][A-Z_0-9]+$/.test(k)&&k!=='R'||/^\s*(?:>|\$\$\$\$)/.test(s))
        throw Error(tr('无法写入记录字段'));
      return '>  <'+k+'>\n'+s+'\n\n';
    }).join('')+'$$$$\n';
  }).join('');
}
// Vary exactly one labelled site while keeping all other choices fixed.
// These are congeneric design pairs, not fragment cuts found by similarity.
export function substitutions(columns,rows,site,from,to,property,aliases=[]){
  if(from===to||!columns[site]||!['mw','exact',...descriptors].includes(property))return [];
  const pairs=new Map(),byCode=new Map(rows.map(r=>[r.code,r]));
  const all=rows.concat(aliases.filter(a=>byCode.has(a.first)).map(a=>({...byCode.get(a.first),values:a.values})));
  for(const p of all){
    const value=p.values[site];
    if(value!==from&&value!==to)continue;
    const context=p.values.filter((_,i)=>i!==site).join('\t');
    if(!pairs.has(context))pairs.set(context,{});
    pairs.get(context)[value===from?'first':'second']=p;
  }
  const out=[],seen=new Set();
  for(const [context,{first,second}] of pairs){
    if(!first||!second||!Number.isFinite(first[property])||!Number.isFinite(second[property]))continue;
    const key=first.code+'\t'+second.code;
    if(first.code===second.code||seen.has(key))continue;
    seen.add(key);out.push({first,second,context,delta:second[property]-first[property]});
  }
  return out;
}
