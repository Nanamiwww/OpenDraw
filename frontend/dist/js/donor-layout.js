// Planar fans of intact carbazole groups around an aromatic core and
// triarylmethyl centres. Resolve the central five-membered N ring and
// its two fused benzenes before committing any of their coordinates.
const xy=(a,r=1)=>[r*Math.cos(a*Math.PI/180),r*Math.sin(a*Math.PI/180)];
const plus=([a,b],[c,d])=>[a+c,b+d];
function carbonRings(mol,adj){
  const carbon=mol.atoms.map(a=>a.el==='C'&&!a.charge);
  const order=adj.map(()=>new Map());
  for(const e of mol.bonds){
    order[e.a].set(e.b,e.order);
    order[e.b].set(e.a,e.order);
  }
  return function rings(i,j){
    const rows=[];
    if(!carbon[i]||!carbon[j])return rows;
    const grow=(path,prev)=>{
      const v=path.at(-1);
      if(path.length===6){
        if(order[v].get(i)===3-prev)rows.push(path);
        return;
      }
      for(const w of adj[v])if(carbon[w]&&!path.includes(w)&&order[v].get(w)===3-prev)grow([...path,w],3-prev);
    };
    const o=order[i].get(j);
    if(o===1||o===2)grow([i,j],o);
    return rows;
  };
}
function carbazoles(mol,adj,rings){
  const map=new Map();
  for(const [i,a]of mol.atoms.entries()){
    if(a.el!=='N'||adj[i].length!==3||a.charge)continue;
    const choices=[];
    for(const owner of adj[i]){
      const [p,q]=adj[i].filter(j=>j!==owner);
      if(adj[p].length!==3||adj[q].length!==3)continue;
      for(const u of adj[p])for(const v of adj[q]){
        if(u===i||v===i||u===v||!adj[u].includes(v))continue;
        for(const r of rings(p,u))for(const s of rings(q,v)){
          if(new Set([i,owner,...r,...s]).size===14)choices.push({owner,i,rows:[r,s]});
        }
      }
    }
    if(choices.length===1)map.set(i,choices[0]);
  }
  return map;
}
function donor(frame,cz,point,angle){
  frame.set(cz.i,[...point,angle]);
  for(const [i,ids] of cz.rows.entries()){
    const sign=i?1:-1;
    let pt=point;
    for(const [j,offset] of [54,-18,42,102,162,222].entries()){
      pt=plus(pt,xy(angle+offset*sign));
      frame.set(ids[j],[...pt,angle+(offset-60)*sign]);
    }
  }
}
function star(mol,adj,rings,cz,centre){
  const arms=[];
  for(const j of adj[centre]){
    const n=adj[j].find(k=>k!==centre);
    if(n==null)return;
    const row=rings(j,n);
    if(row.length!==1||row[0].includes(centre))return;
    arms.push(row[0]);
  }
  if(arms.length!==3||new Set(arms.flat()).size!==18)return;
  // Put the most decorated arm upright. Leave space for the pair of
  // ortho halogen labels on neighbouring phenyls.
  const weight=r=>r.reduce((s,i)=>s+adj[i].length+adj[i].filter(j=>cz.has(j)).length*20,0);
  arms.sort((a,b)=>weight(b)-weight(a));
  const halo=j=>['Cl','Br','F','I'].includes(mol.atoms[j].el);
  const crowded=arms.filter(r=>[1,5].some(j=>adj[r[j]].some(halo))).length>1;
  const frame=new Map([[centre,[0,0,-90]]]);
  for(const [j,row]of arms.entries()){
    const t=-90+120*j,c=xy(t,crowded?2.28:2);
    for(const [k,i]of row.entries()){
      const a=t+(k-3)*60,p=plus(c,xy(a));
      const tilt=crowded&&adj[i].some(halo)?[0,22,10,0,-10,-22][k]:0;
      frame.set(i,[...p,a+tilt]);
      const sub=adj[i].map(id=>cz.get(id)).find(x=>x?.owner===i);
      if(sub)donor(frame,sub,plus(p,xy(a)),a);
    }
  }
  return [frame,'Triarylmethyl'];
}
// A short fan opens each consecutive run of donors into the neighbouring
// free sectors. Ring side lengths stay equal; only the crowded linking
// single bonds take the extra space needed for the fused outer edges.
const fans=[
  [],[[1.08,0,0]],[[1.16,-9,-22],[1.16,9,22]],
  [[1.36,-20,-30],[1.32,0,0],[1.36,20,30]],
  [[1.39,-26,-36],[1.5,-9,-12],[1.5,9,12],[1.39,26,36]],
  [[1.65,-14,-32],[2.02,-5,-15],[2.02,0,0],[2.02,5,15],[1.65,14,32]],
  Array(6).fill([2.82,0,0])
];
export function donorProjection(mol,adj){
  const atoms=mol.atoms,spin=atoms.findIndex(a=>a.rad);
  if(spin<0&&atoms.filter((a,i)=>a.el==='N'&&adj[i].length===3).length<2)return;
  if(atoms.some(a=>a.charge||a.el==='H')||mol.bonds.some(b=>b.stereo))return;
  const rings=carbonRings(mol,adj),cz=carbazoles(mol,adj,rings);
  if(spin>=0){
    if(atoms[spin].el==='C'&&atoms[spin].rad===1&&atoms.filter(a=>a.rad).length===1&&adj[spin].length===3)
      return star(mol,adj,rings,cz,spin);
    return;
  }
  if(cz.size<2||cz.size>6)return;
  const first=cz.values().next().value;
  const site=first.owner,others=adj[site].filter(i=>i!==first.i);
  if(others.length!==2)return;
  const possible=rings(site,others[0]);
  if(possible.length!==1)return;
  const ring=possible[0];
  if(![...cz.values()].every(c=>ring.includes(c.owner)))return;
  const arms=ring.map(i=>adj[i].find(k=>!ring.includes(k)));
  const next=i=>arms[(i+6)%6],is=i=>cz.has(next(i));
  let core=0,span=0;
  const poses=new Map();
  if(cz.size===6){
    for(let i=0;i<6;i++)poses.set(i,fans[6][i]);
  }else for(let i=0;i<6;i++){
    if(!is(i)||is(i-1))continue;
    let n=1;
    while(n<6&&is(i+n))n++;
    if(n>span){core=i+(n-1)/2;span=n;}
    for(let j=0;j<n;j++)poses.set((i+j)%6,fans[n][j]);
  }
  const frame=new Map();
  for(const [i,id]of ring.entries()){
    const t=90+60*(i-core),p=xy(t,1.1);
    const a=arms[i],arm=cz.get(a);
    const delta=span===3?11:span===4?17:0;
    const dir=t+delta*(Number(is(i-1)&&is(i-2))-Number(is(i+1)&&is(i+2)));
    frame.set(id,[...p,dir]);
    if(arm){
      const [r,bend,angle]=poses.get(i);
      donor(frame,arm,plus(p,xy(t+bend,r)),t+angle);
    }else if(a!=null){
      const u=adj[a].find(j=>j!==id);
      if(u!=null&&atoms[u].el==='N'&&adj[u].length===1&&adj[a].length===2&&
        mol.bonds.some(b=>b.order===3&&(b.a===u||b.b===u))){
        frame.set(a,[...plus(p,xy(dir)),dir]);frame.set(u,[...plus(p,xy(dir,2)),dir]);
      }
    }
  }
  if(frame.size<6+cz.size*13)return;
  return [frame,'Carbazoles'];
}
