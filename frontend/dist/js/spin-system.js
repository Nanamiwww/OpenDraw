// Isotropic spin-1/2 liquid-state Hamiltonian in Hz. One homonuclear
// component at a time. Diagonalise blocks of fixed total Iz. The largest
// block at the interactive limit (7 spins) is 35 x 35.
export function binomial(lines,hz,n,mhz){
  const offsets=[];
  let p=2**(-n);
  for(let i=0;i<=n;i++){
    offsets.push([(i-n/2)*hz/mhz,p]);
    p*=(n-i)/(i+1);
  }
  return lines.flatMap(({x,y})=>offsets.map(([dx,k])=>({x:x+dx,y:y*k})));
}

function eigensystem(a){
  const n=a.length;
  const vectors=a.map((_,i)=>Float64Array.from(a,(_,j)=>+(i===j)));
  // Cyclic symmetric Jacobi, including near-degenerate diagonals.
  for(let sweep=0;sweep<48;sweep++){
    let largest=0;
    for(let p=0;p<n-1;p++)for(let q=p+1;q<n;q++){
      const v=a[p][q];
      largest=Math.max(largest,Math.abs(v));
      if(Math.abs(v)<1e-11)continue;
      const d=(a[q][q]-a[p][p])/(2*v);
      const t=(d<0?-1:1)/(Math.abs(d)+Math.hypot(d,1));
      const c=1/Math.hypot(t,1),s=t*c;
      a[p][p]-=t*v;a[q][q]+=t*v;a[p][q]=a[q][p]=0;
      for(let k=0;k<n;k++){
        if(k!==p&&k!==q){
          const u=a[k][p],w=a[k][q];
          a[p][k]=a[k][p]=c*u-s*w;
          a[q][k]=a[k][q]=s*u+c*w;
        }
        const u=vectors[k][p],w=vectors[k][q];
        vectors[k][p]=c*u-s*w;
        vectors[k][q]=s*u+c*w;
      }
    }
    if(largest<1e-10)return {vectors,values:a.map((r,i)=>r[i])};
  }
  throw Error('Non-convergent spin Hamiltonian');
}

export function mergeLines(lines,tolerance=1e-7){
  const merged=[];
  for(const a of lines.slice().sort((p,q)=>p.x-q.x)){
    const prev=merged.at(-1);
    if(prev && Math.abs(prev.x-a.x)<=tolerance){
      prev.x+=(a.x-prev.x)*a.y/(prev.y+a.y);
      prev.y+=a.y;
    }else merged.push({...a});
  }
  return merged;
}

// offsets [Hz], links [index, index, J Hz]. Frequencies are offsets from
// the common reference, including negative values. Do not take abs(ΔE).
export function spinTransitions(offsets,links){
  const n=offsets.length;
  if(n<1||n>7||!offsets.every(x=>Number.isFinite(x)&&Math.abs(x)<1e7))throw RangeError('Spin offsets');
  const pairs=new Set();
  for(const [i,j,v] of links){
    const key=(1<<i)|(1<<j);
    if(!Number.isInteger(i)||!Number.isInteger(j)||i===j||Math.min(i,j)<0||Math.max(i,j)>=n||
      !Number.isFinite(v)||Math.abs(v)>1e5||pairs.has(key))throw RangeError('Spin pair');
    pairs.add(key);
  }
  const mean=offsets.reduce((s,x)=>s+x,0)/n;
  const groups=Array.from({length:n+1},()=>[]),index=new Int32Array(1<<n);
  for(let bits=0;bits<1<<n;bits++){
    let k=0;
    for(let b=bits;b;b&=b-1)k++;
    index[bits]=groups[k].push(bits)-1;
  }
  const basis=groups.map(group=>{
    const matrix=group.map((bits,row)=>{
      const a=new Float64Array(group.length);
      for(let i=0;i<n;i++)a[row]+=((bits>>i&1)-.5)*(offsets[i]-mean);
      for(const [i,j,v] of links){
        if((bits>>i^bits>>j)&1){
          a[row]-=v/4;
          a[index[bits^(1<<i)^(1<<j)]]=v/2;
        }else a[row]+=v/4;
      }
      return a;
    });
    return eigensystem(matrix);
  });
  const out=[];
  for(let k=0;k<n;k++){
    const a=basis[k],b=basis[k+1];
    // I+ on each product ket. Transform the sum of transition amplitudes
    // first, then square. Summing squared amplitudes would lose roofing.
    const raised=b.values.map(()=>new Float64Array(a.values.length));
    groups[k].forEach((bits,row)=>{
      for(let i=0;i<n;i++)if(!(bits&(1<<i))){
        const r=raised[index[bits|(1<<i)]];
        for(let col=0;col<r.length;col++)r[col]+=a.vectors[row][col];
      }
    });
    for(let i=0;i<a.values.length;i++)for(let j=0;j<b.values.length;j++){
      let amp=0;
      for(let r=0;r<b.values.length;r++)amp+=b.vectors[r][j]*raised[r][i];
      const y=amp*amp/(1<<(n-1));
      if(y>1e-13)out.push({x:mean+b.values[j]-a.values[i],y});
    }
  }
  const area=out.reduce((s,p)=>s+p.y,0);
  if(Math.abs(area-n)>1e-7)throw Error('Spin intensity');
  return mergeLines(out);
}
