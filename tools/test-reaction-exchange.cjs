// Public synthetic route. Compare the mapped chemical sides after a reversal,
// conditions for a one-arrow selection and deliberately ambiguous external files.
const assert=require('node:assert/strict');
require('./browser-local.cjs')(async({p})=>{
 const x=await p.evaluate(async()=>{
   const {docToCdxml}=await import('./js/cdxml.js'),{cdxmlDrawing}=await import('./js/cdxml-reader.js');
   const {cdxmlToCdx,cdxToCdxml}=await import('./js/cdx.js');
   const {reactionDrawing}=await import('./js/reaction-input.js');
   const {officeWriteText}=await import('./js/office-copy.js');
   const {newRecord}=await import('./js/compound-records.js');
   const {doc:d}=reactionDrawing(['[CH3:1][OH:2]>>[CH2:1]=[O:2]>>[CH:1](=[O:2])O']);
   const [r,other]=[...d.arrows.values()];
   d.addText(0,0,'25 °C',{arrowAnchor:{id:r.id,side:'below'},align:'center'});
   const dc=d.addAtom(-70,-90,{el:'N'}),zn=d.addAtom(-40,-90,{el:'Zn',charge:2});
   d.addBond(dc.id,zn.id,{order:9});
   [r.x1,r.x2]=[r.x2,r.x1];[r.y1,r.y2]=[r.y2,r.y1];d.touchGeometry();
   const before=JSON.stringify(d.toJSON()),xml=docToCdxml(d);
   const link=docToCdxml(d,{atoms:new Set(),bonds:new Set(),arrows:new Set([r.id]),texts:new Set(),graphics:new Set()});
   const read=s=>{
     const {doc,notes}=cdxmlDrawing(s),a=[...doc.arrows.values()].find(t=>t.x1>t.x2);
     const chemical=[...doc.bonds.values()].find(b=>b.order===9);
     const bondOrder=part=>part&&doc.bondsWithin(new Set(part.map(v=>v[0]))).map(b=>b.order);
     return {arrows:doc.arrows.size,atoms:doc.atoms.size,texts:[...doc.texts.values()].map(t=>t.text),
       attached:doc.arrowCaptions.size,assigned:!!a?.rxn,notes,
       bonds:a?.rxn?.map(bondOrder),pairs:a?.rxn?.map(g=>g.filter(([,n])=>n).length),
       dative:chemical&&[doc.atoms.get(chemical.a).el,doc.atoms.get(chemical.b).el]};
   };
   const step=[...xml.matchAll(/ReactionStepArrows="(\d+)"/g)].map(m=>m[1]);
   const two=xml.replace(/ReactionStepArrows="\d+"/,'ReactionStepArrows="'+step.join(' ')+'"');
   const dangling=xml.replace(/ReactionStepReactants="/,'ReactionStepReactants="999999 ');
   const duplicate=xml.replaceAll('ReactionStepArrows="'+step[1]+'"','ReactionStepArrows="'+step[0]+'"');
   const results={round:[read(xml),read(cdxToCdxml(cdxmlToCdx(xml)))],selected:read(link),
     bad:[read(two),read(dangling),read(duplicate)],unchanged:before===JSON.stringify(d.toJSON())};
   // A complete but unconfirmed scheme must not export its original
   // reaction direction. A molecule or an annotated arrow can be copied.
   const {makeCdx,makeCdxml}=await import('./js/exporter.js');
   const q=reactionDrawing(['[CH3:1][OH:2]>>[CH2:1]=[O:2]']).doc,[a]=q.arrows.values();
   const note=q.addText(0,0,'25 °C',{arrowAnchor:{id:a.id,side:'above'},align:'center'});
   const partial={atoms:new Set(),bonds:new Set(),arrows:new Set([a.id]),texts:new Set([note.id]),graphics:new Set()};
   const molecule={...partial,arrows:new Set(),texts:new Set(),atoms:new Set(a.rxn[0].map(([id])=>id))};
   const checkPart=(make,only)=>{
     const bytes=make(q,only),contents=typeof bytes==='string'?bytes:cdxToCdxml(bytes);
     const {doc}=cdxmlDrawing(contents);
     return [doc.atoms.size,doc.arrows.size,doc.arrowCaptions.size,/ReactionStepReactants|ReactionStepAtomMap/.test(contents)];
   };
   const left=a.x1,right=a.x2;
   a.x1=right+500;a.x2=left+500;q.touchGeometry();
   const original=JSON.stringify(q.toJSON());
   results.unresolved=[makeCdxml,makeCdx].map(make=>{
     let error='';
     try {make(q);}catch(e){error=e.message;}
     return {error,caption:checkPart(make,partial),molecule:checkPart(make,molecule)};
   });
   results.intact=original===JSON.stringify(q.toJSON());
   a.x1=left;a.x2=right;q.touchGeometry();
   results.validAgain=checkPart(makeCdx,null);
   // The embedded editor must not report success by silently dropping a
   // notebook whose only substantive data are a calculation or a design.
   const rec=newRecord(d,[dc.id,zn.id],'T1');
   results.guards=[{calculations:[{}]},{design:{}},{seriesRecord:1}].map(m=>{
     d.notebook=[{...rec,...m}];return officeWriteText(d)===null;
   });
   return results;
 });
 // A file exchange writes the current reactants and products, so a
 // co-reactant above a reversed step returns as a co-product. Exercise
 // the real XML parser, native reopen, layout and second exchange.
 const checks=await p.evaluate(async()=>{
   const {reactionDrawing}=await import('./js/reaction-input.js');
   const {makeCdx,makeCdxml}=await import('./js/exporter.js');
   const {cdxToCdxml}=await import('./js/cdx.js'),{cdxmlDrawing}=await import('./js/cdxml-reader.js');
   const {nativeText,parseDrawingText}=await import('./js/native-file.js'),{Doc}=await import('./js/model.js');
   const {routeSource}=await import('./js/route-source.js'),{buildScene}=await import('./js/render.js');
   const {applyRoute,planRoute}=await import('./js/route-layout.js');
   const {analysisGroups,reactionDefaults}=await import('./js/stoichiometry.js');
   const reopen=d=>Doc.fromJSON(parseDrawingText(nativeText(d,Doc.fromJSON)));
   const exchange=(d,binary)=>reopen(cdxmlDrawing(binary?cdxToCdxml(makeCdx(d)):makeCdxml(d)).doc);
   const layout=(d,width,wrap,align)=>applyRoute(d,planRoute(routeSource(d,buildScene(d)),{width,wrap,align,gap:9}));
   const signature=d=>{
     const groups=analysisGroups(d);
     const steps=[...d.arrows.values()].map(a=>{
       const {source}=reactionDefaults(d,a,groups);
       if(!source)throw Error('Unresolved step after file exchange');
       return ['in','agent','out'].map(role=>groups.filter(g=>source.roles.get(g)===role).map(g=>{
         const atoms=g.atoms.map(id=>d.atoms.get(id).el).sort();
         const bonds=d.bondsWithin(new Set(g.atoms)).map(b=>b.order).sort();
         return atoms.join('')+':'+bonds.join(',');
       }).sort().join('+')).join('>');
     }).sort();
     return JSON.stringify([steps,[...d.texts.values()].filter(t=>t.text.trim()==='+').length]);
   };
   let count=0;
   for(const input of [
     ['CCO>>CC=O','CC=O.O>>CC(O)O'],
     ['CCO>O>CC=O','CC=O.O>Cl>CC(O)O'],
     ['CCO>O>CC=O','CC=O.O.O>O.CCO>CC(O)O.O']
   ])for(const [width,wrap,align] of [[Infinity,'start','left'],[74,'start','center'],[103,'end','left'],[220,'snake','left'],[306,'start','justify']]){
     const d=reactionDrawing(input).doc;
     layout(d,width,wrap,align);
     const a=[...d.arrows.values()][1];
     [a.x1,a.x2]=[a.x2,a.x1];[a.y1,a.y2]=[a.y2,a.y1];d.touchGeometry();
     const expected=signature(d);
     for(const binary of [false,true]){
       const q=exchange(d,binary);
       if(signature(q)!==expected)throw Error('Co-product lost on first read');
       layout(q,Infinity,'start','left');
       if(signature(q)!==expected||signature(exchange(q,!binary))!==expected)throw Error('Reflow changed the exchanged step');
       count++;
     }
   }
   return count;
 });
 assert.equal(checks,30);
 console.log(checks,'CDX/CDXML cycles retained reversed co-products, agents and separators.');
 assert(x.unchanged);assert.deepEqual(x.guards,[true,true,true]);
 assert(x.intact);
 for(const item of x.unresolved){
   assert.match(item.error,/无法确认反应方向/);
   assert.deepEqual(item.caption,[0,1,1,false]);assert.deepEqual(item.molecule,[2,0,0,false]);
 }
 assert.deepEqual(x.validAgain,[4,1,1,true]);
 console.log('Unconfirmed complete steps stopped. Isolated CDX/CDXML captions, fragments and realigned steps passed.');
 for(const y of x.round){
   assert.equal(y.arrows,2);assert.equal(y.attached,1);assert(y.assigned);
   assert.deepEqual(y.bonds,[[2],[],[1]]);assert.deepEqual(y.pairs,[2,0,2]);
   assert.deepEqual(y.dative,['N','Zn']);
 }
 assert.equal(x.selected.arrows,1);assert.equal(x.selected.atoms,0);
 assert.deepEqual(x.selected.texts,['25 °C']);assert.equal(x.selected.attached,1);assert(!x.selected.assigned);
 for(const b of x.bad){assert.deepEqual(b.texts,x.round[0].texts);assert.equal(b.atoms,x.round[0].atoms);
   assert.equal(b.arrows,2);assert(!b.assigned);assert(b.notes.length);}
 console.log('CDXML and CDX reversed steps, mapping pairs, dative direction, selected captions, ambiguous references and Office data guards passed.');
});
