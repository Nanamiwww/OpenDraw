import {readCube,readMolden,cubeSurface} from './orbital-import.js';
import {sampledOrbital,gridStats,edgeMaximum} from './orbital-sampling.js';
import {surface,cubeText} from './orbital-field.js';

let source=null,raw=null;
self.onmessage=({data:m})=>{
  const {id}=m;
  try{
    if(m.bytes||m.reload){
      source=null;
      if(m.bytes)raw=new TextDecoder('utf-8').decode(m.bytes);
      const c=m.cube?readCube(raw,{lengthUnit:m.unit}):readMolden(raw);
      if(c.format==='cube'){
        const {model,ids,n,origin,vectors,volume,maxima}=c;
        self.postMessage({id,meta:{model,ids,n,origin,vectors,volume,maxima,cube:true}});
      }else{
        const entries=c.entries.map(({energy,spin,occupation,ordinal,eneRaw})=>({energy,spin,occupation,ordinal,eneRaw}));
        self.postMessage({id,meta:{model:c.model,entries,both:c.both,pseudo:c.pseudo,hasD:c.shells.some(s=>s.kind==='d'),spherical:c.spherical,ambiguousEnergy:c.ambiguousEnergy}});
        raw=null;
      }
      source=c;return;
    }
    if(!source)throw Error('field');
    const {index,level}=m;
    if(!(Number.isSafeInteger(index)&&index>=0&&Number.isFinite(level)&&level>=1e-10&&level<1e10))throw Error('field');
    let pair,stats;
    if(source.format==='cube'){
      const field=source.fields[index];
      if(!field||m.exportCube)throw Error('field');
      const boundary=edgeMaximum({field,n:source.n});
      let integral=0;
      for(const x of field)integral+=x;
      stats={boundary,scalarSum:integral*source.volume};
      pair=[cubeSurface(source,index,level),cubeSurface(source,index,-level)];
    }else{
      const {model,shells,entries,both}=source,e=entries[index];
      if(!e)throw Error('field');
      const result={engine:'Molden',external:true,mos:[e.coeff],shells,start:index,
        channel:both?e.spin:null,levels:entries.map(x=>x.energy),orbitalOrdinal:e.ordinal,eneRaw:e.eneRaw};
      let g=sampledOrbital(model,0,result,index,level,!!m.fine);
      stats=gridStats(g);
      // Tight core orbitals can be badly aliased on a preview grid. Re-sample
      // from the original coefficients within the export budget; never scale
      // field values to make a failed integral appear normalized.
      for(const step of [.17,.11,.08]){
        if(Math.abs(stats.integral-1)<=.025)break;
        if(stats.step<=step*1.001)continue;
        const refined=sampledOrbital(model,0,result,index,level,true,step);
        if(refined.step>=stats.step*.99)break;
        g=refined;stats=gridStats(g);
      }
      if(Math.abs(stats.integral-1)>.025)throw Error('basis');
      if(m.exportCube){
        const bytes=new TextEncoder().encode(cubeText(model,0,result,index,g));
        self.postMessage({id,bytes,stats},[bytes.buffer]);return;
      }
      pair=[surface(g,level),surface(g,-level)];
    }
    if(!pair.some(p=>p.faces.length))throw Error('surface');
    self.postMessage({id,pair,stats},pair.flatMap(p=>[p.vertices.buffer,p.faces.buffer]));
  }catch(e){
    self.postMessage({id,error:['resolution','basis','units','surface'].includes(e.message)?e.message:'field'});
  }
};
