import {displayFormula} from './stoichiometry.js';
import {wedgeNote} from './stereo-export.js';
import {tr, gap} from './i18n.js';
import {workshop,workOffThread,moleculeView,graphic,svg,ink,muted} from './research-ui.js';
import {researchGraph} from './research-graph.js';
import {mappedSmiles} from './mapped-smiles.js';
import {parseMolfile,writeMolfile} from './molfile.js';
import {rdkit} from './rdkit.js';
import {cluster} from './series-core.js';
import {signedChange,similarity} from './display-precision.js';
import {allAbbreviations,labelRuns} from './abbrev.js';

function fingerprint(graph){
  let mol;
  try{
    mol=rdkit().get_mol(graph.block);
    if(!mol?.is_valid())return null;
    const fp=mol.get_morgan_fp_as_uint8array(JSON.stringify({radius:2,nBits:2048,useChirality:false}));
    return fp?.length===256?fp.slice():null;
  }catch{return null;}
  finally{mol?.delete();}
}

// Use the same membership for the highlighted atoms, selection and SMILES.
function withHydrogens(graph,owners) {
  const keep=new Set(owners);
  for (const i of owners) for (const b of graph.nodes[i].all)
    if (graph.nodes[b.to].z===1) keep.add(b.to);
  return keep;
}

// Keep the fragment's drawn coordinates and stereobonds. Every bond severed
// at a core position ends on a numbered dummy. Explicit H stays with owner.
function fragment(graph,mol,group,core,numbers){
  const keep=withHydrogens(graph,group.nodes);
  const atoms=[],bonds=[],index=new Map(),maps=new Map();
  for(const i of keep){index.set(i,atoms.length);atoms.push(mol.atoms[i]);}
  for(const b of mol.bonds){
    const a=keep.has(b.a),z=keep.has(b.b);
    if(!a&&!z)continue;
    if(a&&z){bonds.push({...b,a:index.get(b.a),b:index.get(b.b)});continue;}
    const outside=a?b.b:b.a,position=numbers.get(core.indexOf(outside));
    if(position==null)return null;
    const {x,y}=mol.atoms[outside],dummy=atoms.length;
    maps.set(dummy,position);atoms.push({el:'*',x,y,dummy:true});
    bonds.push({...b,a:a?index.get(b.a):dummy,b:z?index.get(b.b):dummy,stereo:a?b.stereo:''});
  }
  if(maps.size!==group.links.length||!maps.size)return null;
  return mappedSmiles(writeMolfile({atoms,bonds},{version:'V2000',bondLength:1.5}),maps);
}

export function seriesRow(graph,row,anchors) {
  if(graph.unreadableWedge)throw Error(wedgeNote());
  const numbers=new Map(anchors.map((a,i)=>[a,i+1]));
  const core=row.core,set=withHydrogens(graph,core),atoms=Array.from(set,i=>graph.nodes[i].id);
  const marks=new Map(anchors.map((a,i)=>[atoms[a],'R'+(i+1)]));
  const bonds=graph.edges.filter(b=>set.has(b.u)&&set.has(b.v)).map(b=>b.id);
  const mol=parseMolfile(graph.block);
  const groups=row.groups.map(g=>{
    const smiles=fragment(graph,mol,g,core,numbers);
    if(!smiles)throw Error('Cannot encode fragment');
    return {...g,smiles};
  });
  const cells=anchors.map(a=>{
    const parts=groups.filter(g=>g.links.some(l=>l.anchor===a));
    const text=parts.length?parts.map(g=>g.smiles).sort().join('.'):graph.nodes[core[a]].h?'H':'—';
    const indices=[...withHydrogens(graph,parts.flatMap(g=>g.nodes))],keep=new Set([...indices,core[a]]);
    const sites=new Map(parts.flatMap(g=>g.links).map(l=>[graph.nodes[core[l.anchor]].id,'R'+numbers.get(l.anchor)]));
    return {text,sites,atoms:indices.map(i=>graph.nodes[i].id),bonds:graph.edges.filter(b=>keep.has(b.u)&&keep.has(b.v)).map(b=>b.id)};
  });
  const smiles=mappedSmiles(graph.block,new Map(anchors.map((a,i)=>[core[a],i+1])));
  if(!smiles)throw Error('Cannot encode scaffold positions');
  return {cells,atoms,bonds,marks,smiles};
}

// Match canonical SMILES with a single attachment point. Other groups get a drawing.
let known=null;
function groupLabel(text) {
  if (!text.includes('[*:')) return text; // H 和 —
  if ((text.match(/\[\*:\d+\]/g)||[]).length!==1) return null;
  if (!known) {
    known=new Map([['O[*:1]','OH'],['N[*:1]','NH2'],['S[*:1]','SH'],
      ...['F','Cl','Br','I'].map(x=>[x+'[*:1]',x])]);
    // Prefer substituent formulas over protecting-group names on a carbon skeleton.
    const preferred=new Set(['CO2H','CO2Me','CO2Et','CO2tBu','CO2Bn','CH2OMe']);
    const groups=allAbbreviations().sort((a,b)=>Number(preferred.has(b.key))-Number(preferred.has(a.key)));
    for (const {key,smiles} of groups) {
      let mol;
      try {
        mol=rdkit().get_mol('[*:1]'+smiles);
        const code=mol?.get_smiles();
        if (code && !known.has(code)) known.set(code,key);
      } catch { /* 不能单独成基团 */ } finally { mol?.delete(); }
    }
  }
  return known.get(text.replace(/\[\*:\d+\]/,'[*:1]'))||null;
}

const label=(x,y,text,size=14,color=ink,anchor='middle')=>svg('text',{x,y,'font-size':size,fill:color,'text-anchor':anchor},text);
function matrixSVG(rows,matrix,clusters,choose,locate){
  const order=clusters.flat(),n=order.length,unit=n<=10?58:n<=18?45:32,edge=44,size=unit*n+edge+4;
  const panel=svg('svg',{xmlns:'http://www.w3.org/2000/svg',viewBox:'0 0 '+size+' '+size,class:'sar-matrix',
    role:'grid','aria-label':tr('相似度与聚类'),'aria-rowcount':n,'aria-colcount':n});
  const pos=i=>edge+i*unit;
  const grid=[];
  let active=null,hovered=null;
  // Pointer movement previews a pair. Only a click or keyboard navigation
  // changes the pair retained across threshold changes.
  const restore=()=>{
    if(!hovered)return;
    hovered=null;
    if(active)choose(...active.dataset.pair.split('-').map(Number));
  };
  panel.addEventListener('pointermove',e=>{
    if(e.pointerType==='touch'||e.buttons)return;
    const cell=e.target.closest('[data-pair]');
    if(!cell||cell===active)return restore();
    if(cell===hovered)return;
    hovered=cell;
    choose(...cell.dataset.pair.split('-').map(Number),true);
  });
  panel.addEventListener('pointerleave',restore);
  panel.addEventListener('pointercancel',restore);
  function pick(i,j,focus=false){
    const el=grid[i][j];
    if(active!==el||hovered){
      hovered=null;
      active?.setAttribute('tabindex','-1');
      active?.setAttribute('aria-selected','false');
      active=el;active.setAttribute('tabindex','0');active.setAttribute('aria-selected','true');
      choose(order[i],order[j]);
    }
    if(focus){el.focus({preventScroll:true});el.scrollIntoView({block:'nearest',inline:'nearest'});}
  }
  const key=(e,i,j)=>{
    if(e.altKey||e.metaKey||e.isComposing)return;
    if(e.key==='Enter'){e.preventDefault();e.stopPropagation();pick(i,j);locate();return;}
    const to={ArrowUp:[i-1,j],ArrowDown:[i+1,j],ArrowLeft:[i,j-1],ArrowRight:[i,j+1],
      Home:[e.ctrlKey?0:i,0],End:[e.ctrlKey?n-1:i,n-1]};
    if(!Object.hasOwn(to,e.key))return;
    e.preventDefault();e.stopPropagation();
    const [y,x]=to[e.key].map(v=>Math.max(0,Math.min(n-1,v)));
    pick(y,x,true);
  };
  for(const [i,v] of order.entries()){
    panel.append(label(pos(i)+unit/2,29,String(rows[v].index)),label(22,pos(i)+unit/2+5,String(rows[v].index)));
    const line=svg('g',{role:'row','aria-rowindex':i+1});
    grid.push([]);panel.append(line);
    for(const [j,w] of order.entries()){
      const sim=matrix[v][w],t=sim**.8;
      const fill='rgb('+[0,1,2].map(k=>Math.round([242,246,249][k]*(1-t)+[43,74,106][k]*t)).join(',')+')';
      const group=svg('g',{'data-pair':v+'-'+w,role:'gridcell',tabindex:-1,'aria-colindex':j+1,
        'aria-selected':'false','aria-label':rows[v].index+' × '+rows[w].index+' · Tanimoto '+similarity(sim,4),
        onclick:()=>pick(i,j,true),onfocus:()=>pick(i,j),onkeydown:e=>key(e,i,j)},
        svg('rect',{x:pos(j)+1,y:pos(i)+1,width:unit-2,height:unit-2,rx:3,fill}),
        label(pos(j)+unit/2,pos(i)+unit/2+4,similarity(sim,2),n<=18?13:11,t>.66?'#fff':'#142233'),
        svg('title',{},[rows[v].index,rows[w].index].join(' × ')+' · '+similarity(sim,4)));
      line.append(group);grid[i].push(group);
    }
  }
  let start=0;
  for(const c of clusters){
    const lo=pos(start),len=c.length*unit;
    panel.append(svg('rect',{x:lo,y:lo,width:len,height:len,rx:4,fill:'none',stroke:'#628bb1','stroke-width':1.6,'pointer-events':'none'}));
    start+=c.length;
  }
  return {panel,pick:(a,b)=>pick(order.indexOf(a),order.indexOf(b))};
}

export function showSeries(ui,h,initial='core') {
  return workshop(ui,h,tr('骨架与聚类分析'),'series',ctx=>series(ctx,initial),{whole:true,limit:500});
}

function series({ed,h,doc,btn,select,rows,main,top,tail,message,enable,current,locate},initial){
  const selected=new Set(ed.selectedAtomIds()),subset=rows.filter(r=>r.atoms.some(i=>selected.has(i)));
  const manual=subset.length===1&&subset[0].atoms.some(i=>!selected.has(i))?subset[0]:null;
  let stop,source=[],table=[],vector=null,summary='',title='',highlight=null,graphs=[],picked=0,lastPair=null;
  const modes=[['core',tr('公共骨架与 R 基')],['matrix',tr('相似度与聚类')]];
  const mode=select(modes,tr('分析方式'),initial==='matrix'?1:0);
  const scopes=[['all',tr('整个画布')]];
  if(subset.length>1)scopes.unshift(['selected',tr('选中的结构')]);
  if(manual)scopes.unshift(['manual',tr('选区作为骨架')]);
  const scope=select(scopes,tr('范围'));
  const threshold=select([.3,.4,.5,.6,.7,.8,.9,1].map(n=>[n,n.toFixed(2)]),tr('聚类阈值'),3);
  const thresholdLabel=h('label',{},tr('聚类阈值'),threshold);
  // The preview also shows the attachment bond. Selecting that bond would
  // pull a scaffold atom into the editing selection. Keep internal bonds only.
  const location=btn(tr('定位结构'),()=>{if(highlight)locate(highlight.atoms);});
  const deck=h('div',{class:'sar-deck'}),data=h('div',{class:'rx-data'});
  const extra=h('div',{class:'rx-aside'}),preview=h('div',{class:'rx-structure'}),name=h('div',{class:'rx-caption'}),
    signal=h('div',{class:'rx-signal'}),other=h('div',{class:'rx-structure'});
  extra.append(preview,name,signal,other);
  top.append(mode,scope,thresholdLabel,location);main.append(extra,deck);deck.append(data);
  function fail(reason) {
    enable(false);location.disabled=true;message('');
    data.replaceChildren(h('div',{class:'rx-empty'},reason));
  }
  function run(){
    stop?.();const matrix=mode.value==='matrix';
    thresholdLabel.hidden=!matrix;
    if(manual){
      scope.options[0].disabled=matrix;
      if(matrix&&scope.value==='manual')scope.value='all';
    }
    data.replaceChildren();preview.replaceChildren();other.replaceChildren();signal.replaceChildren();name.textContent='';
    extra.hidden=true;other.hidden=!matrix;main.classList.add('sar-empty');
    enable(false);location.disabled=true;highlight=null;vector=null;table=[];
    const entries=scope.value==='selected'?subset:rows;
    if(entries.length>64)return fail(tr('请选中 2 至 64 个分子'));
    source=[];graphs=[];
    for(const r of entries) {
      if(!r.mass||r.multi||r.abbreviated)continue;
      const g=researchGraph(doc,r.atoms);
      if(g?.unreadableWedge)return fail(wedgeNote());
      if(!g||g.nodes.some(n=>n.rad||n.z!==1&&n.id==null))continue;
      g.fp=fingerprint(g);
      if(!g.fp)continue;
      graphs.push(g);source.push(r);
    }
    if(source.length<2)return fail(tr('至少需要两个完整的单分子结构'));
    if(source.length!==entries.length)return fail(tr('请只选择完整分子，并展开缩写基团'));
    const seed=scope.value==='manual'?graphs.findIndex((g,i)=>source[i]===manual):-1;
    const pattern=seed<0?null:{index:seed,atoms:graphs[seed].nodes.filter(n=>n.z!==1&&selected.has(n.id)).map(n=>n.index)};
    title=modes[matrix?1:0][1];
    if(matrix)return drawMatrix();
    message(tr('正在计算…'));
    stop=workOffThread('series',[graphs.map(g=>({nodes:g.nodes})),pattern],result=>{
      if(!current())return;
      if(!result.rows)return fail(({timeout:tr('搜索达到上限，请在画布上选定骨架'),
        manual:tr('请选中至少两个相连的重原子，并保留完整环系'),
        structure:tr('每个分子最多支持 100 个相连的重原子'),
        noCore:tr('未找到符合条件的公共骨架')})[result.reason]||tr('无法完成骨架分析'));
      try{drawCore(result);}catch{fail(tr('无法保留取代基连接信息，请调整骨架'));}
    });
  }
  function ready(stats){
    extra.hidden=false;main.classList.remove('sar-empty');location.disabled=false;
    message(stats);enable(true,true);
  }
  function drawMatrix(){
    const cut=Number(threshold.value);
    const {clusters,matrix}=cluster(graphs.map(g=>g.fp),cut);
    const groups=new Map(clusters.flatMap((c,k)=>c.map(v=>[v,k])));
    const choose=(i,j,previewOnly=false)=>{
      const a=source[i],b=source[j];
      const show=(node,r)=>{
        node.replaceChildren(moleculeView(doc,r.atoms).board);node.title=tr('定位结构 {0}',r.index);
        node.onclick=()=>locate(r.atoms);
      };
      show(preview,a);show(other,b);
      if(!previewOnly)lastPair=[a,b];
      name.textContent=a.index+' × '+b.index;
      const score=similarity(matrix[i][j]);
      signal.replaceChildren(h('strong',{},'T '+(/^[<>]/.test(score)?score[0]+' '+score.slice(1):'= '+score)),
        h('span',{title:signedChange(b.mass-a.mass,3)+' g/mol'},'ΔM '+signedChange(b.mass-a.mass,2)+' g/mol'));
      highlight={atoms:[...new Set([...a.atoms,...b.atoms])]};
      location.textContent=i===j?tr('定位结构'):tr('定位结构对');
    };
    const stats=[tr('{0} 个簇',clusters.length),'T ≥ '+cut.toFixed(2),'Morgan 2'];
    summary=stats.join(gap());
    const grid=matrixSVG(source,matrix,clusters,choose,()=>location.click());
    vector=grid.panel;
    data.className='rx-data sar-grid';data.replaceChildren(vector);
    vector.style.minHeight=Math.max(330,36*source.length+45)+'px';
    const ids=source.map(r=>r.index);
    const order=clusters.flat();
    table=[[title],['Morgan',2,2048],['Tanimoto',cut],[],[tr('结构'),tr('簇'),tr('中心结构'),...order.map(i=>ids[i])],
      ...order.map(i=>[ids[i],groups.get(i)+1,ids[clusters[groups.get(i)][0]],...order.map(j=>matrix[i][j].toFixed(6))])];
    const i=clusters[0][0],j=clusters[0][1]??clusters[1][0];
    const previous=lastPair?.map(r=>source.indexOf(r));
    if(previous?.every(v=>v>=0))grid.pick(...previous);else grid.pick(i,j);
    ready(stats);
  }
  function drawCore(result){
    preview.onclick=null;preview.title='';
    data.className='rx-data sar-table';
    const series=source.map((r,i)=>seriesRow(graphs[i],result.rows[i],result.anchors));
    const headers=[tr('结构'),tr('分子式'),'M (g/mol)','ΔM (g/mol)',...result.anchors.map((a,i)=>'R'+(i+1))];
    const text=series.map((s,i)=>[source[i].index,source[i].formula,source[i].mass.toFixed(3),
      (source[i].mass-source[result.seed].mass).toFixed(3),...s.cells.map(c=>c.text)]);
    const stats=[tr('骨架含 {0} 个重原子 · {1} 个取代位点',result.size,result.anchors.length),tr('ΔM 以 #{0} 为基准',source[result.seed].index)];
    if(result.bounded)stats.push(tr('限次搜索'));
    summary=stats.join(gap());
    const views=series.map((s,i)=>moleculeView(doc,source[i].atoms,{highlight:s.atoms,bondIds:s.bonds,marks:s.marks}));
    const columns=Math.min(3,series.length),w=columns*350,height=Math.ceil(series.length/columns)*245;
    vector=svg('svg',{xmlns:'http://www.w3.org/2000/svg',viewBox:'0 0 '+w+' '+height});
    views.forEach(({board},i)=>{
      const x=i%columns*350,y=Math.floor(i/columns)*245,mol=board.cloneNode(true);
      for(const [k,v] of Object.entries({x,y,width:350,height:205}))mol.setAttribute(k,v);
      vector.append(mol,label(x+175,y+227,source[i].index+gap()+displayFormula(source[i].formula),14,muted));
    });
    table=[[title],[summary],[],[...headers,tr('标记骨架位点的 SMILES')],...text.map((v,i)=>[...v,series[i].smiles])];
    const site=cell=>{
      const name=groupLabel(cell.text);
      if (name==null) {
        const {board}=moleculeView(doc,[...cell.atoms,...cell.sites.keys()],{marks:cell.sites});
        board.setAttribute('class','sar-thumb');
        return board;
      }
      return h('span',{},labelRuns(name).map(r=>r.sub?h('sub',{},r.s):
        r.sup?h('sup',{},r.s):r.italic?h('i',{},r.s):r.s));
    };
    const body=h('tbody'),elements=[];
    function pick(i,col=-1){
      picked=i;const s=series[i],r=source[i],cell=s.cells[col],view=views[i];
      highlight=cell?.atoms.length?cell:r;
      view.halo(cell?.atoms.length?cell.atoms:s.atoms,cell?.atoms.length?cell.bonds:s.bonds);
      preview.replaceChildren(view.board);
      signal.replaceChildren(h('strong',{title:text[i][2]},r.mass.toFixed(2)+' g/mol'),h('span',{title:text[i][3]},'ΔM '+signedChange(r.mass-source[result.seed].mass,2)));
      name.textContent=r.index+gap()+displayFormula(r.formula)+(cell?gap()+'R'+(col+1):'');
      location.textContent=cell?.atoms.length?tr('定位取代基'):tr('定位结构');
      elements.forEach((el,j)=>{el.classList.toggle('picked',i===j);el.tabIndex=i===j?0:-1;});
    }
    text.forEach((values,i)=>{
      const thumb=views[i].board.cloneNode(true);thumb.setAttribute('class','sar-thumb');
      const el=h('tr',{tabindex:-1,onfocus:()=>pick(i),ondblclick:()=>locate(source[i].atoms),
        onkeydown:e=>{
          if(e.altKey||e.ctrlKey||e.metaKey||e.isComposing)return;
          const to={ArrowUp:i-1,ArrowDown:i+1,Home:0,End:elements.length-1};
          if(e.key==='Enter'){locate(source[i].atoms);return;}
          if(!Object.hasOwn(to,e.key))return;
          e.preventDefault();e.stopPropagation();
          elements[Math.max(0,Math.min(elements.length-1,to[e.key]))].focus();
        }},
        values.map((v,j)=>h('td',{title:String(v),onpointerenter:()=>pick(i,j-4),onclick:()=>pick(i,j-4)},j===0?h('span',{class:'sar-id'},v,thumb):j===1?displayFormula(v):j>3?site(series[i].cells[j-4]):j===2?source[i].mass.toFixed(2):signedChange(source[i].mass-source[result.seed].mass,2))));
      elements.push(el);body.append(el);
    });
    data.replaceChildren(h('table',{},h('thead',{},h('tr',{},headers.map(v=>h('th',{},v)))),body));
    pick(Math.min(series.length-1,picked));ready(stats);
  }
  mode.onchange=scope.onchange=threshold.onchange=()=>{location.textContent=tr('定位结构');run();};
  run();
  return {stop:()=>stop?.(),table:()=>table,vector:()=>{
    const v=vector.cloneNode(true);v.removeAttribute('style');
    for(const el of [v,...v.querySelectorAll('[role]')])for(const name of el.getAttributeNames()){
      if(name==='role'||name==='tabindex'||name==='data-pair'||name.startsWith('aria-'))el.removeAttribute(name);
    }
    return graphic(v,title,summary);
  }};
}
