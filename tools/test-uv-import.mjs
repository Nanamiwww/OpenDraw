import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {parseOptical,opticalFile,emissionText} from '../frontend/dist/js/uv-file.js';
import {readOpticalBatch,validateOpticalBatch} from '../frontend/dist/js/uv-import.js';
import {readNotebook} from '../frontend/dist/js/notebook-data.js';
import {openEnvelope,protectedDrawing} from '../frontend/dist/js/native-file.js';
import {opticalPair,readXY} from '../frontend/dist/js/research-values.js';
import {photoPairs} from '../frontend/dist/js/photo-input.js';
const data='Wavelength (nm),Absorbance,Emission\n385,0,0\n390,1,0.2\n395,0,2\n400,0,0';
const paired='S1,,S2,\nWavelength (nm),Abs,Wavelength (nm),Emission\n350,0,480,0\n360,1,470,1\n370,0,460,0';
const hash=b=>createHash('sha256').update(b).digest('hex');
const xy=[390,0,395,1,400,0];
const csv='Wavelength (nm);Abs\n390;0,0\n395;1,0\n400;0,0';
const hitachi='Operator: operator-test\nModel:\tF-7100 FL Spectrophotometer\nMeasurement type:\tWavelength scan\nScan mode:\tEmission\nEM Start WL:\t390 nm\nEM End WL:\t400 nm\nData points\nWavelength (nm)\tIntensity\n390\t0\n395\t1\n400\t0\n';
const jasco='DATA TYPE,UV/VIS\nXUNITS,NANOMETERS\nYUNITS,ABSORBANCE\nNPOINTS,3\nFIRSTX,390\nLASTX,400\nDELTAX,5\nXYDATA\n390,0\n395,1\n400,0\n\n[Information]\nOperator,person';
const dx='##TITLE=Optical sample\n##JCAMP-DX=5.01\n##DATA TYPE=UV/VIS SPECTRUM\n##XUNITS=NM\n##YUNITS=ABSORBANCE\n##NPOINTS=5\n##FIRSTX=390\n##LASTX=400\n##XFACTOR=0.1\n##YFACTOR=0.01\n##FIRSTY=0\n##XYDATA=(X++(Y..Y))\n3900 0 50 100\n3975 50 0\n##END=';
const packed=dx.replace('3900 0 50 100\n3975 50 0','C900@N0T\nC950A00n0T\nD000@');
const points=dx.replace('XYDATA=(X++(Y..Y))\n3900 0 50 100\n3975 50 0','XYPOINTS=(XY..XY)\n3900,0 3925,50 3950,100 3975,50 4000,0');
const linked='##TITLE=Set\n##JCAMP-DX=5.01\n##DATA TYPE=LINK\n##BLOCKS=2\n'+packed+'\n'+points+'\n##END=';
const jxy=[390,0,392.5,.5,395,1,397.5,.5,400,0];
for(const text of [dx,packed,points,dx.replace('0 50 100','0+50+100'),dx.replace('0 50 100','0 5E1 1e+2')]){
  assert.deepEqual(parseOptical(text).traces[0].xy,jxy);
}
assert.deepEqual(parseOptical(linked).traces.map(r=>r.xy),[jxy,jxy]);
assert.deepEqual(parseOptical(csv).traces[0].xy,xy);
assert.deepEqual(opticalFile(Buffer.from('\ufeff'+jasco,'utf16le')).traces[0].xy,xy);
assert.deepEqual(opticalFile(Buffer.from('\ufeff'+jasco,'utf16le').swap16()).traces[0].xy,xy);
assert.deepEqual(photoPairs(emissionText(Buffer.from(hitachi)),'em'),xy);
assert.deepEqual(photoPairs(hitachi,'em'),xy);
// Real F-7000 and F-7100 exports label the ordinate simply "Data".
// Never infer a signal from this word outside the declared scan.
for(const model of ['F-7100','F-7000']){
  const source=hitachi.replace('F-7100',model).replace('Data points\nWavelength (nm)\tIntensity',
    'Data mode:\tFluorescence\n'+(model==='F-7000'?'Data Points':'Data points')+'\nnm\tData');
  assert.deepEqual(photoPairs(source.replaceAll('\n','\r\n'),'em'),xy);
  assert.equal(parseOptical(source).traces[0].kind,'em');
  for(const bad of [source.replace('Emission','Excitation'),source.replace('Wavelength scan','3-D scan'),
    source.replace('Fluorescence','Fluorescence Anisotropy'),source.replace('nm\tData','nM\tData'),
    source.replace('nm\tData','nm\tLifetime'),source.replace('400 nm','399 nm'),
    source.replace('Scan mode:','Y Axis: Absorbance\nScan mode:'),source.replace(model,'unknown')])
    assert.throws(()=>photoPairs(bad,'em'));
}
assert.deepEqual(parseOptical(data).traces.map(t=>t.kind),['abs','em']);
assert.deepEqual(parseOptical(paired).traces.map(t=>[t.kind,t.xy]),[['abs',[350,0,360,1,370,0]],['em',[480,0,470,1,460,0]]]);
assert.equal(parseOptical(csv.replace('Abs','%T')).traces[0].kind,'other');
const ocean='SpectraSuite Data File\nNumber of Pixels in Processed Spectrum: 3\n>>>>>Begin Processed Spectral Data<<<<<\n390 0\n395 1\n400 0\n>>>>>End Processed Spectral Data<<<<<';
assert.deepEqual(parseOptical(ocean).traces[0].xy,xy);
for(const text of ['# Wavelength (nm),Absorbance\n350,1\n400,2','Wavelength (nm) Absorbance\n350 1\n400 2',csv,data,dx,jasco,paired,hitachi.replace('Emission','Excitation'),csv.replace('Abs','reflectance')]){
  assert.throws(()=>emissionText(Buffer.from(text)));assert.throws(()=>photoPairs(text,'em'));
}
// A leading comment can be the only axis declaration. Check both the
// two-column reader and file import, including their metadata exceptions.
const signal='\n390,0\n395,1\n400,0';
const wrongAxis=['t (ns),Counts','T/s Signal','Delay (ps),I','Lifetime (µs),Counts',
  '时间 (ns),强度','時間（毫秒）;強度','延迟时间 (ms),Counts','τ [fs]\tI','F1 (ppm),I',
  '"F2 [ppm]","Signal"','δ / ppm,Intensity','Chemical shift (ppm),I','ppm,Signal','ns Counts','ppm Signal','秒,强度',
  'Photon energy [eV],Intensity','Raman shift (cm⁻¹),I','Wavenumber: 1/cm,counts'];
for(const axis of wrongAxis){
  for(const read of [readXY,parseOptical])assert.throws(()=>read('# '+axis+signal),axis);
}
for(const info of ['Time: 10:20:07','时间：12:59:00','Delay = 10 ns','Integration time: 100 ms',
  'Detector: 2\tSampling frequency (Hz)','Sample emission at 300 nm','Lifetime: 5.3 μs']){
  const raw='# '+info+'\n# Wavelength (nm),Counts/s'+signal;
  assert.deepEqual(readXY(raw),xy,info);
  assert.deepEqual(parseOptical(raw).traces[0].xy,xy,info);
}
const rejected=[
  '0,1\n0,2','time,I\n2,5\n3,9',csv.replace('nm','μm'),csv.replace('Abs','Raman'),
  data.replace('395,0,2','395,0,'),data.replace('400,0,0','397,0,1,2'),
  data.replace('390,1','390,NaN'),data.replace('395,0','390,0'),data.replace('395,0','397,0').replace('400,0','396,0'),
  data.replace('400,0,0','400,0,1e350'),data+'\n\nFooter\n399,1,0',paired.replace('470','480'),
  hitachi.replace('Wavelength scan','Time scan'),hitachi.replace('Wavelength scan','3-D scan'),hitachi.replace('400 nm','402 nm'),
  hitachi.replace('390 nm','390 ms'),hitachi+hitachi,jasco.replace('NPOINTS,3','NPOINTS,2'),
  jasco.replace('FIRSTX,390','FIRSTX,391'),jasco.replace('395,1','395,-1.18E-38'),
  jasco.replace('DELTAX,5','DELTAX,-5'),jasco.replace('NANOMETERS','1/CM'),
  ocean.replace('Spectrum: 3','Spectrum: 2'),ocean.replace('SpectraSuite','X-Axis mode: seconds'),
  dx.replace('=NM','=1/CM'),dx.replace('UV/VIS','NMR'),dx.replace('##END=',''),
  dx.replace('3900','3950'),dx.replace('=5\n','=500000\n'),dx.replace('0 50 100','0,,50,100'),
  packed.replace('D000@','D000A'),packed.replace('n0T','n0S99'),packed.replace('A00n','A01n'),
  packed.replace('D000@\n',''),points.replace('XYPOINTS','PEAK TABLE'),linked.replace('BLOCKS=2','BLOCKS=99'),
  linked.replace('##LASTX=400','##LASTX=399'),linked.replace('=UV/VIS','=NMR'),
  'Wavelength (nm)'+',Abs'.repeat(65)+'\n300'+',1'.repeat(65)+'\n301'+',0'.repeat(65)
];
for(const [n,raw] of rejected.entries())assert.throws(()=>parseOptical(raw),'invalid #'+n);
const file=(raw,name='signal.csv')=>new File([raw],name);
const meta={batch:'A',medium:'toluene',kind:'abs'},run=(files,live=()=>true)=>readOpticalBatch(files,meta,live);

// Validate the entire instrument header before assigning meaning to "nm Data".
// These are synthetic scans. The middle wavelength need not be evenly spaced.
{
  const scan=(extra='',model='F-7100',heading='nm\tData')=>[
    'Model: '+model+' FL Spectrophotometer','Measurement type: Wavelength scan',
    'Scan mode: Emission','EM Start WL: 400 nm','EM End WL: 410 nm','Data mode: Fluorescence',
    extra,'Data points',heading,'400\t1','405\t3','410\t0'
  ].join('\r\n');
  const good=scan('Number of data points: 3\r\nWavelength Units: nm','F-7000');
  const valid=[
    good,scan(),scan('Wavelength: nm'),scan('NPOINTS=3\r\nWL Units:\tNM'),
    scan('No. of data points:\t3\r\nWavelength Unit: nanometres'),
    scan('Model: F-7100 FL Spectrophotometer\r\nData point count: 3'),
    scan('Model: F-7100\r\nWL (nm)'),
    scan('Model No.: F-7100\r\nWavelength [nm]\r\nPoints  3'),
    scan('Wavelength scan\r\nWavelength slit width 2 nm\r\nWavelength: 420 nm'),
    scan('Wavelength interval: 2 nm\r\nNumber of data points: 3\r\nNPOINTS=03'),
    scan('Wavelength units   nm\r\nNumber of Data Points  3'),
    scan('EX WL: 365 nm\r\nSampling interval: 0.5 nm\r\nNote: Wavelength Units: eV'),
    scan('Number of data points: 3').replace('405\t3','404.5\t3'),
    scan('Number of points: 3').replace('400 nm','410 nm').replace('EM End WL: 410 nm','EM End WL: 400 nm')
      .replace('400\t1\r\n405\t3\r\n410\t0','410\t0\r\n405\t3\r\n400\t1')
  ];
  for(const raw of valid){
    const expected=raw.includes('404.5\t3')?[400,1,404.5,3,410,0]:raw.endsWith('400\t1')?[410,0,405,3,400,1]:[400,1,405,3,410,0];
    const info=parseOptical(raw);assert.equal(info.format,'Hitachi FL');
    assert.equal(info.traces[0].kind,'em');
    for(const values of [info.traces[0].xy,readXY(raw),photoPairs(raw,'em'),
      photoPairs(emissionText(Buffer.from(raw)),'em')])assert.deepEqual(values,expected);
    const [item]=await run([file(raw,'test.txt')]);assert(item.review);
    assert.equal(item.spectrum.kind,'em');assert.deepEqual(item.spectrum.xy,expected);
    assert.equal(item.spectrum.digest,hash(raw));
  }
  const conflicts=[
    'Number of data points: 10','Wavelength Units: eV','Wavelength: eV','Model: F-4500 FL Spectrophotometer',
    'Number of points: 0','No. of data points:\t2','Number of data points: 3.1','NPOINTS: -3',
    'NPOINTS=','Data point count: 3 points','Data points: 4','Number of data points: 3\r\nNPOINTS=4',
    'Wavelength Unit: nM','Wavelength units: cm⁻¹','Wavelength Units: nm\r\nWL Units=µm',
    'Wavelength [eV]','Wavelength unit (nM)','Wavelength Axis Units: eV','Wavelength Unit: wavelength',
    'Wavelength units   eV','Wavelength Unit: 420 nm','Number of Data Points  10','Points: 9',
    'Wavelength Units：eV','# Wavelength Units: eV','WL: 1/cm','Model: F-7000 FL Spectrophotometer',
    'Model No.: F-4500','Instrument: F-4500 FL Spectrophotometer','Model\tF-4500 FL Spectrophotometer',
    'Model = F-7100 other','Instrument Model: F-4500 FL Spectrophotometer','Model:',
    'Data mode: Phosphorescence','Measurement type: Time scan','Scan mode: Excitation'
  ];
  for(const extra of conflicts){
    const raw=scan(extra);
    for(const read of [readXY,parseOptical,s=>opticalFile(Buffer.from(s)),s=>photoPairs(s,'em'),
      s=>emissionText(Buffer.from('\ufeff'+s,'utf16le'))])assert.throws(()=>read(raw),extra);
    await assert.rejects(run([file(good),file(raw,'invalid.txt')]),/invalid\.txt/);
    assert.throws(()=>parseOptical(extra+'\r\n'+scan()),extra);
    assert.throws(()=>parseOptical(scan(extra,'F-7100','Wavelength (nm)\tIntensity')),extra);
  }
  for(const extra of ['# Number of data points: 10','# Model: F-4500 FL Spectrophotometer','# Wavelength Units: eV'])
    assert.throws(()=>parseOptical(good.replace('405\t3',extra+'\r\n405\t3')),extra);
  console.log('Data points: '+valid.length+' ordered scans preserved and '+conflicts.length+' conflicting settings rejected.');
}

// A Hitachi scan can use actual tab stops or padded columns. Both ends
// belong to the scanned axis, in file order. Do not infer a sampling step
// or reuse an independent excitation setting as an emission wavelength.
{
  const scan=(axis='EM',model='F-7100')=>[
    'Model:\t'+model+' FL Spectrophotometer','Measurement type:\tWavelength scan',
    axis==='EM'?'Scan mode:\tEmission\r\nData mode:\tFluorescence':'Scan mode:\tExcitation',
    axis+' Start WL:\t400 nm',axis+' End WL:\t410 nm','Data points',
    axis==='EM'?'nm\tData':'Wavelength (nm)\tIntensity','400\t1','405\t3','410\t0'
  ].join('\r\n');
  const good=scan();
  let passed=0,blocked=0;
  async function allow(raw,kind='em',values=[400,1,405,3,410,0]){
    assert.deepEqual(readXY(raw),values);
    for(const info of [parseOptical(raw),opticalFile(Buffer.from(raw))]){
      assert.equal(info.traces[0].kind,kind);
      assert.deepEqual(info.traces[0].xy,values);
    }
    const [r]=await run([file(raw,'test.txt')]);
    assert.equal(r.spectrum.kind,kind);assert.deepEqual(r.spectrum.xy,values);
    if(kind==='em'){
      assert.deepEqual(photoPairs(raw,'em'),values);
      assert.deepEqual(photoPairs(emissionText(Buffer.from(raw)),'em'),values);
    }else{
      assert.throws(()=>emissionText(Buffer.from(raw)));
      assert.throws(()=>photoPairs(raw,'em'));
    }
    passed++;
  }
  async function deny(raw){
    for(const read of [readXY,parseOptical,s=>opticalFile(Buffer.from(s)),s=>photoPairs(s,'em'),
      s=>emissionText(Buffer.from('\ufeff'+s,'utf16le'))])assert.throws(()=>read(raw),raw);
    await assert.rejects(run([file(good),file(raw,'invalid.txt')]),/invalid\.txt/);
    blocked++;
  }
  for(const axis of ['EM','EX'])for(const model of ['F-7000','F-7100']){
    const raw=scan(axis,model);
    for(const [edge,n,wrong] of [['Start',400,390],['End',410,420]]){
      const label=axis+' '+edge+' WL';
      for(const sep of ['\t',':\t',' = ','  ',' ','\u00a0',',',';','：','\t:\t','\t=\t']){
        const set=value=>raw.replace(label+':\t'+n+' nm',label+sep+value);
        await allow(set(n+' nm'),axis==='EM'?'em':'other');
        for(const v of [wrong+' nm',n+' eV',n+' nM'])await deny(set(v));
      }
    }
  }
  for(const line of ['EM\tStart\tWL\t400','EM Start WL [nm]\t400','EM Start WL(nm): 400',
    'Emission Start Wavelength   400 nm','EM Start WL\t400,0 nm','EM Start WL\t4e2 nm'])
    await allow(good.replace('EM Start WL:\t400 nm',line));
  await allow(good.replace('EM Start WL','EX Start WL\t300 nm\r\nEX End WL  350 nm\r\nEM Start WL'));
  await allow(good.replace('400 nm','410 nm').replace('EM End WL:\t410 nm','EM End WL  400 nm')
    .replace('400\t1\r\n405\t3\r\n410\t0','410\t0\r\n404.5\t3\r\n400\t1'), 'em',[410,0,404.5,3,400,1]);
  for(const line of ['EM\tStart\tWL\t390 nm','EM Start WL [nM]\t400','EM Start WL (eV): 400',
    'EM Start Wavelength  410 nm','EM Start WL','EM Start WL\t400 nmol/L','EM Start WL  390,5 nm'])
    await deny(good.replace('EM Start WL:\t400 nm',line));
  for(const extra of ['EM End WL\t410 nm','EM Start WL   390 nm','EX Start WL  300 eV',
    'Measurement type\tTime scan','Scan mode  Excitation','Data mode\tAbsorbance',
    'Wavelength Units  eV','Number of data points\t10','Model  F-4500 FL Spectrophotometer'])
    await deny(good.replace('Data points',extra+'\r\nData points'));
  await deny(good.replace('405\t3','# EM Start WL\t390 nm\r\n405\t3'));
  console.log('Hitachi scan endpoints: '+passed+' accepted and '+blocked+' conflicting inputs refused.');
}

// Molarity differs from wavelength by case only. The CSV fallback,
// multi-column reader and individual instrument readers must agree.
{
  const body='\n495,0.1\n500,0.2\n505,0.1';
  const deny=async text=>{
    assert.throws(()=>parseOptical(text),text);
    assert.throws(()=>emissionText(Buffer.from(text)),text);
    assert.throws(()=>photoPairs(text,'em'),text);
    await assert.rejects(run([file(csv),file(text)]),text);
  };
  let n=0;
  for(const column of ['nM','X (nM)','X_nM','X/nM','XnM','λnM','波长（nM）','Wavelength [nM]']){
    for(const sep of [',',';','\t',' ']){
      const text=column+sep+'Intensity'+body.replaceAll(',',sep);
      assert.throws(()=>readXY(text),text);
      await deny(text);
      for(const unit of ['nm','NM'])assert.equal(photoPairs(text.replace('nM',unit),'em')[2],500,text);
      n++;
    }
  }
  assert.equal(n,32);
  for(const bad of [dx.replace('XUNITS=NM','XUNITS=nM'),jasco.replace('NANOMETERS','nM'),
    'Filename-->;A\nMode/Unit-->;Fluorescence\nWavelength (nM);Intensity'+body.replaceAll(',',';'),
    paired.replaceAll('Wavelength (nm)','Wavelength (nM)')])await deny(bad);
  for(const label of ['Y1','Y axis 1','Y1 label','Signal 1','Detector 1','Spectrum Type','左纵轴','检测信号']){
    for(const prefix of ['# ','']){
      const text=prefix+label+': Fluorescence Anisotropy\n'+(prefix?'':'Data points\n')+'Wavelength_nm,Y'+body;
      assert.throws(()=>emissionText(Buffer.from(text)),text);
      assert.throws(()=>photoPairs(text,'em'),text);
      const [item]=await readOpticalBatch([file(text,'emission.csv')],{...meta,kind:'em'},()=>true);
      assert(item.review&&item.spectrum.kind!=='em',text);
    }
  }
  for(const label of ['Y1','Y-axis','Signal','Signal 1','Spectrum Type','Y1 units','Detector 1','Mode','纵轴']){
    const text='# '+label+' Fluorescence Anisotropy\nWavelength_nm,Y'+body;
    assert.throws(()=>photoPairs(text,'em'),text);
  }
  for(const field of ['Y-Label (a.u.): Fluorescence Anisotropy','Spectrum: Fluorescence Anisotropy',
    '响应值：荧光量子产率 (%)','r (Anisotropy)']){
    const text='# '+field+'\nWavelength_nm,Y'+body;
    assert.throws(()=>emissionText(Buffer.from(text)),text);
    assert.throws(()=>photoPairs(text,'em'),text);
  }
  console.log('Four response captions rejected both on file import and direct paste.');
  for(const label of ['X1','Axis X1','X1 units','X1轴'])await deny('# '+label+': Channel\nWavelength_nm,I'+body);
  console.log('Axis case: 32 nM refusals, 64 wavelength controls, four files and 20 numbered or typed fields passed.');
}

// An axis declaration before an ordinary XY heading is not a row of
// sample names. This includes bare CSV/TSV and quoted, numbered channels.
{
  const samples='\n495,0.10\n500,0.20\n505,0.10';
  const meta={kind:'em'},read=s=>readOpticalBatch([file(s,'trace.csv')],meta,()=>true);
  let guarded=0;
  for(const delimiter of [',',';','\t']){
    const table=('\nWavelength_nm,Y'+samples).replaceAll(',',delimiter);
    for(const [key,value] of [['Y1','Fluorescence Anisotropy'],['Y1','Absorbance'],['Signal','Fluorescence Lifetime'],
      ['Detector 1','Fluorescence Anisotropy'],['仪器信号','荧光各向异性'],['X1','nM']]){
      for(const prefix of ['','# ']){
        const raw=prefix+'"'+key+'"'+delimiter+'"'+value+'"'+table;
        assert.throws(()=>photoPairs(raw,'em'),raw);
        assert.throws(()=>emissionText(Buffer.from(raw)),raw);
        if(key==='X1')await assert.rejects(read(raw));
        else{
          const [saved]=await read(raw);
          assert(saved.review&&saved.spectrum.kind!=='em',raw);
          assert.throws(()=>photoPairs(curveTable(saved.spectrum),'em'),raw);
        }
        guarded++;
      }
    }
  }
  for(const unit of ['RFU','a.u.','arb. units']){
    const raw='# Y units: '+unit+'\nWavelength_nm,Y'+samples;
    assert.throws(()=>photoPairs(raw,'em'));
    assert.equal(photoPairs('# Spectrum Type: Emission\n'+raw,'em')[2],500);
    assert.throws(()=>photoPairs('# Spectrum Type: Fluorescence Anisotropy\n'+raw,'em'));
  }
  for(const field of ['# 仪器信号：荧光各向异性','# 仪器信号：荧光寿命','# Instrument Signal: Absorbance',
    '# 检测模式：荧光各向异性','# Y Column: Absorbance','# 仪器信号：IRF','# IRF']){
    const raw=field+'\nWavelength_nm,Y'+samples;
    assert.throws(()=>photoPairs(raw,'em'),raw);
    assert.throws(()=>emissionText(Buffer.from(raw)),raw);
  }
  assert.equal(guarded,36);
  console.log('Separated channels: 36 numbered or typed declarations guarded and three explicit emission-unit pairs accepted.');
}

// Separate axis labels must survive another generic header and a file
// round trip. A channel name cannot supply its own wavelength scale.
{
  const body='\n495,0.1\n500,0.2\n505,0.1';
  const typed=decl=>'# '+decl+'\nWavelength_nm,Y'+body;
  let blocked=0;
  for(const key of ['Y: ','Y = ','Y Axis：','Y Label: ','Y轴：','縱軸：','纵坐标：','Axis Y: ','Signal: ','Data Type: ','Measurement type: ','扫描方式：','信号类型：','']){
    for(const q of ['Fluorescence Anisotropy','荧光量子产率 (%)','荧光寿命 (ns)','OD','Transmittance','Optical Rotation']){
      const src=typed(key+q);
      assert.throws(()=>photoPairs(src,'em'),src);
      assert.throws(()=>emissionText(Buffer.from(src)),src);
      const [item]=await readOpticalBatch([file(src,'emission.csv')],{...meta,kind:'em'},()=>true);
      assert(item.review&&item.spectrum.kind!=='em',src);
      blocked++;
    }
  }
  assert.equal(blocked,84);
  for(const key of ['X: ','X Axis：','横轴：','橫座標：','X轴：','Axis X: ']){
    for(const x of ['Channel','Time (s)','通道','浓度（nM）','Wavelength (cm)']){
      const raw=typed(key+x);
      assert.throws(()=>readXY(raw));assert.throws(()=>parseOptical(raw));
      await assert.rejects(run([file(csv),file(raw)]));
    }
    assert.equal(photoPairs(typed(key+'Wavelength (nm)'),'em')[2],500);
  }
  for(const h of ['# Y: Fluorescence Intensity','# Y轴：发射强度','# Signal = Fluorescence',
    '# Sample: Fluorescence Lifetime','# Detector: PMT','# Integration time (ms): 10']){
    assert.equal(photoPairs(h+'\nWavelength_nm,Intensity'+body,'em')[2],500,h);
  }
  const pair='Fluorescence Anisotropy';
  const e1=dx.replace('UV/VIS','FLUORESCENCE').replace('ABSORBANCE','Intensity');
  const e2=jasco.replace('UV/VIS','FLUORESCENCE').replace('ABSORBANCE','Intensity');
  const e3='ENLIGHTEN Version,1.0\nTechnique,Fluorescence\nWavelength,Processed'+body;
  const e4='Filename-->;A\nMode/Unit-->;Fluorescence\nWavelength (nm);Intensity'+body.replaceAll(',',';');
  const positive=[e1,e2,e3,e4,'Y Axis: Emission\nData points\nWavelength (nm),Intensity'+body];
  for(const src of positive)assert(photoPairs(src,'em').length>=6,src);
  for(const src of [
    e1.replace('##NPOINTS','##YLABEL='+pair+'\n##NPOINTS'),
    e2.replace('NPOINTS','Y Label,'+pair+'\nNPOINTS'),
    e3.replace('Wavelength','Technique,'+pair+'\nWavelength'),
    e4.replace('Wavelength','Mode/Unit-->;'+pair+'\nWavelength'),
    hitachi.replace('Data points','Y Axis: '+pair+'\nData points'),
    'Y Axis: '+pair+'\nData points\nWavelength (nm),Intensity'+body,
    'X轴：通道\nData points\nWavelength (nm),Intensity'+body,
    'Y Label: Absorbance\nWavelength_nm,Emission'+body]){
    assert.throws(()=>photoPairs(src,'em'),src);
    assert.throws(()=>emissionText(Buffer.from(src)),src);
  }
  console.log('Independent declarations: 84 non-emission signals, 30 conflicting X axes and eight instrument or table conflicts blocked.');
}

// A named detector can refer to the same technique but a different
// quantity. Test paste, direct emission import and the reviewable batch path.
{
  const quantities=['Fluorescence Lifetime (ns)','PL lifetime / ns','Phosphorescence lifetime [s]',
    '荧光寿命 (ns)','荧光量子产率 (%)','荧光各向异性','荧光偏振度','PL Exc.','Fluorescence Exc.',
    'Fluorescence Decay Time (ps)','Fluorescence Anisotropy','Fluorescence Polarization',
    'Fluorescence Quantum Yield (%)','Emission Energy (eV)','Fluorescence ratio',
    'Fluorescence quenching efficiency (%)','Circularly polarized luminescence (g_lum)',
    'PLQY','PLE','Luminescence lifetime','Lifetime (ns)','Unknown detector'];
  const positives=['PL Intensity','Emission (normalized)','Fluorescence intensity (Counts/s)',
    'Photoluminescence (a.u.)','Corrected Fluorescence','Normalized Emission',
    'Delayed fluorescence','Time-resolved fluorescence intensity','磷光强度','发光强度','發光強度','荧光发射光谱'];
  let inactive=0,active=0;
  for(const sep of [',',';','\t'])for(const note of ['','# ','## ']){
    const asText=y=>note+'Wavelength (nm)'+sep+y+signal.replaceAll(',',sep);
    for(const y of quantities){
      const s=asText(y);assert.equal(parseOptical(s).traces[0].kind,'other',s);
      assert.throws(()=>photoPairs(s,'em'));assert.throws(()=>emissionText(Buffer.from(s)));
      const [row]=await readOpticalBatch([file(s,'pl-em.csv')],{...meta,kind:'em'},()=>true);
      assert.equal(row.spectrum.kind,'other');assert.equal(row.review,true);inactive++;
    }
    for(const y of positives){
      const s=asText(y);assert.equal(parseOptical(s).traces[0].kind,'em',s);
      assert.deepEqual(photoPairs(s,'em'),xy);active++;
    }
  }
  for(const raw of [jasco,dx]){
    const instrument=raw.replace(/UV\/VIS(?: SPECTRUM)?/,'FLUORESCENCE SPECTRUM');
    for(const label of [...quantities,'Absorbance','PLE','Excitation'])
      assert.throws(()=>photoPairs(instrument.replace('ABSORBANCE',label),'em'),label);
    for(const label of ['Counts','Intensity','a.u.','Corrected Fluorescence'])
      assert.equal(parseOptical(instrument.replace('ABSORBANCE',label)).traces[0].kind,'em');
  }
  for(const mode of ['Fluorescence Excitation','Fluorescence lifetime','PL Exc.','Synchronous fluorescence'])
    assert.throws(()=>photoPairs(hitachi.replace('Emission',mode),'em'));
  assert.throws(()=>parseOptical(hitachi.replace('Emission','Emission\nScan mode: Excitation')));
  assert.equal(parseOptical(hitachi.replace('Emission','Fluorescence Emission')).traces[0].kind,'em');
  assert.equal(inactive,198);assert.equal(active,108);
  console.log('Named channels: 198 non-emission inputs, 108 valid intensities, full scan modes and instrument units passed.');
}
// Commented headers go through the same guard in paste, file, batch
// and emission import. Numeric settings can put the unit before the value.
{
  const otherAxes=['Shift / ppm','F1: ppm','Retention time (min)','Elapsed time [min]',
    'Kinetic energy / eV','2θ (°)','Temperature (K)','Pixel number','Channel number',
    'Sample voltage (mV)','保持時間 (min)','化学位移 / ppm','Dose (Gy)'];
  const settings=['Integration time (ms): 50','Integration Time 5 ms','Time (s): 1.5',
    'Exposure (s): 5','λex = 350 nm','Acquisition duration (s) = 0.50','Instrument delay: 5 ns',
    'Wavelength step: 1 nm','Time: Wed Jan 5 2024','Wavelength range: 300–530 nm',
    'Sample, blank','积分时间（毫秒）：50'];
  const refuse=async raw=>{
    assert.throws(()=>readXY(raw),raw);
    assert.throws(()=>parseOptical(raw),raw);
    assert.throws(()=>emissionText(Buffer.from(raw)),raw);
    await assert.rejects(run([file(raw)]),raw);
  };
  for(const axis of otherAxes)for(const sep of [',',';','\t',' '])
    await refuse('# '+axis+sep+'Intensity'+signal);
  for(const axis of ['τ (µs)','激发时间 (s)','excitation (μm)','τ/μs','Excitation [eV]','激發時間（毫秒）']){
    for(const sep of [' ','    ','\u3000']){
      for(const y of ['I','Fluorescence Intensity'])await refuse('# '+axis+sep+y+signal);
    }
    await refuse('# '+axis+' I\nData points\nWavelength_nm,Intensity'+signal);
  }
  console.log('Bare headings: 36 time or energy or distance columns and six preambles refused.');
  await refuse('# Retention time (min),Absorbance\n5,0\n10,2\n15,0');
  await refuse('# Shift / ppm Intensity\n1 0\n2 2\n3 0');
  await refuse('# Wavelength_nm,I\n390,0\n395,1\n# Elapsed time (min),Counts\n400,2');
  for(const info of settings)for(const heading of ['# Wavelength (nm),Counts/s','Wavelength_nm,Intensity']){
    const raw='# '+info+'\n'+heading+signal;
    assert.deepEqual(readXY(raw),xy,info);
    assert.deepEqual(parseOptical(raw).traces[0].xy,xy,info);
    assert.deepEqual((await run([file(raw)]))[0].spectrum.xy,xy,info);
    assert.deepEqual(readXY(emissionText(Buffer.from(raw))),xy,info);
  }
  console.log('Commented axes: 55 refusals, 24 settings, paste, file, batch and emission import passed.');
}
// A channel index, even inside the visible wavelength range, must not
// acquire an nm label or a plausible-looking peak or colour coordinate.
{
  const xs=['Channel','Channel No.','Channels','TCSPC Channel','Channel_Index','TimeBin','Bin #',
    'Timepoint','Pixel ID','Photon energy','2theta','X Channel','通道','时间道址','浓度','溫度'];
  const ys=['Fluorescence','PL','Fluorescence (a.u.)','荧光强度','Detector 1','Decay'];
  const seps=[' ','   ',',',';','\t'];
  const spectrum='\n410 1\n490 2\n570 1';
  let checked=0;
  for(const x of xs)for(const y of ys)for(const sep of seps){
    const raw='# '+x+sep+y+spectrum;
    for(const read of [readXY,parseOptical,s=>emissionText(Buffer.from(s)),s=>photoPairs(s,'em')])
      assert.throws(()=>read(raw),raw);
    await assert.rejects(run([file(csv),file(raw)]),raw);checked++;
  }
  for(const head of ['# Channel','# Channels   PL','# X-axis (eV)   Counts','# Time(ps),Detector: 1'])
    assert.throws(()=>parseOptical(head+'\nWavelength_nm,Emission'+spectrum));
  for(const head of ['# Wavelength (nm)    Fluorescence Intensity (a.u.)',
    '# Wavelength [nm]  Relative Intensity (counts/s)','# Wavelength    Fluorescence',
    '# 波长(nm)   荧光强度','# λ (nm)   Detector 1']){
    const raw='# Time: 10:20:00\n# Integration time (ms):  50\n'+head+spectrum;
    assert.deepEqual(photoPairs(raw,'em'),[410,1,490,2,570,1]);
    assert.deepEqual(readXY(raw),[410,1,490,2,570,1]);
  }
  assert.equal(checked,480);
  console.log('Channel guard: 480 declared axes refused across five entry points. Valid wavelength controls passed.');
}
// Axis validation and signal selection share the same column split.
{
  for(const head of ['## Wavelength (nm),Absorbance','# λ / nm Absorbance','# Wellenlänge,Absorbance',
    '# Longueur d’onde (nm);Absorption','# Wavelength (nm),Intensity\n# Wavelength_nm,Absorbance']){
    const s=head+signal;
    assert.equal(parseOptical(s).traces[0].kind,'abs');
    assert.throws(()=>photoPairs(s,'em'));assert.throws(()=>emissionText(Buffer.from(s)));
    const [row]=await run([file(s,'demo-em.txt')]);assert.equal(row.spectrum.kind,'abs');
  }
  for(const h of ['# Wavelength (nm),Emission\n# Wavelength_nm,Absorbance',
    'Channel,Fluorescence\nWavelength (nm),Emission','Time (ps),Counts\nWavelength (nm),Emission',
    '# Wavelength (nm),Absorbance\nWavelength (nm),Emission']){
    assert.throws(()=>parseOptical(h+signal),h);
    await assert.rejects(run([file(csv),file(h+signal)]));
  }
  assert.equal(parseOptical('# Sample: Fluorescence\n# Wavelength_nm,Absorbance'+signal).traces[0].kind,'abs');
  assert.throws(()=>parseOptical(hitachi.replace('Intensity','Absorbance')));
  console.log('Retained five absorption labels and refused conflicting axes and detector declarations.');
}
// Preserve type when a detector label is qualified, localised or
// explicitly unknown. Test both paste and files against a wrong default.
{
  const groups={
    abs:['Normalized Absorbance','Corrected Absorbance','Relative Absorbance',
      'Baseline-corrected absorption','Abs Intensity','Abs (a.u.)','OD (a.u.)','O.D.','OD600',
      'Abs [OD]','Abs [Abs]','A (Absorbance)','A / Abs','Abs / AU','Optical Density',
      'Absorción (Abs)','吸収','吸收光谱','吸光度','정규화 흡광도'],
    other:['%T','透過率','激發','励起','Reflectance','Normalized transmittance','EX',
      'Spectral irradiance (W/m²/nm)','Irradiance','A.U.','Unknown detector'],
    em:['Corrected Fluorescence','PL Intensity','Normalized Emission','荧光强度','蛍光','発光 Emission']
  };
  let tested=0;
  for(const [kind,labels] of Object.entries(groups))for(const y of labels)
    for(const comment of ['','# ','## '])for(const sep of [',',';','\t']){
      const s=comment+'Wavelength (nm)'+sep+y+signal;
      const result=parseOptical(s).traces[0];
      assert.equal(result.kind,kind,s);assert.deepEqual(result.xy,xy);
      const opposite=kind==='em'?'abs':'em';
      const rows=await readOpticalBatch([file(s,'a-'+opposite+'.csv')],{...meta,kind:opposite},()=>true);
      assert.equal(rows[0].spectrum.kind,kind,s);assert.equal(rows[0].review,true,s);
      if(kind==='em'){
        assert.deepEqual(photoPairs(s,'em'),xy);
        assert.deepEqual(readXY(emissionText(Buffer.from(s))),xy);
      }else{
        assert.throws(()=>photoPairs(s,'em'),s);
        assert.throws(()=>emissionText(Buffer.from(s)),s);
      }
      tested++;
    }
  for(const head of ['Wavelength (nm) Normalized Absorbance','# λ / nm Corrected Absorbance (a.u.)',
    '# Wavelength (nm) Relative Absorption','# λabs (nm)\tI','# Y Units: OD\nWavelength_nm,Intensity']){
    assert.equal(parseOptical(head+signal).traces[0].kind,'abs',head);
    assert.throws(()=>photoPairs(head+signal,'em'),head);
  }
  for(const head of ['# λex (nm) Counts','# λex (nm)\nWavelength_nm,I','# Y_AXIS=Irradiance\nλ(nm),I'])
    assert.throws(()=>photoPairs(head+signal,'em'),head);
  for(const head of ['# λem (nm) Absorbance','Wavelength_nm,Emission / Absorbance',
    '# YUNITS: Absorbance\nWavelength_nm,Emission'])assert.throws(()=>parseOptical(head+signal),head);
  for(const raw of [dx,jasco]){
    assert.throws(()=>parseOptical(raw.replace('UV/VIS','EMISSION')));
    assert.throws(()=>photoPairs(raw.replace('ABSORBANCE','NORMALIZED ABSORBANCE'),'em'));
  }
  const mixed=data.replace('Absorbance,Emission','Corrected Absorbance,Relative Emission');
  assert.deepEqual(parseOptical(mixed).traces.map(t=>t.kind),['abs','em']);
  const {curveTable}=await import('../frontend/dist/js/notebook-spectra.js');
  for(const kind of ['abs','em','other'])for(const id of ['A01','1a','ドナー']){
    const raw='# OpenDraw\t'+id+'   Batch   detector.tsv\t'+hash('sample')+'\r\n'+curveTable({kind,xy});
    assert.deepEqual(readXY(raw),xy);
    assert.equal(parseOptical(raw).traces[0].kind,kind);
    if(kind!=='em')assert.throws(()=>photoPairs(raw,'em'));
    assert.throws(()=>parseOptical(raw+raw));
  }
  assert.equal(tested,333);
  console.log('Typed signals: 333 labels and nine standalone raw exports preserved. Conflicting detectors refused.');
}
const unknown='Wavelength_nm\tIntensity\n390\t0\n395\t1\n400\t0\n';
const chosen=await run([file(unknown,'Sample-EM.tsv'),file(unknown,'demo_abs.csv'),
  file(unknown,'Emil.tsv'),file(unknown,'sample-abs-em.tsv'),file(unknown,'ex-em.txt'),
  file(unknown.replace('Intensity','Absorbance'),'A-em.txt')]);
assert.deepEqual(chosen.map(p=>p.spectrum.kind),['em','abs','abs','abs','abs','abs']);
assert.ok(chosen[0].review&&chosen[1].review);
assert.equal((await run([file(unknown,'sample_em.txt')]))[0].spectrum.kind,'abs');
const pending=await run([file(data),file(hitachi,'demo.txt')]);
assert.equal(pending.length,3);
assert.ok(pending.every(r=>r.review));
assert.ok(!JSON.stringify(pending).includes('operator-test'));
assert.equal(pending[0].spectrum.digest,hash(data));
assert.equal(pending[1].spectrum.digest,pending[0].spectrum.digest);
assert.equal(pending[1].spectrum.channel,2);
assert.equal((await run([file('385,0\n390,1')]))[0].review,false);
assert.equal(await run([file(csv)],()=>false),undefined);
await assert.rejects(run([file(data),file('not optical')]));
await assert.rejects(run([file(data),{size:12*1024*1024}]));
await assert.rejects(run(Array(65).fill(file(csv))));
const entries=pending.map(p=>({row:1,spectrum:p.spectrum}));
const input=new Map([[1,[]]]);
validateOpticalBatch(input,entries);assert.equal(input.get(1).length,0);
assert.throws(()=>validateOpticalBatch(input,[...entries,entries[0]]));
assert.throws(()=>validateOpticalBatch(input,[{row:2,spectrum:entries[1].spectrum}]));
validateOpticalBatch(input,(await run([file(linked)])).map(p=>({row:1,spectrum:p.spectrum})));
const rec={ids:[1],code:'1a',stamp:'A',locked:false,caption:0,name:'',batches:[],optical:[],spectra:entries.map(v=>v.spectrum)};
const pair=opticalPair(rec.spectra.slice(0,2).map(s=>({owner:rec,s})),rec);
assert.deepEqual(pair,{batch:'A',medium:'toluene',absorption:'390',emission:'395',source:'signal.csv #1 + signal.csv #2'});
assert.deepEqual(readNotebook([rec]),[rec]);
for(const bad of [{format:'foo'},{channel:0},{channel:65},{channel:undefined},{channel:2.6},{format:undefined}])
  assert.throws(()=>readNotebook([{...rec,spectra:[{...rec.spectra[0],...bad}]}]));
const wrapped=protectedDrawing({format:'StructureStudio',atoms:[],bonds:[],texts:[],arrows:[],notebook:[rec]});
assert.deepEqual(openEnvelope(wrapped).notebook,[rec]);assert.ok(wrapped.requires.includes('spectralChannels'));
assert.throws(()=>openEnvelope({...wrapped,requires:['notebook']}));
console.log('Optical import: channels, wavelengths, units, compressed JCAMP, UTF-16, headers, provenance, duplicate guards and '+rejected.length+' invalid files passed.');
const directory=process.env.OPENDRAW_TEST_UV;
if(directory){
  const truth=JSON.parse(fs.readFileSync(path.join(directory,'reference.json'),'utf8'));
  const {result}=JSON.parse(fs.readFileSync(path.join(directory,'report.json'),'utf8'));
  let valid=0,blocked=0,trace=0,points=0,dx=0,dy=0;
  for(const [name,checksum,format,count] of result){
    assert.equal(path.basename(name),name);const bytes=fs.readFileSync(path.join(directory,name));
    assert.equal(hash(bytes),checksum,name);
    if(!count){assert.throws(()=>opticalFile(bytes),name);blocked++;continue;}
    const parsed=opticalFile(bytes);valid++;trace+=count;
    assert.equal(parsed.format,format);assert.equal(parsed.traces.length,count);
    for(const [i,r] of parsed.traces.entries()){
      const expected=truth[name][i];assert.equal(r.xy.length,expected.length);
      points+=expected.length/2;
      for(const [j,value] of r.xy.entries()){
        const diff=Math.abs(value-expected[j]);
        if(j%2)dy=Math.max(dy,diff);else dx=Math.max(dx,diff);
      }
    }
  }
  assert.ok(dx<1e-8&&dy<1e-8&&points>0);
  console.log({valid,blocked,trace,points,dx,dy});
}
