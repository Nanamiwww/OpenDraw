// Optional and fully offline. No external files are bundled. See docs/photophysics.md
// for the source URLs, attribution, filenames and scope. Use an unmodified local copy.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {existsSync,readFileSync} from 'node:fs';
import {join} from 'node:path';
import {jcampTraces} from '../frontend/dist/js/uv-jcamp.js';
import {opticalFile,emissionText} from '../frontend/dist/js/uv-file.js';

const folder=process.argv[2];
const sha=new Map([
  ['koyombgu-491283.csv','3e8a26e0283c16657ea6863d06a1647ac4dc5166949dd050b31aeacafb2fc514'],
  ['koyombgu-491284.dx','488d5a4635c543dadd5dcf5529a9b64ea1ae176661700f9c810b6f2a7d1e9a42'],
  ['koyombgu-491286.dx','44b5833cd65fe4f98477fc804f04adc7104db411c9abefa72dcb23602e2f9a9b'],
  ['xilxgcbt-482468.txt','4c972d76d514c48e32f34449390ac042ccbdf49bf253f20405a9c3adb88684fa'],
  ['xilxgcbt-482469.dx','0252be31f8cf7ec1c6ef369762e6150dac9482f0c559ae864db5578c0954473f'],
  ['xilxgcbt-482471.dx','b2d67677217744b687d00a1b6e09d3705dfdf33e930f4e8a4d863864abb429d1'],
  ['uv.jdx','4f8af7859f59fe67f60351b7a4e38de4ecb0bf8d5882f1e558b6c69d597335eb'],
]);
const missing=[...sha.keys()].filter(n=>!folder||!existsSync(join(folder,n)));
if(missing.length){
  console.log('SKIP: optional unmodified optical files missing: '+missing.join(', '));
  process.exit(0);
}
const files=new Map();
for(const [name,expected] of sha){
  const buf=readFileSync(join(folder,name));
  assert.equal(createHash('sha256').update(buf).digest('hex'),expected,name+' does not match the pinned source');
  files.set(name,buf);
}
const lines=key=>files.get(key).toString('utf8').split(/\r\n?|\n/);
function numericRow(s,sep,n){
  const a=s.split(sep);
  assert.equal(a.length,n);
  assert(a.every(v=>v.trim()&&Number.isFinite(Number(v))));
  return a.map(Number);
}
// Independent, fixed-layout extraction from the two instrument attachments.
// No application parser is used to create the reference arrays.
const csv=lines('koyombgu-491283.csv');
assert.deepEqual(csv[1].split(','),Array(5).fill(['Wavelength (nm)','Abs']).flat());
assert.equal(csv[803],','.repeat(9));
const raw=csv.slice(2,803).map(s=>numericRow(s,',',10));
const channels=Array.from({length:5},(_,i)=>raw.flatMap(r=>r.slice(2*i,2*i+2)));
const cary=opticalFile(files.get('koyombgu-491283.csv'));
assert.equal(cary.format,'Cary Scan');
assert.deepEqual(cary.traces.map(t=>t.kind),Array(5).fill('abs'));
assert.deepEqual(cary.traces.map(t=>t.xy),channels);
assert.deepEqual(channels[0].slice(0,2),[999.9974365,-0.019282851]);
assert.deepEqual(channels[0].slice(-2),[199.9825745,3.42243886]);
const ez=lines('xilxgcbt-482468.txt');
assert.equal(Number(ez[1]),261);
assert.equal(ez[3],'X\tY');
const ref=ez.slice(4,265).flatMap(s=>numericRow(s,'\t',2));
assert.deepEqual(ref.slice(0,2),[280,0.644584591415684]);
assert.deepEqual(ref.slice(-2),[800,-0.000694249786467196]);
assert.throws(()=>opticalFile(files.get('xilxgcbt-482468.txt'))); // X/Y alone does not certify nm
let copies=0,points=0,negative=0;
for(const [name,b] of files){
  if(!name.endsWith('.dx'))continue;
  const expected=name.startsWith('koyo')?channels[0]:ref;
  const dx=lines(name);
  const table=dx.indexOf('##XYDATA= (XY..XY)'),copy=dx.indexOf('###XYPOINTS= (XY..XY)');
  assert(table>0&&copy>table);
  for(const start of [table,copy]){
    const pairs=dx.slice(start+1,start+1+expected.length/2).flatMap(s=>numericRow(s,',',2));
    assert.deepEqual(pairs,expected);
  }
  const entries=jcampTraces(dx);
  assert.equal(entries.length,1);
  assert.equal(entries[0].axis,'ABSORBANCE');
  assert.equal(entries[0].type,'UV/VIS SPECTRUM');
  assert.deepEqual(entries[0].xy,expected);
  const parsed=opticalFile(b);
  assert.equal(parsed.format,'JCAMP-DX');
  assert.deepEqual(parsed.traces.map(t=>[t.kind,t.xy]),[['abs',expected]]);
  assert.throws(()=>emissionText(b));
  copies++;
  points+=expected.length/2;
  // These are in-memory negative controls, never changes to the source files.
  const at=q=>dx.findIndex(s=>s.startsWith(q));
  for(const [i,replacement] of [
    [table+2,dx[table+2].split(',')[0]+', 27.32'],
    [copy+2,dx[copy+2].split(',')[0]+', 27.32'],
    [copy+expected.length/2,''],[at('##XUNITS='),'##XUNITS=CM-1'],
    [at('###YUNITS='),'###YUNITS= EMISSION'],[at('##NPOINTS='),'##NPOINTS=2'],
    [at('###LASTX='),'###LASTX= 841'],[at('##FIRSTX='),'##FIRSTX=841'],
    [at('##LASTX='),'##LASTX=333'],[at('##YFACTOR='),'##YFACTOR=0.01'],
  ]){
    assert(i>0&&dx[i]!==replacement);
    const altered=dx.with(i,replacement);
    assert.throws(()=>jcampTraces(altered));
    assert.throws(()=>opticalFile(Buffer.from(altered.join('\n'))));
    negative++;
  }
}
const peak=lines('uv.jdx');
assert(peak.includes('##YUNITS=Reflectance')&&peak.includes('##PEAK TABLE=(XY..XY)'));
assert(peak.includes('##NPOINTS=501')&&peak.includes('##LASTY=71.046'));
assert.equal(peak[peak.indexOf('##END')-1],'800 70.683');
assert.throws(()=>opticalFile(files.get('uv.jdx'))); // a discrete table is not a continuous trace
assert.equal(copies,4);
assert.equal(points,2124);
console.log(JSON.stringify({ok:true,verifiedFiles:files.size,measurements:2,jcampFiles:copies,
  jcampPointsAcrossExports:points,sourcePoints:[801,261],caryChannels:cary.traces.length,
  caryPoints:raw.length*cary.traces.length,mutatedCopiesRejected:negative,
  standaloneEzSpecAndReflectanceRejected:true}));
