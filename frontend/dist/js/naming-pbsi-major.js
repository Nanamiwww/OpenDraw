// Narrow graph-based extensions for characteristic P/B/Si centres.
// Parent identities follow IUPAC2013 P-67/P-68. Chinese assembly uses read
// CCS2017 general construction/salt/ion rules. CCS2017 p248 explicitly
// omits the boron-specific inorganic system: none is claimed read here.
// No formula matching or proton transfer is performed.
import { createAtomOwnership, elementLocant, renderLocant } from './naming-contract.js';

const HALIDE = { F:['fluorido','氟替'], Cl:['chlorido','氯替'], Br:['bromido','溴替'], I:['iodido','碘替'] };
const PHOSPHORUS = {
  '1:3':['phosphoric acid','phosphate','磷酸','phosphoro'],
  '1:2':['phosphonic acid','phosphonate','膦酸','phosphono'],
  '1:1':['phosphinic acid','phosphinate','次膦酸','phosphino'],
  '0:3':['phosphorous acid','phosphite','亚磷酸','phosphoro'],
  '0:2':['phosphonous acid','phosphonite','亚膦酸','phosphono'],
  '0:1':['phosphinous acid','phosphinite','次亚膦酸','phosphino'],
};
const BORON = {3:['boric acid','borate','硼酸'],2:['boronic acid','boronate','硼酸'],1:['borinic acid','borinate','次硼酸']};
const isotope = a => !!a.iso || Object.values(a.hiso||{}).some(n=>n);

export function namePBSIMajor(G, lang, api) {
  const {refuse} = api, at=G.at;
  const centers=at.map((a,i)=>['P','B','Si'].includes(a.el)?i:-1).filter(i=>i>=0);
  if (!centers.length||!at.some(a=>a.el==='C')) return null;
  // Ring recognition and hydride-only old paths retain their existing owner.
  const cycle = c => {
    const ns=at[c].nb.map(x=>x.to); if(ns.length<2)return false;
    const unvisited=new Set(ns);
    while(unvisited.size){const start=unvisited.values().next().value;unvisited.delete(start);const seen=new Set([c,start]),todo=[start];
      while(todo.length){const i=todo.pop();for(const x of at[i].nb)if(!seen.has(x.to)){if(unvisited.has(x.to))return true;seen.add(x.to);todo.push(x.to);}}
    }
    return false;
  };
  if(centers.some(cycle))return null;
  const novelP=centers.some(i=>at[i].el==='P'&&(at[i].nb.some(x=>{
    const a=at[x.to],functional=at[i].nb.some(y=>at[y.to].el==='O'||y.o===2&&at[y.to].el==='S');
    return x.o===1&&((a.el==='N'||HALIDE[a.el])&&functional||a.el==='S'||a.el==='P'||(a.el==='O'&&(a.charge<0||a.nb.some(y=>y.to!==i&&(at[y.to].el==='P'||at[y.to].el==='C'&&at[y.to].nb.some(z=>z.o===2&&['O','S'].includes(at[z.to].el)))))));
  })||at[i].nb.some(x=>x.o===2&&at[x.to].el==='S')&&at[i].nb.some(x=>x.o===1&&at[x.to].el==='O')));
  // Si-S and Si-O- now use the shared chain/anion engine, including parent
  // competition and mixed Si-O/Si-N/Si-Si skeletons. Do not force Si parent.
  const novelSi=false;
  const novelB=centers.some(i=>at[i].el==='B'&&at[i].nb.some(x=>at[x.to].el==='O'&&(at[i].charge===-1||at[i].charge===0&&at[x.to].charge===-1)));
  const multipleAcid=centers.length===2&&at[centers[0]].el===at[centers[1]].el&&['P','B'].includes(at[centers[0]].el)&&centers.every(i=>at[i].nb.some(x=>x.o===1&&at[x.to].el==='O'));
  const directBB=centers.length===2&&centers.every(i=>at[i].el==='B')&&at[centers[0]].nb.some(x=>x.to===centers[1]&&x.o===1);
  if(!novelP&&!novelSi&&!novelB&&!multipleAcid&&!directBB)return null;
  if(at.some(a=>a.rad))refuse('含自由基的磷、硼、硅组合暂不支持');
  const owned=createAtomOwnership(at.length),covered=new Set(),st=new Set(),zv=new Set();
  const claim=(i,family,cs=[i],shared=false)=>{owned.claim(i,family,cs,shared);covered.add(i);};
  const fragment=(root,from,acyl=false)=>{
    const nm=acyl?api.acyl(G,root,from,'oxy'):api.sub(G,root,from,1);
    if(nm.atoms.some(i=>covered.has(i)))refuse('特性中心的取代基不能无损分开');
    nm.atoms.forEach(i=>claim(i,'organic-fragment',[from]));
    for(const k of nm.st||[])st.add(k); for(const z of nm.zv||[])zv.add(z);
    return nm;
  };
  const bare=(i,label,localCentre=false,deferPolyIsotope=false)=>{
    if(isotope(at[i])&&!(localCentre&&centers.length===1&&['P','B'].includes(at[i].el))&&!(deferPolyIsotope&&at[i].el==='P'&&centers.length===2&&!Object.values(at[i].hiso||{}).some(Boolean)))refuse(`暂不支持${label}的核素位次`);
    if(G.cipA.has(i)){if(localCentre&&centers.length===1&&(at[i].el==='P'||at[i].el==='B'&&at[i].charge===-1))st.add('a'+i);else refuse(`暂不支持${label}的构型位次`);}
  };
  const centreIso=p=>{
    if(!isotope(at[p]))return'';
    const local=[p,...at[p].nb.filter(x=>at[x.to].el!=='C').map(x=>x.to)];
    const d=api.iso(G,local,(i,isH)=>i===p&&isH?{s:at[p].el,k:0,letter:true}:null,false);
    if(!d||d.fail||d.atoms.some(i=>i!==p))refuse('该中心核素无法保留必要位次');
    for(const i of d.atoms)st.add('i'+i);return d.text;
  };
  // P-82.2.1/4/5: a central nuclide describes the parent word, not an
  // ester organyl group. A following element/numeric locant keeps a hyphen.
  const isotopeWord=(ix,word)=>ix+(ix&&/^[A-Z\d]/.test(word)?'-':'')+word;
  const finish=(en,zh,{anion=false,P=null,zhSalt=null,zhSaltUnsupported=false,zhAnionSalt=null}={})=>{
    if(covered.size!==at.length)refuse('磷、硅结构中仍有未命名的原子');
    for(const[i]of G.cipA)if(!st.has('a'+i))refuse('无法保留已指定的原子构型');
    for(const[k]of G.cipB)if(!st.has('b'+k))refuse('无法保留已指定的双键构型');
    for(let i=0;i<at.length;i++)if(isotope(at[i])&&!st.has('i'+i))refuse('无法保留已指定的核素');
    if(lang==='zh'&&!zh)refuse('该结构的中文名称暂不支持');
    return{name:lang==='zh'?zh:en,zv,anion,P,...(zhSalt?{zhSalt}:{}),...(zhSaltUnsupported?{zhSaltUnsupported:true}:{}),...(zhAnionSalt?{zhAnionSalt}:{})};
  };
  const organyl=(xs,elementLocants=false)=>{
    const m=new Map();for(const nm of xs){const g=m.get(nm.en)||{nm,n:0,attachments:[]};g.n++;g.attachments.push(nm.attachment||'O');m.set(nm.en,g);}
    const gs=[...m.values()].sort((a,b)=>api.alphaCmp(a.nm,b.nm));
    const en=gs.map(({nm,n,attachments})=>(elementLocants?attachments.sort().join(',')+'-':'')+(n===1?nm.en:nm.compound?api.enBis(n)+api.enclose(nm.en):api.enMult(n)+(nm.hasLoc?api.enclose(nm.en):nm.en))).join(' ');
    const zh=gs.every(({nm})=>nm.zh)?(elementLocants?'-':'')+gs.map(({nm,n,attachments})=>{
      const short=api.esterZh(nm),body=short||api.enclose(nm.zh);
      return (elementLocants?attachments.sort().join(',')+'-':'')+api.zhMult(n)+(n>1&&/^[一二三四五六七八九十]/.test(body)?api.enclose(body):body);
    }).join(elementLocants?'-':''):null;
    return{en,zh};
  };
  const substituted=xs=>xs.length?api.mononuclear(xs):{en:'',zh:''};
  const boranePrefixes=xs=>{
    const pre=substituted(xs),groups=new Map();
    for(const nm of xs){const g=groups.get(nm.en)||{nm,n:0};g.n++;groups.set(nm.en,g);}
    const gs=[...groups.values()].sort((a,b)=>api.alphaCmp(a.nm,b.nm));let simpleSeen=false;
    const zh=gs.every(g=>g.nm.zh)?gs.map(({nm,n})=>{if(nm.compound||nm.hasLoc)return api.zhMult(n)+api.enclose(nm.zh);const word=api.zhMult(n)+(n>1&&/^[一二三四五六七八九十]/.test(nm.zh)?api.enclose(nm.zh):nm.zh),enclosed=simpleSeen&&n===1;simpleSeen=true;return enclosed?api.enclose(word):word;}).join(''):null;
    return{...pre,zh};
  };
  const boranylName=q=>{
    const pre=boranePrefixes([...q.carbon,...q.esters.map(r=>api.alkoxyName(r)),...q.oh.map(()=>({en:'hydroxy',zh:'羟基'})),...q.om.map(()=>({en:'oxido',zh:null}))]);
    return{en:pre.en+'boranyl',zh:pre.zh===null?null:pre.zh+'硼烷基',compound:true,st:new Set()};
  };
  const labelledPrefixes=items=>{
    const groups=new Map();for(const {nm,loc}of items){const g=groups.get(nm.en)||{nm,locs:[]};g.locs.push(loc);groups.set(nm.en,g);}
    const gs=[...groups.values()].sort((a,b)=>api.alphaCmp(a.nm,b.nm));gs.forEach(g=>g.locs.sort());
    return{en:gs.map(({nm,locs})=>locs.join(',')+'-'+(locs.length>1?(nm.compound?api.enBis(locs.length):api.enMult(locs.length)):'')+(nm.compound||nm.hasLoc?api.enclose(nm.en):nm.en)).join('-'),
      zh:gs.every(g=>g.nm.zh)?gs.map(({nm,locs})=>locs.join(',')+'-'+api.zhMult(locs.length)+(nm.compound||nm.hasLoc||locs.length>1&&/^[一二三四五六七八九十]/.test(nm.zh)?api.enclose(nm.zh):nm.zh)).join('-'):null};
  };
  const permutations=xs=>xs.length<2?[xs]:xs.flatMap((x,i)=>permutations(xs.filter((_,j)=>j!==i)).map(rest=>[x,...rest]));
  const nSitePrefixes=(carbon,byN)=>permutations(byN).map(order=>{
    const items=carbon.map(nm=>({nm,loc:'P',rank:10}));order.forEach((xs,n)=>xs.forEach(nm=>items.push({nm,loc:'N'+'′'.repeat(n),rank:n})));
    const groups=new Map();for(const x of items){const g=groups.get(x.nm.en)||{nm:x.nm,ranks:[]};g.ranks.push(x.rank);groups.set(x.nm.en,g);}
    const gs=[...groups.values()].sort((a,b)=>api.alphaCmp(a.nm,b.nm));gs.forEach(g=>g.ranks.sort((a,b)=>a-b));
    return{...labelledPrefixes(items),key:gs.flatMap(g=>g.ranks)};
  }).sort((a,b)=>api.cmpArr(a.key,b.key)||a.en.localeCompare(b.en))[0];
  const unitPrefixes=(units,subsOf,el)=>units.map(first=>{
    const items=units.flatMap(q=>subsOf(q).map(nm=>({nm,loc:el+(q===first?'':'′'),rank:q===first?0:1}))),groups=new Map();
    for(const x of items){const g=groups.get(x.nm.en)||{nm:x.nm,ranks:[]};g.ranks.push(x.rank);groups.set(x.nm.en,g);}
    const gs=[...groups.values()].sort((a,b)=>api.alphaCmp(a.nm,b.nm));gs.forEach(g=>g.ranks.sort((a,b)=>a-b));
    return{...labelledPrefixes(items),key:gs.flatMap(g=>g.ranks)};
  }).sort((a,b)=>api.cmpArr(a.key,b.key)||a.en.localeCompare(b.en))[0];
  const halideGroups=xs=>[...new Set(xs)].map(el=>({el,n:xs.filter(e=>e===el).length})).sort((a,b)=>HALIDE[a.el][0].localeCompare(HALIDE[b.el][0]));

  // P-72.3: formal tetracoordinate B- is a substituted boranuide, not a
  // three-coordinate boronic acid with a silently removed/added proton.
  if(centers.length===1&&at[centers[0]].el==='B'&&at[centers[0]].charge===-1&&novelB){
    const b=centers[0],A=at[b],subs=[];
    if(A.charge!==-1||A.nb.some(x=>x.o!==1)||A.nb.length+A.h!==4)refuse('只支持四配位硼负离子的普通单键');
    claim(b,'B-uide-centre',[b]);bare(b,'硼负离子中心',true);
    for(const x of A.nb){const i=x.to,a=at[i];
      if(a.el==='C'){subs.push({...fragment(i,b),coord:'C'});continue;}
      if(a.el==='O'){
        claim(i,'B-uide-O',[b]);bare(i,'硼负离子上的氧');
        if(a.nb.length===1&&a.h===1&&!a.charge){subs.push({en:'hydroxy',zh:'羟基',st:new Set(),coord:'OH'});continue;}
        const y=a.nb.find(y=>y.to!==b);
        if(a.nb.length===2&&!a.h&&!a.charge&&y.o===1&&at[y.to].el==='C'){subs.push({...api.alkoxyName(fragment(y.to,i)),coord:'O'});continue;}
      }
      if(HALIDE[a.el]&&a.nb.length===1&&!a.h&&!a.charge){
        claim(i,'B-uide-halide',[b]);bare(i,'硼负离子上的卤素');
        const [en,zh]=HALIDE[a.el];
        subs.push({en:en.replace(/ido$/,'o'),zh:zh[0],st:new Set(),coord:'X'});continue;
      }
      refuse('该四配位硼负离子的配体组合暂不支持');
    }
    const pre=substituted(subs),ix=centreIso(b),stx=G.cipA.has(b)?'('+G.cipA.get(b)+')-':'';
    // CCS2017 p248 defers the B-specific inorganic system. For simple
    // tetracoordinate ligands use the explicit coordination salt grammar:
    // ligand counts, inorganic OH before organic ligands, 合硼(III)酸.
    // This preserves the B-uide graph; no ligand proton is added. Labelled
    // or stereogenic coordination centres require a separate naming plan.
    let zhAnionSalt=null;
    if(!A.h&&!G.cipA.size&&!G.cipB.size&&!at.some(isotope)&&subs.length===4&&subs.every(x=>x.zh&&(!x.compound&&!x.hasLoc||x.coord==='C'))){
      const groups=new Map();for(const nm of subs){const g=groups.get(nm.en)||{nm,n:0};g.n++;groups.set(nm.en,g);}
      const rank={X:-1,OH:0,C:1,O:2};
      const words=[...groups.values()].sort((a,b)=>rank[a.nm.coord]-rank[b.nm.coord]||api.alphaCmp(a.nm,b.nm));
      zhAnionSalt=words.map(({nm,n})=>api.zhMult(n)+(nm.compound||nm.hasLoc?api.enclose(nm.zh):nm.zh)).join('·')+'合硼(III)酸';
    }
    return finish(stx+isotopeWord(ix,pre.en+'boranuide'),pre.zh===null?null:stx+isotopeWord(ix,pre.zh+'硼负离子'),{anion:true,P:'boranuide',zhAnionSalt,zhSaltUnsupported:!zhAnionSalt});
  }

  // Exactly one ordinary P-P bond, two neutral trivalent centres. This
  // does not open P=P, P=C, phosphoranes or multicentre bonding. Positions
  // belong to the two-P parent and are chosen by cited prefix locants.
  if(centers.length===2&&centers.every(i=>at[i].el==='P')&&at[centers[0]].nb.some(x=>x.to===centers[1]&&x.o===1)){
    const attached=[];
    for(const p of centers){const a=at[p];
      if(a.charge||a.nb.some(x=>x.o!==1)||a.h+a.nb.length!==3)refuse('P–P只支持两个中性三价磷');
      claim(p,'P-P-hydride',[p]);bare(p,'二磷烷中心');
      for(const x of a.nb)if(!centers.includes(x.to)){
        if(at[x.to].el!=='C')refuse('该二磷烷的杂原子取代组合暂不支持');
        const nm=fragment(x.to,p);attached.push({p,nm});
      }
    }
    const orientations=centers.map(start=>{
      const groups=new Map();for(const {p,nm}of attached){const g=groups.get(nm.en)||{nm,locs:[]};g.locs.push(p===start?1:2);groups.set(nm.en,g);}
      const gs=[...groups.values()].sort((a,b)=>api.alphaCmp(a.nm,b.nm));gs.forEach(g=>g.locs.sort((a,b)=>a-b));
      const key=gs.flatMap(g=>g.locs),en=gs.map(({nm,locs})=>locs.join(',')+'-'+(locs.length>1?(nm.compound?api.enBis(locs.length):api.enMult(locs.length)):'')+(nm.compound||nm.hasLoc?api.enclose(nm.en):nm.en)).join('-')+'diphosphane';
      const zh=gs.every(g=>g.nm.zh)?gs.map(({nm,locs})=>locs.join(',')+'-'+api.zhMult(locs.length)+(nm.compound||nm.hasLoc||locs.length>1&&/^[一二三四五六七八九十]/.test(nm.zh)?api.enclose(nm.zh):nm.zh)).join('-')+'二磷烷':null;
      return{key,en,zh};
    }).sort((a,b)=>api.cmpArr(a.key,b.key)||a.en.localeCompare(b.en));
    return finish(orientations[0].en,orientations[0].zh,{P:'diphosphane'});
  }

  if(directBB){
    const qs=[];
    for(const b of centers){const A=at[b];if(A.charge||A.nb.some(x=>x.o!==1)||A.h+A.nb.length!==3)refuse('B–B只支持两个普通三配位硼');
      claim(b,'B-B-centre',[b]);bare(b,'双硼中心');const q={b,h:A.h,oh:[],om:[],esters:[],carbon:[]};qs.push(q);
      for(const x of A.nb){const i=x.to,a=at[i];if(centers.includes(i))continue;
        if(a.el==='C'){q.carbon.push(fragment(i,b));continue;}
        if(a.el!=='O')refuse('B–B的N/S/X组合暂不支持');claim(i,'B-B-functional-O',[b]);bare(i,'双硼酸氧');
        if(a.nb.length===1&&a.h===1&&!a.charge){q.oh.push(i);continue;}
        if(a.nb.length===1&&!a.h&&a.charge===-1){q.om.push(i);continue;}
        const y=a.nb.find(y=>y.to!==b);if(a.nb.length===2&&!a.h&&!a.charge&&y.o===1&&at[y.to].el==='C'){
          if(at[y.to].nb.some(z=>z.o===2&&at[z.to].el==='O'))refuse('B–B与酰基酯的组合暂不支持');q.esters.push(fragment(y.to,i));continue;
        }
        refuse('该B–B上的氧连接暂不支持');
      }
      q.f=q.oh.length+q.om.length+q.esters.length;
    }
    const acid=qs.some(q=>q.oh.length),parents=qs.filter(q=>acid?q.oh.length:q.esters.length);
    if(qs.some(q=>q.om.length)||!parents.length||parents.length===2&&parents[0].f!==parents[1].f){
      // A direct ordinary B-B bond needs no polyborane/bridging-H model.
      // Keep acid/O-minus as functional suffixes; a neutral tail is an
      // explicit boranyl group. New acid/salt Chinese words await sources.
      const ionic=qs.some(q=>q.om.length),hasAcid=qs.some(q=>q.oh.length),rank=q=>[ionic?(q.om.length?0:1):hasAcid?(q.oh.length?0:1):0,-(ionic?q.om.length:hasAcid?q.oh.length:q.f),-q.f],ordered=[...qs].sort((a,b)=>api.cmpArr(rank(a),rank(b))),eligible=qs.filter(q=>api.cmpArr(rank(q),rank(ordered[0]))===0),choices=[];
      for(const parent of eligible){const tail=qs.find(q=>q!==parent),pre=boranePrefixes([...parent.carbon,...(parent.f?[]:parent.esters.map(r=>api.alkoxyName(r))),boranylName(tail)]);
        if(!parent.f){if(ionic||hasAcid)continue;choices.push({en:pre.en+'borane',zh:pre.zh===null?null:pre.zh+'硼烷'});continue;}
        const W=BORON[parent.f];if(!W)continue;const org=organyl(parent.esters),asAnion=ionic||parent.esters.length>0;
        choices.push({en:(org.en?org.en+' ':'')+(asAnion&&parent.oh.length?(parent.oh.length>1?api.enMult(parent.oh.length):'')+'hydrogen ':'')+pre.en+W[asAnion?1:0],zh:null});
      }
      if(!choices.length)refuse('该B–B功能母体尚未确定');choices.sort((a,b)=>a.en.localeCompare(b.en));return finish(choices[0].en,choices[0].zh,{anion:ionic,P:'B-B-explicit-boranyl'});
    }
    if(!parents.length)refuse('该二硼烷的母体命名暂不支持');
    if(parents.length===2&&parents[0].f!==parents[1].f)refuse('不同硼酸母体的B–B优先级暂不支持');
    const choices=parents.map(parent=>{
      const tail=qs.find(q=>q!==parent),subs=[...tail.carbon,...tail.esters.map(r=>api.alkoxyName(r)),...tail.oh.map(()=>({en:'hydroxy',zh:'羟基',st:new Set()}))],sp=substituted(subs);
      const tailName={en:sp.en+'boranyl',zh:sp.zh===null?null:sp.zh+'硼烷基',compound:true,st:new Set()};
      const pre=substituted([...parent.carbon,tailName]),W=BORON[parent.f],org=organyl(parent.esters);
      if(!W)refuse('无法确定双硼酸的功能母体');
      const ester=!!parent.esters.length,useAnion=ester;
      const en=(ester?org.en+' ':'')+(ester&&parent.oh.length?api.enMult(parent.oh.length)+'hydrogen ':'')+pre.en+W[useAnion?1:0];
      const zh=pre.zh===null||ester&&org.zh===null?null:pre.zh+W[2]+(ester&&parent.oh.length?api.zhMult(parent.oh.length)+'氢':'')+(ester?org.zh+'酯':'');
      return{en,zh};
    }).sort((a,b)=>a.en.localeCompare(b.en));
    return finish(choices[0].en,choices[0].zh,{P:'B-B-acid'});
  }

  // One actual B-O-B bridge and two identical three-coordinate boron
  // units. Chinese uses the generic oxydiyl multiplicative construction,
  // not an invented claim of a boron-specific CCS retained acid clause.
  if(centers.length===2&&centers.every(i=>at[i].el==='B')){
    const shared=at[centers[0]].nb.filter(x=>x.o===1&&at[x.to].el==='O'&&at[x.to].nb.some(y=>y.to===centers[1]&&y.o===1));
    if(shared.length===1){
      const o=shared[0].to,O=at[o];if(O.h||O.charge||O.nb.length!==2)refuse('硼氧桥必须是一个普通中性氧原子');
      claim(o,'B-O-B-bridge',centers,true);bare(o,'硼氧桥');const qs=[];
      for(const b of centers){const A=at[b];if(A.charge||A.nb.some(x=>x.o!==1)||A.h+A.nb.length!==3)refuse('硼氧桥只支持两个中性三配位硼');
        claim(b,'B-O-B-centre',[b]);bare(b,'硼氧桥中心');const q={b,h:A.h,oh:[],om:[],esters:[],carbon:[]};qs.push(q);
        for(const x of A.nb){const i=x.to,a=at[i];if(i===o)continue;
          if(a.el==='C'){q.carbon.push(fragment(i,b));continue;}
          if(a.el!=='O')refuse('硼氧桥的N/S/X配体组合暂不支持');claim(i,'B-O-B-functional-O',[b]);bare(i,'硼酸氧');
          if(a.nb.length===1&&a.h===1&&!a.charge){q.oh.push(i);continue;}
          if(a.nb.length===1&&!a.h&&a.charge===-1){q.om.push(i);continue;}
          const y=a.nb.find(y=>y.to!==b);if(a.nb.length===2&&!a.h&&!a.charge&&y.o===1&&at[y.to].el==='C'){
            if(at[y.to].nb.some(z=>z.o===2&&at[z.to].el==='O'))refuse('硼氧桥与酰基酯的组合暂不支持');
            q.esters.push(fragment(y.to,i));continue;
          }
          refuse('该硼氧桥上的氧连接暂不支持');
        }
        q.f=q.oh.length+q.om.length+q.esters.length;
      }
      const signature=q=>JSON.stringify([q.h,q.oh.length,q.om.length,q.esters.map(r=>r.en).sort(),q.carbon.map(r=>r.en).sort()]);
      if(signature(qs[0])!==signature(qs[1])){
        if(qs.every(q=>!q.oh.length&&!q.om.length)){
          const choices=qs.map(parent=>{const tail=qs.find(q=>q!==parent),R=boranylName(tail),oxy={en:api.enclose(R.en)+'oxy',zh:R.zh===null?null:api.enclose(R.zh)+'氧基',compound:true,st:new Set()},own=[...parent.carbon,...parent.esters.map(r=>api.alkoxyName(r))],pre=boranePrefixes([...own,oxy]),counts=new Map();for(const x of own)counts.set(x.en,(counts.get(x.en)||0)+1);return{en:pre.en+'borane',zh:pre.zh===null?null:pre.zh+'硼烷',repeat:Math.max(0,...counts.values())};}).sort((a,b)=>b.repeat-a.repeat||a.en.localeCompare(b.en));
          return finish(choices[0].en,choices[0].zh,{P:'B-O-B-explicit-borane'});
        }
        if(qs.every(q=>q.om.length>0&&!q.oh.length&&!q.esters.length)){
          const choices=qs.map(parent=>{const tail=qs.find(q=>q!==parent),R=boranylName(tail),oxy={en:api.enclose(R.en)+'oxy',zh:null,compound:true,st:new Set()},pre=substituted([...parent.carbon,oxy]),W=BORON[parent.f];return W?{en:pre.en+W[1],zh:null}:null;}).filter(Boolean).sort((a,b)=>a.en.localeCompare(b.en));
          if(choices.length)return finish(choices[0].en,null,{anion:true,P:'B-O-B-explicit-polyanion'});
        }
        if(!qs.every(q=>q.oh.length>0&&!q.om.length))refuse('该不同硼酸单元的硼氧桥组合暂不支持');
        const subsOf=q=>[...q.carbon,...q.esters.map(r=>api.alkoxyName(r))];
        if(qs[0].oh.length===qs[1].oh.length){
          // P-15.3.2.4 / CCS2.2.8.3: different unit substituents are
          // placed outside their common acid assembly with B/B-prime
          // ownership. Each ordinary B-H substitution stays on its atom.
          const pre=unitPrefixes(qs,subsOf,'B'),parent=BORON[qs[0].oh.length];
          if(!parent)refuse('该硼氧桥没有共同的酸母体');
          return finish(pre.en+'-B,B′-oxybis('+parent[0]+')',pre.zh===null?null:pre.zh+'-B,B′-氧叉基二'+api.enclose(parent[2]),{P:'B-asymmetric-acid-general'});
        }
        const parent=[...qs].sort((a,b)=>b.oh.length-a.oh.length)[0],tail=qs.find(q=>q!==parent),W=BORON[parent.oh.length];
        const tp=substituted([...subsOf(tail),...tail.oh.map(()=>({en:'hydroxy',zh:'羟基',st:new Set()}))]);
        const oxy={en:api.enclose(tp.en+'boranyl')+'oxy',zh:tp.zh===null?null:api.enclose(tp.zh+'硼烷基')+'氧基',compound:true,st:new Set()};
        const pre=substituted([...subsOf(parent),oxy]);
        return finish(pre.en+W[0],pre.zh===null?null:pre.zh+W[2],{P:'B-different-acid-general'});
      }
      const q=qs[0],allR=qs.flatMap(x=>x.esters);if(allR.length&&new Set(allR.map(r=>r.en)).size!==1)refuse('硼氧桥的不同酯基需要单独位次');
      const pre=substituted(q.carbon),org=organyl(allR);
      if(q.f===0){if(q.carbon.length!==2||q.h)refuse('该硼氧桥的母体暂不支持');return finish(pre.en+'borinic anhydride',pre.zh===null?null:pre.zh+'次硼酸酐',{P:'B-anhydride'});}
      const W=BORON[q.f];if(!W)refuse('无法确定硼氧桥两端的功能母体');
      const ion=q.om.length>0,ester=!!allR.length,acid=!ion&&!ester;
      if(ion&&(q.oh.length||ester))refuse('硼氧桥酸式偏酯盐的位次暂不支持');
      const unitEn=pre.en+W[acid?0:1],unitZh=pre.zh===null?null:pre.zh+W[2],zhUnit=pre.en?api.enclose(unitZh||''):unitZh;
      const partial=ester&&q.oh.length>0;
      if(partial){
        // General P-68.1.4.1 / multiplicative construction: retain the
        // actual B-OH as borinic acid; methoxy and the shared oxy bridge
        // replace its two nonacid B-H positions. No ambiguous O/O-prime
        // aggregation of ester groups across the two B atoms is needed.
        const pp=substituted([...q.carbon,...q.esters.map(r=>api.alkoxyName(r))]),parent=BORON[q.oh.length];
        if(!parent)refuse('该硼氧桥不能保留实际酸氢');
        return finish('B,B′-oxybis('+pp.en+parent[0]+')',pp.zh===null?null:'B,B′-氧叉基二'+api.enclose(pp.zh+parent[2]),{P:'B-partial-acid-general'});
      }
      const eloc=partial?'O,O′-':'';
      const en=(ester?eloc+org.en+' ':'')+(partial?api.enMult(2*q.oh.length)+'hydrogen ':'')+'B,B′-oxybis('+unitEn+')';
      let zh=unitZh===null||ester&&org.zh===null?null:'B,B′-氧叉基二'+zhUnit+(partial?api.zhMult(2*q.oh.length)+'氢-':'')+(ester?eloc+org.zh+'酯':'');
      if(ester&&q.f===2&&q.esters.length===2&&!q.h&&!q.carbon.length)return finish(org.en+' diborate',zh,{P:'B-polyester'});
      return finish(en,zh,{anion:ion,P:'B-oxo-paired'});
    }
  }

  // Two identical acid units joined through one genuine multivalent carbon
  // component. The linker API checks every cut edge and maps actual atom/
  // bond information back. Full acids, full identical esters and completely
  // deprotonated ions do not have an unresolved O/O-prime distribution.
  if(multipleAcid&&centers.every(i=>at[i].nb.filter(x=>at[x.to].el==='C').length===1)){
    const descriptors=[];
    for(const p of centers){const a=at[p],d=a.nb.filter(x=>x.o===2),c=a.nb.find(x=>at[x.to].el==='C');
      if(a.charge||a.h||a.nb.length!==3+d.length||a.nb.some(x=>x.o!==1&&x.o!==2)||d.length>(a.el==='P'?1:0))refuse('两个同主体只支持普通硼酸、膦酸或亚膦酸中心');
      const q={p,c:c.to,oxo:d.length,oh:[],om:[],esters:[]};descriptors.push(q);claim(p,'paired-acid-centre',[p]);bare(p,'多主体酸中心');
      if(d.length){const o=d[0].to;if(at[o].el!=='O'||at[o].h||at[o].charge||at[o].nb.length!==1)refuse('两个同主体的终端多键暂不支持');claim(o,'paired-acid-oxo',[p]);bare(o,'多主体酸氧');}
      for(const x of a.nb){if(x===c||x.o===2)continue;const i=x.to,b=at[i];if(b.el!=='O'||x.o!==1)refuse('两个同主体的功能置换暂不支持');
        claim(i,'paired-acid-O',[p]);bare(i,'多主体酸氧');
        if(b.nb.length===1&&b.h===1&&!b.charge){q.oh.push(i);continue;}
        if(b.nb.length===1&&!b.h&&b.charge===-1){q.om.push(i);continue;}
        const y=b.nb.find(y=>y.to!==p);if(b.nb.length===2&&!b.h&&!b.charge&&y.o===1&&at[y.to].el==='C'){q.esters.push(fragment(y.to,i));continue;}
        refuse('两个同主体的氧桥或酰基酯暂不支持');
      }
      if(q.oh.length+q.om.length+q.esters.length!==2)refuse('两个同主体的功能组数量不一致');
    }
    if(descriptors[0].oxo!==descriptors[1].oxo)refuse('两个不同氧化态的酸主体暂不支持');
    const block=new Set(centers),keep=new Set([descriptors[0].c]),todo=[descriptors[0].c];while(todo.length){const i=todo.pop();for(const x of at[i].nb)if(!block.has(x.to)&&!keep.has(x.to)){keep.add(x.to);todo.push(x.to);}}
    if(!keep.has(descriptors[1].c))refuse('两个酸主体没有同一个碳连接基');
    if([...keep].some(i=>covered.has(i)))refuse('连接基与酸功能组不能独立归属');
    const fullyAcid=descriptors.every(q=>q.oh.length===2),fullyIonic=descriptors.every(q=>q.om.length===2),fullySameEster=descriptors.every(q=>q.esters.length===2)&&new Set(descriptors.flatMap(q=>q.esters).map(r=>r.en)).size===1;
    const explicitLinker=keep.size<=10&&[...keep].every(i=>{const a=at[i];return !a.charge&&a.nb.every(x=>x.o===1)&&(a.el==='C'||a.el==='O'&&!a.h&&a.nb.length===2&&a.nb.every(x=>at[x.to].el==='C'));})&&[...keep].reduce((n,i)=>n+at[i].nb.filter(x=>keep.has(x.to)).length,0)===2*(keep.size-1);
    // The new narrow paired handler must not revoke neutral legacy carbon
    // substituents (OH, F, amino, etc.). All P-C/O slots and their actual
    // common component have been checked above. Return the unchanged graph
    // to its original owner before a multivalent-linker renderer can fail.
    // Charge, nuclides and specified stereochemistry never take this exit.
    if(!fullyAcid&&!fullyIonic&&!fullySameEster&&!explicitLinker&&centers.every(i=>at[i].el==='P')&&descriptors.every(q=>q.oxo===1&&!q.om.length)&&at.every(a=>!a.charge&&!isotope(a))&&!G.cipA.size&&!G.cipB.size)return null;
    const linker=api.linker(G,keep,descriptors.map(q=>({atom:q.c,from:q.p,order:1})));
    linker.atoms.forEach(i=>claim(i,'paired-acid-linker',centers,true));for(const k of linker.st||[])st.add(k);for(const z of linker.zv||[])zv.add(z);
    const allR=descriptors.flatMap(q=>q.esters),acid=descriptors.every(q=>q.oh.length===2),ion=descriptors.every(q=>q.om.length===2),ester=descriptors.every(q=>q.esters.length===2)&&new Set(allR.map(r=>r.en)).size===1;
    const oh=descriptors.reduce((n,q)=>n+q.oh.length,0),om=descriptors.reduce((n,q)=>n+q.om.length,0),sameR=allR.length>0&&new Set(allR.map(r=>r.en)).size===1;
    const plainSymmetricChain=at[centers[0]].el==='P'&&keep.size<=10&&[...keep].every(i=>{
      const a=at[i],degree=a.nb.filter(x=>keep.has(x.to)).length;
      return a.el==='C'&&a.h===2&&!a.charge&&!isotope(a)&&!G.cipA.has(i)&&a.nb.every(x=>x.o===1)&&(keep.size===1?degree===0:descriptors.some(q=>q.c===i)?degree===1:degree===2);
    })&&(keep.size===1?descriptors[0].c===descriptors[1].c:descriptors[0].c!==descriptors[1].c);
    const partial=sameR&&[1,3].includes(allR.length)&&(!oh||!om)&&plainSymmetricChain;
    const ordinaryCarbonLinker=[...keep].every(i=>{const a=at[i];return !a.charge&&a.nb.every(x=>x.o===1)&&(a.el==='C'||a.el==='O'&&!a.h&&a.nb.length===2&&a.nb.every(x=>at[x.to].el==='C'));});
    if(!acid&&!ion&&!ester&&!partial&&at[centers[0]].el==='P'&&descriptors[0].oxo===1&&!om&&allR.length>0&&keep.size<=10&&ordinaryCarbonLinker&&[...keep].reduce((n,i)=>n+at[i].nb.filter(x=>keep.has(x.to)).length,0)===2*(keep.size-1)){
      // Both suffix candidates have a real P-C bond. The existing rooted
      // carbon-substituent engine emits the other P as a complete actual
      // phosphoryl prefix, rather than collapsing ester totals across it.
      const maxOH=Math.max(...descriptors.map(q=>q.oh.length)),parents=descriptors.filter(q=>q.oh.length===maxOH&&q.oh.length>0),choices=[];
      for(const parent of parents){
        const parentAtoms=new Set([parent.p]),todo=at[parent.p].nb.filter(x=>x.to!==parent.c).map(x=>x.to);
        while(todo.length){const i=todo.pop();if(parentAtoms.has(i))continue;parentAtoms.add(i);for(const x of at[i].nb)if(x.to!==parent.p&&!parentAtoms.has(x.to))todo.push(x.to);}
        const nm=api.sub(G,parent.c,parent.p,1),expected=[...at.keys()].filter(i=>!parentAtoms.has(i));
        if(nm.atoms.length!==expected.length||nm.atoms.some(i=>parentAtoms.has(i))||expected.some(i=>!nm.atoms.includes(i)))refuse('碳连接磷酸片段的原子归属不完整');
        const pre=substituted([nm]),org=organyl(parent.esters),useAnion=parent.esters.length>0,W=PHOSPHORUS['1:2'];
        const en=(org.en?org.en+' ':'')+(useAnion?(parent.oh.length>1?api.enMult(parent.oh.length):'')+'hydrogen ':'')+pre.en+W[useAnion?1:0];
        const zh=pre.zh===null||org.zh===null?null:pre.zh+W[2]+(useAnion?api.zhMult(parent.oh.length)+'氢'+org.zh+'酯':'');
        choices.push({en,zh,st:nm.st,zv:nm.zv});
      }
      if(choices.length){choices.sort((a,b)=>a.en.localeCompare(b.en));const chosen=choices[0];for(const k of chosen.st||[])st.add(k);for(const z of chosen.zv||[])zv.add(z);return finish(chosen.en,chosen.zh,{P:'paired-acid-explicit-carbon-prefix'});}
    }
    if(!acid&&!ion&&!ester&&!partial)refuse('两个酸主体的偏酯或酸氢分布位次暂不支持');
    const E=at[centers[0]].el,W=E==='B'?BORON[2]:PHOSPHORUS[descriptors[0].oxo+':2'],org=organyl(allR);
    const lb=linker.compound||linker.hasLoc?api.enclose(linker.en):linker.en,zb=linker.zh?(linker.compound||linker.hasLoc?api.enclose(linker.zh):linker.zh):null;
    const en=(ester||partial?org.en+' ':'')+(partial&&oh?api.enMult(oh)+'hydrogen ':'')+E+','+E+'′-'+lb+'bis('+W[acid?0:1]+')';
    const zp=zb===null?null:E+','+E+'′-'+zb+'二'+W[2]+(partial&&oh?api.zhMult(oh)+'氢':''),zs=ester||partial?(org.zh===null?null:org.zh+'酯'):'';
    const zh=zp===null||zs===null?null:zp+zs;
    return finish(en,zh,{anion:ion||partial&&om>0,P:'paired-acid',zhSalt:partial&&om>0&&zh!==null?{prefix:zp,suffix:zs}:null});
  }

  // Finite, acyclic P-O-P trees. Bridge oxygen is a shared original atom,
  // not two separate acid functions. Uniform fully esterified homologous
  // parents can use the retained polyacid word without distribution loss;
  // mixed parents are assembled from an explicit senior acid and prefixes.
  if(centers.length>=2&&centers.length<=3&&centers.every(i=>at[i].el==='P')&&novelP){
    const C=new Map(),bridges=new Map();
    for(const p of centers){
      const A=at[p],d=A.nb.filter(x=>x.o===2),sg=A.nb.filter(x=>x.o===1);
      if(A.charge||d.length>1||A.nb.some(x=>x.o!==1&&x.o!==2)||A.h+sg.length!==3)refuse('该多磷中心的价态暂不支持');
      claim(p,'P-centre',[p]);bare(p,'多磷中心',false,true);
      if(d.length){const ox=d[0].to;if(at[ox].el!=='O'||at[ox].nb.length!==1||at[ox].h||at[ox].charge)refuse('多磷含氧酸只支持终端P=O');claim(ox,'P-oxo',[p]);bare(ox,'磷酰氧');}
      const q={p,h:A.h,oxo:d.length,oh:[],om:[],esters:[],carbon:[],links:[]};C.set(p,q);
      for(const x of sg){const i=x.to,a=at[i];
        if(a.el==='C'){q.carbon.push(fragment(i,p));continue;}
        if(a.el!=='O')refuse('多磷氧桥与N/S/X置换的组合暂不支持');
        const y=a.nb.find(y=>y.to!==p);
        if(a.nb.length===2&&!a.h&&!a.charge&&y.o===1&&at[y.to].el==='P'){
          const ps=[p,y.to].sort((a,b)=>a-b);claim(i,'P-O-P-bridge',ps,true);bare(i,'磷氧桥');bridges.set(i,ps);q.links.push({o:i,to:y.to});continue;
        }
        claim(i,'P-functional-O',[p]);bare(i,'磷酸氧');
        if(a.nb.length===1&&a.h===1&&!a.charge){q.oh.push(i);continue;}
        if(a.nb.length===1&&!a.h&&a.charge===-1){q.om.push(i);continue;}
        if(a.nb.length===2&&!a.h&&!a.charge&&y.o===1&&at[y.to].el==='C'){q.esters.push(fragment(y.to,i));continue;}
        refuse('该多磷含氧酸的氧连接暂不支持');
      }
      q.f=q.oh.length+q.om.length+q.esters.length+q.links.length;
      q.W=PHOSPHORUS[q.oxo+':'+q.f];if(!q.W||q.f+q.carbon.length+q.h!==3)refuse('无法确定各磷中心的含氧酸类别');
    }
    if(bridges.size!==centers.length-1)refuse('多磷中心必须由单个线性磷氧桥骨架连接');
    if([...C.values()].some(q=>q.links.length>2))refuse('含支化的磷氧桥网络');
    const seen=new Set(),walk=p=>{if(seen.has(p))return;seen.add(p);C.get(p).links.forEach(x=>walk(x.to));};walk(centers[0]);if(seen.size!==centers.length)refuse('多磷中心并非一个连通的氧桥骨架');
    const cs=[...C.values()],allR=cs.flatMap(q=>q.esters);
    const sameOxidation=new Set(cs.map(q=>q.oxo)).size===1;
    if(sameOxidation&&cs.every(q=>q.f===3&&!q.h&&!q.carbon.length&&!q.oh.length&&!q.om.length)&&allR.length===centers.length+2&&new Set(allR.map(r=>r.en)).size===1){
      const org=organyl(allR),poly=api.enMult(centers.length)+(cs[0].oxo?'phosphate':'phosphite'),zp=api.zhMult(centers.length)+(cs[0].oxo?'磷酸':'亚磷酸');
      let ix='';
      if(centers.some(p=>isotope(at[p]))){
        if(centers.length!==2)refuse('该多磷核素骨架的位次暂不支持');
        const orientations=cs.map(start=>{const other=cs.find(q=>q!==start),positions=new Map([[start.p,1],[other.p,3]]),key=cs.filter(q=>isotope(at[q.p])).map(q=>positions.get(q.p)).sort((a,b)=>a-b),massKey=[...cs].filter(q=>isotope(at[q.p])).sort((a,b)=>at[b.p].iso-at[a.p].iso).map(q=>positions.get(q.p));return{positions,key,massKey};}).sort((a,b)=>api.cmpArr(a.key,b.key)||api.cmpArr(a.massKey,b.massKey));
        const d=api.iso(G,centers,(i)=>({s:String(orientations[0].positions.get(i)),k:orientations[0].positions.get(i)}),true);
        if(!d||d.fail||d.atoms.some(i=>!centers.includes(i)))refuse('多磷核素不能映射到实际母体位次');
        ix=d.text;for(const i of d.atoms)st.add('i'+i);
      }
      return finish(org.en+' '+ix+poly,org.zh?ix+zp+org.zh+'酯':null,{P:'poly-P-ester'});
    }
    const terminalOH=cs.reduce((n,q)=>n+q.oh.length,0),terminalOM=cs.reduce((n,q)=>n+q.om.length,0);
    if(centers.length===3&&sameOxidation&&cs.every(q=>q.oxo===1&&q.f===3&&!q.h&&!q.carbon.length&&!q.om.length)&&allR.length===1&&terminalOH===4){
      const ends=cs.filter(q=>q.links.length===1),orientations=ends.map(start=>{const order=[],walk=(q,from)=>{order.push(q);const next=q.links.find(x=>x.to!==from);if(next)walk(C.get(next.to),q.p);};walk(start,-1);const positions=new Map(order.map((q,i)=>[q.p,2*i+1])),acidKey=order.flatMap(q=>Array(q.oh.length).fill(positions.get(q.p))).sort((a,b)=>a-b);return{order,positions,acidKey};}).sort((a,b)=>api.cmpArr(a.acidKey,b.acidKey));
      const selected=orientations[0],ester=cs.find(q=>q.esters.length),loc=renderLocant(elementLocant('O',{superscript:selected.positions.get(ester.p)})),org=organyl(allR);
      return finish(loc+'-'+org.en+' tetrahydrogen triphosphate',org.zh===null?null:'三磷酸四氢-'+loc+'-'+org.zh+'酯',{P:'poly-P3-single-ester-explicit-site'});
    }
    if(centers.length===2&&sameOxidation&&cs.every(q=>q.f===3&&!q.h&&!q.carbon.length&&q.esters.length===1&&q.oh.length===1&&!q.om.length)&&new Set(allR.map(r=>r.en)).size===1){
      // Exact ester-to-centre association, not total-formula matching:
      // each P has one OR and one OH. P-67.2 numbers P-O-P as 1/2/3.
      const locants=[1,3].map(n=>renderLocant(elementLocant('O',{superscript:n}))).join(','),org=organyl(allR),poly='di'+(cs[0].oxo?'phosphate':'phosphite');
      return finish(locants+'-'+org.en+' dihydrogen '+poly,org.zh===null?null:'二'+(cs[0].oxo?'磷酸':'亚磷酸')+'二氢-'+locants+'-'+org.zh+'酯',{P:'poly-P-vicinal-partial'});
    }
    if(centers.length===2&&sameOxidation&&cs.every(q=>q.f===3&&!q.h&&!q.carbon.length)&&[1,3].includes(allR.length)&&new Set(allR.map(r=>r.en)).size===1&&(!terminalOH||!terminalOM)){
      // Four terminal acid sites on this symmetric two-P skeleton. One
      // or three identical OR groups has exactly one distribution up to
      // exchanging the ends. OR2, three-P chains, unlike R groups and
      // mixed acid-H/O-minus distributions never enter this shortcut.
      const org=organyl(allR),poly='di'+(cs[0].oxo?'phosphate':'phosphite'),zp='二'+(cs[0].oxo?'磷酸':'亚磷酸')+(terminalOH?api.zhMult(terminalOH)+'氢':'');
      const en=org.en+' '+(terminalOH?api.enMult(terminalOH)+'hydrogen ':'')+poly,zs=org.zh===null?null:org.zh+'酯';
      return finish(en,zs===null?null:zp+zs,{anion:terminalOM>0,P:'poly-P-partial-unique',zhSalt:terminalOM>0&&zs!==null?{prefix:zp,suffix:zs}:null});
    }
    if(sameOxidation&&cs.every(q=>q.f===2&&q.h===1&&!q.carbon.length&&!q.oh.length&&!q.om.length)&&allR.length===2&&new Set(allR.map(r=>r.en)).size===1){
      const org=organyl(allR),poly=api.enMult(centers.length)+(cs[0].oxo?'phosphonate':'phosphonite'),zp=api.zhMult(centers.length)+(cs[0].oxo?'膦酸':'亚膦酸');
      return finish(org.en+' '+poly,org.zh?zp+org.zh+'酯':null,{P:'poly-PH-ester'});
    }
    // A bridge cited as an ...oxy substituent replaces a nonacidic P-H;
    // it cannot also be counted as an acid O slot in the selected parent.
    // P-42.3 and P-67.3.1 put the principal acid class first, then the
    // greater number of acid groups and higher oxidation state. Homogeneous
    // polyacid partial esters still need their retained-parent O locants.
    if(allR.length&&sameOxidation&&(!terminalOH||!terminalOM)&&
       cs.every(q=>q.f===3&&!q.h&&!q.carbon.length&&!isotope(at[q.p]))){
      // P-67.2.5.2: number every member of P–O–P(–O–P).
      // Prefer the lowest remaining acid sites, then the O locants
      // of the alcohol groups in citation order. Never interchange an
      // OH with an O- or assume that two OR groups are on different P.
      const kinds=[...new Map(allR.map(r=>[r.en,r])).values()].sort((a,b)=>
        api.alphaCmp(a,b)||(a.en<b.en?-1:a.en>b.en?1:0));
      const choices=cs.filter(q=>q.links.length===1).map(first=>{
        const order=[first];
        for(let i=1;i<cs.length;i++){
          const edge=order[i-1].links.find(j=>j.to!==order[i-2]?.p);
          order.push(C.get(edge.to));
        }
        const occupied=order.flatMap((q,i)=>Array(q.oh.length+q.om.length).fill(2*i+1));
        const groups=kinds.map(r=>{
          const locs=order.flatMap((q,i)=>q.esters.filter(x=>x.en===r.en).map(()=>2*i+1));
          return {locs,r};
        });
        return {key:occupied.concat(groups.flatMap(g=>g.locs)),groups};
      });
      const {groups}=choices.sort((a,b)=>api.cmpArr(a.key,b.key))[0];
      const words=groups.map(({locs,r})=>{
        const loc=locs.map(n=>renderLocant(elementLocant('O',{superscript:n}))).join(',')+'-';
        const org=organyl(Array(locs.length).fill(r));
        const name=locs.length===1&&(r.compound||r.hasLoc)?api.enclose(r.en):org.en;
        return {en:loc+name,zh:org.zh?loc+org.zh:null};
      });
      const poly=api.enMult(cs.length)+(cs[0].oxo?'phosphate':'phosphite');
      const zp=api.zhMult(cs.length)+(cs[0].oxo?'磷酸':'亚磷酸')+(terminalOH?api.zhMult(terminalOH)+'氢':'');
      const zs=words.every(w=>w.zh)?'-'+words.map(w=>w.zh).join('-')+'酯':null;
      const en=words.map(x=>x.en).join(' ')+(terminalOH?' '+api.enMult(terminalOH)+'hydrogen ':' ')+poly;
      return finish(en,zs?zp+zs:null,{anion:terminalOM>0,P:'poly-P-located',
        zhSalt:terminalOM&&zs?{prefix:zp,suffix:zs}:null});
    }
    if(sameOxidation&&new Set(cs.map(q=>q.f)).size===1)refuse('该多磷偏酯的酯化位次暂不支持');
    const key=q=>[q.om.length?0:q.oh.length?1:2,-(q.om.length||q.oh.length),-(q.f-q.links.length),-q.oxo];
    // Certified PH1 construction: this actual P(V) is derived from the
    // class7c phosphinic parent, replacing one P-H with the real oxy-P
    // tail and esterifying its one OH. The remaining P-H stays on this P.
    // Do not infer eligibility from a hydrogen somewhere else in the graph
    // or apply an all-PH0 prohibition to the P-67.3.1 exceptional method.
    const phCandidates=cs.length===2&&cs.every(q=>q.links.length===1&&!q.oh.length&&!q.om.length&&!q.carbon.length)?cs.filter(q=>q.oxo===1&&q.h===1&&q.f===2&&q.esters.length===1&&cs.some(t=>t!==q&&!t.h&&t.f===3&&t.esters.length===2)):[];
    const ordered=[...cs].sort((a,b)=>api.cmpArr(key(a),key(b))),parents=phCandidates.length===1?phCandidates:cs.filter(q=>api.cmpArr(key(q),key(ordered[0]))===0);
    if(parents.length!==1)refuse('该多磷偏酯的母体或酯化位次暂不支持');
    const parent=parents[0],parentW=PHOSPHORUS[parent.oxo+':'+(parent.f-parent.links.length)];
    if(!parentW||3-(parent.f-parent.links.length)-parent.carbon.length-parent.links.length!==parent.h)refuse('该磷氧桥不能保留实际P–H和酸位次');
    const prefix=(p,from)=>{
      const q=C.get(p),subs=[...q.carbon];
      for(const r of q.esters)subs.push(api.alkoxyName(r));
      for(const o of q.oh)subs.push({en:'hydroxy',zh:'羟基',st:new Set()});
      if(q.om.length)refuse('作为取代基的磷氧桥负离子位次暂不支持');
      for(const x of q.links)if(x.to!==from){const a=prefix(x.to,p);subs.push({en:api.enclose(a.en)+'oxy',zh:a.zh?api.enclose(a.zh)+'氧基':null,compound:true,st:new Set()});}
      // The phosphoryl prefix has three explicit substitution sites.
      // CCS table4-2 gives hydrohydroxyphosphoryl / 氢(羟基)膦酰基;
      // hydro(methoxy)phosphoryl analogously retains PH1 and one free
      // attachment. Do not reuse a two-free-valence PH root as monovalent.
      if(q.oxo)for(let n=0;n<q.h;n++)subs.push({en:'hydro',zh:'氢',st:new Set()});
      const pre=substituted(subs),word=q.oxo?'phosphoryl':'phosphanyl';
      const zword=q.oxo?'膦酰基':'亚膦基';
      return{en:pre.en+word,zh:pre.zh===null?null:pre.zh+zword};
    };
    const subs=[...parent.carbon];for(const x of parent.links){const a=prefix(x.to,parent.p);subs.push({en:api.enclose(a.en)+'oxy',zh:a.zh?api.enclose(a.zh)+'氧基':null,compound:true,st:new Set()});}
    const pre=substituted(subs),org=organyl(parent.esters),ionic=parent.om.length>0,useAnion=ionic||parent.esters.length>0;
    const hy=useAnion&&parent.oh.length?(parent.oh.length>1?api.enMult(parent.oh.length):'')+'hydrogen ':'';
    const en=(org.en?org.en+' ':'')+hy+pre.en+parentW[useAnion?1:0];
    const zp=pre.zh===null?null:pre.zh+parentW[2]+(useAnion&&parent.oh.length?api.zhMult(parent.oh.length)+'氢':''),zs=parent.esters.length?(org.zh?org.zh+'酯':null):'';
    return finish(en,zp===null||zs===null?null:zp+zs,{anion:ionic,P:'poly-P-acid',zhSalt:ionic&&parent.esters.length&&zp!==null&&zs!==null?{prefix:zp,suffix:zs}:null});
  }

  // One acyclic phosphorus oxoacid centre, preserving the actual acidic
  // hydrogen, anionic O and O-alkyl groups separately. N/X replacement is
  // counted in the parent's functional slots; a P-C bond is never an ester.
  if(centers.length===1&&(at[centers[0]].el==='P'&&novelP||at[centers[0]].el==='B'&&novelB)){
    const p=centers[0],A=at[p],d=A.nb.filter(x=>x.o===2),sg=A.nb.filter(x=>x.o===1);
    if(A.el==='B'&&(d.length||sg.some(x=>!['C','O'].includes(at[x.to].el))))refuse('三配位硼酸盐只支持普通碳、氧单键组合');
    if(A.charge||d.length>1||A.nb.some(x=>x.o!==1&&x.o!==2)||A.h+sg.length+2*d.length!==(d.length?5:3))refuse('不支持该磷中心的键级、电荷或氢数');
    if(d.length&&!(['O','S'].includes(at[d[0].to].el)&&at[d[0].to].nb.length===1&&at[d[0].to].h===0&&at[d[0].to].charge===0))refuse('该磷中心的多键置换暂不支持');
    claim(p,'P-centre',[p]);bare(p,'磷中心',true);const stx=G.cipA.has(p)?'('+G.cipA.get(p)+')-':'';
    if(d.length){claim(d[0].to,'P-oxo',[p]);bare(d[0].to,'磷酰氧');}
    const oh=[],om=[],esters=[],carbon=[],amide=[],halide=[],ns=[],nsByAmide=[];
    let thio=d.length&&at[d[0].to].el==='S'?1:0;
    for(const x of sg){const i=x.to,a=at[i];
      if(a.el==='C'){carbon.push(fragment(i,p));continue;}
      if(a.el==='O'||a.el==='S'){
        if(a.el==='S')thio++;
        claim(i,'P-functional-O',[p]);bare(i,'磷酸氧');
        if(a.nb.length===1&&a.h===1&&a.charge===0){oh.push(i);continue;}
        if(a.nb.length===1&&a.h===0&&a.charge===-1){om.push(i);continue;}
        const y=a.nb.find(y=>y.to!==p);
        if(a.nb.length===2&&!a.h&&!a.charge&&y.o===1&&at[y.to].el==='C'){
          if(at[y.to].nb.some(z=>z.o===2&&['O','S'].includes(at[z.to].el))){
            if(a.el!=='O'||at[y.to].nb.some(z=>z.o===2&&at[z.to].el==='S'))refuse('硫代酰基磷酸的酸酐命名暂不支持');
            carbon.push({...fragment(y.to,i,true),acyloxy:true});continue;
          }
          esters.push({...fragment(y.to,i),attachment:a.el});continue;
        }
        refuse('该磷氧连接不属于支持的羟基、酯或负离子');
      }
      if(a.el==='N'){
        if(a.charge||a.nb.some(y=>y.o!==1)||a.h+a.nb.length!==3)refuse('该磷酰胺氮的价态暂不支持');
        claim(i,'P-amide-N',[p]);bare(i,'磷酰胺氮');amide.push(i);
        const onN=[];for(const y of a.nb)if(y.to!==p){if(at[y.to].el!=='C')refuse('该磷酰胺氮的取代类型暂不支持');const nm=fragment(y.to,i);ns.push(nm);onN.push(nm);}nsByAmide.push(onN);
        continue;
      }
      if(HALIDE[a.el]&&a.nb.length===1&&!a.h&&!a.charge){claim(i,'P-acid-halide',[p]);bare(i,'磷酰卤');halide.push(a.el);continue;}
      refuse('该磷中心的功能置换暂不支持');
    }
    const f=oh.length+om.length+esters.length+amide.length+halide.length,W=A.el==='B'?BORON[f]:PHOSPHORUS[`${d.length}:${f}`];
    if(!W||f+carbon.length+A.h!==3)refuse('不能确定该磷含氧酸母体');
    const ix=centreIso(p);
    if(!oh.length&&!om.length&&!esters.length){
      if(amide.length===f&&!halide.length){
        const choices=permutations(nsByAmide).map(order=>{
          const gs=new Map(),add=(nm,loc,rank)=>{const g=gs.get(nm.en)||{nm,locs:[],ranks:[]};g.locs.push(loc);g.ranks.push(rank);gs.set(nm.en,g);};
          carbon.forEach(nm=>add(nm,'P',10));order.forEach((xs,n)=>xs.forEach(nm=>add(nm,'N'+'′'.repeat(n),n)));
          const groups=[...gs.values()].sort((a,b)=>api.alphaCmp(a.nm,b.nm));
          for(const g of groups){g.locs.sort();g.ranks.sort((a,b)=>a-b);}
          const acid=thio?W[0].replace(/ic acid$/,'othioic acid'):W[0];
          const en=groups.map(({nm,locs})=>locs.join(',')+'-'+(locs.length>1?(nm.compound?api.enBis(locs.length):api.enMult(locs.length)):'')+(nm.compound||nm.hasLoc?api.enclose(nm.en):nm.en)).join('-')+acid.replace(/ acid$/,'')+' '+api.enMult(amide.length)+'amide';
          const zh=groups.every(g=>g.nm.zh)?groups.map(({nm,locs})=>locs.join(',')+'-'+api.zhMult(locs.length)+(nm.compound||nm.hasLoc||locs.length>1&&/^[一二三四五六七八九十]/.test(nm.zh)?api.enclose(nm.zh):nm.zh)).join('-')+(thio?'硫代':'')+W[2].replace(/酸$/,'酰')+api.zhMult(amide.length)+'胺':null;
          return{en,zh,key:groups.flatMap(g=>g.ranks)};
        }).sort((a,b)=>api.cmpArr(a.key,b.key)||a.en.localeCompare(b.en));
        return finish(stx+isotopeWord(ix,choices[0].en),choices[0].zh===null?null:stx+isotopeWord(ix,choices[0].zh),{P:'P-full-amide'});
      }
      if(halide.length===f&&!amide.length){
        const pre=substituted(carbon),h=HALIDE[halide[0]];
        if(thio>1||thio&&d.length!==1)refuse('暂不支持该磷酰卤的官能团类别名称');
        const gs=halideGroups(halide),eword={F:'fluoride',Cl:'chloride',Br:'bromide',I:'iodide'},zword={F:'氟',Cl:'氯',Br:'溴',I:'碘'};
        const aw=thio?W[0].replace(/ic acid$/,'othioic acid'):W[0];
        const ep=isotopeWord(ix,f===3&&gs.length===1?(thio?'thiophosphoryl':d.length?'phosphoryl':'phosphorous'):(pre.en+aw.replace(/ acid$/,'')));
        const zp=pre.zh===null?null:isotopeWord(ix,(carbon.length===1&&carbon[0].en==='phenyl'?pre.zh.replace(/基$/,''):pre.zh)+(thio?'硫代':'')+W[2].replace(/酸$/,'酰'));
        return finish(stx+ep+' '+gs.map(g=>api.enMult(g.n)+eword[g.el]).join(' '),zp===null?null:stx+zp+gs.map(g=>api.zhMult(g.n)+zword[g.el]).join(''),{P:'P-acid-halide'});
      }
      if(amide.length&&halide.length&&amide.length+halide.length===f){
        const pre=nSitePrefixes(carbon,nsByAmide),gs=halideGroups(halide),eword={F:'fluoride',Cl:'chloride',Br:'bromide',I:'iodide'},zword={F:'氟',Cl:'氯',Br:'溴',I:'碘'};
        const inf=api.enMult(amide.length)+'amido'+(thio?api.enMult(thio)+'thio':'');
        const acid=W[3].replace(/o$/,/^[aeiou]/.test(inf)?'':'o')+inf.replace(/o$/,thio?'o':'')+(d.length?'ic':'ous');
        const zh=pre.zh===null?null:pre.zh+api.zhMult(amide.length)+'氨基替'+(thio?api.zhMult(thio)+'硫代':'')+W[2].replace(/酸$/,'酰')+gs.map(g=>api.zhMult(g.n)+zword[g.el]).join('');
        return finish(stx+isotopeWord(ix,pre.en+acid)+' '+gs.map(g=>api.enMult(g.n)+eword[g.el]).join(' '),zh===null?null:stx+isotopeWord(ix,zh),{P:'P-amide-halide'});
      }
      refuse('暂不支持该磷酰胺的官能团类别名称');
    }
    if(thio&&om.length)refuse('硫代磷含氧酸负离子的原子位次暂不支持');
    if(thio&&esters.length&&oh.length&&thio!==f+d.length)refuse('硫代磷偏酯的酸氢原子位次暂不支持');
    const pre=substituted(carbon),org=organyl(esters,thio>0&&thio!==f+d.length);
    if(carbon.length===1&&carbon[0].acyloxy&&carbon[0].zh&&!/[\d([{]/.test(carbon[0].zh))pre.zh=carbon[0].zh;
    let acid=W[0],anion=W[1],za=W[2];
    if(amide.length||halide.length||thio){
      const inf=(amide.length?api.enMult(amide.length)+'amido':'')+halideGroups(halide).map(g=>api.enMult(g.n)+HALIDE[g.el][0]).join('')+(thio?api.enMult(thio)+'thio':'');
      const enBase=W[3].replace(/[o]$/, /^[aeiou]/.test(inf)?'':'o')+inf,ending=d.length?'ic acid':'ous acid';acid=enBase.replace(/o$/,thio?'o':'')+ending;anion=enBase.replace(/o$/,thio?'o':'')+(d.length?'ate':'ite');
      za=(amide.length?api.zhMult(amide.length)+'氨基替':'')+halideGroups(halide).map(g=>api.zhMult(g.n)+HALIDE[g.el][1]).join('')+(thio?api.zhMult(thio)+'硫代':'')+za;
    }
    // P locants disambiguate P-organyl from N-organyl in amidic parents.
    const decorated=amide.length?nSitePrefixes(carbon,nsByAmide):pre;
    const enStem=decorated.en,zhStem=decorated.zh;
    const useAnion=om.length>0||esters.length>0;
    const acidElements=thio&&!useAnion&&thio!==f+d.length?oh.map(i=>at[i].el).sort():[],acidLoc=acidElements.join(',');
    if(acidLoc){const counts={};const zloc=acidElements.map(e=>e+'′'.repeat((counts[e]=(counts[e]||0)+1)-1)).join(',');acid=acid.replace(/ acid$/,' '+acidLoc+'-acid');za=za.replace(/酸$/,'-'+zloc+'-酸');}
    let en=(org.en?org.en+' ':'')+(useAnion&&oh.length?(oh.length>1?api.enMult(oh.length):'')+'hydrogen ':'')+stx+isotopeWord(ix,enStem+(useAnion?anion:acid));
    const zhPrefix=zhStem===null?null:stx+isotopeWord(ix,zhStem+za+(useAnion&&oh.length?api.zhMult(oh.length)+'氢':''));
    const zhSuffix=esters.length?(org.zh===null?null:org.zh+'酯'):'';
    const zh=zhPrefix===null||zhSuffix===null?null:zhPrefix+zhSuffix;
    return finish(en,zh,{anion:om.length>0,P:'pb-major-acid',zhSalt:om.length>0&&esters.length&&zh!==null?{prefix:zhPrefix,suffix:zhSuffix}:null});
  }

  return null;
}
