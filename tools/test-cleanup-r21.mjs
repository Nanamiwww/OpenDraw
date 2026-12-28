// Run directly with Node. --full additionally renders every rule 21 case.
// --part=1/6 through --part=6/6 split the same audit across six processes.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { createRuntime } from './naming-major-acceptance/runtime.mjs';
import { Doc } from '../frontend/dist/js/model.js';
import { smilesToMol, addMolToDoc, buildGraph, docToMolfile } from '../frontend/dist/js/io.js';
import { writeMolfile } from '../frontend/dist/js/molfile.js';
import { cleanDocument } from '../frontend/dist/js/cleanup.js';
import { mappedDepictionIdentity } from '../frontend/dist/js/rdkit.js';
import { buildScene } from '../frontend/dist/js/render.js';
import { inkQuality } from '../frontend/dist/js/depiction-ink.js';
import { TEMPLATE_GROUPS } from '../frontend/dist/js/templates.js';
import { tplOnEmpty, mergeTemplate } from '../frontend/dist/js/layout.js';
import { analyze } from '../frontend/dist/js/chem.js';
import { printableGeometry } from '../frontend/dist/js/coordination-display.js';
import { frameworkLayout } from '../frontend/dist/js/framework-layout.js';
import { nameStale } from '../frontend/dist/js/identity.js';
import { atomsBox, arrowBox, textBox } from '../frontend/dist/js/arrange.js';
import { itemsToEmf } from '../frontend/dist/js/emf.js';
import { svgDocument } from '../frontend/dist/js/svgout.js';

await createRuntime();
const read=file=>JSON.parse(readFileSync(new URL(file,import.meta.url),'utf8'));
const panel=read('./rule21/depictions.json');
const make=s=>{
  const d=new Doc();
  addMolToDoc(d,typeof s==='string'?smilesToMol(s):structuredClone(s));
  const ref=mappedDepictionIdentity(typeof s==='string'?s:s.smiles);
  assert(ref&&nativeGraph(d)===ref,'source order or configuration lost on import: '+(s.smiles||s));
  const q=inkQuality(d,d.style.bondLength);
  assert.equal(q.hidden+q.collisions+q.short,0,'clipped stroke on import: '+(s.smiles||s));
  return d;
};
// The file writer can expand fixed H counts to actual H vertices (e.g.
// [PbH2]). Check the source against the native atom list, and independently
// check that the export graph, including extra H, survives both passes.
const nativeGraph=d=>mappedDepictionIdentity(writeMolfile(buildGraph(d,null,{expand:false}),{bondLength:d.style.bondLength}));
const identify=d=>mappedDepictionIdentity(docToMolfile(d,null,{expand:false,geometryInRecord:true}).molblock);
const clean=d=>cleanDocument(d,d.fragments());
const length=(p,q)=>Math.hypot(p.x-q.x,p.y-q.y);
const summary={count:0,changed:0,hidden:0,contacts:0,short:0};
function verify(d,label,stress){
  const ref=identify(d),native=nativeGraph(d);
  assert(ref,label+' has no indexed reference');
  if(stress){
    // Affine with positive determinant. Introduces skew and anisotropy
    // without reflecting wedge geometry or a double bond.
    for(const atom of d.atoms.values()){
      const {x,y}=atom;
      atom.x=1.42*x+.26*y;atom.y=.65*y-.1*x;
    }
    d.touch();
  }
  const r=clean(d),bl=d.style.bondLength,scene=buildScene(d);
  assert.deepEqual(r.failed,[],label);
  assert.equal(identify(d),ref,label+' changed chemistry');
  const q=inkQuality(d,bl,scene);
  assert.equal(q.hidden,0,label+' missing stroke');
  assert.equal(q.collisions,0,label+' label contact');
  for(const [id,g]of scene.bondGeom){
    const min=d.bonds.get(id).order===9?.62:.22;
    assert(length(g.main.p,g.main.q)>=bl*min,label+' unreadable bond '+id);
  }
  const again=clean(d);
  assert.deepEqual(again.failed,[],label+' second attempt');
  assert.equal(again.changed,0,label+' moved on second attempt');
  assert.equal(identify(d),ref,label+' lost identity on second attempt');
  assert.equal(nativeGraph(d),native,label+' changed the indexed source graph');
  summary.count++;summary.changed+=r.changed;
  summary.short+=q.short>0?1:0;summary.hidden+=q.hidden;summary.contacts+=q.collisions;
}

const byName=new Map(panel);
const drawing=label=>{
  const d=make(byName.get(label));
  const ref=identify(d);
  assert.deepEqual(clean(d).failed,[],label);
  assert.equal(identify(d),ref,label);
  return d;
};

function projections(){
  for(const [label,vertical,segments]of [
    ['Adamantane',3,13],['金刚烷 · 另序',3,13],['降冰片烷',1,9],
    ['降冰片烯',1,10],['立方烷',4,14],['DABCO',2,10],['托品酮骨架',1,13],
  ]){
    const d=drawing(label),scene=buildScene(d);
    const upright=[...d.bonds.values()].filter(b=>Math.abs(d.atoms.get(b.a).x-d.atoms.get(b.b).x)<.01);
    assert.equal(upright.length,vertical,label);
    assert.equal(scene.items.filter(i=>i.t==='line').length,segments,label);
    const svg=svgDocument(scene.items,scene.bbox),bytes=itemsToEmf(scene.items,scene.bbox);
    assert.equal(svg.split('<line ').length-1,segments,label);
    const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
    let count=0,pos=0;
    while(pos<bytes.length){
      const size=v.getUint32(pos+4,true);
      assert(size>=8&&size%4===0);
      if(v.getUint32(pos,true)===4)count++; // EMR_POLYLINE
      pos+=size;
    }
    assert.equal(pos,bytes.length);
    assert.equal(count,segments,label);
  }
  for(const label of ['Adamantane','金刚烷 · 另序','1-苯基金刚烷','金刚烷-2-酮']){
    const d=drawing(label);
    const broken=[...buildScene(d).bondGeom].filter(([id,g])=>g.items.length===2&&d.bonds.get(id).order===1);
    assert.equal(broken.length,1,label);
    const [{main:{p,q}}]=broken.map(([,g])=>g);
    assert(Math.abs(q.y-p.y)<.5*Math.abs(q.x-p.x),'front upright was cut in '+label);
    assert.equal(d.fragments().length,1);
  }
  for(const label of ['12-冠-4','15-冠-5','18-冠-6','24-冠-8']){
    const d=drawing(label),ring=analyze(d).rings.list[0];
    const oxygen=[...d.atoms.values()].filter(p=>p.el==='O');
    const radii=oxygen.map(p=>length(p,ring.center));
    assert.equal(oxygen.length,Number(label.split('-')[2]));
    assert(Math.max(...radii)-Math.min(...radii)<.01,label);
  }
  for(const label of ['卟啉','四苯基卟啉']){
    const d=drawing(label),ns=[...d.atoms.values()].filter(p=>p.el==='N');
    const mid=k=>ns.reduce((s,p)=>s+p[k],0)/4;
    assert.equal(ns.length,4);
    for(const k of ['x','y'])assert.equal(ns.filter(p=>Math.abs(p[k]-mid(k))<.01).length,2,label);
  }
  for(const label of ['芴','咔唑','芴酮']){
    const d=drawing(label),benzenes=analyze(d).rings.list.filter(r=>r.size===6);
    assert.equal(benzenes.length,2);
    assert(Math.abs(benzenes[0].center.y-benzenes[1].center.y)<.01,label);
  }
  const tpe=drawing('四苯乙烯');
  const double=[...tpe.bonds.values()].find(e=>e.order===2&&!analyze(tpe).rings.byBond.has(e.id));
  assert(Math.abs(tpe.atoms.get(double.a).y-tpe.atoms.get(double.b).y)<.01);
  for(const label of ['CHEBI:16113','CHEBI:17347']){
    const d=drawing(label),rings=analyze(d).rings.list.slice().sort((a,b)=>a.center.x-b.center.x);
    assert.deepEqual(rings.map(r=>r.size),[6,6,6,5]);
    assert(Math.abs(rings[0].center.y-rings[1].center.y)<.01);
    assert(rings[2].center.y<rings[1].center.y-d.style.bondLength);
    if(label==='CHEBI:16113'){
      const far=Math.max(...[...d.atoms.values()].map(p=>p.x));
      assert(far>rings[3].center.x+4*d.style.bondLength,'cholesterol side chain folded back');
    }
  }
  for(const label of ['PDB:BGC','CHEBI:15903','CHEBI:17992','CHEBI:16335','CHEBI:15422']){
    const d=drawing(label);
    const r=analyze(d).rings.list.filter(r=>r.atoms.some(i=>d.atoms.get(i).el==='O')).sort((a,b)=>b.size-a.size)[0];
    const o=r.atoms.map(i=>d.atoms.get(i)).find(a=>a.el==='O');
    assert(o.y<r.center.y,label);
    if(r.size===6)assert(o.x>r.center.x,label);
    const anomeric=d.neighbors(o.id).map(n=>n.atom).find(a=>
      d.neighbors(a.id).some(n=>!r.atoms.includes(n.atom.id)&&['O','N'].includes(n.atom.el)));
    assert(anomeric.x>r.center.x,label);
  }
  for(const label of ['Peptide','Branched peptide','Pro–Gly–Phe','Gly–Ala–Cys–Tyr','Leu–Enkephalin']){
    const raw=smilesToMol(byName.get(label));
    assert.equal(raw.framework,'Peptide',label);
    const d=drawing(label),atoms=[...d.atoms.values()];
    const ns=atoms.filter(a=>a.el==='N').map(a=>a.x).sort((a,b)=>a-b);
    const carboxyls=atoms.filter(a=>a.el==='C'&&d.neighbors(a.id).filter(n=>n.atom.el==='O').length===2);
    assert(carboxyls.some(c=>c.x>ns.at(-1)),label);
    for(let i=1;i<ns.length;i++)assert(Math.abs(ns[i]-ns[i-1]-3*Math.sqrt(.75)*d.style.bondLength)<.01,label);
  }
  for(const label of ['受保护氨基酸','环二肽骨架','环己酮','环辛烷']){
    assert.notEqual(frameworkLayout(smilesToMol(byName.get(label)))?.framework,'Peptide',label);
  }
}

function declarations(){
  for(const [sm,variants]of [
    [byName.get('Pt(II)'),['square-cis','square-trans']],
    ['N->[Co+3](<-N)(<-N)(<-N)(<-[Cl-])<-[Cl-]',['oct-cis','oct-trans']],
    ['N->[Co+3](<-N)(<-N)(<-[Cl-])(<-[Cl-])<-[Cl-]',['fac','mer']]
  ])for(const field of variants){
    const d=make(sm),rec=d.addRecord('Sample',[['OPENDRAW_COORD_GEOMETRY',field]]);
    for(const a of d.atoms.values())a.rec=rec.id;
    d.touch();
    const ref=identify(d);
    assert.deepEqual(clean(d).failed,[],field);
    const center=[...d.atoms.values()].find(a=>['Pt','Co'].includes(a.el));
    assert.equal(printableGeometry(d,center,analyze(d)),field.split('-').at(-1));
    const angles=[...d.atoms.values()].filter(a=>a.el==='Cl')
      .map(a=>Math.atan2(a.y-center.y,a.x-center.x));
    const separations=angles.flatMap((u,i)=>angles.slice(0,i).map(v=>Math.round(Math.acos(Math.cos(u-v))*180/Math.PI)));
    if(field.startsWith('square'))assert.deepEqual(separations,[field==='square-cis'?90:180]);
    if(field.startsWith('oct'))assert.equal(separations.includes(180),field==='oct-trans');
    if(field==='fac')assert.deepEqual(separations,[120,120,120]);
    if(field==='mer')assert.equal(separations.filter(x=>x===180).length,1);
    assert.equal(identify(d),ref);
    assert.equal(clean(d).changed,0);
  }
}

function reactions(){
  for(const lane of ['normal','vertical','no room','labels']){
    const d=make('CCCCCCCC');
    for(const a of d.atoms.values()){const {x,y}=a;a.x=y*.6;a.y=x*.6;}
    d.touch();
    const ids=[...d.atoms.keys()];
    const arrow=d.addArrow(18,0,170,0);
    d.addText(22,-25,'THF, 25 °C');
    if(lane==='no room')d.addText(-500,-92,'W'.repeat(64),{size:190});
    if(lane==='vertical')d.addArrow(-100,0,-19,0);
    if(lane==='labels'){
      for(const [text,y,lang]of [['octane',38,'en'],['辛烷',53,'zh']])
        d.addText(0,y,text,{gen:{lang,atoms:ids},align:'center'});
    }
    const stable=()=>JSON.stringify([...d.arrows.values(),...[...d.texts.values()].filter(t=>!t.gen)]);
    const fixed=stable(),start=JSON.stringify(d.toJSON()),r=clean(d);
    assert.equal(stable(),fixed);
    if(lane==='no room'){
      assert.equal(r.failed.length,1);
      assert.equal(JSON.stringify(d.toJSON()),start);
      continue;
    }
    assert.equal(r.changed,1,lane);
    const scene=buildScene(d),box=atomsBox(d,scene,ids);
    assert(box.x2<arrowBox(d,scene,arrow.id).x1);
    if(lane==='vertical'){
      assert(box.x1>-19);
      assert(box.y2-box.y1>box.x2-box.x1);
    }
    if(lane==='labels'){
      const names=[...d.texts.values()].filter(t=>t.gen).map(t=>textBox(d,scene,t.id));
      assert.equal(names.length,2);
      assert(box.y2<names[0].y1&&names[0].y2<names[1].y1);
      for(const n of names)assert(Math.abs(n.x1+n.x2-box.x1-box.x2)<.5);
    }
    assert.equal(clean(d).changed,0,lane);
  }
}

if(process.argv.includes('--full')){
  const [part,n]=(process.argv.find(a=>a.startsWith('--part='))?.slice(7)||'1/1').split('/').map(Number);
  assert(Number.isInteger(part)&&Number.isInteger(n)&&part>=1&&part<=n);
  let k=0;
  for(const key of ['reagents','ureas','chalcogens','rings','materials','coordination','inorganic','lipids','biochemical']){
    const {cases}=await import('./rule21/'+key+'.mjs');
    for(const [j,[smiles]]of cases.entries()){
      if(k++%n!==part-1)continue;
      verify(make(smiles),key+'-'+(j+1),Math.floor((k-1)/6)%2);
    }
  }
  assert.equal(k,17046);
  assert.equal(summary.count,Math.floor((k-part)/n)+1);
  console.log(JSON.stringify({part,n,...summary}));
}else{
  projections();declarations();reactions();
  // A good ring skeleton can still leave too little visible stroke between
  // two labels. Test three substituents on the same fused heterocycle.
  for(const prefix of ['Br','I','CO']){
    const s=prefix+'C1=CC=CC=2[BiH](C3=C(C21)C=CC=C3)=O';
    verify(make(s),prefix+'-BiH oxide',false);
    verify(make(s),prefix+'-BiH oxide, skew',true);
  }
  for(const [label,s]of panel){
    verify(make(s),label,false);
    verify(make(s),label+' skew',true);
  }
  for(const group of TEMPLATE_GROUPS)for(const t of group.items){
    verify(make(t),t.name,true);
    const d=new Doc(),bondLength=d.style.bondLength;
    mergeTemplate(d,t,tplOnEmpty(t,{x:30,y:110},bondLength),{},{bondLength});
    assert.equal(identify(d),mappedDepictionIdentity(t.smiles),t.name);
    assert.equal(clean(d).changed,0,t.name+' jumped on insertion');
    assert.equal(inkQuality(d,bondLength).hidden,0,t.name);
  }
  // R² on the left imide nitrogen used to erase the bond on paper.
  // Exercise every approach angle, not only horizontal N–R.
  for(const label of ['R1','R21','R′','Ar2','X12','PG2','R1-6','R^a','R^{b}']){
    for(let angle=0;angle<360;angle+=5){
      const d=new Doc(),bl=d.style.bondLength,r=angle*Math.PI/180;
      const n=d.addAtom(0,0,{el:'N',hc:0});
      const end=d.addAtom(bl*Math.cos(r),bl*Math.sin(r),{label});
      const b=d.addBond(n.id,end.id),p=[end.x,end.y];
      const scene=buildScene(d),q=inkQuality(d,bl,scene);
      assert.equal(q.hidden+q.collisions,0,label+' at '+angle+' degrees');
      assert.deepEqual([end.x,end.y],p);
      assert.equal(scene.bondGeom.get(b.id).items.length,1);
      if(angle%90===0){
        assert.match(svgDocument(scene.items,scene.bbox),/<line\b/);
        assert(itemsToEmf(scene.items,scene.bbox).length>256);
      }
    }
  }
  const dir=new URL('../examples/',import.meta.url);
  for(const f of readdirSync(dir).filter(f=>f.endsWith('.chemdoc'))){
    const d=Doc.fromJSON(read('../examples/'+f));
    const stale=()=>[...d.texts.values()].map(t=>nameStale(d,t));
    const before=stale(),fixed=JSON.stringify([...d.arrows.values(),...[...d.texts.values()].filter(t=>!t.gen)]);
    assert.deepEqual(clean(d).failed,[],f);
    assert.equal(clean(d).changed,0,f);
    assert.equal(JSON.stringify([...d.arrows.values(),...[...d.texts.values()].filter(t=>!t.gen)]),fixed,f);
    assert.deepEqual(stale(),before,f);
    const scene=buildScene(d),q=inkQuality(d,d.style.bondLength,scene);
    assert.equal(q.hidden+q.collisions,0,f);
    const boxes=d.fragments().map(ids=>atomsBox(d,scene,ids)).concat(
      [...d.arrows.keys()].map(id=>arrowBox(d,scene,id)),[...d.texts.keys()].map(id=>textBox(d,scene,id))).filter(Boolean);
    for(const [i,b]of boxes.entries())for(const c of boxes.slice(0,i)){
      assert(b.x1>=c.x2||b.x2<=c.x1||b.y1>=c.y2||b.y2<=c.y1,f+' overlapping objects');
    }
  }
  console.log('Panel, affine stress, all templates and example pages',JSON.stringify(summary));
}
