import {surface,cubeText} from './orbital-field.js';
import {densityGrid,sampledOrbital,gridStats} from './orbital-sampling.js';
let data,grid,key;
self.onmessage=({data:msg})=>{
  const {id,index,level,exportCube,fine=false,kind='mo'}=msg;
  try{
    if(msg.data){data=msg.data;grid=null;}
    const {model,conf,result}=data;
    const identity=[kind,index,kind==='mo'?level:0].join('/');
    const sample=()=>kind==='mo'?sampledOrbital(model,conf,result,index,level,fine):
      densityGrid(model,conf,data.full||result,kind,fine);
    if(!fine&&(!grid||key!==identity)){grid=sample();key=identity;}
    const active=fine?sample():grid;
    const stats=gridStats(active);
    if(exportCube){
      const bytes=new TextEncoder().encode(cubeText(model,conf,result,index,active));
      self.postMessage({id,bytes,stats},[bytes.buffer]);return;
    }
    const pair=[surface(active,level),surface(active,-level)];
    self.postMessage({id,pair,stats},pair.flatMap(s=>[s.vertices.buffer,s.faces.buffer]));
  }catch(e){self.postMessage({id,error:['resolution','density','field'].includes(e.message)?e.message:'surface'});}
};
