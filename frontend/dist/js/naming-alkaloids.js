// CCS 2017 §§8.1.6.1 and 8.1.6.5–7, printed pp.308,311–312.
// Atom numbers here follow the natural parent, not systematic isoquinoline.
// Typically only one scaffold is even plausible. Match a core to find the
// substituent sites, then demand equality of the entire isomeric graph.
import {rdkit,withMol,canonicalSmiles} from './rdkit.js';
import {parseSmiles} from './smiles.js';

const specs=[
  ['苄基四氢异喹啉','benzyltetrahydroisoquinoline','8','R',
   'c1cccc2CCNC(Cc3ccccc3)c12',[1,2,3,4,0,0,0,'N','x',0,0,10,11,12,13,14,0]],
  ['小檗烷','berbine','13a','S',
   'c1cccc2CCN3Cc4ccccc4CC3c12',[1,2,3,4,0,0,0,0,0,0,9,10,11,12,0,0,'x',0]],
  ['阿朴菲烷','aporphine','6a','S',
   'c1ccc2CCN(C)C3Cc4ccccc4-c1c23',[1,2,3,0,0,0,0,0,'x',0,0,8,9,10,11,0,0,0]],
  ['7,13a-断-小檗烷','7,13a-seco-berbine','','',
   'c1cccc2CCNCc3ccccc3CC(=O)c12',[1,2,3,4,0,0,0,'N',0,0,9,10,11,12,0,0,0,0,0]]
].map(([zh,en,loc,hand,query,nums])=>({zh,en,loc,hand,query,nums}));
const cn=['','','二','三','四','五','六','七','八','九'];
const en=['','','di','tri','tetra','penta','hexa','hepta','octa','nona'];
const ascending=(a,b)=>a-b;
const groups=()=>({et:[],me:[],oh:[],bridge:[],n:''});
const words={et:['乙氧基','ethoxy'],me:['甲氧基','methoxy'],oh:['羟基','hydroxy']};

function render(p,g,st){
  const pre=st?'('+p.loc+st+')-':'';
  let zh=pre,english=pre;
  if(g.n){
    zh+='N-'+(g.n==='C'?'甲基':'乙基')+'-';
    english+='N-'+(g.n==='C'?'methyl':'ethyl')+'-';
  }
  const keto=!p.loc;
  for(const k of keto?['et','oh','me']:['et','me']){
    const n=g[k].length;
    if(!n)continue;
    const sites=g[k].sort(ascending).join(',')+'-';
    zh+=sites+cn[n]+words[k][0]+'-';
    english+=sites+en[n]+words[k][1]+'-';
  }
  if(g.bridge.length){
    const n=g.bridge.length;
    const pairs=g.bridge.sort(ascending).map(i=>i+','+(i+1)).join(':')+'-';
    zh+=pairs+['','','双','叁','肆'][n]+'甲叉二氧基-';
    english+=pairs+['','','bis','tris','tetrakis'][n]+'methylenedioxy-';
  }
  zh+=p.zh;english+=p.en;
  if(!keto&&g.oh.length){
    const n=g.oh.length;
    const sites='-'+g.oh.sort(ascending).join(',')+'-';
    zh+=sites+cn[n]+'醇';
    english=(n===1?english.replace(/e$/,''):english)+sites+en[n]+'ol';
  }
  return {zh,en:english};
}

function compose(p,g,st){
  if(st&&!p.loc||g.n&&!p.nums.includes('N'))return null;
  const add=new Map();
  const at=(i,v)=>{
    if(!i||!p.nums.includes(i)||add.has(i))return false;
    add.set(i,v);return true;
  };
  for(const [key,branch] of [['me','(OC)'],['et','(OCC)'],['oh','(O)']]){
    for(const i of g[key])if(!at(i,branch))return null;
  }
  let r=5;
  if(g.bridge.length>4)return null;
  for(const i of g.bridge){
    if(!at(i,'(OCO'+r+')')||!at(i+1,String(r)))return null;
    r++;
  }
  let k=0;
  return p.query.replace(/([CcNO])(\d*)/g,(_,a,l)=>{
    const site=p.nums[k++];
    if(site==='N'&&g.n)return a+l+'('+g.n+')';
    if(site==='x'&&st)return (st===p.hand?'[C@H]':'[C@@H]')+l;
    return a+l+(add.get(site)||'');
  });
}
function readGroups(mol,p,order){
  const g=groups(),core=new Set(order),used=new Set();
  for(const [j,i] of order.entries()){
    const a=mol[i],n=p.nums[j];
    for(const v of a.nbrs.filter(v=>!core.has(v))){
      if(used.has(v))continue;
      const b=mol[v];
      if(n==='N'){
        if(b.el!=='C'||b.nbrs.length>2)return null;
        g.n=b.nbrs.length===2?'CC':'C';continue;
      }
      if(!Number.isInteger(n)||!n||b.el!=='O')return null;
      const w=b.nbrs.find(k=>k!==i);
      if(w==null){g.oh.push(n);continue;}
      const t=mol[w];
      if(t.el!=='C'||t.nbrs.length>2)return null;
      const q=t.nbrs.find(k=>k!==v);
      if(q==null)g.me.push(n);
      else if(mol[q].el==='C')g.et.push(n);
      else if(mol[q].el==='O'){
        const u=mol[q].nbrs.find(k=>k!==w),second=p.nums[order.indexOf(u)];
        if(second!==n+1)return null;
        used.add(q);g.bridge.push(n);
      }else return null;
    }
  }
  return g;
}
function mirrored(p,order){
  if(p.loc!=='8')return [order];
  const copy=order.slice();
  for(const i of [10,11,13,14])copy[p.nums.indexOf(i)]=order[p.nums.indexOf(24-i)];
  return [order,copy];
}
export function alkaloidName(input,smiles){
  const a=input.atoms;
  if(a.length<17||a.length>84||a.some(x=>!['C','N','H','O'].includes(x.el)||x.charge||x.iso||x.rad)||
     a.filter(x=>x.el==='N').length!==1||input.bonds.length-a.length<2)return null;
  const s=canonicalSmiles(smiles);
  if(!s||!s.includes('c'))return null;
  return withMol(s,m=>{
    const mol=parseSmiles(s,{keepAromatic:true}).atoms;
    const tags=JSON.parse(m.get_stereo_tags()).CIP_atoms||[];
    let winner=null;
    for(const p of specs){
      const query=rdkit().get_qmol(p.query);
      if(!query)continue;
      let hits;
      try{hits=JSON.parse(m.get_substruct_matches(query));}finally{query.delete();}
      if(!Array.isArray(hits))continue;
      for(const {atoms} of hits)for(const order of mirrored(p,atoms)){
        const g=readGroups(mol,p,order);
        if(!g)continue;
        const centre=order[p.nums.indexOf('x')];
        const tag=tags.find(([k])=>k===centre)?.[1]||'(?)';
        const st=/^\([RS]\)$/.test(tag)?tag[1]:'';
        const str=compose(p,g,st);
        if(!str||canonicalSmiles(str)!==s)continue;
        const rank=[...g.oh.sort(ascending),...[...g.me,...g.et,...g.bridge].sort(ascending),
          ...g.et.sort(ascending),...g.me.sort(ascending),...g.bridge.sort(ascending)]
          .map(n=>String(n).padStart(2,'0')).join(',');
        if(!winner||rank<winner.rank)winner={rank,name:render(p,g,st)};
      }
    }
    return winner?.name||null;
  });
}
export function alkaloidStructure(raw){
  if(raw.length>350)return null;
  const word=raw.trim().replace(/[‐‑–−]/g,'-').replace(/，/g,',').replace(/（/g,'(').replace(/）/g,')');
  const lower=word.toLowerCase(), zh=/\p{Script=Han}/u.test(word);
  for(const p of specs){
    const stem=zh?p.zh:p.en.replace(/e$/,'');
    const idx=zh?word.indexOf(stem):lower.indexOf(stem);
    if(idx<0)continue;
    const lead=word.slice(0,idx),tail=word.slice(idx+stem.length);
    const st=/^\(\d+a?([RS])\)-/.exec(lead)?.[1]||'';
    const g=groups();
    if(/N-(甲基|methyl)-/i.test(lead))g.n='C';
    if(/N-(乙基|ethyl)-/i.test(lead))g.n='CC';
    for(const m of lead.matchAll(/(\d+(?:,\d+)*)-(?:[二三四五六七八九]|di|tri|tetra|penta|hexa|hepta|octa|nona)?(甲氧基|乙氧基|羟基|ethoxy|methoxy|hydroxy)-/gi)){
      const type=Object.keys(words).find(k=>words[k].includes(m[2].toLowerCase()));
      g[type].push(...m[1].split(',').map(Number));
    }
    const b=/(\d+,\d+(?::\d+,\d+)*)-(?:[双叁肆]|bis|tris|tetrakis)?(?:甲叉二氧基|methylenedioxy)-/i.exec(lead);
    if(b)g.bridge=b[1].split(':').map(x=>parseInt(x));
    if(p.loc){
      const t=/-(\d+(?:,\d+)*)-/.exec(tail);
      if(t)g.oh=t[1].split(',').map(Number);
    }
    const result=compose(p,g,st);
    if(!result)continue;
    const n=render(p,g,st);
    if(zh?word===n.zh:lower===n.en.toLowerCase())return result;
  }
  return null;
}
