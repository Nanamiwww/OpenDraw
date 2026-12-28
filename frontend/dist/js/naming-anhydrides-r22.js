// CCS 2017 §6.5.7, pp.237–240. Only one separating, unlabelled
// divalent O/S. Leave cyclic, polyfunctional and peroxy cases to
// their own rules. A C=S end and an S bridge are different operations.
const words=new Map([['ethanethioic','thioacetic'],['propanethioic','thiopropionic'],
  ['benzenecarbothioic','thiobenzoic'],['methanethioic','thioformic']]);
function centre(at,id,bridge) {
  const a=at[id];
  if(a.charge||a.rad||!['C','S'].includes(a.el))return;
  const xs=a.nb.filter(x=>x.to!==bridge);
  const ends=xs.filter(x=>x.o===2&&['O','S'].includes(at[x.to].el)&&
    at[x.to].nb.length===1&&!at[x.to].charge&&!at[x.to].h);
  const links=xs.filter(x=>x.o===1&&at[x.to].el==='C');
  if(!ends.length||ends.length+links.length!==xs.length||links.length+a.h!==1)return;
  if(a.el==='C'&&ends.length===1)return at[ends[0].to].el==='O'?'acid':'thioOacid';
  if(a.el==='S'&&links.length===1&&ends.every(x=>at[x.to].el==='O'))
    return ends.length===1?'sfinacid':ends.length===2?'sacid':null;
}
function arm(G,bridge,root,other,type,acidName) {
  const keep=new Set([root]);
  for(const i of keep)for(const b of G.at[i].nb)if(b.to!==bridge)keep.add(b.to);
  if(keep.has(other))return;
  const name=acidName(keep,bridge,type);
  if(!name)return;
  let en=name.en.replace(/ (?:O-)?acid$/,'');
  if(en===name.en||!name.zh.endsWith('酸'))return;
  en=words.get(en)||en;
  return {en,zh:name.zh.replace(/-O-酸$/,'酸'),keep,type};
}
export function mixedAnhydride(G,lang,acidName,compare) {
  const at=G.at;
  const candidates=[];
  for(const [i,a] of at.entries()) {
    if(!['O','S'].includes(a.el)||a.charge||a.h||a.rad||a.nb.length!==2||a.nb.some(b=>b.o!==1))continue;
    const [x,y]=a.nb.map(b=>b.to);
    const p=centre(at,x,i),q=centre(at,y,i);
    if(p&&q)candidates.push({i,x,y,p,q});
  }
  if(candidates.length!==1)return;
  const {i,x,y,p,q}=candidates[0],link=at[i];
  if(link.el==='O'&&p===q&&['acid','sacid'].includes(p))return;
  if(link.iso||G.cipA.has(i)||((G.cipA.size||G.cipB.size)&&G.units!==G.cipA.size+G.cipB.size)||
    [...G.cipB.keys()].some(k=>Math.floor(k/4096)===i||k%4096===i))return;
  const a=arm(G,i,x,y,p,acidName), b=arm(G,i,y,x,q,acidName);
  if(!a||!b||a.keep.size+b.keep.size+1!==at.length)return;
  const [first,second]=[a,b].sort(compare);
  const same=first.en===second.en;
  if(same!== (first.zh===second.zh))return;
  const thio=link.el==='S';
  let name;
  if(lang==='en')name=first.en+(same?'':' '+second.en)+(thio?' thioanhydride':' anhydride');
  else {
    const words=first.zh+(same?'':(/^\d|^[A-Z]/.test(second.zh)?'-':'')+second.zh);
    name=words+(thio?'硫代酸酐':!same&&[p,q].includes('thioOacid')?'酸酐':'酐');
  }
  return {name,anion:false,zv:new Set(),P:'anhydride'};
}
