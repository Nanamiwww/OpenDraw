import {numberValue,syncNumber} from './numeric-field.js';
import {tr} from './locale-core.js';
import {showSeries} from './quantum-view.js';
import {angstrom,planeSection,lineProfile,espStatistics} from './quantum-spatial.js';
import {parseCentres} from './quantum-analysis.js';

const axis='XYZ';
const unit=k=>k==='psi'?'ψ / bohr⁻³ᐟ²':'Σ|ψ|² / bohr⁻³';
const digits=(n,d=3)=>Number.isFinite(n)?Number(n.toFixed(d)).toString().replace('-','−'):'—';
const select=(h,label,items)=>h('select',{'aria-label':label},items.map(([value,t])=>h('option',{value},t)));
const bar=(h,...items)=>h('div',{class:'q-analysis-tools'},items);
const moLabel=g=>'MO '+g.members.map(i=>i+1).join(', ');
function drawSection(h,s,g,i){
  const {nx,ny,images}=s,image=images[i],group=g.groups[i];
  const canvas=h('canvas',{width:nx,height:ny,role:'img','aria-label':moLabel(group)+' '+axis[s.u]+axis[s.v]});
  // The pointer-to-grid map assumes the content occupies the complete
  // canvas. Constrain width at the same aspect ratio as the height limit.
  canvas.style.maxWidth='min(100%, '+(258*nx/ny)+'px)';
  const ctx=canvas.getContext('2d'),pic=ctx.createImageData(nx,ny),rgba=pic.data;
  const limit=images[0].kind===images[1].kind?Math.max(...images.map(a=>a.limit)):image.limit;
  for(let k=0;k<image.values.length;k++){
    const v=image.values[k],color=v<0?[191,74,26]:[19,96,163],mix=limit?Math.sqrt(Math.abs(v)/limit):0;
    const start=4*((ny-1-Math.floor(k/nx))*nx+k%nx);
    for(let c=0;c<3;c++)rgba[start+c]=255+(color[c]-255)*mix;
    rgba[start+3]=255;
  }
  ctx.putImageData(pic,0,0);
  const bound=limit.toPrecision(3);
  const value=h('output',{},unit(image.kind)+'    '+(image.kind==='psi'?'±':'0 – ')+bound);
  const initial=value.textContent;
  canvas.onpointermove=e=>{
    const box=canvas.getBoundingClientRect();
    const x=Math.floor((e.clientX-box.left)*nx/box.width),y=ny-1-Math.floor((e.clientY-box.top)*ny/box.height);
    if(x<0||x>=nx||y<0||y>=ny)return;
    const position=(n,t)=>digits((g.origin[n]+g.step*t)*angstrom,2);
    value.textContent='('+position(s.u,x)+', '+position(s.v,y)+') Å    '+image.values[y*nx+x].toPrecision(4);
  };
  canvas.onpointerleave=()=>value.textContent=initial;
  return h('figure',{},h('figcaption',{},moLabel(group)),canvas,value);
}
const names=g=>g.groups.map((m,i)=>[i?'B':'A',moLabel(m),unit(m.kind),...m.norms]);
export function spatialSections(data,panels,settings){
  const tabs=[];
  tabs.push([tr('轨道剖面'),(h,r,actions,release)=>{
    const {model,conf}=data,xyz=model.conformers[conf].xyz;
    const dims=select(h,tr('截面'),[[2,'XY'],[1,'XZ'],[0,'YZ']]);
    const slider=h('input',{type:'range',min:0,step:1,'aria-label':tr('截面位置')});
    const spacing=select(h,tr('采样间距'),[[.28,'0.28 bohr'],[.2,'0.20 bohr']]);
    const through=h('output',{}),result=h('div',{class:'q-analysis-status',role:'status'});
    const ids=h('input',{class:'q-pair-ids',type:'text',maxlength:12,'aria-label':tr('原子对'),placeholder:'1, 2'});
    const exports=h('div',{class:'q-analysis-actions'}),images=h('div',{class:'q-images'}),chart=h('div',{class:'q-plot'});
    const options=h('div',{class:'q-slice-controls'},bar(h,dims,slider,through),
      h('label',{},tr('原子对'),ids));
    const note=h('div',{class:'hint'});
    const first=model.bonds?.[0]||[0,1];
    ids.value=settings.invalidLine??(settings.line||[first[0]+1,first[1]+1].join(', '));
    dims.value=String(settings.axis??2);spacing.value=String(settings.step??.28);
    let worker=null,grid=null,slice=null,line=null,pair=null;
    function save(){
      exports.replaceChildren();
      if(!grid||!slice||!line)return;
      exports.append(...actions('profile',()=>{
        const {nx,ny,u,v,k,coordinate}=slice;
        const rows=[['Spin',data.result.channel||'shared'],['Grid',...grid.n],['Origin (bohr)',...grid.origin],
          ['Step (bohr)',grid.step],['Requested (bohr)',grid.requested],['Padding (bohr)',grid.padding],
          ['Degeneracy tolerance (eV)',grid.threshold],['Normalized spatial co-localization',grid.overlap],
          ['Group','MO numbers','Section value','Per-MO integral of psi^2'],...names(grid),
          [],['Line (atom indices)',pair[0]+1,pair[1]+1],['r (Å)','A density / bohr^-3','B density / bohr^-3'],
          ...line.xs.map((x,j)=>[x,line.curves[0].ys[j],line.curves[1].ys[j]]),
          [],['Plane',axis[k],coordinate,'Å'],[axis[u]+' (Å)',axis[v]+' (Å)','A '+unit(slice.images[0].kind),'B '+unit(slice.images[1].kind)]];
        for(let y=0;y<ny;y++)for(let x=0;x<nx;x++)rows.push([(grid.origin[u]+x*grid.step)*angstrom,(grid.origin[v]+y*grid.step)*angstrom,
          ...slice.images.map(f=>f.values[y*nx+x])]);
        return rows;
      },chart.firstElementChild));
    }
    function plane(){
      if(!grid)return;
      settings.axis=Number(dims.value);settings.slice=Number(slider.value);
      slice=planeSection(grid,settings.axis,settings.slice);
      through.textContent=axis[slice.k]+' = '+digits(slice.coordinate,2)+' Å';
      images.replaceChildren(...[0,1].map(i=>drawSection(h,slice,grid,i)));
    }
    function position(restore=false){
      const k=Number(dims.value),max=grid.n[k]-1;
      slider.max=String(max);
      slider.value=String(restore&&settings.slice!=null&&settings.slice<=max?settings.slice:Math.round(max/2));
      plane();
    }
    function profile(){
      chart.replaceChildren();line=null;pair=parseCentres(ids.value,xyz.length);
      ids.setAttribute('aria-invalid',String(pair?.length!==2));
      if(pair?.length!==2){
        settings.invalidLine=ids.value;delete settings.line;
        chart.append(h('div',{class:'warntext',role:'status'},tr('请在轨道剖面中输入两个不同的原子序号。')));
        save();return;
      }
      delete settings.invalidLine;
      settings.line=ids.value;
      if(!grid){save();return;}
      line=lineProfile(grid,xyz[pair[0]],xyz[pair[1]]);
      line.curves.forEach((c,i)=>{c.label=i?'B':'A';});
      chart.append(showSeries(line.xs,line.curves,'r / Å   ('+pair.map(i=>model.atoms[i][0]+(i+1)).join(' → ')+')','Σ|ψ|² / bohr⁻³'));
      save();
    }
    function stop(){worker?.terminate();worker=null;grid=slice=line=null;}
    function problem(key){
      stop();result.textContent=key==='incomplete'?tr('简并组的轨道数据不全。'):key==='same-subspace'?
        tr('两条轨道属于同一简并组。'):tr('网格范围或归一化不足，无法比较。');
    }
    function run(){
      stop();options.hidden=true;chart.replaceChildren();images.replaceChildren();exports.replaceChildren();note.textContent='';
      const channel=data.result,step=Number(spacing.value);
      if(settings.step!==step)delete settings.slice;
      settings.step=step;
      const [left,right]=panels.map(p=>Number(p.menu.value));
      result.textContent=tr('正在采样…');
      try{
        const w=worker=new Worker(new URL('./quantum-spatial-worker.js',import.meta.url),{type:'module'});
        w.onerror=e=>{e.preventDefault();if(w===worker)problem();};
        w.onmessage=e=>{
          if(w!==worker)return;
          if(!e.data.grid){problem(e.data.error);return;}
          w.terminate();worker=null;grid=e.data.grid;
          const label=grid.groups.some(a=>a.members.length>1)?tr('子空间共定位'):tr('空间共定位');
          const range=grid.groups.map((m,i)=>(i?'B  ':'A  ')+moLabel(m)).join('      ');
          result.textContent=label+'    '+grid.overlap.toFixed(2)+'     '+range;
          result.title=String(grid.overlap);
          note.textContent=grid.n.join(' × ')+'    h = '+digits(grid.step)+' bohr    '+tr('简并阈值')+' '+grid.threshold+' eV';
          options.hidden=false;position(true);profile();
        };
        w.postMessage({model,conf,channel,left,right,step});
      }catch{problem();}
    }
    slider.oninput=plane;dims.onchange=()=>position();ids.oninput=profile;spacing.onchange=run;
    settings.refresh=run;
    release(()=>{stop();if(settings.refresh===run)delete settings.refresh;});
    run();
    return [bar(h,h('label',{},tr('采样间距'),spacing),exports),result,options,images,chart,note];
  }]);
  if(data.full.esp)tabs.push([tr('静电势'),(h,r,actions)=>{
    const p=data.full.esp,stats=espStatistics(p),layer=panels[0].layer;
    const lock=h('input',{type:'checkbox',checked:!!layer.lockedLimit});
    const cap=h('input',{type:'number',min:.000001,max:1000,step:'any','aria-label':tr('色标上限')});
    cap.value=String(layer.lockedLimit??Number(stats.limit.toPrecision(5)));syncNumber(cap);cap.disabled=!lock.checked;
    const actionsRow=h('div',{class:'q-analysis-actions'});
    const update=()=>{
      cap.disabled=!lock.checked;
      actionsRow.replaceChildren();
      const val=numberValue(cap);
      const invalid=lock.checked&&!(val>=.000001&&val<=1000);
      cap.setAttribute('aria-invalid',String(invalid));
      if(invalid)return;
      layer.lockedLimit=lock.checked?val:null;
      layer.espLimit=layer.lockedLimit??stats.limit;
      panels[0].viewer.redraw();
      actionsRow.append(...actions('esp',()=>[
        ['ESP','xTB van der Waals surface samples'],['Sample count',p.length],['Symmetric scale (a.u.)',layer.espLimit],['Locked',lock.checked],
        ['Point quantile','V (a.u.)'],...stats.quantiles,[],
        ['Sample','X (bohr)','Y (bohr)','Z (bohr)','V (a.u.)'],...p.map((v,i)=>[i+1,...v])]));
    };
    lock.onchange=cap.oninput=update;update();
    const table=h('table',{class:'mo-table'},h('thead',{},h('tr',{},['%','V (a.u.)','X (bohr)','Y (bohr)','Z (bohr)'].map(s=>h('th',{},s)))),
      h('tbody',{},stats.quantiles.map(([q,v])=>{
        const i=q===0?stats.lo:q===1?stats.hi:null;
        const cols=i==null?['—','—','—']:p[i].slice(0,3).map(x=>digits(x,4));
        return h('tr',{},[String(q*100),digits(v,5),...cols].map(t=>h('td',{},t)));
      })));
    return [bar(h,h('label',{},lock,tr('锁定色标')),h('label',{},'±',cap,'a.u.'),actionsRow),
      h('div',{class:'q-analysis-status'},tr('采样点')+'    '+p.length+'    '+tr('分位数按采样点计算。')),
      h('div',{class:'mo-scroll'},table)];
  }]);
  return tabs;
}
