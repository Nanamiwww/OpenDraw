// Read-only audit of old naming behavior for the two post-exposure changes.
// No oracle rewrite, no product mutation, no Office or clipboard actions.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {createRuntime} from './naming-major-acceptance/runtime.mjs';
const source=path.resolve('.'),major=path.resolve('../..'),out=path.resolve(process.argv[2]);
if(fs.existsSync(out))throw Error('Existing evidence protected');
const current=await createRuntime(source),baseline=await createRuntime(path.join(major,'baseline127/OpenDraw'));
const devData=JSON.parse(fs.readFileSync('tools/naming-major-acceptance/cases-dev.json','utf8')),dev=Array.isArray(devData)?devData:devData.cases||devData.rows;
const exposed=JSON.parse(fs.readFileSync(path.join(major,'m0-evidence/frozen-holdout198-first.json'),'utf8')).rows;
const inputs=new Map();
for(const c of [...dev,...exposed])if(c.package==='R03'&&c.input?.smiles)inputs.set('R03:'+c.input.smiles,{id:c.id,scope:'R03',smiles:c.input.smiles});
const nCases=[['NS-minimal','CSN'],['NS-primary','NSCC1CC1'],['NS-secondary','CNSCCF'],['NS-tertiary','CN(C)SCCF'],['NS-aryl','NSCc1ccccc1'],['NS-N15','[15NH2]SCC'],['NS-S34','N[34S]CC'],['NS-branch-stereo','NSC[C@H](O)C']];
for(const[id,smiles]of nCases)inputs.set('F04:'+smiles,{id,scope:'F04-N-parent',smiles});
for(const c of exposed)if(['BL128-F04-02','BL128-F04-03','BL128-F04-04'].includes(c.id))inputs.set('F04:'+c.input.smiles,{id:c.id,scope:'F04-N-parent-exposed-neighbors',smiles:c.input.smiles});
const rows=[];
for(const c of inputs.values())for(const lang of ['en','zh']){
 const old=baseline.name(c.smiles,lang),now=current.name(c.smiles,lang);
 rows.push({...c,lang,old,current:now,oldNamed:old.ok,changedNamedText:old.ok&&now.ok&&old.name!==now.name});
}
const summary={structures:inputs.size,languages:rows.length,oldNamed:rows.filter(r=>r.oldNamed).length,oldRefused:rows.filter(r=>!r.oldNamed).length,changedNamedText:rows.filter(r=>r.changedNamedText).length,oldNamedCurrentRefused:rows.filter(r=>r.oldNamed&&!r.current.ok).length};
const sha=f=>crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');
fs.writeFileSync(out,JSON.stringify({scope:'Read-only real 1.0.27 input/engine vs freeze2 product audit of F04 N-parent and R03 changes. A changed name alone is not proof that the old name was wrong. No artificial old-name tags or blanket invalidation.',baselineNamingSHA256:sha(path.join(major,'baseline127/OpenDraw/frontend/dist/js/naming.js')),freezeSHA256:sha(path.join(major,'product-freeze-rule7-2.json')),summary,rows},null,2));console.log(JSON.stringify(summary));
