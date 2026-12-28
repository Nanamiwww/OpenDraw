import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createRuntime} from './naming-major-acceptance/runtime.mjs';
import {Doc} from '../frontend/dist/js/model.js';
import {addMolToDoc,smilesToMol} from '../frontend/dist/js/io.js';
import {analysisGroups,material} from '../frontend/dist/js/stoichiometry.js';
import {keys,seriesEntry,seriesShifts,correspondence,assigned,changeRows,zoomBand,seriesBounds} from '../frontend/dist/js/nmr-series.js';
await createRuntime();
const read=k=>JSON.parse(gunzipSync(readFileSync('frontend/dist/nmr/'+k+'.json.gz')));
const models=Object.fromEntries(keys.map(k=>[k,read('environment-'+k)]));
const weights={ref:read('reference'),diff:read('solvents')};
let checks=0;
function analyze(list,run){
  const doc=new Doc();
  list.forEach((s,i)=>addMolToDoc(doc,smilesToMol(s),{center:{x:i*220,y:0}}));
  const before=JSON.stringify(doc.toJSON());
  const entries=analysisGroups(doc).map((r,i)=>seriesEntry(doc,{...r,...material(doc,r),index:i+1},models));
  assert.equal(entries.length,list.length);
  const mappings=entries.map(t=>correspondence(doc,entries[0],t));
  for(const medium of ['','CDCl3','DMSO-d6']){
    const data=entries.map(e=>seriesShifts(e,weights,medium));
    for(const k of keys){
      const full=seriesBounds(data,k);
      let x=full;
      for(let j=0;j<200;j++){
        const a=(x[1]-x[0])*(j%9)/8+x[0];
        x=zoomBand(full,x,a,j%7?.7:1.45,k);
        assert.ok(x[0]>=full[0]-1e-8&&x[1]<=full[1]+1e-8&&x[1]-x[0]>=(k==='1H'?.04:.5)-1e-8);
      }
      for(const {shifts} of data)assert.ok(shifts[k].every(p=>p.delta>full[0]&&p.delta<full[1]));
    }
    const rows=(a,user)=>changeRows(data,mappings,0,a.id,user);
    run(data,rows,medium);
    checks++;
  }
  assert.equal(JSON.stringify(doc.toJSON()),before);
}
analyze(['COc1ccccc1','COc1ccc(Cl)cc1','COc1ccc(C#N)cc1','COc1ccc(N)cc1'],(data,rows)=>{
  const a=data[0].atoms[0],r=rows(a);
  for(const t of r){
    assert.equal(t.entry.byId.get(t.id).h,3);
    assert.ok(t.kind==='reference'||t.kind==='proposed');
    for(const k of keys)assert.equal(t.shifts[k].delta,t.shifts[k].points[0].delta-r[0].shifts[k].points[0].delta);
  }
  assert.equal(rows(data[0].atoms.at(-1))[1].kind,'alternate');
  assert.equal(rows(a,new Map([[1,null]]))[1].shifts['13C'].delta,null);
});
analyze(['COc1ccc(C)cc1','Cc1ccc(OC)cc1','COc1ccc(F)cc1','[13CH3]Oc1ccc(C)cc1'],(data,rows)=>{
  const methoxy=data[0].atoms[0],t=rows(methoxy);
  assert.equal(t[3].id,null);
  assert.equal(t[3].shifts['13C'].delta,null);
  assert.equal(t[1].entry.byId.get(t[1].id).h,3);
  for(const k of keys)assert.equal(t[1].shifts[k].delta,0);
  const methyl=data[0].atoms.find(n=>n.h===3&&n!==methoxy);
  assert.equal(rows(methyl)[2].shifts['1H'].delta,null);
  assert.equal(rows(methyl)[2].id,null);
});
analyze(['O=C(O)[C@@H](N)Cc1ccccc1','O=C(O)[C@@H](N)Cc1ccc(Cl)cc1'],(data,rows,medium)=>{
  const ab=data[0].atoms.find(n=>n.z===6&&n.h===2);
  const a=rows(ab);
  for(const {shifts} of a){
    const {points,centre}=shifts['1H'];
    assert.equal(points.length,2);assert.equal(points[0].part,'a');assert.equal(points[1].part,'b');
    assert.ok(points[0].delta>points[1].delta&&Math.abs(centre-points[0].centre)<1e-7);
  }
  const exchange=data[0].atoms.find(a=>a.z===7);
  const n=rows(exchange)[1].shifts['1H'];
  assert.equal(n.delta==null,medium==='DMSO-d6');
  assert.equal(assigned(data[0],ab.id,'1H').points.length,2);
});
analyze(['c1ccccc1','Cc1ccccc1'],(data,rows)=>{
  const at=data[0].atoms.map(a=>rows(a)[1]).find(r=>r.id!=null&&r.entry.byId.get(r.id).h===0);
  assert.equal(at.shifts['1H'].delta,null);
  assert.ok(Number.isFinite(at.shifts['13C'].delta));
});
console.log(checks+' matched series and media, symmetry, different ordering, lost proton, isotope, exchange, AB centres and both view ranges passed.');
