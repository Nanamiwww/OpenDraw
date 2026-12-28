// CCS 2017 §§3.9.1–3, pp.118–125. Count each expanded benzene once;
// the superscript is the position within that expansion. Never normalize
// a compound locant such as 1² to the integer 12.
const mult=['','','di','tri','tetra','penta','hexa','hepta','octa','nona','deca','undeca','dodeca','trideca','tetradeca','pentadeca','hexadeca','heptadeca','octadeca','nonadeca','icosa'];
const zh=['','一','二','三','四','五','六','七','八','九','十','十一','十二','十三','十四','十五','十六','十七','十八','十九','二十'];
const stems={8:'oct',10:'dec',12:'dodec',14:'tetradec',16:'hexadec',18:'octadec',20:'icos'};
const sub=[
  ['O','hydroxy','羟基'],['OC','methoxy','甲氧基'],['OCC','ethoxy','乙氧基'],
  ['OCCC','propoxy','丙氧基'],['OCCCC','butoxy','丁氧基'],
  ['F','fluoro','氟'],['Cl','chloro','氯'],['Br','bromo','溴'],['I','iodo','碘'],
  ['C','methyl','甲基'],['CC','ethyl','乙基'],['CCC','propyl','丙基'],['CCCC','butyl','丁基'],
  ['C(C)(C)C','tert-butyl','叔丁基'],['N','amino','氨基'],
].map(([s,en,cn])=>({s,en,zh:cn}));
const OH=sub[0],sup='⁰¹²³⁴⁵⁶⁷⁸⁹';
const cmp=(a,b)=>{for(let i=0;i<a.length;i++)if(a[i]!==b[i])return a[i]-b[i];return 0;};
const allowed=(n,k)=>Number.isInteger(n)&&n>=k+1&&n<=10&&(k===3||k===4);
function root(n,k,lang){
  const sites=Array.from({length:n},(_,i)=>2*i+1).join(',')+'(1,'+k+')-';
  return sites+(lang==='zh'?zh[n]+'苯杂环'+zh[2*n]+'蕃':
    mult[n]+'benzenacyclo'+stems[2*n]+'aphane');
}
const title=(g,n,lang)=>{
  const p=n===1?'':(lang==='zh'?zh:mult)[n];
  if(g===OH)return p+(lang==='en'?'ol':'醇');
  return p+(lang==='en'&&p&&g.en==='tert-butyl'?'-':'')+g[lang];
};
function render(slots,k,lang){
  const by=new Map();
  for(const [i,group] of slots.entries()){
    if(!group)continue;
    if(!by.has(group))by.set(group,[]);
    by.get(group).push(i);
  }
  const list=[...by.keys()].sort((a,b)=>a.en.replace('tert-','').localeCompare(b.en.replace('tert-',''),'en'));
  const word=g=>{
    const pos=by.get(g);
    return pos.map(i=>(1+2*Math.floor(i/2))+sup[i%2?5:2]).join(',')+'-'+title(g,pos.length,lang);
  };
  const head=list.filter(g=>g!==OH).map(word);
  let base=root(slots.length/2,k,lang);
  if(by.has(OH)){
    if(lang==='en'&&by.get(OH).length===1)base=base.slice(0,-1);
    base+='-'+word(OH);
  }
  return {name:[...head,base].join('-'),rank:[...(by.get(OH)||[]),
    ...slots.flatMap((g,i)=>g?[i]:[]),...list.flatMap(g=>by.get(g))]};
}

// A branch owns every atom out to its terminus. A cycle, a second link,
// an isotope or an unrecognised branch is never collapsed into the parent.
function branch(at,root,from){
  const ids=[root];
  const a=at[root],next=a.nb.filter(b=>b.to!==from);
  if(!next.length){
    const group=sub.find(g=>g.s===a.el);
    return group&&a.h===({O:1,N:2,C:3}[a.el]||0)?{group,ids}:null;
  }
  if(a.el==='C'&&!a.h&&next.length===3&&next.every(b=>b.o===1&&at[b.to].el==='C'&&at[b.to].h===3&&at[b.to].nb.length===1))
    return {group:sub.find(g=>g.en==='tert-butyl'),ids:[root,...next.map(b=>b.to)]};
  let code=a.el==='O'?'O':'',p=root,last=from;
  if(code&&a.h)return null;
  while(ids.length<=5){
    const val=at[p],more=val.nb.filter(b=>b.to!==last);
    if(!(p===root&&code==='O')){
      if(val.el!=='C'||val.h!==(more.length?2:3))return null;
      code+='C';
    }
    if(!more.length)break;
    if(more.length!==1||more[0].o!==1||ids.includes(more[0].to))return null;
    last=p;p=more[0].to;ids.push(p);
  }
  const group=sub.find(g=>g.s===code);
  return group&&ids.length===code.length?{group,ids}:null;
}

export function namePhane(G,lang){
  const at=G.at;
  if(at.length<32||G.units||G.unknownStereo||G.cipA.size||G.cipB.size||G.squarePlanar||
     at.some(a=>a.rad||a.iso||a.charge||Object.keys(a.hiso||{}).length))return null;
  const ar=new Set(at.flatMap((a,i)=>a.el==='C'&&a.nb.some(e=>e.o===2&&at[e.to].el==='C')?[i]:[]));
  const n=ar.size/6;
  if(!allowed(n,3))return null;
  const bridges=new Set(at.flatMap((a,i)=>a.el==='C'&&a.h===2&&a.nb.length===2&&a.nb.every(e=>e.o===1&&ar.has(e.to))?[i]:[]));
  if(bridges.size!==n)return null;
  const rings=new Map(),external=new Map();
  for(const i of ar){
    const ring=at[i].nb.filter(e=>ar.has(e.to)),exit=at[i].nb.filter(e=>!ar.has(e.to));
    if(ring.length!==2||ring[0].o+ring[1].o!==3||exit.length+at[i].h!==1||exit.some(e=>e.o!==1))return null;
    rings.set(i,ring.map(e=>e.to));
    if(!exit.length)continue;
    const j=exit[0].to;
    const sub=bridges.has(j)?{bridge:j}:branch(at,j,i);
    if(!sub)return null;
    external.set(i,sub);
  }
  // Traverse every start and both directions. Select the lowest alcohol
  // locant set, then all substituents, then groups in citation order.
  let best;
  for(const start of bridges)for(const {to} of at[start].nb)for(const first of rings.get(to)){
    const seen=new Set(),slots=[],parent=[],branches=[],groups=[];
    let prev=start,entry=to,link,ok=true;
    for(let i=0;i<n&&ok;i++){
      const no=2*i+1,ahead=rings.get(entry);
      const candidates=[];
      for(const next of i?ahead:[first]){
        const path=[entry,next];
        while(path.length<6)path.push(rings.get(path.at(-1)).find(j=>j!==path.at(-2)));
        if(new Set(path).size!==6||!rings.get(path[5]).includes(entry))continue;
        const exit=path.findIndex(j=>external.get(j)?.bridge!=null&&j!==entry);
        const k=exit+1;
        if(!allowed(n,k)||link&&link!==k||path.some((j,p)=>p&&p!==exit&&p!==1&&p!==4&&external.has(j)))continue;
        const right=external.get(path[4]),left=external.get(path[1]);
        if(!left?.group?.s.startsWith('O')||k===4&&!right?.group?.s.startsWith('O')||right?.bridge!=null)continue;
        candidates.push({path,k,left,right});
      }
      // For para linkages only one orientation has O groups on 2,5.
      if(candidates.length!==1){ok=false;break;}
      const {path,k,left,right}=candidates[0];
      if(path.some(j=>seen.has(j))||seen.has(prev)){ok=false;break;}
      link=k;
      for(const [j,id] of path.entries()){
        seen.add(id);parent.push([id,no+sup[j+1]]);
      }
      seen.add(prev);parent.push([prev,i===0?2*n:no-1]);
      for(const [p,part] of [[2,left],[5,right]]){
        slots.push(part?.group);
        if(!part)continue;
        const {group:g,ids}=part;
        for(const id of ids)seen.add(id);
        (g===OH?groups:branches).push({loc:no+sup[p],ids,en:g.en,zh:g.zh});
      }
      prev=external.get(path[k-1]).bridge;
      entry=at[prev].nb.find(e=>e.to!==path[k-1]).to;
    }
    if(!ok||seen.size!==at.length||prev!==start||entry!==to)continue;
    const named=render(slots,link,lang);
    if(!best||cmp(named.rank,best.rank)<0)best={...named,parts:{parent,branches,groups}};
  }
  return best&&{name:best.name,parts:best.parts,zv:new Set(),P:'material'};
}

function smiles(slots,k){
  const n=slots.length/2;
  if(!allowed(n,k))return null;
  const arm=x=>x?'('+x.s+')':'';
  let s='C1';
  for(let i=0;i<n;i++){
    const a=slots[2*i],b=slots[2*i+1],last=i===n-1;
    if(!a?.s.startsWith('O')||k===4&&!b?.s.startsWith('O'))return null;
    s+='c2c'+arm(a)+(k===3?'c':'cc')+(last?'1':'')+'('+(k===3?'cc':'c')+arm(b)+'c2)'+(last?'':'C');
  }
  return (s.match(/Cl|Br|[COcNFI]/g)||[]).length<=150?s:null;
}

function systematic(s){
  const lang=s.includes('蕃')?'zh':'en';
  if(!s.includes('苯杂环')&&!s.includes('benzenacyclo'))return null;
  for(const k of [3,4])for(let n=k+1;n<=10;n++){
    const word=root(n,k,lang),key=lang==='en'?word.slice(0,-1):word;
    const pos=s.indexOf(key);
    if(pos<0)continue;
    const slots=new Array(n*2).fill(null);
    let tail=s.slice(pos+(s.startsWith(word,pos)?word.length:key.length));
    let pre=s.slice(0,pos);
    const add=(word,suffix)=>{
      const m=/^(\d{1,2}[²⁵](?:,\d{1,2}[²⁵]){0,19})-/.exec(word);
      if(!m)return null;
      const loc=m[1].split(',');
      const g=sub.find(t=>(t===OH)===suffix&&word.startsWith(title(t,loc.length,lang),m[0].length));
      if(!g)return null;
      for(const token of loc){
        const ring=Number(token.slice(0,-1)),i=ring-1+Number(token.endsWith('⁵'));
        if(ring%2!==1||ring>2*n||slots[i])return null;
        slots[i]=g;
      }
      return word.slice(m[0].length+title(g,loc.length,lang).length);
    };
    while(pre){
      const left=add(pre,false);
      if(!left?.startsWith('-'))return null;
      pre=left.slice(1);
    }
    if(tail&&(!tail.startsWith('-')||add(tail.slice(1),true)!==''))return null;
    return render(slots,k,lang).name===s?smiles(slots,k):null;
  }
  return null;
}
export function phaneStructure(name){
  if(!name||name.length>620)return null;
  const s=name.trim().replace(/[‐‑‒–−]/g,'-').replace(/（/g,'(').replace(/）/g,')');
  const key=s.toLowerCase().replace(/\s+/g,'');
  const calix=/^(?:(p-tert-butyl|对叔丁基|对-叔丁基|p-methyl|对甲基|p-bromo|对溴)-?)?(?:calix\[(\d{1,2})\]arene|杯\[(\d{1,2})\]芳烃)$/.exec(key);
  if(calix){
    const n=Number(calix[2]||calix[3]);
    if(!allowed(n,3))return null;
    const code=calix[1]&&(/butyl|叔丁/.test(calix[1])?'C(C)(C)C':/methyl|甲/.test(calix[1])?'C':'Br');
    return smiles(Array.from({length:n},()=>[OH,sub.find(t=>t.s===code)]).flat(),3);
  }
  const pillar=/^(perhydroxy|permethoxy|perethoxy|全羟基|全甲氧基|全乙氧基)(?:pillar\[(\d{1,2})\]arene|柱\[(\d{1,2})\]芳烃)$/.exec(key);
  if(pillar){
    const n=Number(pillar[2]||pillar[3]);
    if(!allowed(n,4))return null;
    return smiles(new Array(2*n).fill(sub[/methoxy|甲/.test(key)?1:/ethoxy|乙/.test(key)?2:0]),4);
  }
  const crown=/^(dibenzo|benzo|二苯并|苯并)?-?([1-9]\d)-(?:crown|冠)-([1-9]\d?)$/.exec(key);
  if(crown){
    const n=Number(crown[3]),benzo=!crown[1]?0:/^di|^二/.test(crown[1])?2:1;
    if(n<4||n>12||3*n!==Number(crown[2])||benzo===2&&n%2!==0)return null;
    return 'O1'+Array.from({length:n},(_,i)=>(benzo&&(i===0||benzo===2&&i===n/2)?'c2ccccc2':'CC')+(i===n-1?'1':'O')).join('');
  }
  return systematic(s);
}
