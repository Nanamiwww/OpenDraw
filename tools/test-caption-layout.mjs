import assert from 'node:assert/strict';
import { Doc } from '../frontend/dist/js/model.js';
import { textRuns,layoutText,nameItalics } from '../frontend/dist/js/caption-layout.js';
import { charAdvances,textWidth } from '../frontend/dist/js/textmetrics.js';
import { templateFromAtoms,addUserTemplate } from '../frontend/dist/js/usertemplates.js';

const doc=new Doc();
assert.deepEqual(textRuns('^13C',true),[{s:'13',sup:true},{s:'C'}]);
assert.deepEqual(textRuns('Fe^{2+}Cl^-',true),[{s:'Fe'},{s:'2+',sup:true},{s:'Cl'},{s:'−',sup:true}]);
assert.deepEqual(textRuns('THF\\_dry \\^ L1 P1 A1 Cat1 MS4A',true),[{s:'THF_dry ^ L1 P1 A1 Cat1 MS4A'}]);
const formula=layoutText(doc,{x:0,y:0,size:12,text:'SO4^2-',chem:true});
assert.equal(formula.items[1].x,formula.items[2].x);
assert(formula.items[1].y>formula.items[2].y);
const name='(2R,3S)-N,N-dimethyl-tert-butyl-κ²O,O′';
const italic=nameItalics(name).map(r=>name.slice(r.start,r.end));
assert.deepEqual(italic,['R','S','N','N','tert','O','O']);
assert.deepEqual(nameItalics('¹³C ²H potassium chloride'),[]);
const t={x:10,y:10,size:10,text:'1a (85%) beta-gamma next',chem:false,maxWidth:42,
    align:'center',lineHeight:1.32,runs:[{start:0,end:2,bold:true,color:'#FF0000'}]};
const layout=layoutText(doc,t),rotated=layoutText(doc,{...t,rotation:90});
assert(layout.lines.length>1 && layout.lines.every(l=>l.width<=42.001));
assert.equal(layout.items[0].bold,true);assert.equal(layout.items[0].c,'#FF0000');
assert.equal(layout.items.at(-1).bold,false);
assert(Math.abs(rotated.box.x2-rotated.box.x1-(layout.box.y2-layout.box.y1))<1e-8);
for (const s of ['AVATAR','To Ta','κ⁶N,N′,O,O′,O″,O‴','¹³C','²H₃'])for(const bold of [true,false])
  assert(Math.abs(charAdvances(s,12,{bold}).reduce((a,b)=>a+b,0)-textWidth(s,12,{bold}))<1e-8);
const arrow=doc.addArrow(0,0,30,0);
const cond=doc.addText(0,0,'THF',{arrowAnchor:{id:arrow.id,side:'above'},align:'center'});
const x=cond.x,y=cond.y;
arrow.x1+=14;arrow.x2+=14;doc.touchGeometry();assert.equal(cond.x,x+14);assert.equal(cond.y,y);
const copy=Doc.fromJSON(doc.toJSON());
assert.deepEqual(copy.texts.get(cond.id).arrowAnchor,cond.arrowAnchor);
const frag=doc.extract({atoms:[],bonds:[],texts:[],arrows:[arrow.id]});
const pasted=doc.insertFragment(frag,50,50);
assert.equal(doc.texts.get(pasted.texts[0]).arrowAnchor.id,pasted.arrows[0]);
const a=doc.addAtom(0,0);a.mdlRelative=-2;
assert.throws(()=>templateFromAtoms(doc,[a.id],a.id,'fragment'),/立体分组/);
delete a.mdlRelative; a.chk=100;
doc.checks.set(100,{done:false,items:[{kind:'nh-guess'}]});
assert.throws(()=>templateFromAtoms(doc,[a.id],a.id,'fragment'),/导入检查/);
assert.throws(()=>addUserTemplate({atoms:Array(2001),bonds:[]}),/2,000/);
console.log('Scientific captions, formula syntax, typography, arrow binding and template preservation passed.');

// Preserve line count, styling, explicit breaks, the actual characters
// and the horizontal space budget. The comparison uses the same italic
// runs as the name, with balancing disabled.
for(const [lang,text] of [
  ['zh','2-叔丁基-7,10-二氯-8H,9H-8,9-二氮杂-8a-硼杂苯并[fg]并四苯'],
  ['en','2-tert-butyl-7,10-dichloro-8H,9H-8,9-diaza-8a-borabenzo[fg]tetracene'],
  ['en','(2R,3S)-2,3-dimethylpentane\nN,N-dimethyl-4-nitroaniline'],
  ['en','A'.repeat(700)+'-ethyl']
]){
  for(const maxWidth of [9,35,92,125,180,230,320]){
    const input={x:0,y:0,size:8.5,text,chem:false,maxWidth};
    const named=layoutText(doc,{...input,gen:{lang}});
    const plain=layoutText(doc,{...input,runs:lang==='en'?nameItalics(text):[]});
    assert.equal(named.lines.length,plain.lines.length);
    assert.ok(named.box.x2<=plain.box.x2+1e-6);
    assert.equal(named.items.map(r=>r.s).join(''),text.replaceAll('\n',''));
    if(text.includes('\n')){
      assert.ok(named.lines.some(r=>r.runs.map(x=>x.s).join('').startsWith('N')));
    }
    if(maxWidth===180&&text.includes('8H,9H-')){
      assert.equal(named.lines.length,2);
      assert.ok(named.lines[1].runs.map(r=>r.s).join('').startsWith('8H,9H-'));
    }
  }
}
