// Independent CCS Chinese N-parent commitments and actual-graph H ledgers.
// No holdout, network, UI, Office, clipboard or registry operation.
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {createRuntime,permuteInput} from './runtime.mjs';
import {assessLanguage} from './contract.mjs';
const args=process.argv.slice(2),out=args.find(a=>!a.startsWith('--'));
const oldPath=args.find(a=>a.startsWith('--english-before='))?.slice(17);
if(!out||fs.existsSync(out))throw Error('Provide a NEW evidence output');
const fixtureURL=new URL('./f04-cn-nparent-independent.json',import.meta.url),fixtureBytes=fs.readFileSync(fixtureURL),fixture=JSON.parse(fixtureBytes);
const before=oldPath?JSON.parse(fs.readFileSync(oldPath)):null;
const rt=await createRuntime(),rows=[],checks=[];
const check=(ok,why)=>checks.push({ok,why});
const formula=s=>Object.fromEntries([...s.matchAll(/([A-Z][a-z]?)(\d*)/g)].map(m=>[m[1],Number(m[2]||1)]));
for(const c of fixture.cases){
 const prep=rt.input(c.smiles);if(!prep.input)throw Error(c.id+' input: '+prep.reason);
 const input=prep.input,g=input.components?input.components[0]:input;
 const counts={};for(const a of g.atoms){counts[a.el]=(counts[a.el]||0)+1;counts.H=(counts.H||0)+a.h;}
 const ledger=c.manualInformationLedger,expectedFormula=formula(ledger.formula);
 check(JSON.stringify(Object.entries(counts).sort())===JSON.stringify(Object.entries(expectedFormula).sort()),c.id+' independent formula/H ledger');
 const si=g.atoms.findIndex(a=>a.el==='S'),ns=g.atoms.map((a,i)=>a.el==='N'?i:-1).filter(i=>i>=0),ox=g.atoms.map((a,i)=>a.el==='O'?i:-1).filter(i=>i>=0);
 const val=i=>g.atoms[i].h+g.bonds.filter(b=>b.a===i||b.b===i).reduce((n,b)=>n+b.order,0);
 check(val(si)===6&&g.atoms[si].h===0&&ox.length===2&&ox.every(i=>g.atoms[i].h===0&&val(i)===2),c.id+' actual S(VI)/two oxo/no SH or OH');
 const wantedH=(ledger.N_H||[ledger.parentN_H,ledger.fragmentN_H??ledger.remoteN_H]).sort();
 check(ns.length===2&&ns.every(i=>val(i)===3)&&JSON.stringify(ns.map(i=>g.atoms[i].h).sort())===JSON.stringify(wantedH),c.id+' both actual N valence/H');
 const languages={};
 for(const l of ['en','zh']){
  const plan={role:'target',baselineStatus:'not-run',expectedStatus:'name',normativeExpected:{name:c[l],acceptedAlternatives:c[l+'_alt']||[],reviewState:'verified'}};
  const normCase={languagePlan:{[l]:plan}},result=rt.nameStructure(input,l),judgement=assessLanguage(normCase,l,result);
  check(judgement.status==='correct',c.id+' '+l+' independent exact gold');
  if(l==='en'&&before){const old=before.rows.find(r=>r.id===c.id)?.languages.en;check(old?.ok&&result.ok&&result.name===old.name,c.id+' original English sulfuric diamide route unchanged');}
  if(l==='en')check(!result.ok||!result.name.includes('azane'),c.id+' no English azane alias emitted');
  const negativeAnswers=(c[l==='en'?'bad':'badZh']||[]).map(b=>{const n=typeof b==='string'?b:b.name;const a=assessLanguage(normCase,l,{ok:true,name:n});check(a.status==='wrong'&&!a.countsAsNewSuccess,c.id+' '+l+' real wrong structure '+n);return{name:n,...a};});
  const permutations=Array.from({length:8},(_,i)=>{const p=rt.nameStructure(permuteInput(input,i+1),l),same=p.ok===result.ok&&(p.ok?p.name===result.name:p.reason===result.reason);check(same,c.id+' '+l+' order '+(i+1));return{seed:i+1,same,result:p};});
  languages[l]={result,judgement,expected:plan.normativeExpected,negativeAnswers,permutations};
 }
 rows.push({id:c.id,smiles:c.smiles,canonical:rt.canonical(c.smiles),manualInformationLedger:ledger,languages});
}
// Raw information protections are not extra chemical cases. They must
// reject normally rather than erase a centre isotope, CIP or changed H.
const original=rt.input(fixture.cases[0].smiles).input,base=original.components?original.components[0]:original;
const ni=base.atoms.findIndex(a=>a.el==='N'),si=base.atoms.findIndex(a=>a.el==='S'),oi=base.atoms.findIndex(a=>a.el==='O');
const changes=[
 ['N-H',g=>{g.atoms[ni].h++;}],['S-H',g=>{g.atoms[si].h=1;}],['O-H',g=>{g.atoms[oi].h=1;}],
 ['N-charge',g=>{g.atoms[ni].charge=1;}],['S-charge',g=>{g.atoms[si].charge=1;}],
 ['N15',g=>{g.atoms[ni].iso=15;}],['S34',g=>{g.atoms[si].iso=34;}],['oxoO18',g=>{g.atoms[oi].iso=18;}],
 ['N-D',g=>{g.atoms[ni].hiso={2:1};}],
 ['N-CIP',g=>{g.cip={atoms:[[ni,'R']],bonds:[]};}],['S-CIP',g=>{g.cip={atoms:[[si,'R']],bonds:[]};}],
 ['S-N-double',g=>{g.bonds.find(b=>b.a===ni&&b.b===si||b.a===si&&b.b===ni).order=2;}]
];
const guards=[];
for(const[id,mutate]of changes){
 const input=structuredClone(original),g=input.components?input.components[0]:input;mutate(g);const languages={};
 for(const l of ['en','zh']){
  const result=rt.nameStructure(input,l);check(!result.ok&&!result.error&&!!result.reason,id+' '+l+' refuses unsupported/malformed information');
  const permutations=Array.from({length:8},(_,i)=>{const p=rt.nameStructure(permuteInput(input,i+1),l),safe=!p.ok&&!p.error&&!!p.reason;check(safe,id+' '+l+' guard order '+(i+1));return{seed:i+1,safeRefusal:safe,sameReason:p.reason===result.reason,result:p};});
  languages[l]={result,permutations};
 }
 guards.push({id,input,languages});
}
const failures=checks.filter(c=>!c.ok),report={scope:'Actual offline application-input and naming paths. Independent Chinese general CCS route only; English original sulfuric diamide route must stay exact. Neither new blind scores nor Windows/Office validation.',fixtureSHA256:createHash('sha256').update(fixtureBytes).digest('hex'),beforeEnglishEvidence:oldPath||null,sourceNamingSHA256:createHash('sha256').update(fs.readFileSync(new URL('../../frontend/dist/js/naming.js',import.meta.url))).digest('hex'),rows,guards,checks,summary:{chemicalCases:rows.length,rawGuardInputs:guards.length,checks:checks.length,failures:failures.length}};
fs.writeFileSync(out,JSON.stringify(report,null,2));console.log(JSON.stringify(report.summary));for(const f of failures)console.log('FAIL '+f.why);process.exitCode=failures.length?1:0;
