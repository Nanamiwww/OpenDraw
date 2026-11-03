import fs from 'node:fs';
import assert from 'node:assert/strict';
import {numericLocant,elementLocant,numericLocantFromRingKey,renderLocant,locantSortKey,ChemicalInformationError} from '../frontend/dist/js/naming-contract.js';
const rows=[];
function check(name,fn){fn();rows.push({name,pass:true});}
check('parent prime differs from nitrogen prime and no prime',()=>{
 const n=elementLocant('N',{superscript:numericLocant(4)}),parent=elementLocant('N',{superscript:numericLocant(4,1)}),nitrogen=elementLocant('N',{primes:1,superscript:numericLocant(4)});
 assert.deepEqual([n,parent,nitrogen].map(renderLocant),['N⁴','N⁴′','N′⁴']);assert.equal(new Set([n,parent,nitrogen].map(x=>JSON.stringify(locantSortKey(x)))).size,3);
});
check('typed fused letter and parent prime survive render',()=>{assert.equal(renderLocant(numericLocant(4,1,'a')),'4a′');assert.equal(renderLocant(elementLocant('N',{primes:1,superscript:numericLocant(4,1,'a')})),'N′⁴ᵃ′');});
check('existing ring keys decode at an explicit boundary',()=>{assert.equal(renderLocant(numericLocantFromRingKey(4.001)),'4′');assert.equal(renderLocant(numericLocantFromRingKey(4.01)),'4a');assert.equal(renderLocant(numericLocantFromRingKey(4.011)),'4a′');assert.equal(renderLocant(numericLocantFromRingKey(4)),'4');});
check('no implicit fractional superscript or lossy key rounding',()=>{for(const x of [4.001,NaN,Infinity,-1,0])assert.throws(()=>elementLocant('N',{superscript:x}),ChemicalInformationError);for(const x of [4.0001,NaN,Infinity,-1,0,'4′'])assert.throws(()=>numericLocantFromRingKey(x),ChemicalInformationError);});
check('typed locants are immutable and reject wrong AST kind',()=>{const input={kind:'numeric',number:4,primes:1},n=elementLocant('N',{superscript:input});input.primes=2;assert.equal(renderLocant(n),'N⁴′');assert(Object.isFrozen(n)&&Object.isFrozen(n.superscript));assert.throws(()=>elementLocant('N',{superscript:elementLocant('P')}),ChemicalInformationError);});
check('no aliases across independently labelled compound sites',()=>{const seen=new Set();for(const site of [1,2,4,12])for(const letter of ['','a','b'])for(const parentPrime of [0,1,2])for(const nPrime of [0,1,2]){const n=elementLocant('N',{primes:nPrime,superscript:numericLocant(site,parentPrime,letter)}),s=renderLocant(n);assert(!seen.has(s));seen.add(s);}assert.equal(seen.size,108);});
const report={scope:'Typed chemical locant identity/render invariants, not a replacement for molecular naming oracles.',checks:rows.length,failures:0,rows};if(process.argv[2])fs.writeFileSync(process.argv[2],JSON.stringify(report,null,2));console.log(JSON.stringify({checks:rows.length,failures:0}));
