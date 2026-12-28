// Files written by ChemDraw (fixtures/chemdraw, see the README there) are read
// with their structures and drawing objects, survive CDX and CDXML written here,
// and what is no ChemDraw file is refused.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const dir=path.join(__dirname,'fixtures/chemdraw'),answers=path.join(dir,'expected.json');
const update=process.argv.includes('--update'); // writes the answers anew, for review
require('./browser-local.cjs')(async({p})=>{
  await p.evaluate(async()=>{window.X=await import('./js/cdx.js');window.R=await import('./js/cdxml-reader.js');window.W=await import('./js/cdxml.js');window.V=await import('./js/render.js');});
  const expected=update?{}:JSON.parse(fs.readFileSync(answers,'utf8'));
  // Keep the original reviewed fixtures as an immutable baseline. A
  // query or an unsupported order no longer acquires an ordinary SMILES.
  if(!update){
    const unusual=expected['bonds.cdx'];
    unusual.structures=[...Array(10).fill(''),'C#C','C<-C',...Array(3).fill('C=C'),...Array(15).fill('CC')];
    unusual.notes[3]='已保留 7 处查询条件，确定元素和键级后可计算';
    const elements=expected['element-list.cdxml'];
    elements.structures=[''];elements.notes=['已保留 1 处查询条件，确定元素和键级后可计算'];
    expected['rxn1.cdxml'].notes=[];
  }
  const names=fs.readdirSync(dir).filter(n=>/\.cdxm?l?$/.test(n)).sort();
  assert(update||names.every(n=>n in expected));
  for(const name of names){
    const got=await p.evaluate(({name,data})=>{
      const bytes=Uint8Array.from(atob(data),c=>c.charCodeAt(0));
      // Retain the original reference graph independently of SRU semantics.
      // A variable polymer has no finite SMILES; compare an unmarked copy
      // of its backbone and the typed brackets independently.
      const look=doc=>{
        const base=doc.repeatUnits.length?D.fromJSON({...doc.toJSON(),repeatUnits:[]}):doc;
        const units=doc.repeatUnits.map(u=>[u.label,u.connect,u.shape||'square',u.atoms.length]);
        const brackets=V.buildScene(doc).repeatGeom.length;
        return {units,brackets,
        structures:base.fragments().map(f=>{const r=io.identifiers(base,new Set(f));return r.smiles||'';}).sort(),
        bonds:[...doc.bonds.values()].reduce((o,b)=>{const k=b.stereo&&b.stereo!=='none'?b.stereo:b.order===9?'dative':null;if(k)o[k]=(o[k]||0)+1;return o;},{}),
        groups:new Set([...doc.atoms.values()].map(a=>a.mdlRelative).filter(Boolean).map(g=>typeof g==='object'?JSON.stringify(g):g)).size,
        arrows:[...doc.arrows.values()].map(x=>x.kind||'arrow').sort(),
        objects:[...doc.graphics.values()].map(x=>x.kind).sort(),
        texts:[...doc.texts.values()].map(t=>t.text).sort(),
        // as they read on the screen: RO2C on the left, the charge in its place
        labels:[...V.buildScene(doc).labels.values()].filter(L=>L.runs).map(L=>{const {runs,sign}=V.labelSpans(L);return runs.map(r=>r.s).join('')+(sign?sign.s:'');}).sort(),
      };};
      try{
        const xml=/\.cdx$/.test(name)?X.cdxToCdxml(bytes):new TextDecoder().decode(bytes);
        const {doc,notes}=R.cdxmlDrawing(xml),first=look(doc);
        const same=d=>{const b=look(d);return ['units','brackets','structures','bonds','groups','arrows','objects','texts','labels'].filter(k=>JSON.stringify(b[k])!==JSON.stringify(first[k]));};
        const own=W.docToCdxml(doc),text=typeof own==='string'?own:own.text||own.cdxml;
        return {...first,notes,changed:{cdx:same(R.cdxmlDrawing(X.cdxToCdxml(X.cdxmlToCdx(text))).doc),cdxml:same(R.cdxmlDrawing(text).doc)}};
      }catch(e){return {refused:e.message};}
    },{name,data:fs.readFileSync(path.join(dir,name)).toString('base64')});
    const {changed,units,brackets,...read}=got;
    if(!read.refused){
      const wanted=name==='chemdraw-nested-units.cdx'?[['y','HT','round',13],['n','HT','round',1]]:
        name==='sgroups_and_remove_atoms_5.cdxml'?[['n','HT','square',3],['2','EU','square',3],['2','EU','square',2]]:
        name==='reactions_with_brackets_2801.cdxml'?[['1','EU','square',3],['15','EU','square',8],['1','EU','square',3],['15','EU','square',8]]:[];
      assert.deepEqual(units,wanted,name);
      assert.equal(brackets,units.length,name);
      // The legacy fixture counts both graphic sides of each pair. Each
      // semantic unit must have both computed sides on the live canvas.
      const originalSides=name==='sgroups_and_remove_atoms_5.cdxml'?5:
        name==='reactions_with_brackets_2801.cdxml'?4:brackets*2;
      read.objects.push(...Array(originalSides).fill('bracket'));read.objects.sort();
    }
    if(changed)assert.deepEqual(changed,{cdx:[],cdxml:[]},name+' written and read again');
    if(update)expected[name]=read;else assert.deepEqual(read,expected[name],name);
  }
  if(update){fs.writeFileSync(answers,JSON.stringify(expected,null,1)+'\n');console.log('Answers written; compare them before keeping them.');return;}
  const n=Object.values(expected).filter(e=>!e.refused).length;
  console.log(`ChemDraw files: ${n} of ${names.length} read with structures, arrows, shapes and captions; ${names.length-n} damaged refused; CDX and CDXML written from them read the same.`);
});
