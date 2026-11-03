// Actual modules and import/export paths; old source runs are negative
// evidence, never counted as product passes. Only our own watchdog children
// may be terminated. No desktop, Office, clipboard or registry access.
import fs from 'node:fs';import path from 'node:path';import crypto from 'node:crypto';
import {fileURLToPath,pathToFileURL} from 'node:url';import {createRequire} from 'node:module';import{fork}from'node:child_process';
const here=path.dirname(fileURLToPath(import.meta.url)),args=process.argv.slice(2),opt=(k,d)=>args.find(x=>x.startsWith('--'+k+'='))?.slice(k.length+3)||d;
const src=path.resolve(opt('source',path.join(here,'../..'))),out=path.resolve(opt('out',''));
if(!opt('out','')||fs.existsSync(out))throw Error('Provide a new --out directory');fs.mkdirSync(out,{recursive:true});
const mod=f=>import(pathToFileURL(path.join(src,'frontend/dist/js',f)).href),hash=f=>crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');
const files=['smiles.js','molfile.js','io.js','emf.js'],before=Object.fromEntries(files.map(f=>[f,hash(path.join(src,'frontend/dist/js',f))]));
const rows=[],check=(id,ok,extra={})=>rows.push({id,pass:!!ok,...extra});
const {Doc}=await mod('model.js'),{writeMolfile,writeMolfileV3000,parseMolfile}=await mod('molfile.js');
const {parseChemText,smilesToMol}=await mod('io.js'),RDK=await mod('rdkit.js');
const req=createRequire(import.meta.url),RD=await req(path.join(src,'frontend/dist/lib/RDKit_minimal.js'))({locateFile:()=>path.join(src,'frontend/dist/lib/RDKit_minimal.wasm')});
const graph={atoms:[{el:'C',x:0,y:0},{el:'C',x:14.4,y:0}],bonds:[{a:0,b:1,order:1}]};
const v2=writeMolfile(graph),v3=writeMolfileV3000(graph),ls=v2.split('\n'),ci=ls.findIndex(x=>/V2000/.test(x)),a0=ci+1,b0=a0+2;
const edit2=(line,value)=>ls.map((x,i)=>i===line?value:x).join('\n');
const badMols=[
 ['v2-missing-bond',ls.filter((x,i)=>i!==b0).join('\n')],
 ['v2-endpoint99',edit2(b0,ls[b0].slice(0,3)+' 99'+ls[b0].slice(6))],
 ['v2-fractional-endpoint',edit2(b0,'1.2'+ls[b0].slice(3))],
 ['v2-underdeclared-bond',edit2(ci,ls[ci].slice(0,3)+'  0'+ls[ci].slice(6))],
 ['v2-undeclared-atom',v2.replace('M  END',ls[a0]+'\nM  END')],
 ['v2-missing-atom',ls.filter((x,i)=>i!==a0).join('\n')],
 ['v2-self-bond',edit2(b0,'  1  1'+ls[b0].slice(6))],
 ['v2-missing-end',v2.replace(/^M  END.*$/m,'')],
 ['v2-property-bad-ref',v2.replace('M  END','M  ISO  1  99  13\nM  END')],
 ['v3-missing-bond',v3.replace(/^M  V30 1 1 1 2.*\n/m,'')],
 ['v3-endpoint99',v3.replace('M  V30 1 1 1 2','M  V30 1 1 1 99')],
 ['v3-missing-atom',v3.replace(/^M  V30 2 C .*\n/m,'')],
 ['v3-duplicate-atom-id',v3.replace(/^M  V30 2 C /m,'M  V30 1 C ')],
 ['v3-missing-counts',v3.replace(/^M  V30 COUNTS.*\n/m,'')],
 ['v3-count-mismatch',v3.replace('COUNTS 2 1','COUNTS 3 1')],
 ['v3-missing-end-atom',v3.replace(/^M  V30 END ATOM.*\n/m,'')],
 ['v3-missing-end-ctab',v3.replace(/^M  V30 END CTAB.*\n/m,'')],
 ['v3-open-continuation',v3.replace('M  V30 END CTAB','M  V30 END CTAB -')],
 ['v3-unowned-atom-record',v3.replace('M  V30 END CTAB','M  V30 3 C 0 0 0 0\nM  V30 END CTAB')],
 ['v3-unowned-bond-record',v3.replace('M  V30 END CTAB','M  V30 2 1 1 2\nM  V30 END CTAB')],
 ['v3-missing-end',v3.replace(/^M  END.*$/m,'')],
];
for(const ready of[false,true]){
 RDK.setRDKit(ready?RD:null);
 for(const [id,text]of badMols){let rejected=false,error=null;try{parseChemText(text);}catch(e){rejected=true;error={message:e.message,integrity:!!e.integrity,rdkitPending:!!e.rdkitPending};}check('IMPORT-28-01/'+id+'/'+ready,rejected&&!error?.rdkitPending,{rejected,error});}
 for(const [id,text]of[['v2-control',v2],['v3-control',v3]]){try{const p=parseChemText(text);check('IMPORT-28-01/'+id+'/'+ready,p.mols.length===1&&p.mols[0].atoms.length===2&&p.mols[0].bonds.length===1&&p.skipped.length===0);}catch(e){check(id+'/'+ready,false,{error:e.message});}}
 try{const p=parseChemText(v2+'\n$$$$\n'+badMols[0][1]+'\n$$$$\n'+v3+'\n$$$$\n');check('IMPORT-28-01/SDF-partial/'+ready,p.mols.length===2&&p.skipped.length===1&&p.skipped[0].n===2,{skipped:p.skipped});}catch(e){check('SDF-partial/'+ready,false,{error:e.message});}
 try{const p=parseChemText(v2+'\n$$$$\nnot-a-connection-table\n$$$$\n');check('IMPORT-28-01/SDF-garbage/'+ready,p.mols.length===1&&p.skipped.length===1&&p.skipped[0].n===2,{skipped:p.skipped});}catch(e){check('SDF-garbage/'+ready,false,{error:e.message});}
}
RDK.setRDKit(RD);
for(const smi of['CCO','C%(1)CC%(1)','C1CC1C1CC1','C%12CC%12.C%12CC%12']){try{const m=smilesToMol(smi);check('IMPORT-28-01/product-normal/'+smi,!!m&&m.bonds.length>0);}catch(e){check(smi,false,{error:e.message});}}
const {makeEmf,makeSvg}=await mod('exporter.js');
const {textWidth}=await mod('textmetrics.js');
check('EXPORT-28-01/supplementary-CJK-cell',textWidth('𫫇',10,{family:'Arial'})===10&&textWidth('噁',10,{family:'Arial'})===10);
for(const font of['Arial','Times New Roman','Microsoft YaHei','SimSun'])for(const text of['噁唑','𫫇唑','A𫫇B','𫫇唑 / 噁唑 / AUDIT_129','ABC','😀𫫇Z']){
 const d=new Doc();d.style={...d.style,captionFont:font};d.addText(0,0,text,{chem:false});const buf=Buffer.from(makeEmf(d)),texts=[],records=[];
 for(let off=0;off+8<=buf.length;){const type=buf.readUInt32LE(off),size=buf.readUInt32LE(off+4);if(size<8||off+size>buf.length)throw Error('Invalid EMF record');if(type===84){const n=buf.readUInt32LE(off+44),str=buf.readUInt32LE(off+48),dx=buf.readUInt32LE(off+72);const bytes=buf.subarray(off+str,off+str+n*2),adv=Array.from({length:n},(_,i)=>buf.readInt32LE(off+dx+i*4));texts.push(bytes.toString('utf16le'));records.push({nChars:n,utf16:Array.from({length:n},(_,i)=>bytes.readUInt16LE(i*2)),advances:adv});}off+=size;}
 // '_' is explicit subscript markup, including when chem=false. Its
 // visible spelling excludes the marker; source JSON keeps it.
 const expectedRendered=text.replace('_129','129'),got=texts.join(''),svgText=makeSvg(d).replace(/<(title|desc)\b[^>]*>[\s\S]*?<\/\1>/g,'').replace(/<[^>]*>/g,'').trim();
 check('EXPORT-28-01/'+font+'/'+text,got===expectedRendered&&d.toJSON().texts[0].text===text&&svgText===expectedRendered,{records,got,expectedRendered,svgText});
 check('EXPORT-28-01/advance-count/'+font+'/'+text,records.every(r=>r.nChars===r.advances.length&&r.utf16.every((u,i)=>(u<0xdc00||u>0xdfff||i>0&&r.utf16[i-1]>=0xd800&&r.utf16[i-1]<=0xdbff)&&(u<0xd800||u>0xdbff||i+1<r.nChars&&r.utf16[i+1]>=0xdc00&&r.utf16[i+1]<=0xdfff))));
 if(font==='Arial'&&text.includes('AUDIT_129')){fs.writeFileSync(path.join(out,'unicode-preview.emf'),buf);fs.writeFileSync(path.join(out,'unicode-preview.chemdoc'),JSON.stringify(d.toJSON(),null,2));}
}
const run=(smiles,mode)=>new Promise(resolve=>{
 const child=fork(path.join(here,'smiles-child.mjs'),[src,mode],{execArgv:['--max-old-space-size=256'],stdio:['ignore','ignore','pipe','ipc'],windowsHide:true});
 let result=null,timer=null,started=null,stderr='';const startup=setTimeout(()=>{result={startupTimeout:true};child.kill();},30000);
 child.stderr.on('data',x=>stderr+=x.toString());
 child.on('message',msg=>{if(msg.kind==='ready'){clearTimeout(startup);started=performance.now();timer=setTimeout(()=>{result={timedOut:true};child.kill();},600);child.send({smiles});}else{clearTimeout(timer);result=msg;}});
 child.on('exit',(exitCode,signal)=>{clearTimeout(startup);clearTimeout(timer);resolve({...result,exitCode,signal,elapsedAfterReadyMs:started?performance.now()-started:null,stderr:stderr.slice(-1500)});});
});
for(const mode of['minimal-parser','product-import'])for(const [smi,accepted]of[
 ['C1CC1',true],['C%(1)CC%(1)',true],['C%(12345)CC%(12345)',true],['C1CC1C1CC1',true],['C%12CC%12.C%12CC%12',true],['C/1CCCCC\\1',true],
 ['C%(1',false],['C%(',false],['C%(99',false],['%(1C',false],['C%a1CC%a1',false],['C%1',false],['C%()',false],['C%(123456)CC%(123456)',false],['C(C',false],['C)C',false],['C1CC',false],['C11',false],['C1C1',false],['C=',false],['C(=)C',false],
]){const actual=await run(smi,mode);check('IMPORT-28-02/'+mode+'/'+smi,!actual.startupTimeout&&!actual.timedOut&&actual.exitCode===0&&actual.accepted===accepted,{input:smi,expectedAccepted:accepted,actual});}
const after=Object.fromEntries(files.map(f=>[f,hash(path.join(src,'frontend/dist/js',f))]));const changed=files.filter(f=>before[f]!==after[f]);
const report={scope:'Actual isolated frontend import/export and bounded child parsing, not native EXE/Office rendering. Old-source failures are reproduction evidence.',source:src,sourceBefore:before,sourceAfter:after,sourceChanged:changed,total:rows.length,passed:rows.filter(r=>r.pass).length,failed:rows.filter(r=>!r.pass).length,rows};
fs.writeFileSync(path.join(out,'results.json'),JSON.stringify(report,null,2));console.log(JSON.stringify({total:report.total,passed:report.passed,failed:report.failed,sourceChanged:changed}));process.exitCode=report.failed||changed.length?1:0;
