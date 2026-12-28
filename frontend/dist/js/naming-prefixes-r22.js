// CCS 2017 §6.1, pp.172, 176–177. Only complete groups on a carbon
// attachment are prefix units. Keep diazonium cations separate from
// internally charge-balanced azido and diazo groups.
// [N-]-[N+]#N and [C-]-[N+]#N are alternate depictions only
// within the exact valence patterns below. Never edit the source graph.
export function nitrogenResonance(G) {
  let copy;
  for(const [i,a] of G.at.entries()) {
    if(a.el!=='N'||a.h||a.charge!==1||a.nb.length!==2)continue;
    const end=a.nb.find(x=>x.o===3&&G.at[x.to].el==='N');
    const left=a.nb.find(x=>x.o===1&&G.at[x.to].charge===-1);
    if(!left||!end)continue;
    const root=G.at[left.to],n=G.at[end.to];
    if(n.h||n.charge||n.nb.length!==1||root.rad||n.rad||a.rad||
       !root.nb.every(x=>x.to===i||x.o===1&&G.at[x.to].el==='C'&&!G.at[x.to].charge))continue;
    if(!(root.el==='C'&&root.nb.length+root.h===3||root.el==='N'&&!root.h&&root.nb.length===2))continue;
    if(G.cipA.has(left.to)||G.cipA.has(i)||G.cipA.has(end.to))continue;
    copy??={...G,at:G.at.map(x=>({...x,nb:x.nb.map(y=>({...y}))}))};
    copy.at[left.to].charge=0;copy.at[end.to].charge=-1;
    for(const j of [left.to,end.to]) {
      copy.at[i].nb.find(x=>x.to===j).o=2;
      copy.at[j].nb.find(x=>x.to===i).o=2;
    }
  }
  return copy||G;
}
export function specialPrefixes(at) {
  const roles=new Map(), terminalN=(i,q)=>{
    const a=at[i];return a.el==='N'&&a.charge===q&&!a.h&&a.nb.length===1;
  };
  for(const [i,a] of at.entries()){
    if(a.h||a.rad)continue;
    if(a.el==='N'&&a.charge===1&&a.nb.length===2){
      const end=a.nb.find(x=>x.o===2&&terminalN(x.to,-1));
      if(!end)continue;
      const link=a.nb.find(x=>x!==end),r=at[link.to];
      if(link.o!==2||r.charge)continue;
      if(r.el==='C'&&r.nb.every(x=>x.to===i||(x.o===1&&at[x.to].el==='C'))){
        roles.set(i,'diazo');roles.set(end.to,'diazoEnd');
      }else if(r.el==='N'&&!r.h&&r.nb.length===2){
        const c=r.nb.find(x=>x.to!==i);
        if(c?.o!==1||at[c.to].el!=='C'||at[c.to].charge||
          at[c.to].nb.some(x=>x.o>1&&at[x.to].el!=='C'))continue;
        roles.set(link.to,'azido');roles.set(i,'azidoCentre');roles.set(end.to,'azidoEnd');
      }
    }
    // CCS 6.5.2.2 (p. 227). Organic selenonic acid is C–Se,
    // not the O–Se ester of selenic acid.
    if((a.el==='Se'||a.el==='Te')&&!a.charge&&(a.nb.length===3||a.nb.length===4)){
      const oxygen=a.nb.filter(x=>{
        const b=at[x.to];
        return b.el==='O'&&!b.charge&&!b.rad&&b.nb.length===1&&
          (x.o===2&&!b.h||x.o===1&&b.h===1);
      });
      const root=a.nb.find(x=>x.o===1&&at[x.to].el==='C'&&!at[x.to].charge);
      if(root&&oxygen.length===a.nb.length-1&&oxygen.filter(x=>x.o===1).length===1&&
        !at[root.to].nb.some(x=>x.o>1&&at[x.to].el!=='C')){
        const stem=a.el==='Se'?'selen':'tellur';
        roles.set(i,stem+(oxygen.length===2?'inic':'onic'));
        for(const x of oxygen)roles.set(x.to,'chalcogenAcidO');
      }
    }
    if(a.el==='I'&&!a.charge&&a.nb.length>=2&&a.nb.length<=4){
      const os=a.nb.filter(x=>x.o===2&&at[x.to].el==='O'&&!at[x.to].charge&&!at[x.to].h&&at[x.to].nb.length===1);
      const c=a.nb.find(x=>x.o===1&&at[x.to].el==='C'&&!at[x.to].charge);
      if(!c||os.length+1!==a.nb.length||at[c.to].nb.some(x=>x.o>1&&at[x.to].el!=='C'))continue;
      roles.set(i,['','iodosyl','iodyl','periodyl'][os.length]);
      for(const x of os)roles.set(x.to,'iodineO');
    }
  }
  return roles;
}
export const specialWords=new Map([
  ['selenonic',['hydroxyselenonyl','硒酸基']],['telluronic',['hydroxytelluronyl','碲酸基']],
  ['seleninic',['selenino','亚硒酸基']],['tellurinic',['tellurino','亚碲酸基']],
  ['azido',['azido','叠氮']],['diazo',['diazo','重氮']],
  ['iodosyl',['iodosyl','亚碘酰']],['iodyl',['iodyl','碘酰']],['periodyl',['periodyl','高碘酰']],
]);
