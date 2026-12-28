// Read genuine ChemDraw samples plus externally generated structures and
// capture both file serializations, not just the in-memory SMILES.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const folder=path.resolve(process.argv[2]),result={},out=path.join(folder,'outgoing');
const reference=JSON.parse(fs.readFileSync(path.join(folder,'reference.json'),'utf8'));
fs.mkdirSync(out,{recursive:true});
require('../browser-local.cjs')(async({p})=>{
  for(const base of [path.join(folder,'incoming'),path.resolve(__dirname,'../fixtures/chemdraw')]){
    for(const name of fs.readdirSync(base).sort().filter(n=>/\.cdx(ml)?$/.test(n))){
      const src=fs.readFileSync(path.join(base,name)).toString('base64');
      const data=await p.evaluate(async({src,name})=>{
        const {readBrowserFile}=await import('./js/backend.js');
        const {nativeText}=await import('./js/native-file.js');
        const {cdxmlDrawing}=await import('./js/cdxml-reader.js');
        const {makeCdx,makeCdxml}=await import('./js/exporter.js');
        const {uint8ToBase64}=await import('./js/util.js');
        const bytes=Uint8Array.from(atob(src),s=>s.charCodeAt(0));
        try{
          const file=await readBrowserFile(new File([bytes],name));
          const {doc:initial,notes}=cdxmlDrawing(file.Text);
          const doc=D.fromJSON(JSON.parse(nativeText(initial)));
          const check=JSON.stringify(doc.toJSON());
          const cdx=uint8ToBase64(makeCdx(doc)),cdxml=makeCdxml(doc);
          return {cdx,cdxml,evidence:{notes,atoms:doc.atoms.size,bonds:doc.bonds.size,texts:doc.texts.size,
            arrows:doc.arrows.size,units:doc.repeatUnits.length,written:true,unchanged:JSON.stringify(doc.toJSON())===check}};
        }catch(e){return {evidence:{written:false,error:e.message}};}
      },{src,name});
      result[name]=data.evidence;
      if(data.evidence.written){
        assert.ok(data.evidence.unchanged);
        fs.writeFileSync(path.join(out,name+'.cdx'),Buffer.from(data.cdx,'base64'));
        fs.writeFileSync(path.join(out,name+'.cdxml'),data.cdxml);
      }
    }
  }
  assert.ok(Object.keys(reference).every(key=>result[key]));
  fs.writeFileSync(path.join(folder,'opendraw.json'),JSON.stringify(result,null,2));
  console.log('Read',Object.keys(result).length,'written',Object.values(result).filter(r=>r.written).length);
});
