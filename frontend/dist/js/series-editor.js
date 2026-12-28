import {fragments} from './substituents.js';
import {codePattern} from './notebook-data.js';
import {Doc} from './model.js';
import {deskTable} from './series-pages.js';
import {displayFormula} from './stoichiometry.js';
import {decimals} from './display-precision.js';
import {moleculeView} from './research-ui.js';
import {tr} from './i18n.js';

export function newCode(prefix,doc,values){
  const used=new Set([...doc.notebook.map(n=>n.code),...values.map(v=>v[0])]);
  let i=1;
  while(used.has(prefix+String(i).padStart(2,'0')))i++;
  return prefix+String(i).padStart(2,'0');
}
export function newDesign(seed,doc){
  const rows=[];
  const combos=seed.columns.length===2?[['Me','Me'],['Me','Et'],['Et','Et']]:[['H'],['OMe'],['CN']];
  for(const c of combos)rows.push([newCode('S-',doc,rows),...seed.columns.map((_,i)=>c[i]||'H')]);
  return {rows,changed:false};
}

export function designPanel(h,doc,seed,draft,request,apply,announce){
  const cell=(value,label)=>h('input',{type:'text',spellcheck:'false',autocomplete:'off',value,
    'aria-label':label,maxlength:label==='ID'?32:97,...(label==='ID'?{}:{list:'desk-choices'})});
  const values=h('div',{class:'desk-scroll desk-cells'});
  const preview=h('div',{class:'desk-preview'});
  const insert=h('button',{type:'button',class:'btn primary',disabled:true},tr('插入'));
  const append=h('button',{type:'button',class:'btn small'},tr('添加一行'));
  let products=null,job=0;
  const body=h('div',{class:'desk-design'},h('div',{class:'desk-inputs'},
    h('div',{class:'desk-origin'},moleculeView(doc,seed.atoms).board),
    values,h('div',{class:'desk-tools'},append,insert),
    h('datalist',{id:'desk-choices'},Object.keys(fragments).map(value=>h('option',{value})))),preview);
  const duplicate=()=>tr('化合物编号无效或重复。');
  function refresh(delay=0){
    const current=++job;
    products=null;insert.disabled=true;announce('');
    preview.replaceChildren();
    try{
      const codes=new Set(doc.notebook.map(n=>n.code));
      const lines=[];
      for(const r of draft.rows){
        const [code,...groups]=r.map(v=>v.trim());
        if(!codePattern.test(code)||codes.has(code))throw Error(duplicate());
        codes.add(code);
        if(groups.some(v=>!v||/\s/.test(v)))throw Error(tr('请填写取代基。'));
        lines.push([code,...groups].join('\t'));
      }
      preview.append(h('span',{class:'hint'},tr('计算中…')));
      request({file:doc.extract({atoms:seed.atoms,texts:[],arrows:[],graphics:[]}),table:lines.join('\n')},res=>{
        if(current!==job)return;
        preview.replaceChildren();
        if(res.error){announce(tr(res.error));return;}
        try{
          const items=res.draft.map(p=>{
            const d=Doc.fromJSON(p.file);
            return {...p,doc:d,atoms:[...d.atoms.keys()]};
          });
          for(const p of items){
            const labels=[p.code,displayFormula(p.formula),Number.isFinite(p.exact)?decimals(p.exact,4)+' Da':''];
            const warn=p.duplicate?tr('与 {0} 重复',p.duplicate):p.crowded?tr('请核对支链间距和标签位置。'):'';
            preview.append(h('article',{'data-code':p.code},moleculeView(p.doc,p.atoms).board,
              h('div',{},h('div',{class:'desk-summary'},labels.map((v,i)=>h(i?'span':'strong',{},v))),
                h('p',{},p.names.zh||'—'),h('p',{lang:'en'},p.names.en||'—'),warn?h('span',{class:'warntext'},warn):null)));
          }
          products=items;insert.disabled=false;
        }catch(e){announce(e.message);}
      },delay);
    }catch(e){announce(e.message);}
  }
  function paint(focus=false){
    const labels=['ID',...seed.columns];
    const lines=draft.rows.map((v,i)=>{
      const cells=v.map((s,j)=>{
        const item=cell(s,labels[j]);
        item.oninput=()=>{v[j]=item.value;draft.changed=true;refresh(280);};
        item.onpaste=e=>{
          const text=e.clipboardData?.getData('text/plain')?.trim();
          if(!text||!/[ \t\r\n]/.test(text))return;
          e.preventDefault();
          const input=text.split(/\r?\n/).filter(v=>v.trim()).map(l=>l.trim().split(/\s+/));
          if(input[0]?.join()===labels.join())input.shift();
          if(!input.length||input.length>64||input.some(r=>r.length!==labels.length||
            r.some((s,j)=>s.length>(j?97:32)))){
            announce(tr('请输入 1–64 行，每行依次填写编号和各取代基。'));return;
          }
          draft.rows=input;draft.changed=true;paint();refresh(100);
        };
        return item;
      });
      return [...cells,h('button',{type:'button',class:'desk-remove',title:tr('删除'),disabled:draft.rows.length===1,
        onclick:()=>{draft.rows.splice(i,1);draft.changed=true;paint();refresh();}},'×')];
    });
    values.replaceChildren(deskTable(h,[...labels,''],lines));
    append.disabled=draft.rows.length>=64;
    if(focus)values.querySelector('tbody tr:last-child input')?.select();
  }
  append.onclick=()=>{
    const v=draft.rows.at(-1);
    draft.rows.push([newCode(v[0].replace(/\d+$/,'').slice(0,20),doc,draft.rows),...v.slice(1)]);
    draft.changed=true;paint(true);refresh();
  };
  insert.onclick=()=>{if(products)apply(products);};
  paint();refresh();
  return body;
}
