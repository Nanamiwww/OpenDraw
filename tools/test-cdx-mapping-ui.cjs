const assert=require('node:assert/strict'),fs=require('node:fs');
require('./browser-local.cjs')(async({p,frame})=>{
 const data=fs.readFileSync('examples/esterification.rsmi','utf8');
 assert(await p.evaluate(Text=>a.loadFileData({Name:'reaction.rsmi',Text}),data));await frame();
 const check=await p.evaluate(async()=>{
  const {docToCdxml}=await import('./js/cdxml.js'),{cdxmlDrawing}=await import('./js/cdxml-reader.js');
  const {cdxmlToCdx,cdxToCdxml}=await import('./js/cdx.js');
  const doc=a.doc.clone(),r=[...doc.arrows.values()][0];
  doc.addText(0,0,'EtOH, 12 h',{align:'center',arrowAnchor:{id:r.id,side:'below'}});doc.touchGeometry();
  const xml=docToCdxml(doc),binary=cdxToCdxml(cdxmlToCdx(xml)),mapped=(xml.match(/ReactionStepAtomMap="([^"]+)"/)||[])[1].split(' ');
  const manual=xml.replace(/ReactionStepAtomMap="[^"]+"/,'ReactionStepAtomMapManual="'+mapped.slice(0,4).join(' ')+'" ReactionStepAtomMapAuto="'+mapped.slice(4).join(' ')+'"');
  const same=manual.replace('ReactionStepAtomMapManual','ReactionStepAtomMap').replace('ReactionStepAtomMapAuto="','ReactionStepAtomMapAuto="'+mapped.slice(0,2).join(' ')+' ');
  const broken=xml.replace(/ReactionStepAtomMap="/,'ReactionStepAtomMap="broken 42 ');
  const reverse=xml.replace(/ReactionStepAtomMap="[^"]+"/,'ReactionStepAtomMap="'+[mapped[1],mapped[0],...mapped.slice(2)].join(' ')+'"');
  const cases=[xml,binary,manual,same,broken,reverse].map(s=>{
   const {doc:d,notes}=cdxmlDrawing(s),arrow=[...d.arrows.values()][0];
   const dx=arrow.x1-r.x1,dy=arrow.y1-r.y1;
   const originalOrder=r.rxn.map((part,side)=>part.map(([id])=>{
     const a=doc.atoms.get(id);
     const match=arrow.rxn[side].filter(([k])=>{
       const b=d.atoms.get(k);
       return b.el===a.el&&Math.hypot(b.x-a.x-dx,b.y-a.y-dy)<.08;
     });
     return match.length===1?match[0][1]:null;
   }));
   return {parts:originalOrder,text:[...d.texts.values()].find(t=>t.text.includes('EtOH'))?.arrowAnchor?.side,notes};
  });
  const no=doc.clone();delete [...no.arrows.values()][0].rxn;
  return {cases,caption:cdxmlDrawing(docToCdxml(no)).doc.arrowCaptions.size,mapped};
 });
 assert.equal(check.mapped.length,14);
 for(const [i,c] of check.cases.entries()){
   assert.equal(c.text,'below',JSON.stringify(c));
   if(i!==5)assert.deepEqual(c.parts,[[1,2,3,4,5,6,7],[],[1,2,3,7,6,5,4]]);
   else assert.equal(c.parts[0].filter(Boolean).length,6);
   if(i>=4)assert.match(c.notes.join(),/原子映射/);
 }
 assert.equal(check.caption,1);
 console.log('CDX and CDXML mapping pairs, mixed manual/automatic fields, misplaced tokens, directions, anchors and raw text passed.');
}).catch(e=>{console.error(e);process.exitCode=1});
