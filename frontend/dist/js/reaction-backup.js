import {tr} from './locale-core.js';
import {tabular} from './analysis.js';
import {pictureArchive,checkedBackup} from './picture-archive.js';
import {catalogReactions,checkedReaction,invalidReaction,recoverReaction,reactionEquation,reactionFields,reactionLimit} from './reaction-catalog.js';

const manifest='OpenDraw-Reactions.json',mime='OpenDraw.Reactions';
const MAX=24*1024*1024;
const tooMany=()=>Error(tr('请选择 1 至 128 个反应。'));
const idle=()=>new Promise(resolve=>setTimeout(resolve,0));

export async function reactionBackup(rows,read,alive=()=>true){
  if(!rows.length||rows.length>reactionLimit)throw tooMany();
  const files=[],records=[],table=[['Reaction','Title','Equation','Above','Below','Yield_percent','Reactants','Agents','Products']];
  let bytes=0;
  for(const [i,row] of rows.entries()){
    if(i%4===3)await idle();
    if(!alive())throw Error(tr('已取消'));
    const {meta,value}=await checkedReaction(await read(row.id));
    if(meta.id!==row.id)throw invalidReaction();
    if((bytes+=value.length)>MAX/2)throw tooMany();
    const name='Reaction-'+String(i+1).padStart(3,'0')+'.rxn';
    const smiles=role=>{
      const side=meta.items.filter(r=>r.role===role);
      return side.some(r=>r.unreadableWedge)?'':side.map(r=>r.mapped||r.smiles).join('.');
    };
    records.push({...reactionFields(meta),coefficients:meta.items.map(r=>r.coeff),rxn:value});
    table.push([name,meta.title,reactionEquation(meta),meta.above,meta.below,meta.yieldText,smiles('in'),smiles('agent'),smiles('out')]);
    files.push({name,data:value});
  }
  const zip=pictureArchive([{name:manifest,data:JSON.stringify({format:mime,version:1,records})},
    {name:'Reactions.tsv',data:'\uFEFF'+tabular(table)},...files]);
  if(zip.length>MAX)throw tooMany();
  return zip;
}
export async function readReactionFile(file,config={}){
  if(!file.size||file.size>MAX)throw invalidReaction();
  const ext=file.name.split('.').at(-1).toLowerCase();
  const bytes=new Uint8Array(await file.arrayBuffer());
  const text=ext==='zip'?checkedBackup(bytes,manifest,MAX):new TextDecoder('utf8',{fatal:true}).decode(bytes);
  if(!['json','zip'].includes(ext))return catalogReactions(text,ext,config);
  const {format,version,records}=JSON.parse(text);
  if(format!==mime||version!==1||!Array.isArray(records)||!records.length||records.length>reactionLimit)throw invalidReaction();
  const out=[];
  for(const [i,o] of records.entries()){
    if(i%4===3)await idle();
    if(config.alive&&!config.alive())throw Error(tr('已取消'));
    if(!o||typeof o!=='object'||!Array.isArray(o.coefficients))throw invalidReaction();
    out.push(await recoverReaction(o.rxn,reactionFields(o),o.coefficients,{archive:true}));
  }
  return out;
}
