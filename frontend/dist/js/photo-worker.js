import {decayFit} from './photo-decay.js';
self.onmessage=({data})=>{
  try{self.postMessage({result:decayFit(data.xy,data.options)});}
  catch(e){self.postMessage({error:e.message});}
};
