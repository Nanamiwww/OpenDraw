// CCS §6.5.9.2. Use functional-class names only when there is one
// unambiguous hydrocarbon residue. With a higher group, the same
// connectivity is handled as a prefix by the ordinary naming engine.
const table={
 O:['cyanate','氰酸','isocyanate','异氰酸'],
 S:['thiocyanate','硫氰酸','isothiocyanate','异硫氰酸'],
 Se:['selenocyanate','硒氰酸','isoselenocyanate','异硒氰酸'],
 Te:['tellurocyanate','碲氰酸']
};
export function carbonNitrogenClass(G,lang,api) {
  const at=G.at;
  if(G.unknownStereo||G.cipA.size||G.cipB.size||G.squarePlanar||
    at.some(a=>a.iso||a.rad||Object.keys(a.hiso||{}).length||a.nb.some(e=>e.o>3)))return null;
  const ns=at.flatMap((a,i)=>a.el==='N'?[i]:[]);
  if(ns.length!==1)return null;
  const n=ns[0],a=at[n];
  if(a.h)return null;
  const central=a.nb.find(b=>b.o>=2&&at[b.to].el==='C')?.to;
  if(central==null||at[central].h)return null;
  const c=at[central],bond=a.nb.find(x=>x.to===central).o;
  const other=c.nb.find(x=>x.to!==n);
  const iso=bond===2;
  const cyano=bond===3;
  const negative=cyano&&c.charge===-1;
  let x,group,anchor;
  if(negative){
    if(c.nb.length!==1||a.charge!==1||a.nb.length!==2)return null;
    group=['isocyanide','异氰化物'];anchor=n;
  }else{
    if(c.charge||a.charge||!other||c.nb.length!==2||other.o!==(iso?2:1)||a.nb.length!==(iso?2:1))return null;
    x=other.to;
    const terminal=at[x],item=table[terminal.el];
    if(!item||terminal.h||terminal.charge||terminal.nb.length!==(iso?1:2)||iso&&!item[2])return null;
    group=item.slice(iso?2:0);
    anchor=iso?n:x;
  }
  const r=at[anchor].nb.find(b=>b.to!==central && b.o===1)?.to;
  if (r==null||at[r].el!=='C'||at.some((site,i)=>i!==n&&i!==central&&i!==x&&
    (site.el!=='C'||site.charge||site.nb.reduce((m,b)=>m+b.o,site.h)!==4)))return null;
  const residue=api.sub(G,r,anchor);
  if (residue.atoms.length+(negative?2:3)!==at.length||!residue.en||!residue.zh)return null;
  const zh=api.ester(residue);
  if(!zh)return null;
  const name=lang==='en'?residue.en+' '+group[0]:
    negative?(residue.en==='phenyl'?zh:residue.zh)+group[1]:group[1]+zh+'酯';
  return {name,anion:false,zv:new Set(),P:'cyanideClass',
    parts:{parent:[n,central,x].filter(i=>i!=null).map(id=>[id,null]),branches:[{id:r,loc:'',ids:residue.atoms,en:residue.en,zh:residue.zh}]}};
}
