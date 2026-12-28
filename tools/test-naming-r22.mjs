// Offline chemistry regression. Names in ccs-zh.txt are independently
// specified Chinese expectations, not string translations of OPSIN output.
// Optional OPSIN 2.10 checks molecular identity after English name inversion.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import path from 'node:path';
import {parseArgs} from 'node:util';
import {spawnSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';
import {createRuntime,permuteInput} from './naming-major-acceptance/runtime.mjs';
import {namePreparedStructure,NAMING_VERSION} from '../frontend/dist/js/naming.js';
import {Doc} from '../frontend/dist/js/model.js';
import {addMolToDoc,smilesToMol} from '../frontend/dist/js/io.js';
import {nameSrc,nameStale} from '../frontend/dist/js/identity.js';
import {readName} from '../frontend/dist/js/opsin.js';
const bytes=async file=>new Uint8Array(readFileSync(new URL('../frontend/dist/lib/opsin/'+file,import.meta.url)));
import {series} from './rule22/series.mjs';

const {values} = parseArgs({options:{baseline:{type:'string'},opsin:{type:'string'},only:{type:'string'}}});
assert.equal(NAMING_VERSION,22);
const read=file=>readFileSync(new URL('./rule22/'+file,import.meta.url),'utf8');
const runtime=await createRuntime();
let base,baselineImportFailures=0;
if(values.baseline) {
  const rt=await createRuntime(values.baseline);
  const mod=await import(pathToFileURL(path.resolve(values.baseline,'frontend/dist/js/naming.js')));
  assert.equal(mod.NAMING_VERSION,21);
  base=s=>{
    let rec;
    try {rec=rt.input(s);}
    catch(e) {
      if(!e?.integrity)throw e;
      baselineImportFailures++;
      return false;
    }
    return rec.input&&mod.namePreparedStructure(rec,'en').ok&&mod.namePreparedStructure(rec,'zh').ok;
  };
}
const seen=new Set(),zhReverse=[],reverse=[],counts={},problems=[];
let total=0,added=0,passed=0,duplicates=0;
const check=(key,s,zh,en,source)=>{
  if(values.only&&values.only!==key)return;
  const stat=counts[key]??={count:0,named:0,added:0};
  const canon=runtime.canonical(s);
  if(seen.has(canon)&&!zh){duplicates++;return;}
  const unique=!seen.has(canon);
  seen.add(canon);
  const r=runtime.input(s);
  total++;stat.count++;
  if(!r.input){problems.push([key,'prepare',s,r.reason]);return;}
  const altered={...r,input:permuteInput(r.input,937+total)};
  const words={};
  for(const [lang,expected] of [['zh',zh],['en',en]]){
    const current=namePreparedStructure(r,lang,true);
    const assignment=current.meta?.assignment;
    if(assignment) {
      const ids=[...assignment.parent.map(([id])=>id),...assignment.branches.flatMap(b=>b.ids),
        ...(assignment.ester?.arms||[]).flatMap(g=>g.ids)];
      const allowed=new Set(r.input.atoms.map(a=>a.origin?.docId));
      if(assignment.ester&&r.input.atoms.some(a=>a.el!=='H'&&!ids.includes(a.origin?.docId)))
        problems.push([key,'ester-coverage',s,lang]);
      if(ids.length!==new Set(ids).size||ids.some(id=>!allowed.has(id)))problems.push([key,'assignment',s,lang]);
      stat.mapped=(stat.mapped||0)+(lang==='zh'?1:0);
    }
    if(!current.ok||!current.name||/undefined|NaN|\[object /.test(current.name)){
      problems.push([key,'name',s,lang,current.reason||current.error]);return;
    }
    if(expected&&current.name!==expected)problems.push([key,'exact',s,lang,current.name,expected,source]);
    if(namePreparedStructure(altered,lang).name!==current.name)problems.push([key,'permutation',s,lang,current.name]);
    words[lang]=current.name;
  }
  passed++;stat.named++;
  if(unique)zhReverse.push([canon,words.zh,key,s]);
  if(unique&&base&&!base(s)){stat.added++;added++;}
  if(values.opsin&&unique&&key!=='CCS')reverse.push([canon,words.en,key,s]);
};
for(const line of read('ccs-zh.txt').split(/\r?\n/)){
  if(!line||line.startsWith('#'))continue;
  const [page,s,zh]=line.split('|');
  assert.ok(Number(page)>0&&s&&zh,line);
  check('CCS',s,zh,null,'p.'+page);
}
// Preserve every original reference graph. The separate table specifies
// reviewed display forms for those parents, including positional H.
const display=new Map(read('parent-display.txt').split(/\r?\n/).filter(s=>s&&!s.startsWith('#'))
  .map(s=>{const [old,en,zh]=s.split('|');return [old,{en,zh}];}));
for(const [s,en,zh] of JSON.parse(read('scaffold-refs.json'))){
  const now=display.get(en)||{en,zh};
  check('scaffolds',s,now.zh,now.en);
}
for(const [family,s] of series())check(family,s);
if(!values.only||values.only==='CCS') {
  for(const [s,zh,en,stale] of [['S=Cc1ccccc1','苯基甲硫酮','phenylmethanethione','rules'],
                               ['CC(=S)C','丙-2-硫酮','propane-2-thione',null]]){
    const doc=new Doc();addMolToDoc(doc,smilesToMol(s),{});
    const atoms=[...doc.atoms.keys()],src=nameSrc(doc,atoms);
    for(const [lang,str] of [['en',en],['zh',zh]]){
      const t=doc.addText(0,10,str,{gen:{lang,ver:21,eng:'OpenDraw 1.0.44',atoms,src}});
      assert.equal(nameStale(doc,t),stale);
      assert.equal(t.text,str);
    }
  }
}
if(!values.only)assert.equal(seen.size,21032);
for(const [canon,zh,key,s] of zhReverse) {
  const r=await readName(zh,bytes);
  let got=null;
  if(r.smiles)try{got=runtime.canonical(r.smiles);}catch{}
  if(got!==canon)problems.push([key,got?'reverse-zh':'unparsed-zh',s,zh,got,canon]);
}
if(reverse.length){
  const proc=spawnSync('java',['-Dfile.encoding=UTF-8','-jar',values.opsin,'-o','smi'],{
    input:reverse.map(row=>row[1]).join('\n')+'\n',encoding:'utf8',maxBuffer:128*1024*1024});
  assert.equal(proc.status,0,proc.stderr?.slice(-500));
  const out=proc.stdout.replace(/\r/g,'').split('\n');
  assert.equal(out.length,reverse.length+1);
  reverse.forEach(([canon,en,key,s],i)=>{
    let got=null;
    if(out[i])try{got=runtime.canonical(out[i]);}catch{}
    if(got!==canon)problems.push([key,got?'reverse':'unparsed',s,en,got,canon]);
  });
}
console.log(JSON.stringify({counts,total,passed,unique:seen.size,duplicates,...(base&&{added,baselineImportFailures}),zhReverse:zhReverse.length,reverse:reverse.length,errors:problems.length}));
for(const error of problems)console.error(JSON.stringify(error));
assert.ok(total>0,'Unknown test group');
assert.equal(problems.length,0,'Rule 22 chemistry');
