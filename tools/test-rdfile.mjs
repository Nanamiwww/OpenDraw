import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createRuntime} from './naming-major-acceptance/runtime.mjs';
import {Doc} from '../frontend/dist/js/model.js';
import {parseDrawingText} from '../frontend/dist/js/native-file.js';
import {reactionDrawing} from '../frontend/dist/js/reaction-input.js';
import {isRdfile,readRdfile,writeRdfile} from '../frontend/dist/js/reaction-rdf.js';
import {exportScope} from '../frontend/dist/js/exporter.js';
import {verifyExchange,prepareExchangeCheck} from '../frontend/dist/js/exchange.js';
await createRuntime();
const scope=doc=>exportScope({doc},false);
const d=reactionDrawing(['[13CH3:14][CH2:31]O>Cl>[13CH3:14][CH:31]=O','[13CH3:31][CH:14]=O>N>[13CH3:31][CH2:14]O']).doc;
const first=[...d.arrows.values()][0];
const raw=JSON.stringify(d.toJSON());
const branch=Doc.fromJSON(parseDrawingText(fs.readFileSync('examples/allocation.chemdoc','utf8')));
for(const doc of [d,branch])for(const version of ['V2000','V3000','auto']){
  const file=writeRdfile(doc,scope(doc),version),n=doc===d?2:3;
  assert.ok(isRdfile(file.data));assert.equal(file.steps,n);assert.equal((file.data.match(/^\$RFMT$/gm)||[]).length,n);
  if(version!=='auto')assert.ok(file.data.includes(version));
  const read=readRdfile(file.data.replace(/\n/g,'\r\n'));
  assert.equal(read.doc.arrows.size,n);
  const check=verifyExchange(doc,scope(doc),'rdf',{molVersion:version});
  assert.ok(check.rows.every(r=>['texts','measurements'].includes(r.key)||r.state==='same'),JSON.stringify(check));
  assert.ok(verifyExchange(read.doc,scope(read.doc),'rdf',{molVersion:version}).rows.every(r=>r.state==='same'));
}
assert.equal(JSON.stringify(d.toJSON()),raw);
const single=scope(d);single.arrows=new Set([first.id]);
assert.throws(()=>writeRdfile(d,single));
single.atoms=new Set(first.rxn.flat().map(p=>p[0]));
assert.equal(writeRdfile(d,single).steps,1);
single.atoms.delete([...single.atoms][0]);assert.throws(()=>writeRdfile(d,single));
const file=writeRdfile(d,scope(d)).data;
const withFields=readRdfile(file+'$DTYPE private\n$DATUM confidential-field\n');
assert.ok(withFields.notes.length);
assert.doesNotMatch(JSON.stringify(withFields.doc.toJSON()),/confidential-field/);
for(const s of ['<rdf/>',file.replace('$RFMT','$MFMT'),file.replace('$RXN','garbage'),file.slice(0,-12),file+'$RFMT\n$RXN\n',file+'$DTYPE private\n$RFMT\n'])assert.throws(()=>readRdfile(s));
const check=prepareExchangeCheck(d,scope(d),'rdf');
const lost=check(file.slice(0,file.lastIndexOf('$RFMT')));
assert.equal(lost.rows.find(r=>r.key==='participants').state,'changed');
const external=process.env.OPENDRAW_RDF_TEST;
if(external){
  const loaded=readRdfile(fs.readFileSync(external,'utf8'));
  assert.equal(loaded.doc.arrows.size,2);assert.equal(loaded.notes.length,1);
  assert.ok(verifyExchange(loaded.doc,scope(loaded.doc),'rdf').rows.every(r=>r.state==='same'));
}
console.log('RDfile: three-step worksheet, two mapped steps with agent and isotope, V2000/V3000, renumbered intermediates, incomplete steps, privacy, invalid and dropped records passed.',external?'External set included.':'');
