import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {buildScene} from '../frontend/dist/js/render.js';
import {Doc} from '../frontend/dist/js/model.js';
import {APP_VERSION,APP_BUILD,AUDITED_144,READER_2201} from '../frontend/dist/js/build-id.js';
import {minimumReader,legacyDrawing,openEnvelope,protectedDrawing,nativeText,parseDrawingText,features} from '../frontend/dist/js/native-file.js';
import {fixedPaperCopy} from '../frontend/dist/js/drawing-version.js';
import {officeData,officeOptions} from '../frontend/dist/js/office-copy.js';
import {versionLabel} from '../frontend/dist/js/about.js';

const read=file=>Doc.fromJSON(parseDrawingText(fs.readFileSync(file,'utf8')));
const sample=name=>read('examples/'+name+'.chemdoc');
const here={Version:APP_VERSION,Build:APP_BUILD},old={Version:'1.0.43'},original={Version:'1.0.44',LegacyBuild:AUDITED_144};
const rc46={Version:'1.0.44',Build:2201};
assert.equal(READER_2201,rc46.Version+'.'+rc46.Build);
assert.notEqual(versionLabel(here),versionLabel(rc46));
assert.equal(APP_BUILD,2301);
assert.equal(APP_VERSION,'2.0.0');
assert.equal(versionLabel(rc46),versionLabel({Version:READER_2201}));
assert.notEqual(versionLabel(here),versionLabel(original));
assert.notEqual(versionLabel({Version:'1.0.44'}),versionLabel(original));
assert.ok(!versionLabel(old).includes('2201'));
const counts={};
for(const file of fs.readdirSync('examples',{recursive:true}).filter(f=>f.endsWith('.chemdoc'))){
  const input=fs.readFileSync(path.join('examples',file),'utf8'),raw=parseDrawingText(input);
  const document=Doc.fromJSON(raw),drawing=document.toJSON(),min=minimumReader(drawing);
  const expected=raw.minimumReader?rc46:raw.requires||raw.version===2?original:old;
  assert.deepEqual(min,expected,file);
  counts[versionLabel(min)]=(counts[versionLabel(min)]||0)+1;
  assert.deepEqual(minimumReader(Doc.fromJSON(parseDrawingText(nativeText(document,Doc.fromJSON))).toJSON()),min,file);
  if(min.Build)assert.throws(()=>openEnvelope({...raw,minimumReader:'1.0.44.5800'}));
  else if(raw.requires)assert.throws(()=>openEnvelope({...raw,minimumReader:READER_2201}));
}
assert.ok(Object.keys(counts).length===3);
const d=sample('aspirin');
assert.deepEqual(minimumReader(d.toJSON()),old);
d.style={...d.style,headLength:8};
assert.deepEqual(minimumReader(d.toJSON()),rc46);
d.addText(0,0,'a').panelFor=d.atoms.keys().next().value;
assert.deepEqual(features(d.toJSON()),['panelLinks','arrowStyle']);
const paper=legacyDrawing(d.toJSON());
assert.deepEqual(features(paper),[]);
assert.deepEqual(minimumReader(paper),old);
assert.equal(paper.texts.at(-1).text,'a');
assert.equal(paper.style.headLength,undefined);
assert.equal(d.style.headLength,8);
const env=parseDrawingText(nativeText(d,Doc.fromJSON));
assert.equal(env.minimumReader,READER_2201);
assert.throws(()=>openEnvelope({...env,requires:['panelLinks']}));
assert.throws(()=>openEnvelope({...env,requires:[...env.requires,'newField']}));
assert.throws(()=>legacyDrawing({...paper,records:[{props:[['OPENDRAW_HELICITY','P']]}]}));
assert.throws(()=>legacyDrawing({...paper,atoms:[{cdElements:[7]}]}));
for(const name of ['route','perspective-after','reaction-worksheet','linked-yield','figure-text','objects']){
  const doc=sample(name),before=nativeText(doc),now=doc.toJSON(),flat=fixedPaperCopy(legacyDrawing(now),doc);
  const all=doc.extract(Object.fromEntries(['atoms','texts','arrows','graphics'].map(k=>[k,[...doc[k].keys()]])));
  const opts=officeOptions(doc,all,false);
  assert.ok(opts.older);
  const supported=!['figure-text','objects'].includes(name);
  assert.equal(opts.minimum,supported?1:2,name);
  assert.equal(!!flat,supported);
  const current=Doc.fromJSON(parseDrawingText(officeData(doc,all,{}).doc)).toJSON();
  assert.equal(current.version,2);
  if(!supported)assert.throws(()=>officeData(doc,all,{legacy:true,fixed:true}));
  else{
    for(const copy of [flat,parseDrawingText(officeData(doc,all,{legacy:true,fixed:true}).doc)]){
      assert.equal(copy.version,1);
      assert.deepEqual(minimumReader(copy),old);
      assert.deepEqual(features(copy),[]);
      for(const [k,field] of [['atoms','tilt'],['texts','arrowAnchor']]){
        assert.deepEqual(copy[k].map(o=>[o.x,o.y,o.text]),now[k].map(o=>[o.x,o.y,o.text]),name);
        assert.ok(copy[k].every(o=>o[field]===undefined));
        assert.deepEqual(current[k].map(o=>o[field]),now[k].map(o=>o[field]));
      }
      const graph=d=>d.bonds.map(({sid,...bond})=>bond);
      assert.deepEqual(graph(copy),graph(now));
      if(name==='perspective-after'){
        const ink=d=>[...buildScene(d).bondGeom.values()].map(g=>g.items);
        assert.deepEqual(ink(Doc.fromJSON(copy)),ink(doc));
        assert.ok(copy.bonds.some(b=>copy.styles[b.sid]?.lineWidth>copy.style.lineWidth));
        assert.ok(copy.bonds.some(b=>copy.styles[b.sid]?.lineWidth<copy.style.lineWidth));
      }
    }
  }
  assert.equal(nativeText(doc),before);
  assert.equal(openEnvelope(protectedDrawing(now)),now);
  if(name!=='objects'){
    const prior=read('tools/fixtures/legacy-readers/'+name+'.chemdoc.txt').toJSON();
    assert.deepEqual(minimumReader(prior),original);
    assert.equal(prior.atoms.length,now.atoms.length);
    assert.equal(prior.measurements?.length,now.measurements?.length);
  }
}
console.log('Verified current and previous reader boundaries, native and Office copies, public files:',counts);
