import {jointGrid} from './quantum-spatial.js';
self.onmessage=({data})=>{
  try{
    const {model,conf,channel,left,right,step}=data;
    const grid=jointGrid(model,conf,channel,left,right,step);
    self.postMessage({grid},grid.groups.map(g=>g.values.buffer));
  }catch(e){self.postMessage({error:e?.message||'field'});}
};
