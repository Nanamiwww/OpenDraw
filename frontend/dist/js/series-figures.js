import {curveTable} from './research-values.js';
import {Doc} from './model.js';
import {buildScene} from './render.js';
import {fitCore} from './series-compare.js';
import {seriesGrid} from './series-design.js';
import {structureKey} from './structure-order.js';
import {computedLevels,deskTables,checkSeriesSize,curveIndex} from './series-data.js';
import {makeSvg} from './exporter.js';
import {pictureArchive} from './picture-archive.js';
import {tabular} from './analysis.js';
import {tr} from './locale-core.js';

const idMap=d=>new Map(d.core);
const family=d=>structureKey(d.ids)+'/'+d.stamp;
const changed=()=>Error(tr('文档已变化，请重新打开'));

// Apply a single rotation and scale to each complete drawing. A generated
// scaffold is never mirrored or inferred from similar-looking atoms.
export function deskPictures(doc,rows){
  checkSeriesSize(rows);
  const families=new Map(),alignment=new Map();
  for(const row of rows)if(row.design){
    const key=family(row.design);
    if(!families.has(key))families.set(key,[]);
    families.get(key).push(row);
  }
  for(const members of families.values()){
    const first=members[0],orig=first.design.core.map(p=>p[0]);
    const cores=members.map(r=>{const map=idMap(r.design);return orig.map(id=>map.get(id));});
    if(cores.some(ids=>ids.some(id=>id==null)))throw changed();
    // A common translation still works for a single shared centre.
    const seed=first.seed;
    const ref=members.map(r=>Math.min(...r.atoms));
    const fit=orig.length<=1?{copy:doc}:seed?fitCore(doc,[seed,...members],[orig,...cores],0):
      fitCore(doc,members,cores,ref.indexOf(Math.min(...ref)));
    if(!fit)throw Error(tr('请核对母核朝向和编组。'));
    for(const [i,r] of members.entries())alignment.set(r,{source:fit.copy,core:cores[i]});
  }
  return rows.map(row=>{
    const {source,core}=alignment.get(row)||{source:doc};
    const d=Doc.fromJSON(source.extract({atoms:row.atoms,texts:[],arrows:[],graphics:[]}));
    if(d.atoms.size!==row.atoms.length||d.texts.size||d.graphics?.size||d.arrows.size)throw changed();
    const box=core?d.atomBox(core):buildScene(d).bbox;
    if(!box)throw changed();
    const x=(box.x1+box.x2)/2,y=(box.y1+box.y2)/2;
    for(const a of d.atoms.values()){a.x-=x;a.y-=y;}
    d.touchGeometry();
    return {doc:d,atoms:row.atoms,code:row.code};
  });
}

export function pictureSheet(pictures,columns){
  return seriesGrid(pictures,Math.min(pictures.length,columns)).assembled;
}

export async function researchFiles(doc,rows,opts={},current=()=>true,onProgress=()=>{}){
  const {columns=3,measurements=false,photo=false,levels=false}=opts;
  if(!Number.isInteger(columns)||columns<1||columns>6)throw Error(tr('请输入有效的列数。'));
  if(!current())throw changed();
  if(rows.some(r=>r.stale)||opts.batch!==undefined&&opts.batch!==-1)throw Error(tr('结构已变化，请先核对化合物档案。'));
  const pictures=deskPictures(doc,rows);
  const files=deskTables(rows.map(r=>({...r,rec:measurements&&photo?r.rec:null})));
  if(measurements&&photo&&opts.traces){
    for(const r of rows)for(const [i,s] of curveIndex(r).entries()){
      files.push({name:s.id+'.tsv',data:curveTable(r.rec.spectra[i])});
    }
  }
  if(measurements&&photo&&opts.chart)files.push({name:'Quantum-yield.svg',data:opts.chart});
  if(measurements&&levels){
    const entries=rows.flatMap(r=>computedLevels(r,doc).map(v=>({...v,code:r.code})));
    const review=entries.some(v=>v.review);
    const values=entries.map(v=>[v.code,v.index,v.engine,v.geometry,v.solvent,v.charge,v.multiplicity,
      v.spin,...[v.h,v.l,v.gap].map(m=>m?.toFixed(6)),v.method,v.mass,...(review?[v.review?.join(', ')]:[])]);
    if(values.length)files.push({name:'Orbitals.tsv',data:tabular([['ID','Calculation','Engine','Geometry','Solvent','Charge',
      'Multiplicity','Spin',values.some(v=>v[7]==='SOMO')?'HOMO_or_highest_SOMO_eV':'HOMO_eV','LUMO_eV','Gap_eV','Method_basis_dispersion','Mass_evidence',
      ...(review?['Review']:[])],...values])});
  }
  const add=(name,data)=>files.push({name,data});
  const per=Math.min(18,columns*4);
  for(const [i,p] of pictures.entries()){
    if(!current())throw changed();
    if(i%per===0){
      const sheet=pictureSheet(pictures.slice(i,i+per),columns);
      add('Series-'+String(i/per+1).padStart(2,'0')+'.svg',makeSvg(sheet,null,{margin:5}));
    }
    const svg=makeSvg(p.doc,null,{margin:4});
    if(!svg)throw changed();
    add(String(i+1).padStart(3,'0')+'-'+p.code+'.svg',svg);
    onProgress(i+1,pictures.length);
    if(i%3===0)await new Promise(resolve=>setTimeout(resolve,0));
  }
  if(!current())throw changed();
  for(const f of files)if(f.name.endsWith('.tsv'))f.data='\uFEFF'+f.data;
  return pictureArchive(files);
}
