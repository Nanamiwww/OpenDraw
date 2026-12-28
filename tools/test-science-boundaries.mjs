// Independent numerical examples for stoichiometry, spectra and isotope labels.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {evaluate,balance,roleAt,reactionDefaults} from '../frontend/dist/js/stoichiometry.js';
import {jcampTraces} from '../frontend/dist/js/uv-jcamp.js';
import {parseOptical,opticalFile,emissionText} from '../frontend/dist/js/uv-file.js';
import {parseObserver,emission,sternVolmer,regression,quantumYield} from '../frontend/dist/js/photometry.js';
import {ions} from '../frontend/dist/js/isotope-spectrum.js';
import {protonLoss} from '../frontend/dist/js/chem.js';

const near=(x,y,tol=1e-12)=>assert(Math.abs(x-y)<tol,JSON.stringify({x,y,tol}));
const input=(counts,coeff,amount,mass,role='in')=>({counts,coeff,amount,mass,role,unit:'mmol'});
const h=input({H:2},2,2,2.016),o=input({O:2},1,1.5,31.998),w=input({H:2,O:1},2,1.5,18.015,'out');
assert.deepEqual(balance([h,o,w]),[2,1,2]);
for(const multiplier of [1,3,499999]){
  const [a,b,c]=[h,o,w].map(v=>({...v,coeff:v.coeff*multiplier}));
  for(const rows of [[a,b,c],[b,a,c],[c,a,b]]){
    const fit=evaluate(rows),q=fit.byRow;
    assert.equal(fit.state,'ok');assert.deepEqual(fit.limiting,[a]);assert.equal(fit.referenceRow,a);
    assert.equal(fit.reference,2);near(q.get(a).multiple,1);near(q.get(a).equiv,1);
    near(q.get(b).equiv,.75);near(q.get(b).multiple,1.5);near(q.get(b).excessPercent,50);
    near(q.get(c).theory,2);near(q.get(c).mg,36.03);near(q.get(c).yield,75);
    assert.equal(q.get(c).equiv,undefined);assert.equal(q.get(c).multiple,undefined);
  }
}
for(const a of [1,1+1e-12]){
  const tie={...o,amount:a};
  for(const rows of [[h,tie,w],[tie,h,w]]){
    const fit=evaluate(rows);
    assert.deepEqual(fit.limiting,rows.slice(0,2));
    assert.equal(fit.referenceRow,rows[0]);
    for(const r of fit.limiting){
      const q=fit.byRow.get(r);
      assert.equal(q.multiple,1);assert.equal(q.excessPercent,0);
      near(q.equiv,r.amount/rows[0].amount);
    }
  }
}
for(const [field,value,state] of [['amount',0,'number'],['amount','','amount'],['coeff',2,'unbalanced'],['coeff',0,'coeff']]){
  const fit=evaluate([h,{...o,[field]:value},w]);
  assert.equal(fit.state,state);
  assert(!fit.referenceRow&&![...fit.byRow.values()].some(q=>q.equiv!=null||q.multiple!=null||q.yield!=null));
}
const row={x:-1,y:0};
for(const x2 of [0,1e-8,1e-6,NaN,Infinity]){
  const arrow={x1:0,y1:0,x2,y2:0};
  const d=reactionDefaults({},arrow,[row]);
  assert(d.ambiguous&&d.degenerate&&d.role(row)==='omit');
  assert.equal(roleAt(row,arrow),'omit');
}
assert.equal(roleAt(row,{x1:0,y1:0,x2:1e-4,y2:0}),'in');

function dx(rows,{xf=1,yf=1,lo=390,hi=394,first=0,last=.4,points=false}={}){
  const lines=['##TITLE=Synthetic','##JCAMP-DX=5.01','##DATA TYPE=FLUORESCENCE SPECTRUM','##XUNITS=NM',
    '##YUNITS=Intensity','##NPOINTS=5','##FIRSTX='+lo,'##LASTX='+hi,'##XFACTOR='+xf,'##YFACTOR='+yf,
    '##FIRSTY='+first,'##LASTY='+last,points?'##XYPOINTS=(XY..XY)':'##XYDATA=(X++(Y..Y))',...rows,'##END='];
  return [()=>jcampTraces(lines)[0].xy,()=>parseOptical(lines.join('\n')).traces[0].xy];
}
for(const [rows,params] of [
  [['390@%.1U','393@.3@.4']],[['390@%.1U','393@.30000000000000004@.4']],
  [['390@JU','393CD'],{yf:.1}],[['390 0 .1 .2 .3 .4']],
  [['394@%.1U','391@.3@.4'],{lo:394,hi:390}],
  [['195 0 .05 .1 .15 .2'],{xf:2,yf:2}]
]){
  for(const read of dx(rows,params)){
    const xy=read();
    assert.equal(xy.length,10);
    for(let i=0;i<5;i++){
      near(xy[i*2+1],i/10);near(xy[2*i],params?.lo===394?394-i:390+i);
    }
  }
}
for(const [rows,params,line] of [
  [['390@%.1U','393@.31@.4'],{},15],[['390@JU','393BD'],{yf:.1},15],
  [['390@%.1U','394@.3@.4'],{},15],[['390@%.1U','393@.3@.4'],{last:.5},15],
  [['390 0 1 2 3 4'],{yf:.1,lo:390.2,hi:394.2},14],
  [['390 10 11 12 13 14'],{first:10.2,last:14.2},14],
  [['195 0 1 2 3 4'],{xf:2,yf:.1,lo:390.3,hi:398.3},14],
  [['390 0 1 2 3 4'],{yf:.1,last:.46},14],
  [['390@JU','393C'],{yf:.1},15],
  [['390@%.1U','393@.3@.4'],{first:.05},14]
]){
  for(const read of dx(rows,params))assert.throws(read,e=>e.line===line&&e.message.includes(String(line)));
}
for(const read of dx(['3900,0 3910,1 3920,2 3930,3 3940,4'],{xf:.1,yf:.1,lo:390.02,hi:394.02,points:true})){
  const xy=read();
  assert.equal(xy[0],390);assert.equal(xy.at(-2),394);
}

// Synthetic ChemSpectra and Cary 60 controls. No external files are needed.
const peak=tag=>['##TITLE=Peaks','##JCAMP-DX=5.00','##DATA TYPE=UVVISPEAKTABLE','##DATA CLASS=PEAKTABLE',
  '##$CSCATEGORY='+tag+'_PEAK','##NPOINTS=1','##PEAKTABLE= (XY..XY)','398, 0.5','##END='];
const profile=[
  '##TITLE=Linked','##JCAMP-DX=5.0','##DATA TYPE=LINK','##BLOCKS=1',
  '##TITLE=UV','##JCAMP-DX=5.00','##DATA TYPE=UV/VIS SPECTRUM','##DATA CLASS=XYDATA','##$CSCATEGORY=SPECTRUM',
  '##XUNITS=NANOMETERS','##YUNITS=ABSORBANCE','##XFACTOR=1.0','##YFACTOR=1.0',
  '##FIRSTX=400','##LASTX=396','##MAXX=400','##MINX=396','##MAXY=0.5','##MINY=-0.01',
  '##NPOINTS=3','##XYDATA= (XY..XY)','400.0, -0.01','398.0, 0.50','396.0, 0.2','##END=',
  ...peak('EDIT'),...peak('AUTO'),'$$ === CHEMSPECTRA ORIGINAL METADATA ===',
  '###TITLE= Spectrum','###JCAMPDX= 5.00','###XUNITS= NANOMETERS, NANOMETERS','###YUNITS= ABSORBANCE',
  '###LASTX= 396','###MAXX= 400','###MINX= 396','###MAXY= 0.5','###MINY= -0.01',
  '###NPOINTS= 3, 0, 1, 3','###XYPOINTS= (XY..XY)','400, -0.01','398, 0.500','396, 0.2','##END=',
].join('\n');
const expectedUV=[400,-.01,398,.5,396,.2];
assert.deepEqual(jcampTraces(profile.split('\n')).map(t=>t.xy),[expectedUV]);
assert.deepEqual(opticalFile(Buffer.from(profile)).traces.map(t=>[t.kind,t.xy]),[['abs',expectedUV]]);
assert.throws(()=>emissionText(Buffer.from(profile)));
const rejectedCopies=[
  ['CHEMSPECTRA ORIGINAL','UNLABELLED ORIGINAL'],['##BLOCKS=1','##BLOCKS=2'],
  ['##DATA CLASS=XYDATA','##DATA CLASS=PEAKTABLE'],['##$CSCATEGORY=AUTO_PEAK','##$CSCATEGORY=SPECTRUM'],
  ['###NPOINTS= 3, 0, 1, 3','###NPOINTS= 3, 0, 1, 4'],['###NPOINTS= 3','###NPOINTS= 2'],
  ['###YUNITS= ABSORBANCE','###YUNITS= ABSORBANCE, EMISSION'],['###MAXX= 400','###MAXX= 401'],
  ['###MINY= -0.01','###MINY= 0'],['##MAXY=0.5','##MAXY=0.9'],['###LASTX= 396','###LASTX= 395'],
  ['NANOMETERS, NANOMETERS','NANOMETERS, CM-1'],['###XYPOINTS','###XYDATA'],
  ['398, 0.500','398, 0.501'],['398, 0.500','397, 0.500'],['398, 0.500','398,, 0.500'],
  ['398, 0.500',''],['398, 0.500','398, 0.500\n398, 0.500'],['398.0, 0.50','398.0, 0.49'],
  ['398, 0.500','##TITLE=Hidden'],['###TITLE= Spectrum','###UNITS=DEGREES'],
].map(([before,after])=>profile.replace(before,after));
rejectedCopies.push(profile.slice(0,-6),profile+'\n##END=',profile+'\n400,0.4');
for(const text of rejectedCopies){
  assert.notEqual(text,profile);
  assert.throws(()=>jcampTraces(text.split('\n')));
  assert.throws(()=>opticalFile(Buffer.from(text)));
}
const scanHeader='A,,B,\nWavelength (nm),Abs,Wavelength (nm),Abs\n400,-0.01,400,0.1\n398,0.5,398,0.2\n396,0.2,396,0.5';
const caryTail='\n,,,\nA,,,\nScan Version 5.0.0.999,,,\nParameter List :,,,\nInstrument  Cary 60,,,\n'+
  'X Mode  Nanometers,,,\nY Mode  Abs,,,\nX Start nm Changed: 01/01/2020, Old:800, New:1000,\n<Current Wavelength> ,396,,';
const scan=scanHeader+caryTail+caryTail;
assert.deepEqual(parseOptical(scan).traces.map(t=>t.xy),[expectedUV,[400,.1,398,.2,396,.5]]);
const rejectedFooter=[scanHeader+'\n,,,',scanHeader+caryTail+'\n395,0.2,395,0.2',
  scan+'\nWavelength (nm),Abs,Wavelength (nm),Abs\n390,0.1,390,0.2',scan+'\n,398,0.1,',
  scan.replace('0.5,398',',398'),scan.replace('0.5,398','0.5,\n,,,\n398'),
  scan.replace('398,0.5','[unmeasured],0.5'),scan.replace('398,0.5',',,,\n398,0.5'),
  scan.replace(',,,\nA',',,\nA'),scan.replace('X Mode  Nanometers','X Mode  Seconds'),
  scan.replace('Y Mode  Abs','Y Mode  %T'),scan.replace('Cary 60','Other 60'),
  scan.replace('A,,,','A,1,2,3'),scan.replace('<Current Wavelength> ,396,,','<Current Wavelength> ,396,395,394'),
  scan.replace('Y Mode  Abs,,,','Y Mode  Abs,,,\n300,0.2,300,1')];
for(const text of rejectedFooter)assert.throws(()=>parseOptical(text));
console.log('Optical profiles: '+rejectedCopies.length+' invalid JCAMP copies and '+rejectedFooter.length+' invalid CSV tails or columns rejected.');

const cmf=parseObserver(readFileSync(new URL('../frontend/dist/lib/cie1931/CIE_xyz_1931_2deg.csv',import.meta.url),'utf8'));
const xy=Object.freeze([495,-1e-12,500,1,505,0]);
const tiny=emission(xy,cmf);
assert.deepEqual(tiny.crop,xy);assert.equal(tiny.chroma,null);assert.equal(tiny.centroid,null);
near(tiny.area,5-2.5e-12,1e-14);
assert.deepEqual(tiny.negativeDetails,{count:1,total:3,first:495,last:495,minimum:-1e-12,minimumAt:495});
assert.deepEqual(emission([505,0,500,1,495,-1e-12],cmf).negativeDetails,tiny.negativeDetails);
for(const r of [emission(xy,cmf,{from:496}),emission(xy,cmf,{baseline:-1e-12})]){
  assert(!r.negative&&r.chroma&&r.centroid>0&&r.negativeDetails===null);
}
const interpolated=emission([495,-2,500,10,505,-1],cmf,{from:495.25,to:504.8});
assert.equal(interpolated.negativeDetails.count,2);
assert.equal(interpolated.negativeDetails.first,495.25);assert.equal(interpolated.negativeDetails.last,504.8);
assert.throws(()=>emission([495,-2,500,-1,505,0],cmf),e=>e.message==='emission'&&e.negativeDetails.count===2);
const sv=[[0,100],[1,10],[2,100]],bad=sternVolmer(sv,{unit:'mM'}),free=sternVolmer(sv,{free:true});
near(bad.r2,-.2);assert(bad.belowMean&&bad.fixedIntercept);
assert(!free.belowMean&&!free.fixedIntercept);
assert.equal(regression([[0,1],[1,1],[2,1]],1).r2,null);
const qy=quantumYield([[.01,100],[.02,101],[.03,100]],[[.01,100],[.02,200],[.03,300]],{standard:50});
assert(qy.sample.belowMean&&!qy.reference.belowMean&&qy.phi>0);

assert.deepEqual(protonLoss(1,2,2),{ordinary:1,protium:1});
assert.equal(protonLoss(0,1,2),null);
const loss=(counts,label='[M − H]⁻')=>ions({counts,charge:0}).find(i=>i.label===label);
for(const key of ['D','T','2H','3H'])assert(!loss({C:1,[key]:2}));
assert(!loss({C:1,O:2}));
assert.equal(loss({C:1,'1H':1}).atoms['1H'],0);
assert.equal(loss({C:1,'1H':1,H:1}).atoms['1H'],1);
assert.equal(loss({C:1,'1H':1,H:1},'[M − 2H]²⁻').atoms['1H'],0);
assert.equal(loss({C:1,'1H':1},'[2M − H]⁻').atoms['1H'],1);
assert(!loss({C:1,'1H':1},'[M − 2H]²⁻'));
console.log('Science limits passed. Molar equivalents and normalized factors, tied/reordered/invalid rows, degenerate arrows, JCAMP checks at reader and import, signed baselines, fixed intercepts and proton loss.');
