import { fontStack } from './styles.js';
import { MAX_TEXT_RUNS, normalizeTextRuns, replaceTextRuns, selectedTextRuns, textStyle } from './text-runs.js';

export const captionFonts=['Arial','Times New Roman','Cambria','Calibri','Georgia','Courier New','Microsoft YaHei','SimSun'];
const clipboardType='application/x-opendraw-text-runs';
const clamp=(v,min,max)=>Math.max(min,Math.min(v,max));
function control(tag,label,content='') {
  const node=document.createElement(tag);
  node.setAttribute('aria-label',label); node.title=label;
  if (tag==='button') node.type='button';
  node.textContent=content;
  return node;
}

// Keep native textarea selection, composition, keyboard and clipboard behavior.
// Run offsets address the raw characters; the adjoining preview shows the typography.
export function captionEditor(editor,t,isNew) {
  const shell=document.createElement('div'); shell.className='caption-editor';
  const bar=document.createElement('div'); bar.className='caption-tools'; bar.setAttribute('role','toolbar');
  bar.setAttribute('aria-label','字符格式');
  const ta=control('textarea','编辑文字'); ta.className='inplace-edit text-edit';
  ta.maxLength=100000; ta.value=t.text; ta.spellcheck=false; ta.rows=1;
  const preview=document.createElement('div'); preview.className='caption-preview'; preview.setAttribute('aria-label','格式预览');
  shell.append(ta,bar,preview); editor.host.append(shell);
  let value=ta.value, runs=normalizeTextRuns(value,t.runs), pending={}, before=null;
  const undo=[],redo=[];
  const state=()=>({value,runs,pending,start:ta.selectionStart,end:ta.selectionEnd});
  const remember=(s)=>{ undo.push(s); if (undo.length>80) undo.shift(); redo.length=0; };
  const styleAt=i=>textStyle(runs.find(r=>r.start<=i && i<r.end) || {});
  const caretStyle=()=>styleAt(Math.max(0,ta.selectionStart-(ta.selectionStart===ta.selectionEnd?1:0)));
  const buttonStates=[];
  const font=control('select','选中字符字体');
  font.add(new Option('字体',''));
  for (const f of [...new Set([t.font,...captionFonts].filter(Boolean))]) font.add(new Option(f,f));
  const color=control('input','选中字符颜色'); color.type='color';
  function position() {
    const box=editor.viewRectScreen(), point=editor.toScreen(t), scale=editor.zpx;
    const size=Math.max(11,(t.size||editor.doc.styleOf(t).captionSize)*scale);
    ta.style.fontSize=size+'px'; ta.style.lineHeight=String(t.lineHeight || 1.22);
    const wm=Math.max(40,box.width-8), hm=Math.max(24,box.height-8);
    const measured=measure ? (() => {
      measure.font=(t.italic?'italic ':'')+(t.bold?'bold ':'')+size+'px '+ta.style.fontFamily;
      let max=0;
      for (const line of value.split('\n')) { max=Math.max(max,measure.measureText(line).width); if (max>=wm) break; }
      return max+16;
    })() : 160;
    const width=Math.min(wm,t.maxWidth?Math.max(60,t.maxWidth*scale+12):Math.max(90,measured));
    bar.style.maxWidth=wm+'px';
    ta.style.width=width+'px'; ta.style.height='auto';
    const barH=bar.offsetHeight, maxInputH=Math.max(28,hm-barH-12);
    const height=clamp(ta.scrollHeight+3,Math.min(28,maxInputH),Math.min(maxInputH,Math.max(80,hm*.58)));
    ta.style.height=height+'px';
    const left=clamp(point.x-(t.align==='center'?width/2:t.align==='right'?width:5),4,Math.max(4,box.width-width-4));
    const top=clamp(point.y-2,4,Math.max(4,box.height-height-4));
    shell.style.left=left+'px'; shell.style.top=top+'px'; shell.style.width=width+'px';
    bar.style.left=clamp(left,4,Math.max(4,box.width-bar.offsetWidth-4))-left+'px';
    const above=top>=barH+8 || box.height-top-height<barH+4;
    bar.style.top=(above?Math.max(4-top,-barH-4):height+3)+'px';
    preview.style.left=bar.style.left;
    preview.style.maxWidth=wm+'px';
    let previewTop=above?height+3:height+barH+7;
    let remaining=box.height-top-previewTop-4;
    if (remaining<32 && top>(above?barH:0)+36) {
      remaining=Math.min(110,top-(above?barH+8:4)-4);
      previewTop=-remaining-(above?barH+8:4);
    }
    preview.style.top=previewTop+'px';
    preview.style.maxHeight=Math.max(0,Math.min(110,remaining))+'px';
    preview.classList.toggle('no-space',remaining<22);
  }
  const measure=document.createElement('canvas').getContext('2d');
  function refresh() {
    const active={...caretStyle(),...pending};
    const range=ta.selectionStart===ta.selectionEnd?[active]:selectedTextRuns(value,runs,ta.selectionStart,ta.selectionEnd);
    buttonStates.forEach(([b,k,v])=>b.setAttribute('aria-pressed',String(range.every(r=>(r[k]??t[k])===v))));
    font.value=active.font || ''; color.value=active.color || (/^#[a-f\d]{6}$/i.test(t.color || '')?t.color:'#222222');
    preview.replaceChildren(); preview.hidden=!runs.length;
    if (runs.length) {
      for (const r of selectedTextRuns(value,runs,0,value.length)) {
        const span=document.createElement(r.script==='sub'?'sub':r.script==='super'?'sup':'span');
        span.textContent=value.slice(r.start,r.end);
        if (r.bold!==undefined) span.style.fontWeight=r.bold?'700':'400';
        if (r.italic!==undefined) span.style.fontStyle=r.italic?'italic':'normal';
        if (r.font) span.style.fontFamily=fontStack(r.font);
        if (r.color) span.style.color=r.color;
        preview.append(span);
      }
    }
    position();
  }
  function restore(s) {
    value=s.value; ta.value=value; runs=s.runs; pending=s.pending;
    ta.setSelectionRange(s.start,s.end); refresh();
  }
  function step(from,to) {
    if (!from.length) return;
    to.push(state()); restore(from.pop());
  }
  function replace(s,start,end,inserted,styles) {
    try { runs=replaceTextRuns(value,runs,start,end,inserted,styles); return true; }
    catch (error) {
      if (!(error instanceof RangeError)) throw error;
      before=null; restore(s); editor.app.ui?.toast(error.message,'info'); return false;
    }
  }
  function apply(k,v) {
    const s=state(), {start,end}=s;
    if (start===end) { pending={...pending,[k]:v}; }
    else {
      const styled=selectedTextRuns(value,runs,start,end).map(r=>({...r,start:r.start-start,end:r.end-start,[k]:v}));
      if (!replace(s,start,end,value.slice(start,end),styled)) return;
      pending={};
    }
    remember(s); ta.focus({preventScroll:true}); ta.setSelectionRange(start,end); refresh();
  }
  for (const [label,display,k,v] of [['粗体','B','bold',true],['斜体','I','italic',true],['上标','x²','script','super'],['下标','x₂','script','sub']]) {
    const b=control('button',label,display);
    b.addEventListener('mousedown',e=>e.preventDefault());
    b.addEventListener('click',()=>apply(k,b.getAttribute('aria-pressed')==='true'?(k==='script'?'normal':false):v));
    buttonStates.push([b,k,v]); bar.append(b);
  }
  font.addEventListener('change',()=>apply('font',font.value||undefined));
  color.addEventListener('change',()=>apply('color',color.value));
  const symbols=control('select','插入科研符号'); symbols.add(new Option('符号',''));
  for (const symbol of ['α','β','γ','δ','ε','λ','μ','ν','π','σ','φ','ω','Δ','Φ','Ω','Å','°','±','×','·','→','⇌','∞','≤','≥','≈','−']) symbols.add(new Option(symbol,symbol));
  const paragraphStyle=()=>({font:t.font||editor.doc.styleOf(t).captionFont,bold:!!t.bold,italic:!!t.italic,color:t.color||'#000000'});
  function insert(text,rich,sourceBase) {
    const s=state(), {start,end}=s;
    text=text.slice(0,ta.maxLength-(value.length-end+start));
    let next=rich===undefined?[{start:0,end:text.length,...caretStyle(),...pending}]:normalizeTextRuns(text,rich);
    if (sourceBase) {
      const defaults=paragraphStyle(), base=textStyle(sourceBase);
      for (const k of Object.keys(base)) if (base[k]===defaults[k]) delete base[k];
      if (Object.keys(base).length) next=selectedTextRuns(text,next,0,text.length).map(r=>({...base,...r}));
    }
    if (!replace(s,start,end,text,next)) return;
    ta.setRangeText(text,start,end,'end'); value=ta.value;
    remember(s); before=null; ta.focus({preventScroll:true}); refresh();
  }
  symbols.addEventListener('change',()=>{ if (symbols.value) insert(symbols.value); symbols.value=''; });
  bar.append(font,color,symbols);
  ta.style.fontFamily=fontStack(t.font||editor.doc.styleOf(t).captionFont);
  ta.style.textAlign=t.align; ta.style.fontWeight=t.bold?'700':'400'; ta.style.fontStyle=t.italic?'italic':'normal'; ta.style.color=t.color||'';
  Object.assign(preview.style,{fontFamily:ta.style.fontFamily,fontWeight:ta.style.fontWeight,fontStyle:ta.style.fontStyle,color:ta.style.color});
  ta.addEventListener('beforeinput',e=>{
    if ((e.inputType==='historyUndo' || e.inputType==='historyRedo') && e.cancelable) {
      e.preventDefault(); if (e.inputType==='historyUndo') step(undo,redo); else step(redo,undo); return;
    }
    before={...state(),inputType:e.inputType};
  });
  ta.addEventListener('input',()=>{
    const old=before||state(), next=ta.value;
    // Anchor the replacement at the native pre-edit selection. Identical
    // neighbouring glyphs can have different formats.
    let start=before?before.start:0, suffix=before?value.length-before.end:0;
    if (before && before.start===before.end && next.length<value.length) {
      if (before.inputType?.endsWith('Backward')) start=Math.max(0,start-(value.length-next.length));
      else if (before.inputType?.endsWith('Forward')) suffix=Math.max(0,suffix-(value.length-next.length));
    }
    if (!before || next.slice(0,start)!==value.slice(0,start) || (suffix && !next.endsWith(value.slice(-suffix))) || start+suffix>next.length) {
      start=0; suffix=0;
      while(start<Math.min(value.length,next.length) && value[start]===next[start]) start++;
      while(suffix<Math.min(value.length,next.length)-start && value[value.length-suffix-1]===next[next.length-suffix-1]) suffix++;
    }
    const end=value.length-suffix, addition=next.slice(start,next.length-suffix);
    const i=Math.max(0,start-(start===end?1:0));
    const inherited=styleAt(i);
    if (!replace(old,start,end,addition,[{start:0,end:addition.length,...inherited,...pending}])) return;
    if (next!==value) remember(old);
    value=next; before=null; refresh();
  });
  const selectedClipboard=e=>{
    const {start,end}=state();
    if (!e.clipboardData || start===end) return;
    const text=value.slice(start,end);
    const base=paragraphStyle();
    const sel=runs.filter(r=>r.start<end && r.end>start).map(r=>({...r,start:Math.max(start,r.start)-start,end:Math.min(end,r.end)-start}));
    e.clipboardData.setData('text/plain',text);
    try { e.clipboardData.setData(clipboardType,JSON.stringify({text,base,runs:sel})); }
    catch { /* The platform still receives the plain text. */ }
    e.preventDefault();
    if(e.type==='cut') insert('');
  };
  ta.addEventListener('copy',selectedClipboard); ta.addEventListener('cut',selectedClipboard);
  ta.addEventListener('paste',e=>{
    const data=e.clipboardData?.getData(clipboardType);
    if (!data || data.length>2000000) return;
    try {
      const rich=JSON.parse(data);
      if (typeof rich.text!=='string' || rich.text!==e.clipboardData.getData('text/plain').replace(/\r\n/g,'\n') || !Array.isArray(rich.runs) || rich.runs.length>MAX_TEXT_RUNS) return;
      e.preventDefault(); insert(rich.text,rich.runs,rich.base);
    } catch { /* ordinary text paste remains available */ }
  });
  ta.addEventListener('pointerdown',()=>{pending={};});
  ta.addEventListener('select',()=>{ if (editor.editing?.input===ta) refresh(); });
  shell.addEventListener('focusout',()=>setTimeout(()=>{
    if (editor.editing?.input===ta && !shell.contains(document.activeElement)) editor.finishEditing(true);
  },0));
  shell.addEventListener('keydown',e=>{
    const ctrl=e.ctrlKey||e.metaKey, k=e.key.toLowerCase();
    if (ctrl && !e.altKey && ['s','tab','w'].includes(k)) {
      if (e.isComposing) { e.preventDefault(); e.stopPropagation(); }
      else if (k==='s' && document.activeElement!==ta) ta.focus({preventScroll:true});
      return;
    }
    e.stopPropagation();
    if (e.isComposing) return;
    if (k==='escape') { e.preventDefault(); editor.finishEditing(false); }
    else if (k==='enter'&&ctrl) { e.preventDefault(); editor.finishEditing(true); }
    else if (ctrl && (k==='z'||k==='y')) { e.preventDefault(); if (k==='y'||e.shiftKey) step(redo,undo); else step(undo,redo); }
    else if (ctrl && (k==='b'||k==='i')) { e.preventDefault(); buttonStates[k==='b'?0:1][0].click(); }
    else if (['arrowleft','arrowright','arrowup','arrowdown','home','end'].includes(k)) pending={};
  });
  return {type:'text',id:t.id,input:ta,isNew,shell,position,formattedRuns:()=>runs,
    show(){ ta.focus({preventScroll:true});ta.select();refresh(); }};
}
