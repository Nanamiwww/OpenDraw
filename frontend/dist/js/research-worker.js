// Bounded graph computations run off the WebView thread. Only anonymous
// graph nodes/edges (no paths or record metadata) cross the boundary.
globalThis.onmessage=async({data})=>{
  try {
    const {task,args}=data;
    if(task==='reaction'){
      const {proposeMapping}=await import('./reaction-map.js');
      postMessage(proposeMapping(...args));
    }else if(task==='series'){
      const {seriesCore}=await import('./series-core.js');
      postMessage(seriesCore(...args));
    }
  } catch {postMessage({reason:'compute'});}
};
