// Build links only when both endpoints are known. Atom IDs come from the
// successful numbering/CIP result or an actual directed coordination bond.
// A substring alone is never used to assign an atom.
import {stereoTarget,bridgeTarget} from './naming.js';
import {codeText} from './stereo-axes.js';
const superCount=['','','²','³','⁴','⁵','⁶','⁷','⁸','⁹'];
function donors(input){
  const bonds=input.bonds.filter(b=>b.order===9);
  if(!bonds.length)return;
  const metal=bonds[0].b;
  if(bonds.some(b=>b.b!==metal))return bridgeTarget(input);
  const adj=input.atoms.map(()=>[]);
  for(const {a,b,order} of input.bonds)if(order!==9){adj[a].push(b);adj[b].push(a);}
  const seen=new Set(),out=[];
  for(const {a} of bonds){
    if(seen.has(a))continue;
    const ligand=new Set([a]);
    for(const i of ligand){seen.add(i);for(const j of adj[i])ligand.add(j);}
    if(ligand.has(metal))return;
    const sites=bonds.filter(e=>ligand.has(e.a)).map(e=>e.a);
    if(sites.length<2||sites.length>9)continue;
    const used=new Map();
    const labels=sites.map(i=>input.atoms[i].el).sort().map(s=>{
      const n=used.get(s)||0;used.set(s,n+1);
      return s+(['','′','″','‴'][n]??'′'.repeat(n));
    });
    const group='κ'+superCount[sites.length]+labels.join(',');
    out.push({kind:'donors',ids:sites,via:metal,zh:group,en:group,ligand:[...ligand]});
  }
  if(out.length)return {metal,out};
}
export function enrichLinks(input,result,names){
  if(!input?.atoms||!input.bonds||input.components)return;
  const src=i=>input.atoms[i]?.origin?.docId;
  const ids=input.atoms.map((_,i)=>src(i));
  if(ids.some(i=>!Number.isInteger(i))||new Set(ids).size!==ids.length)return;
  const dip=donors(input),stereo=input.declaration?stereoTarget(input):null;
  const tags=[];
  if(stereo)tags.push({kind:'descriptor',ids:stereo.sites.map(src),label:codeText(input.declaration.value)});
  for(const [i,code] of input.cip?.atoms||[]){
    const label=code.replace(/[()]/g,'');
    if(src(i)!=null&&/^[RSrs]$/.test(label))tags.push({kind:'descriptor',ids:[src(i)],label});
  }
  for(const [i,j,code] of input.cip?.bonds||[]){
    const label=code.replace(/[()]/g,'');
    if(src(i)!=null&&src(j)!=null&&/^[EZ]$/.test(label))tags.push({kind:'descriptor',ids:[src(i),src(j)],label});
  }
  for(const lang of ['en','zh']){
    if(!names[lang])continue;
    let map=result.assignments?.[lang];
    if(dip){
      const branches=dip.out.map(b=>({...b,ids:b.ids.map(src),via:Array.isArray(b.via)?b.via.map(src):src(b.via),ligand:b.ligand.map(src)}));
      map={parent:(dip.metals||[dip.metal]).map(i=>[src(i),'']),branches,coord:true};
    }
    if(!map&&tags.length)map={parent:[],branches:[]};
    if(!map)continue;
    if(tags.length)map.tags=tags;
    (result.assignments??={})[lang]=map;
  }
}

const multi={zh:['','','二','三','四','五','六','七','八','九','十','十一','十二'],
  en:['','','di','tri','tetra','penta','hexa','hepta','octa','nona','deca','undeca','dodeca']};
function unique(text,token){
  const at=text.indexOf(token);
  if(at<0||text.indexOf(token,at+1)!==-1)return -1;
  return at;
}
export function textRanges(text,map,lang){
  const ranges=[];
  if(!text||!map)return ranges;
  const put=(i,label,ids,kind,via)=>{
    const end=i+label.length;
    if(i<0||!label||!ids.length||ids.some(i=>i==null)||text.slice(i,end)!==label||
       ranges.some(r=>r.start<end&&r.end>i))return;
    ranges.push({start:i,end,ids:[...new Set(ids)],kind,via,label});
  };
  if(map.ester){
    const {start,end,name,arms}=map.ester;
    if(name!==text)return ranges;
    for(const r of textRanges(text.slice(start,end),{...map,ester:null},lang))
      put(start+r.start,r.label,r.ids,r.kind,r.via);
    for(const g of arms)put(g.offset,g.label,g.ids,'sub');
    return ranges.sort((a,b)=>a.start-b.start);
  }
  const parent=new Map(map.parent.map(([i,s])=>[s,i]));
  if(map.suffix){
    const {locs,word,name,positions,ids}=map.suffix;
    const prefixEnd=text.length-locs.length-word.length-2;
    if(text!==name||prefixEnd<=0||!text.endsWith('-'+locs+'-'+word))return ranges;
    const core={...map,suffix:null,branches:map.branches.filter(b=>!b.ending)};
    for(const r of textRanges(text.slice(0,prefixEnd),core,lang))put(r.start,r.label,r.ids,r.kind,r.via);
    put(prefixEnd+1,locs+'-',positions.map(loc=>parent.get(loc)),'locant');
    put(text.length-word.length,word,ids,'sub');
    return ranges.sort((a,b)=>a.start-b.start);
  }
  const codes=/^(?:(?:rel|rac)-)?\(([^()]+)\)-/.exec(text);
  let pos=codes?codes[0].length:0;
  if(codes){
    const all=codes[1].split(',');
    let i=codes[0].indexOf('(')+1;
    for(const word of all){
      const m=/^(.*?)([RSrsEZMP][ₐₚ]?)$/.exec(word);
      if(m){
        const found=(map.tags||[]).filter(t=>t.label===m[2]);
        const atom=parent.get(m[1]);
        const hit=m[1]?found.filter(t=>t.ids.includes(atom)):found;
        if(hit.length===1)put(all.length===1?i-1:i,all.length===1?'('+word+')':word,hit[0].ids,'descriptor');
      }
      i+=word.length+1;
    }
  }
  if(map.coord){
    const groups=new Map();
    for(const b of map.branches){
      const key=b[lang];
      if(b.kind==='bridge'){put(unique(text,key),key,b.ids,'bridge',b.via);continue;}
      if(!groups.has(key))groups.set(key,{via:b.via,ids:[],ligands:[]});
      const g=groups.get(key);
      g.ids.push(...b.ids);g.ligands.push(...b.ligand);
    }
    for(const [label,g] of groups){
      const signature=s=>s.replace(/[¹²³⁴⁵⁶⁷⁸⁹⁰′″‴']/g,'').slice(1).split(',').sort().join(',');
      const hits=[...text.matchAll(/κ[²³⁴⁵⁶⁷⁸⁹](?:[A-Z][a-z]?[¹²³⁴⁵⁶⁷⁸⁹⁰′″‴']*,)+[A-Z][a-z]?[¹²³⁴⁵⁶⁷⁸⁹⁰′″‴']*/g)]
        .filter(m=>signature(m[0])===signature(label));
      if(hits.length===1)put(hits[0].index,hits[0][0],g.ids,'donors',g.via);
      else if(label==='κ²N,N′'&&groups.size===1){
        for(const token of ['2,2′-联吡啶','2,2′-bipyridine','2,2′-bipyridyl']){
          const i=unique(text,token);if(i>=0)put(i,token,g.ligands,'ligand');
        }
      }
    }
    return ranges.sort((a,b)=>a.start-b.start);
  }
  const groups=new Map();
  for(const item of map.branches)if(item.kind==='sub'&&item[lang]){
    const key=item[lang];
    if(!groups.has(key))groups.set(key,[]);
    groups.get(key).push(item);
  }
  const chunks=[];
  for(const [key,parts] of groups){
    const n=parts.length, prefix=multi[lang][n];
    if(prefix==null||parts.some(p=>!p.loc))continue;
    const loc=parts.map(p=>p.loc).join(',')+'-';
    // A complex substituent keeps its enclosure and may use bis,
    // tris, etc. Match the exact emitted word at the outermost level.
    const factor=lang==='en'&&n>1?['','','bis','tris','tetrakis','pentakis','hexakis',
      'heptakis','octakis','nonakis','decakis','undecakis','dodecakis'][n]:prefix;
    const spellings=new Set([prefix+key]);
    for(const [left,right] of ['()','[]','{}']){
      spellings.add(prefix+left+key+right);
      if(factor)spellings.add(factor+left+key+right);
    }
    const matches=[];
    for(const label of spellings){
      const i=unique(text,loc+label);
      if(i<pos||i>0&&text[i-1]!=='-')continue;
      const depth=[...text.slice(0,i)].reduce((d,c)=>d+('([{'.includes(c)?1:')]}'.includes(c)?-1:0),0);
      if(!depth)matches.push({i,label});
    }
    if(matches.length!==1)continue;
    const [{i,label}]=matches;
    const ids=parts.flatMap(p=>p.ids);
    put(i,loc,parts.map(p=>parent.get(p.loc)),'locant');
    put(i+loc.length,label,ids,'sub');
    chunks.push([i,i+loc.length+label.length]);
  }
  // Only the unbroken suffix of an unambiguously parsed prefix series
  // can be labelled as the parent. Do not absorb a functional suffix.
  let full=chunks.length===groups.size&&map.branches.every(b=>b.kind==='sub');
  for(const [i,end] of chunks.sort((a,b)=>a[0]-b[0])){
    if(i!==pos)full=false;
    pos=end+(text[end]==='-'?1:0);
  }
  if(full&&pos<text.length&&map.parent.length&&pos>0){
    const hydrogen=/^(?:\d+[a-z]?[⁰¹²³⁴⁵⁶⁷⁸⁹]*H,)*\d+[a-z]?[⁰¹²³⁴⁵⁶⁷⁸⁹]*H-?/.exec(text.slice(pos))?.[0];
    if(hydrogen){
      const label=hydrogen.replace(/-$/,'');
      put(pos,label,label.split(',').map(h=>parent.get(h.slice(0,-1))),'locant');
      pos+=hydrogen.length;
    }
    put(pos,text.slice(pos),map.parent.map(x=>x[0]),'parent');
  }
  return ranges.sort((a,b)=>a.start-b.start);
}
