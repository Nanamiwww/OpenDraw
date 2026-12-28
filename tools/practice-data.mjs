// Rebuild only the new training examples in a fresh output folder.
// All numeric observations are constructed examples, not experimental data.
// Usage: node tools/practice-data.mjs new-output-directory
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {Doc} from '../frontend/dist/js/model.js';
import {nativeText} from '../frontend/dist/js/native-file.js';
import {applyLabel,addMolToDoc,smilesToMol} from '../frontend/dist/js/io.js';
import {newRecord} from '../frontend/dist/js/compound-records.js';
import {readNotebook,BATCH_FIELDS,emptyFields} from '../frontend/dist/js/notebook-data.js';
import {readXY} from '../frontend/dist/js/research-values.js';
import {composition,hrmsIons} from '../frontend/dist/js/chem.js';
import {savedYield} from '../frontend/dist/js/yield-status.js';
import {createRuntime} from './naming-major-acceptance/runtime.mjs';

if(!process.argv[2])throw Error('Specify a new example output directory');
const dir=path.resolve(process.argv[2]);
fs.mkdirSync(dir);
const save=(name,body)=>fs.writeFileSync(path.join(dir,name),body,{flag:'wx'});
const read=p=>JSON.parse(fs.readFileSync(new URL(p,import.meta.url),'utf8'));
const drawing=(name,d)=>{
  const raw=nativeText(d);
  assert.deepEqual(JSON.parse(nativeText(Doc.fromJSON(JSON.parse(raw)))),JSON.parse(raw));
  save(name+'.chemdoc',raw+'\n');
};
const tsv=rows=>rows.map(r=>r.join('\t')).join('\r\n')+'\r\n';
await createRuntime();

const sites=new Doc();
addMolToDoc(sites,smilesToMol('Fc1ccc(Br)cc1'),{center:{x:0,y:0}});
for(const atom of sites.atoms.values()){
  if(atom.el==='F'||atom.el==='Br')applyLabel(sites,atom,atom.el==='F'?'R1':'R2');
}
sites.touch();
drawing('series-sites',sites);

const d=new Doc();
const {atoms}=addMolToDoc(d,smilesToMol('COc1ccc(C(=O)O)cc1'),{center:{x:0,y:0}});
const caption=d.addText(0,d.atomBox(atoms).y2+1.45*d.style.bondLength,'Demo-01',{align:'center',bold:true,chem:false});
const record=newRecord(d,atoms,'Demo-01',caption.id);
record.name='Synthetic example';
const ion=hrmsIons(composition(d,atoms)).find(i=>i.label.includes('+ H]'));
if(!ion)throw Error('Protonated ion not available');
record.batches.push({...emptyFields(BATCH_FIELDS),batch:'Demo-A',amount:'50',unit:'mg',yield:'76',purity:'99',
  source:'Synthetic data only',notes:'Training example. All values are simulated.',
  ion:ion.label,ionSource:'ESI',found:(ion.mz*1.000002).toFixed(6),
  solvent:'DMSO-d₆',frequency:'400',carbonMHz:'100',
  proton:'12.60 (br s, 1H), 7.91 (d, J = 8.8 Hz, 2H), 7.01 (d, J = 8.8 Hz, 2H), 3.82 (s, 3H)',
  carbon:'167.1, 162.8, 131.4, 123.6, 113.8, 55.4',
  couplings:'7.91 2 8.8\n7.01 2 8.8\n3.82 3',
});
for(const [kind,peak,fwhm,scale] of [['abs',400,36,.8],['em',500,56,1.2]]){
  const name='simulated-'+kind+'.tsv';
  const data=tsv([['Wavelength_nm','Intensity'],...Array.from({length:311},(_,i)=>{
    const nm=i+310;
    return [nm,(scale*Math.exp(-4*Math.log(2)*((nm-peak)/fwhm)**2)).toFixed(7)];
  })]);
  save(name,data);
  record.spectra.push({name,kind,medium:'Simulated',batch:'Demo-A',digest:createHash('sha256').update(data).digest('hex'),xy:readXY(data)});
}
d.notebook=readNotebook([record]);d.touch();
drawing('synthetic-record',d);

const worksheet=Doc.fromJSON(read('../examples/reaction-worksheet.chemdoc'));
const arrow=[...worksheet.arrows.values()][0];
const {value,ids}=savedYield(worksheet,arrow);
const below=[...worksheet.texts.values()].find(t=>t.arrowAnchor?.id===arrow.id&&t.arrowAnchor.side==='below');
if(!below?.text.includes(value))throw Error('Check the sample worksheet');
worksheet.yieldLinks=[{id:below.id,step:arrow.id,value,ids}];
worksheet.touch();drawing('linked-yield',worksheet);

save('simulated-titration.tsv',tsv([['pH','Signal'],...Array.from({length:14},(_,i)=>{
  const pH=2+i*.5;
  return [pH,(.1+.8/(1+10**(4.65-pH))).toFixed(9)];
})]));
const data=read('./fixtures/conformers/lactic.json');
save('lactic-acid-3d.sdf',data.conformers.map((c,i)=>
  'Lactic acid · '+data.method+' · '+(i+1)+c.block.trimEnd()+'\n$$$$\n').join(''));
console.log('Created training drawings, synthetic optical and titration data and an RDKit conformer.');
