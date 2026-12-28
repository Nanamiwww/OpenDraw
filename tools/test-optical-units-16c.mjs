import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {readNotebook} from '../frontend/dist/js/notebook-data.js';
import {protectedDrawing,openEnvelope} from '../frontend/dist/js/native-file.js';
import {sameCurve,analysisXY,signalDivisor,signalBasis} from '../frontend/dist/js/optical-units.js';
import {curveTable} from '../frontend/dist/js/research-values.js';
import {parseOptical,emissionText} from '../frontend/dist/js/uv-file.js';
import {readOpticalBatch,validateOpticalBatch} from '../frontend/dist/js/uv-import.js';
import {photoPairs} from '../frontend/dist/js/photo-input.js';
import {parseObserver,emission} from '../frontend/dist/js/photometry.js';
const csv=(unit,k=1)=>'Wavelength (nm),Absorbance ('+unit+')\n400,'+0.11*k+'\n420,'+0.56*k+'\n440,'+0.20*k;
const meta={kind:'abs',batch:'B',medium:'water'};
const batch=await readOpticalBatch([['AU'],['mAU'],['mAU',1000],['a.u.']].map((args,i)=>new File([csv(...args)],i+'.csv')),meta,()=>true);
const [a,b,c,amb]=batch.map(p=>p.spectrum);
assert(batch[3].review);
assert.equal(signalDivisor(b),1000);assert(Math.abs(analysisXY(b)[3]-0.00056)<2e-19);
assert.equal(b.xy[3],0.56);assert(sameCurve(a,c));assert(!sameCurve(a,b));assert(!sameCurve(a,amb));
const row=spectrum=>({row:0,spectrum}),existing=new Map([[0,[a]]]);
validateOpticalBatch(existing,[row(b)]);
assert.throws(()=>validateOpticalBatch(existing,[row(c)]),/0\.csv.*2\.csv/);
const rec={ids:[1],code:'1a',stamp:'A',locked:false,caption:0,name:'',batches:[],optical:[],spectra:[a,b,c,amb]};
const wrapped=protectedDrawing({format:'StructureStudio',atoms:[],bonds:[],texts:[],arrows:[],notebook:[rec]});
assert(wrapped.requires.includes('spectralUnits'));
assert.deepEqual(readNotebook(openEnvelope(JSON.parse(JSON.stringify(wrapped))).notebook),[rec]);
assert.throws(()=>readNotebook([{...rec,spectra:[{...a,signalUnit:'unknown'}]}]));
for(const s of rec.spectra){
  const out=parseOptical(curveTable(s)).traces[0];assert.equal(out.signalUnit,s.signalUnit);assert.deepEqual(out.xy,s.xy);
}
const cmf=parseObserver(readFileSync('frontend/dist/lib/cie1931/CIE_xyz_1931_2deg.csv','utf8'));
const ref=Array.from({length:471},(_,i)=>[360+i,Math.exp(-((i-95)**2)/1800)+Math.exp(-((i-255)**2)/1800)]);
const series=(name,multiply=false)=>'Wavelength (nm),Emission ('+name+')\n'+ref.map(([x,y])=>[x,multiply?x*y:y].join(',')).join('\n');
const energy=emission(ref.flat(),cmf);
for(const u of ['photons/s','photons/s/nm','W/nm','mW/nm','counts/s','a.u.']){
  const text=series(u,u.startsWith('photon'));
  const expected=u.startsWith('photon')?'photon':u.includes('W')?'energy':'';
  for(const raw of [text,emissionText(Buffer.from(text))]){
    const xy=photoPairs(raw,'em');
    assert.equal(xy.signalUnit,u);
    assert.equal(signalBasis(xy.signalUnit),expected);
    if(!expected)continue;
    const result=emission(xy,cmf);
    assert.equal(result.unit,expected);
    assert(result.chroma.every((v,i)=>Math.abs(v-energy.chroma[i])<1e-12));
    if(expected==='photon')assert.notEqual(emission(xy,cmf,{unit:'energy'}).chroma[0],result.chroma[0]);
  }
}
const actual=emission(photoPairs(series('photons/s'),'em'),cmf);
assert.deepEqual(actual.chroma.slice(0,2).map(x=>x.toFixed(4)),['0.3223','0.1926']);
assert.throws(()=>photoPairs('# Y units: W/nm\n'+series('photons/s'),'em'));
assert.throws(()=>photoPairs(series('W/nm').replace('Emission','Excitation'),'em'));
assert.throws(()=>photoPairs(series('W/nm').replace('Emission','Lifetime'),'em'));
const body='\n400,110\n420,560\n440,200\n';
const xy=label=>'Wavelength (nm),'+label+body;
const jasco=(unit,caption,type='Emission')=>'DATA TYPE,'+type+'\nXUNITS,nm\nYUNITS,'+unit+'\nY Label,'+caption+'\nXYDATA'+body;
const jcamp=(unit,caption)=>['##TITLE=Unit check','##JCAMP-DX=5.01','##DATA TYPE=Emission',
  '##XUNITS=NM','##YUNITS='+unit,'##YLABEL='+caption,'##NPOINTS=3','##FIRSTX=400',
  '##LASTX=440','##XYPOINTS=(XY..XY)',body.trim(),'##END='].join('\n');
const ava=(unit,caption)=>'Filename-->;Test\nMode/Unit-->;Emission\nY Label;'+caption+
  '\nWavelength (nm);Intensity ('+unit+')'+body.replaceAll(',',';');
const enlighten=unit=>'ENLIGHTEN Version,1.0\nTechnique,Emission\nY Label,Emission ('+unit+')\nWavelength,Processed'+body;
// A declared technique and a detector unit can occur in either order.
// A generic measurement without a named detector still needs review.
for(const [kind,unit] of [['Emission','photons/s'],['Emission','W/nm'],['Emission','counts/s'],
  ['Emission','a.u.'],['Absorbance','mAU'],['Absorbance','AU']]){
  for(const [type,y,cap] of [[kind,kind,unit],[kind,unit,kind],[kind,unit,unit],['UV/VIS',kind,unit],['UV/VIS',unit,kind]]){
    const t=parseOptical(jasco(y,cap,type)).traces[0];
    assert.equal(t.kind,kind==='Emission'?'em':'abs');assert.equal(t.signalUnit,unit);
  }
  assert.equal(parseOptical(jasco(unit,unit,'UV/VIS')).traces[0].kind,'other');
}
for(const src of [xy('Absorbance/mAU'),xy('Absorbance-mAU'),xy('Absorbance (mA.U.)'),
  jasco('Absorbance','Absorbance (mAU)','Absorbance'),jasco('mAU','Absorbance (mAU)','Absorbance')]){
  const t=parseOptical(src).traces[0];assert.equal(t.kind,'abs');assert.equal(t.signalUnit,'mAU');
  assert.equal(analysisXY(t)[3],.56);assert.equal(t.xy[3],560);
  assert.equal(parseOptical(curveTable(t)).traces[0].signalUnit,'mAU');
}
for(const src of [xy('Emission/photons/s/nm'),xy('Emission (photons/s/NM)'),
  jasco('Intensity','Emission (photons/s/nm)'),jcamp('Intensity','Emission (photons/s/nm)'),
  ava('photons/s/nm','Emission (photons/s/nm)'),enlighten('photons/s/nm')]){
  assert.equal(photoPairs(src,'em').signalUnit,'photons/s/nm',src);
  assert.equal(photoPairs(emissionText(Buffer.from(src)),'em').signalUnit,'photons/s/nm');
}
for(const src of [xy('Absorbance (mAU) (AU)'),xy('Absorbance (AU) [mAU]'),xy('Absorbance (mAU/AU)'),
  xy('Emission (photons/s) (W/nm)'),xy('Emission (W/nm) (photons/s)'),
  xy('Emission (photons/s/nM)'),xy('Emission (W/nM)'),xy('Emission (MW/nm)'),
  jasco('mAU','Absorbance (AU)','Absorbance'),jasco('AU','Absorbance (mAU)','Absorbance'),
  ...[jasco,jcamp,ava].flatMap(build=>[build('photons/s','Emission (W/nm)'),build('W/nm','Emission (photons/s)')])]){
  assert.throws(()=>parseOptical(src),src);
  assert.throws(()=>photoPairs(src,'em'),src);
  assert.throws(()=>emissionText(Buffer.from(src)),src);
  await assert.rejects(readOpticalBatch([new File([src],'units.txt')],meta,()=>true),src);
}
assert.throws(()=>photoPairs(xy('Intensity (mAU)'),'em'));
assert.throws(()=>emissionText(Buffer.from(xy('Intensity (mAU)'))));
assert.equal(photoPairs(xy('Emission counts (counts/s)'),'em').signalUnit,'counts/s');
console.log('Source units, conversion, duplicate provenance, notebook, TSV, file, paste and photon/energy consistency passed.');
