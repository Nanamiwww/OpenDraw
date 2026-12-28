// User-authored constraints are data. Only these operators are recognised.
// Two positions with the same R label already share one assignment.
import {tr} from './locale-core.js';
import {MAX_FIELDS,MAX_VALUE} from './model.js';
import {substituent} from './substituents.js';

const key='OPENDRAW_MARKUSH',revision=1;
const invalid=()=>{throw Error(tr('请核对位点条件和取代基列表'));};
export const maxConditions=24;
export const splitChoices=v=>[...new Set(v.trim().split(/[\s,;，；、]+/).filter(Boolean))];
const identity=new Map();
function groupKey(value){
  if(!identity.has(value)){
    const g=substituent(value);
    if(identity.size>=2048)identity.clear();
    identity.set(value,g.hydrogen?'H':g.signature);
  }
  return identity.get(value);
}
export function constrain(columns,lists,rules){
  if(!Array.isArray(rules)||rules.length>maxConditions)invalid();
  if(!rules.length)return ()=>true;
  const keys=lists.map(a=>new Map(a.map(v=>[v,groupKey(v)])));
  const tests=rules.map(rule=>{
    if(!rule||typeof rule!=='object'||Array.isArray(rule))invalid();
    const {op,left,right,when,then,count}=rule;
    if(['min','max'].includes(op)){
      if(!Number.isInteger(count)||count<0||count>columns.length)invalid();
      return row=>op==='min'?row.filter(v=>v!=='H').length>=count:row.filter(v=>v!=='H').length<=count;
    }
    const a=columns.indexOf(left),b=columns.indexOf(right);
    if(a<0||b<0||a===b)invalid();
    if(op==='same'||op==='different')return row=>(keys[a].get(row[a])===keys[b].get(row[b]))===(op==='same');
    if(!['requires','excludes'].includes(op)||!lists[a].includes(when)||!lists[b].includes(then))invalid();
    const x=keys[a].get(when),y=keys[b].get(then);
    return row=>keys[a].get(row[a])!==x||(keys[b].get(row[b])===y)===(op==='requires');
  });
  return row=>tests.every(test=>test(row));
}
function recordOf(doc,ids){
  const owner=new Set(ids.map(i=>doc.atoms.get(i)?.rec||0));
  if(owner.size!==1)return false;
  const id=[...owner][0];
  if(!id)return null;
  if(!doc.records.has(id)||[...doc.atoms.values()].filter(a=>a.rec===id).length!==ids.length)return false;
  return doc.records.get(id);
}
const recordKey=pair=>pair[0].trim().toUpperCase()===key;
function counts(doc,ids,columns){
  const labels=ids.map(i=>doc.atoms.get(i)?.label);
  return columns.map(k=>labels.filter(s=>s===k).length);
}
function check(data,columns,sites){
  if(!data||typeof data!=='object'||Array.isArray(data)||data.version!==revision||
     !Array.isArray(data.columns)||!Array.isArray(data.sites)||!Array.isArray(data.values)||
     data.columns.length!==columns.length||data.values.length!==columns.length||data.sites.length!==columns.length||
     !data.columns.every((k,i)=>k===columns[i]&&data.sites[i]===sites[i])||
     !data.values.every(v=>typeof v==='string'&&v.length<=16384&&!/[\x00-\x1f]/.test(v))||
     typeof data.stem!=='string'||typeof data.smarts!=='string'||data.smarts.length>2048||
     typeof data.names!=='boolean'||typeof data.exclude!=='boolean'||!Array.isArray(data.rules))invalid();
}
export function savedDesign(doc,ids,columns,combinations){
  const owner=recordOf(doc,ids);
  if(!owner)return null;
  const fields=owner.props.filter(recordKey);
  if(!fields.length)return null;
  try{
    if(fields.length!==1||fields[0][1].length>MAX_VALUE)invalid();
    const data=JSON.parse(fields[0][1]);
    check(data,columns,counts(doc,ids,columns));
    // Never run a SMARTS search, parse arbitrary SMILES or generate the
    // product library just because a file was opened.
    combinations(columns,data.values,data.stem);
    if(data.rules.length>maxConditions||data.rules.some(r=>!r||typeof r!=='object'||Array.isArray(r)||
      !['min','max','same','different','requires','excludes'].includes(r.op)))invalid();
    return data;
  }catch{throw Error(tr('母核上的枚举条件与当前位点不符'));}
}
export function saveDesign(doc,ids,options,combinations){
  const {columns,values,stem,smarts,exclude,names,rules}=options;
  const data={version:revision,columns,sites:counts(doc,ids,columns),values,stem,smarts,exclude,names,rules};
  check(data,columns,data.sites);
  const {lists,rows}=combinations(columns,values,stem,rules);
  if(!rows.length)invalid();
  for(const vs of lists)for(const v of vs)groupKey(v);
  const value=JSON.stringify(data);
  let r=recordOf(doc,ids);
  if(value.length>MAX_VALUE||r===false||r&&r.props.filter(recordKey).length>1||
    r&&r.props.length>=MAX_FIELDS&&!r.props.some(recordKey))throw Error(tr('无法写入记录字段'));
  if(!r){
    r=doc.addRecord();if(!r)throw Error(tr('无法写入记录字段'));
    for(const i of ids)doc.atoms.get(i).rec=r.id;
  }
  const old=r.props.find(recordKey);
  if(old)old[1]=value;else r.props.push([key,value]);
  doc.touch();
}
