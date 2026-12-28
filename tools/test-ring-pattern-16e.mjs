// Direction and keying of resonance drawings. Only a display baseline is
// involved. Never edit or reassign an atom, ring edge, identifier or map.
import assert from 'node:assert/strict';
import {Doc} from '../frontend/dist/js/model.js';
import {sharedRingAxes} from '../frontend/dist/js/route-rings.js';
import {reactionSource,planReaction,applyReaction} from '../frontend/dist/js/reaction-arrange.js';
import {buildScene} from '../frontend/dist/js/render.js';

function specimen(opt={}){
  const d=new Doc(),bl=d.style.bondLength;
  function add(x,side){
    const atoms=[],bonds=[];
    const vertex=(x,y)=>atoms.push(d.addAtom(x,y+side*6));
    const edge=(i,j,order)=>bonds.push(d.addBond(atoms[i].id,atoms[j].id,{order}));
    const n=opt.n||6,r=bl/(2*Math.sin(Math.PI/n));
    for(let i=0;i<n;i++){
      const q=2*Math.PI*i/n-Math.PI/2;
      vertex(x+r*Math.cos(q),r*Math.sin(q));
    }
    if(opt.fused){
      for(let i=0;i<4;i++)vertex(atoms[i].x+Math.sqrt(3)*bl,atoms[i].y-side*6);
    }
    for(let i=0;i<n;i++)edge(i,(i+1)%n,(side&&opt.fused===2&&i===1)?1:(i+side)%2?1:2);
    if(opt.fused){
      for(const [i,j] of [[1,6],[6,7],[7,8],[8,9],[9,2]])edge(i,j,(i%2)===Number(!!side&&opt.fused===2)?2:1);
    }
    if(side){
      vertex(atoms[0].x,-r-bl);
      atoms.at(-1).el='O';
      edge(0,atoms.length-1,1);
      opt.alter?.(atoms,bonds);
    }
    return {atoms:atoms.map(a=>a.id),box:{x1:x-r,x2:x+r,y1:-r-side*bl+side*6,y2:r+side*6}};
  }
  const pair=[add(0,0),add(12*bl,1)];
  d.addArrow(5*bl,0,8*bl,0);
  const left=[pair[0]],right=[pair[1]];
  if(opt.ambiguous)left.push(add(-8*bl,1));
  return {d,bl,pair,source:{doc:d,bl,rows:[{items:left},null,{items:right}]}};
}
for(const opt of [{},{fused:1},{fused:2}]){
  const {d,source,pair}=specimen(opt);
  const before=d.clone(),id=d.version,axes=sharedRingAxes(source);
  assert.equal(axes.size,2);assert(Math.abs(axes.get(pair[1])-6)<1e-8);
  assert.deepEqual(before.toJSON(),d.toJSON());
  assert.equal(d.version,id);
  const input=reactionSource(d,buildScene(d));
  assert.equal(sharedRingAxes(input).size,2);
  applyReaction(d,planReaction(input,{gap:8,ringAxis:true}));
  assert.deepEqual(d.bonds,before.bonds);
  for (const [i,u] of pair.entries()){
    const ring=u.atoms.slice(0,u.atoms.length-i).map(id=>d.atoms.get(id));
    const middle=(Math.max(...ring.map(t=>t.y))+Math.min(...ring.map(t=>t.y)))/2;
    assert(Math.abs(middle-[...d.arrows.values()][0].y1)<1e-6);
    const ref=ring[0],orig=before.atoms.get(ref.id);
    for(const key of ['x','y'])for(const id of u.atoms){
      assert(Math.abs(d.atoms.get(id)[key]-ref[key]-before.atoms.get(id)[key]+orig[key])<1e-6);
    }
  }
}
for(const opt of [
  {ambiguous:true},{n:4},{n:8},{n:10},
  {alter:a=>a[0].charge=1},{alter:a=>a[2].hc=3},{alter:a=>a[3].iso=13},
  {alter:a=>a[0].el='N'},{alter:a=>a[1].label='Me'},{alter:a=>a[1].rad=1},
  {alter:(a,b)=>b[0].order=2},{alter:(a,b)=>b.at(-1).order=2},
  {alter:(a,b)=>b[0].stereo='wedge'},{alter:(a,b)=>b[1].order=3},
  {alter:a=>a[1].x+=1},{fused:1,alter:(a,b)=>b[7].order=1}
]){
  const {d,source}=specimen(opt),before=d.clone();
  assert.equal(sharedRingAxes(source).size,0,JSON.stringify(opt));
  assert.deepEqual(before.toJSON(),d.toJSON());
}
console.log('Ring axes retained across alternate benzene and naphthalene drawings. Ambiguous, nonmatching and decorated cores excluded.');
