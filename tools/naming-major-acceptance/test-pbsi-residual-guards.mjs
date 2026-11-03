// Independent atom/H/q ledgers and raw information protections. No desktop,
// Office, network or relaxed name classifier. Raw guards are not new cases.
import fs from'node:fs';import path from'node:path';import crypto from'node:crypto';import{fileURLToPath}from'node:url';
import{createRuntime,permuteInput}from'./runtime.mjs';
const here=path.dirname(fileURLToPath(import.meta.url)),root=path.resolve(here,'../..'),out=process.argv[2];
if(!out||fs.existsSync(out))throw Error('Provide NEW evidence path');
const sha=f=>crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex'),src=fs.readdirSync(path.join(root,'frontend/dist/js')).filter(f=>/^naming.*\.js$/.test(f)).sort(),hashes=()=>Object.fromEntries(src.map(f=>[f,sha(path.join(root,'frontend/dist/js',f))]));
const sourceBefore=hashes(),fixturePath=path.join(here,'pbsi-residual-certified-dev.json'),fixture=JSON.parse(fs.readFileSync(fixturePath,'utf8')),rt=await createRuntime(root),checks=[],rows=[];
const check=(ok,why)=>checks.push({ok,why}),parts=input=>input.components||[input],atoms=input=>parts(input).flatMap(g=>g.atoms),formula=s=>Object.fromEntries([...s.matchAll(/([A-Z][a-z]?)(\d*)/g)].map(m=>[m[1],+(m[2]||1)])),equal=(a,b)=>JSON.stringify(Object.entries(a).filter(([,n])=>n).sort())===JSON.stringify(Object.entries(b).filter(([,n])=>n).sort());
for(const r of fixture.rows){const input=rt.input(r.smiles).input;check(!!input,r.id+' real application input');if(!input)continue;
 const all=atoms(input),actual={};for(const a of all){actual[a.el]=(actual[a.el]||0)+1;actual.H=(actual.H||0)+(a.h||0);}
 const expected=r.independentGold.manualInformationLedger?.formulaAtomCounts||r.independentGold.manualInformationLedger?.formula&&formula(r.independentGold.manualInformationLedger.formula)||r.independentGold.ledgerSummary?.formula&&formula(r.independentGold.ledgerSummary.formula)||{C:4,H:12,O:7,P:2},q=all.reduce((n,a)=>n+(a.charge||0),0),expectedQ=r.independentGold.manualInformationLedger?.netCharge??r.independentGold.ledgerSummary?.netCharge??0;
 check(equal(actual,expected),r.id+' independent complete element/H ledger');check(q===expectedQ,r.id+' independent net charge ledger');
 for(const l of ['en','zh'])if(r[l]===null){const result=rt.nameStructure(input,l);check(!result.ok&&!result.error&&!result.stopped&&typeof result.reason==='string'&&!!result.reason.trim(),r.id+' '+l+' pending normative name stays a normal refusal, never safe-boundary success');}
 rows.push({id:r.id,expectedFormula:expected,actualFormula:actual,expectedCharge:expectedQ,actualCharge:q});
}
const base=id=>rt.input(fixture.rows.find(r=>r.id===id).smiles).input,organic=input=>parts(input).find(g=>g.atoms.some(a=>a.el==='P'||a.el==='B'));
const p2=base('PB-pending-two-P-given-nuclide'),pc=base('PB-pending-C-linker-vic-OR2'),bob=base('PB-pending-BOB-different-full-esters'),bb=base('PB-pending-BB-no-acid-hydride'),bs=base('PB-pending-BB-oxygen-anion'),ph1=base('M0-F05-mixed-two-P-original');
const index=(g,el,test=()=>true)=>g.atoms.findIndex((a,i)=>a.el===el&&test(a,i));
const entries=[
 ['P2-bridge-O18',p2,g=>{const i=index(g,'O',(_,i)=>g.bonds.filter(b=>(b.a===i&&g.atoms[b.b].el==='P')||(b.b===i&&g.atoms[b.a].el==='P')).length===2);g.atoms[i].iso=18;}],
 ['P2-oxo-O18',p2,g=>{const b=g.bonds.find(b=>b.order===2);g.atoms[g.atoms[b.a].el==='O'?b.a:b.b].iso=18;}],
 ['P2-unmapped-centre-CIP',p2,g=>{g.cip={atoms:[[index(g,'P'),'R']],bonds:[]};}],
 ['PC-P31',pc,g=>{g.atoms[index(g,'P')].iso=31;}],
 ['PC-specified-P-CIP',pc,g=>{g.cip={atoms:[[index(g,'P'),'R']],bonds:[]};}],
 ['PC-invalid-H-isotope-count',pc,g=>{g.atoms[index(g,'P')].hiso={2:1};}],
 ['BOB-B10',bob,g=>{g.atoms[index(g,'B')].iso=10;}],
 ['BOB-bridge-O18',bob,g=>{const i=index(g,'O',(_,i)=>g.bonds.filter(b=>(b.a===i&&g.atoms[b.b].el==='B')||(b.b===i&&g.atoms[b.a].el==='B')).length===2);g.atoms[i].iso=18;}],
 ['BOB-impossible-bridge-H',bob,g=>{const i=index(g,'O',(_,i)=>g.bonds.filter(b=>(b.a===i&&g.atoms[b.b].el==='B')||(b.b===i&&g.atoms[b.a].el==='B')).length===2);g.atoms[i].h=1;}],
 ['BB-B10',bb,g=>{g.atoms[index(g,'B')].iso=10;}],
 ['BB-formal-Bminus-is-not-Ominus',bb,g=>{g.atoms[index(g,'B')].charge=-1;}],
 ['BB-centre-CIP',bb,g=>{g.cip={atoms:[[index(g,'B'),'R']],bonds:[]};}],
 ['B-salt-Ominus-with-added-H',bs,g=>{g.atoms[index(g,'O',a=>a.charge===-1)].h=1;}],
 ['PH1-retained-H-is-D',ph1,g=>{g.atoms[index(g,'P',a=>a.h===1)].hiso={2:1};}],
 ['PH1-parent-P31',ph1,g=>{g.atoms[index(g,'P',a=>a.h===1)].iso=31;}],
 ['PH1-remove-required-P-H',ph1,g=>{g.atoms[index(g,'P',a=>a.h===1)].h=0;}]
];
const guards=[];
for(const[id,original,edit]of entries){const input=structuredClone(original);edit(organic(input));const languages={};
 for(const l of ['en','zh']){const run=x=>{try{return rt.nameStructure(x,l);}catch(e){return{ok:false,error:true,reason:e.message};}},result=run(input),safe=r=>!r.ok&&!r.error&&!r.stopped&&!r.timeout&&typeof r.reason==='string'&&!!r.reason.trim();check(safe(result),id+' '+l+' normally refuses unconsumed/impossible information');
  const permutations=Array.from({length:8},(_,i)=>{const result=run(permuteInput(input,i+1)),normalRefusal=safe(result);check(normalRefusal,id+' '+l+' raw guard order '+(i+1));return{seed:i+1,normalRefusal,result};});languages[l]={result,permutations};}
 guards.push({id,input,languages});
}
const sourceAfter=hashes(),sourceChanged=src.filter(f=>sourceBefore[f]!==sourceAfter[f]);check(!sourceChanged.length,'naming source stable during actual run');const failures=checks.filter(c=>!c.ok),report={scope:'Isolated application-input graph ledgers and raw information-consumption safeguards, not chemical boundary capability, new blind score, native Windows/Office test or PIN proof.',fixtureSHA256:sha(fixturePath),sourceBefore,sourceAfter,sourceChanged,rows,guards,checks,summary:{chemicalInputs:rows.length,rawGuardInputs:guards.length,checks:checks.length,failures:failures.length}};
fs.writeFileSync(out,JSON.stringify(report,null,2));console.log(JSON.stringify(report.summary));for(const f of failures)console.log('FAIL '+f.why);process.exitCode=failures.length?1:0;
