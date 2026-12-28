// A necklace of six-membered rings joined by one-atom bridges.
// Find the units by removing only the linkers in the 2-core. Reject
// cross-linked, fused and partly open chains before assigning positions.
const rad=Math.PI/180;
const toLocal=(theta,x,y)=>[Math.cos(theta)*x+Math.sin(theta)*y,Math.sin(theta)*x-Math.cos(theta)*y];
const subAngle=(theta,d)=>theta/rad-d;
function blocks(mol,adj,{ids,nb}){
  const atoms=mol.atoms;
  const n=ids.length/7;
  if(!Number.isInteger(n)||n<4||n>10||mol.bonds.length!==atoms.length+n)return;
  const unsat=new Set(mol.bonds.filter(b=>b.order===2).flatMap(b=>[b.a,b.b]));
  const carbohydrate=ids.every(i=>!unsat.has(i));
  const er=(i,e)=>atoms[i].el===e;
  if(carbohydrate&&(![6,7,8].includes(n)||atoms.length!==11*n||atoms.some(a=>!['C','O'].includes(a.el))))return;
  const linking=ids.filter(i=>adj[i].length===2&&nb(i).length===2&&
    (carbohydrate?er(i,'O')&&adj[i].every(j=>er(j,'C')&&nb(j).length===3):
    er(i,'C')&&!unsat.has(i)&&adj[i].every(j=>er(j,'C')&&unsat.has(j))));
  if(linking.length!==n)return;
  const start=linking[0],out=new Set(linking);
  for(const entry of adj[start]){
    if(carbohydrate&&adj[entry].filter(j=>er(j,'O')).length!==1)continue;
    const seen=new Set(),rings=[];
    let e=entry,prev=start,exitPos=null;
    for(let k=0;k<n;k++){
      const options=[];
      for(const first of nb(e).filter(i=>i!==prev)){
        const row=[e,first];
        while(row.length<6){
          const next=nb(row.at(-1)).filter(i=>i!==row.at(-2)&&!out.has(i));
          if(next.length!==1)break;
          row.push(next[0]);
        }
        if(row.length!==6||!nb(row[5]).includes(e)||new Set(row).size!==6||row.some(i=>seen.has(i)||out.has(i)))continue;
        const pos=row.findIndex(i=>i!==e&&nb(i).some(j=>out.has(j)));
        if(![2,3].includes(pos)||exitPos&&pos!==exitPos)continue;
        const branches=row.map(i=>adj[i].filter(j=>!ids.includes(j)));
        if(branches.some(a=>a.length>1))continue;
        const arm=branches.map(a=>a[0]);
        const has=(slot,el)=>arm[slot]!=null&&er(arm[slot],el);
        if(carbohydrate){
          if(pos!==3||!er(row[2],'O')||!has(1,'C')||!has(5,'O')||!has(4,'O')||
            adj[arm[5]].length!==1||adj[arm[4]].length!==1||adj[arm[1]].length!==2||
            row.filter(i=>er(i,'C')).length!==5)continue;
          if(!adj[arm[1]].some(i=>er(i,'O')&&adj[i].length===1))continue;
        }else if(!row.every(i=>er(i,'C')&&unsat.has(i))||!has(1,'O')||pos===3&&!has(4,'O')||
          arm.some((j,l)=>j!=null&&![1,4].includes(l)))continue;
        options.push({row,arm,pos,link:nb(row[pos]).find(i=>out.has(i))});
      }
      if(options.length!==1)break;
      const opt=options[0];
      exitPos=opt.pos;
      if(seen.has(opt.link))break;
      seen.add(opt.link);
      opt.row.forEach(i=>seen.add(i));
      rings.push(opt);
      e=adj[opt.link].find(i=>i!==opt.row[exitPos]);prev=opt.link;
    }
    if(seen.size===ids.length&&e===entry&&prev===start)return {rings,carbohydrate,meta:exitPos===2};
  }
}
export function rimProjection(mol,adj,core){
  const spec=blocks(mol,adj,core);
  if(!spec)return;
  const {rings,carbohydrate,meta}=spec,n=rings.length;
  const frame=new Map(),ap=Math.PI/n,spokes=new Map();
  const extended=rings.some(({row,arm})=>adj[arm[1]]?.some(p=>p!==row[1]&&adj[p].length>1));
  // Half-chord, outward bow of each bridge, inner arm directions and
  // global phase. Extra room in the smallest cavities clears OH labels.
  const [half,bow,inward,turn,next,angle=0]=carbohydrate?({
    6:[.88,.48,230,285,230,30], 7:[.92,.41,246,311,246,-7.5], 8:[.88,.48,238,293,238]
  })[n]:meta?[.945,Math.sqrt(1-.945**2),n<=5?238:254,176,238]:
    extended?({5:[1,.31,218,293,228],6:[.88,.48,222,287,222],7:[.88,.48,242,307,252]})[n]||[.88,.48,242,307,362]:
    n===5&&rings.some(({arm})=>adj[arm[1]]?.length===1)?[.965,.38,254,310,254]:
    n===5?[.892,.452,239,287,239]:[.892,.452,240,300,240];
  const radius=(half+(meta?Math.sqrt(.75):1)*Math.cos(ap))/Math.sin(ap)+(meta?.5:0);
  const height=(radius-(meta?.5:0))*Math.cos(ap)+(meta?Math.sqrt(.75):1)*Math.sin(ap)+bow;
  for(const [k,{row,arm,link}]of rings.entries()){
    if(carbohydrate){
      // Retain one stereobond per ring carbon, always on the external
      // side. Its sense will be derived from the original indexed centres.
      for(const i of row)if(mol.atoms[i].el==='C')spokes.set(i,adj[i].find(j=>!row.includes(j)));
    }
    const t=2*k*ap+angle*rad;
    const place=(i,x,y,d=0)=>frame.set(i,[...toLocal(t,x,radius+y),subAngle(t,d)]);
    const point=(x,y,d)=>[x+Math.cos(d*rad),y+Math.sin(d*rad)];
    for(const [j,i]of row.entries()){
      const d=(meta?210:180)+60*j;
      const x=Math.cos(d*rad),y=Math.sin(d*rad);
      place(i,x,y,d);
      const u=arm[j];
      if(u==null)continue;
      // Use the same side of each unit for an inner alkoxy or hydroxymethyl
      // arm. This keeps the cavity open and the repeating substituents apart.
      let alpha=d,beta=d;
      if(j===1){alpha=inward;beta=turn;}
      else if(carbohydrate)alpha=j===5?125:55;
      else if(!meta&&j===4){alpha=64;beta=119;}
      if(adj[u].length>2)continue;
      const [a,b]=point(x,y,alpha);
      place(u,a,b,beta);
      let tail=adj[u].find(q=>q!==i),last=u,tx=a,ty=b;
      for(let j2=0;tail!=null&&j2<4;j2++){
        if(frame.has(tail)||adj[tail].length>2)return;
        [tx,ty]=point(tx,ty,j2%2?(j===1?next:alpha):beta);
        place(tail,tx,ty,alpha);
        const more=adj[tail].find(q=>q!==last);last=tail;tail=more;
      }
    }
    frame.set(link,[...toLocal(t+ap,0,height),0]);
  }
  return [frame,carbohydrate?'Cyclodextrin':meta?'Calixarene':'Pillararene',carbohydrate?spokes:null];
}
