import fs from 'node:fs';import assert from 'node:assert/strict';import {parseMolfile,writeMolfileV3000} from '../../frontend/dist/js/molfile.js';
const checks=[],test=(id,fn)=>{try{fn();checks.push({id,ok:true});}catch(e){checks.push({id,ok:false,error:e.stack});}};
const mol=(sym,mass)=>`isotopes\n OpenDraw test\n\n  0  0  0     0  0            999 V3000\nM  V30 BEGIN CTAB\nM  V30 COUNTS 2 1 0 0 0\nM  V30 BEGIN ATOM\nM  V30 7 ${sym} 0 0 0 0${mass==null?'':' MASS='+mass}\nM  V30 3 C 1 0 0 0\nM  V30 END ATOM\nM  V30 BEGIN BOND\nM  V30 1 1 7 3\nM  V30 END BOND\nM  V30 END CTAB\nM  END\n`;
for(const [sym,def]of [['D',2],['T',3],['H',0]])for(const mass of [null,1,2,3,4])test(sym+'/'+mass,()=>{
 const first=parseMolfile(mol(sym,mass)),a=first.atoms.find(x=>x.el==='H');assert(a);assert.equal(a.iso||0,mass??def);
 const saved=writeMolfileV3000(first),again=parseMolfile(saved),b=again.atoms.find(x=>x.el==='H');assert.equal(b.iso||0,mass??def);
});
for(const mass of ['-1','2.5','bad'])test('invalid/'+mass,()=>assert.throws(()=>parseMolfile(mol('D',mass))));
const result={basis:'BIOVIA CTfile Formats 2020, MASS is absolute isotope mass; D/T provide defaults only',checks,failed:checks.filter(x=>!x.ok)};fs.writeFileSync(process.argv[2],JSON.stringify(result,null,2),{flag:'wx'});console.log(JSON.stringify({checks:checks.length,failed:result.failed}));process.exitCode=result.failed.length?1:0;
