// No chemical metadata is supplied to the tracer. Compare connection
// tables, not atom counts alone. Crossed and stereochemical bonds, labels
// or disconnected input must not be converted to an unmarked carbon chain.
const assert=require('node:assert/strict');
require('./browser-local.cjs')(async({p})=>{
  const result=await p.evaluate(async()=>{
    const {makePng,exportScope}=await import('./js/exporter.js');
    const {traceBonds}=await import('./js/ink-reader.js');
    const {chemicalIndex}=await import('./js/series-compare.js');
    const {canvasStructures}=await import('./js/structure-order.js');
    const canonical=d=>chemicalIndex(d,canvasStructures(d)[0])?.plain;
    const valid=['CCCCCC','CC(C)CC(C)C','CC(C)(C)C','C#CC','CCC#CC','C#CC#C','C1CC1','C1CCCCC1',
      'c1ccccc1','Cc1ccccc1','c1ccc2ccccc2c1','C=CC=C'];
    const negative=['CC[C@@H](C)CCCC','CC[C@H](C)CCCC','CC=CC','c1ccncc1','CC(=O)O','c1ccccc1Cl'];
    const accepted=[],wrong=[],refused=[];
    for(const smiles of [...valid,...negative]){
      for(const [dpi,deg] of [[160,0],[300,15],[300,30],[160,45],[600,0],[600,60]]){
        const doc=new D(),r=deg*Math.PI/180;
        io.addMolToDoc(doc,io.smilesToMol(smiles));
        for(const a of doc.atoms.values()){
          [a.x,a.y]=[a.x*Math.cos(r)-a.y*Math.sin(r),a.y*Math.cos(r)+a.x*Math.sin(r)];
        }
        doc.touchGeometry();
        const {png,width:w,height:h}=await makePng(doc,exportScope({doc},false),{dpi});
        const canvas=document.createElement('canvas');
        canvas.width=w;canvas.height=h;
        const ctx=canvas.getContext('2d',{willReadFrequently:true});
        ctx.fillStyle='white';ctx.fillRect(0,0,w,h);
        for(const fmt of ['png','jpeg']){
          const blob=fmt==='png'?new Blob([png],{type:'image/png'}):
            await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',.87));
          const img=await createImageBitmap(blob);
          ctx.drawImage(img,0,0);img.close();
          const key=[smiles,dpi,deg,fmt];
          let graph;
          try{graph=traceBonds(w,h,ctx.getImageData(0,0,w,h).data);}
          catch(e){refused.push([...key,e.message]);continue;}
          const d=new D(),scale=d.style.bondLength/graph.length;
          const ids=graph.points.map(([x,y])=>d.addAtom(x*scale,y*scale).id);
          for(const [i,j,order] of graph.bonds)d.addBond(ids[i],ids[j],{order});
          const guess=canonical(d);
          if(!guess||guess!==canonical(doc)||negative.includes(smiles))wrong.push([...key,guess]);
          else accepted.push(key);
        }
      }
    }
    return {accepted,wrong,refused};
  });
  assert.deepEqual(result.wrong,[]);
  assert.equal(result.accepted.length+result.refused.length,216);
  assert(result.accepted.length>=104,'too many supported images were rejected');
  for(const fmt of ['png','jpeg']){
    assert(result.accepted.some(([s,d,a,k])=>s==='CC(C)CC(C)C'&&d===300&&a===15&&k===fmt));
    assert(result.accepted.some(([s,,,k])=>s==='CCC#CC'&&k===fmt));
  }
  console.log('Carbon skeleton image checks:',result.accepted.length,'recovered,',result.refused.length,'declined.');
}).catch(e=>{console.error(e);process.exitCode=1;});
