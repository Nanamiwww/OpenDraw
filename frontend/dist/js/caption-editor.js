import { tr, shortcut } from './i18n.js';
import { icon } from './icons.js';
import { fontStack } from './styles.js';
import { captionPreview, captionSelectionScripts } from './caption-layout.js';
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
  bar.setAttribute('aria-label',tr('字符格式'));
  const ta=control('textarea',tr('编辑文字')); ta.className='inplace-edit text-edit';
  ta.maxLength=100000; ta.value=t.text; ta.spellcheck=false; ta.rows=1;
  const preview=document.createElement('div'); preview.className='caption-preview'; preview.hidden=true;
  preview.setAttribute('role','group'); preview.setAttribute('aria-label',tr('格式预览'));
  shell.append(ta,bar,preview); editor.host.append(shell);
  let value=ta.value, runs=normalizeTextRuns(value,t.runs), pending={}, before=null;
  const undo=[],redo=[];
  const state=()=>({value,runs,pending,start:ta.selectionStart,end:ta.selectionEnd});
  const remember=(s)=>{ undo.push(s); if (undo.length>80) undo.shift(); redo.length=0; };
  const styleAt=i=>textStyle(runs.find(r=>r.start<=i && i<r.end) || {});
  const caretStyle=()=>styleAt(Math.max(0,ta.selectionStart-(ta.selectionStart===ta.selectionEnd?1:0)));
  const buttonStates=[];
  const font=control('select',tr('选中字符字体'));
  font.add(new Option(tr('字体'),''));
  for (const f of [...new Set([t.font,...captionFonts].filter(Boolean))]) font.add(new Option(f,f));
  const color=control('input',tr('选中字符颜色')); color.type='color';
  let previousView, lastPreview;
  function position() {
    const view=editor.viewRectScreen(), point=editor.toScreen(t), scale=editor.zpx;
    if (!view.width || !view.height) return;
    const inset=editor.host.classList.contains('with-rulers') && view.height>=190 ? 19 : 0;
    const box={width:view.width-inset,height:view.height-inset};
    point.x-=inset; point.y-=inset;
    const wm=Math.max(40,box.width-8), hm=Math.max(24,box.height-8);
    const resized=previousView && (previousView.wm!==wm || previousView.hm!==hm || previousView.scale!==scale);
    const scroll=resized && {top:ta.scrollTop, range:ta.scrollHeight-ta.clientHeight};
    previousView={wm,hm,scale};

    bar.style.maxWidth=wm+'px';
    bar.style.maxHeight=Math.max(38,hm-36)+'px';
    const barH=bar.offsetHeight;
    // Reserve the toolbar, both gaps and at least one line of rich preview.
    const previewH=preview.hidden ? 0 : clamp(hm-barH-28-8,0,32);
    const maxInputH=clamp(hm-barH-8-previewH,28,Math.max(80,hm*.58));
    // Keep ordinary zoom and spacing. Bound only the editing surface so
    // two lines remain readable at extreme zoom, even for poster text.
    const lineRoom=Math.max(11,(maxInputH-6)/2);
    const leading=clamp(t.lineHeight||1.22,1.1,Math.max(1.1,lineRoom/11));
    const points=t.size||editor.doc.styleOf(t).captionSize;
    const size=clamp(points*scale,11,Math.max(11,Math.min(50,(wm-12)/11,lineRoom/leading)));
    ta.style.fontSize=size+'px'; ta.style.lineHeight=String(leading);
    const measured=measure && !t.maxWidth ? (() => {
      measure.font=(t.italic?'italic ':'')+(t.bold?'bold ':'')+size+'px '+ta.style.fontFamily;
      let max=0;
      for (const line of value.split('\n')) { max=Math.max(max,measure.measureText(line).width); if (max>=wm) break; }
      return max+16;
    })() : 160;
    const width=Math.min(wm,t.maxWidth?Math.max(60,t.maxWidth*size/points+12):Math.max(90,measured));
    shell.style.width=width+'px';
    ta.style.width=width+'px'; ta.style.height='auto';
    const height=clamp(ta.scrollHeight+3,28,maxInputH);
    ta.style.height=height+'px';
    // Scroll offsets are pixels from the old view. Preserve the reader's
    // relative place on reflow without resetting native selection or IME.
    if (scroll) {
      const range=ta.scrollHeight-ta.clientHeight;
      const atEnd=ta.selectionStart===value.length && scroll.range-scroll.top<24;
      const ratio=atEnd ? 1 : scroll.range>0 ? scroll.top/scroll.range :
        ta.selectionStart===ta.selectionEnd && value.length ? ta.selectionEnd/value.length : 0;
      ta.scrollTop=range*ratio;
    }
    const left=clamp(point.x-(t.align==='center'?width/2:t.align==='right'?width:5),4,Math.max(4,box.width-width-4));
    // A wrapped toolbar may not fit on either side of the original caret.
    // Keep the nearer valid position, reserving the full toolbar and its gap.
    const lastTop=Math.max(4,box.height-height-4);
    const side=t.arrowAnchor?.side;
    // Grow a multi-line condition away from its shaft. Dock both the
    // toolbar and the optional rich-text preview on that same side.
    const arrow=editor.doc.arrows.get(t.arrowAnchor?.id);
    const midY=arrow && editor.toScreen({x:(arrow.x1+arrow.x2)/2,y:(arrow.y1+arrow.y2)/2}).y-inset;
    let desired=point.y-2;
    // Free text is inserted 0.9 em above the pointer in document space.
    // Use the editing em here so the first line stays under the pointer.
    if (isNew && !arrow && !t.rotation) desired+=.9*(points*scale-size);
    if (arrow && side==='above') desired=Math.min(desired,midY-height-6);
    if (arrow && side==='below') desired=Math.max(desired,midY+6);
    const requested=clamp(desired,4,lastTop);
    const withBarAbove=barH+8, withBarBelow=lastTop-barH-4;
    const above=(side!=='below' || requested>withBarBelow) && requested>=withBarAbove ||
      (requested>withBarBelow && withBarAbove-requested<=requested-withBarBelow);
    let top=above?Math.max(requested,withBarAbove):Math.min(requested,withBarBelow);
    const upperGap=above?barH+8:4, lowerStart=height+(above?4:barH+8);
    if(previewH>=24){
      const fitBelow=box.height-lowerStart-4-previewH, fitAbove=upperGap+4+previewH;
      if(top>fitBelow && top<fitAbove) top=top-fitBelow<=fitAbove-top?fitBelow:fitAbove;
    }
    shell.style.left=left+inset+'px'; shell.style.top=top+inset+'px';
    // Clamp each surface independently. A wide toolbar pushed off an edge
    // must not drag a short preview away from its text.
    const anchor=t.align==='center' ? 0.5 : t.align==='right' ? 1 : 0;
    const offset=w=>clamp(left+(width-w)*anchor,4,Math.max(4,box.width-w-4))-left+'px';
    bar.style.left=offset(bar.offsetWidth);
    bar.style.top=(above?-barH-4:height+4)+'px';
    if(preview.hidden)return;
    const below=box.height-top-lowerStart-4, over=top-upperGap-4;
    const useTop=(side==='above' && over>=32) || (below<32 && over>below);
    const room=useTop?over:below;
    preview.classList.toggle('no-space',room<24);
    if(room<24)return;
    preview.style.minWidth=width+'px'; preview.style.maxWidth=wm+'px';
    preview.style.maxHeight=Math.min(110,room)+'px';
    preview.style.left=offset(preview.offsetWidth);
    preview.style.top=(useTop?-upperGap-preview.offsetHeight:lowerStart)+'px';
    preview.tabIndex=preview.scrollHeight>preview.clientHeight?0:-1;
    syncPreview();
  }
  const measure=document.createElement('canvas').getContext('2d');
  function currentStyle() {
    const active={...caretStyle(),...pending};
    const {selectionStart:start,selectionEnd:end}=ta;
    const range=start===end?[active]:selectedTextRuns(value,runs,start,end);
    const scripts=start!==end && t.chem!==false && /[\d\\^_]/.test(value)
      ? captionSelectionScripts(value,range,start,end) : null;
    return {active,scripts,pressed:(k,v)=>k==='script' && scripts ? scripts.visible===v :
      range.every(r=>(r[k]??t[k])===v)};
  }
  function styledSpan(r) {
    const span=document.createElement(r.script==='sub'?'sub':r.script==='super'?'sup':'span');
    span.textContent=r.s;
    span.style.fontWeight=r.bold?'700':'400';
    span.style.fontStyle=r.italic?'italic':'normal';
    if (r.font && r.font!==t.font) span.style.fontFamily=fontStack(r.font);
    span.style.color=r.c;
    return span;
  }
  function syncPreview() {
    if (!lastPreview || preview.hidden || !preview.clientHeight) return;
    const {from,to}=lastPreview, range=ta.scrollHeight-ta.clientHeight;
    const ratio=range>0?ta.scrollTop/range:ta.selectionStart/Math.max(1,value.length);
    const fraction=from || to<value.length ? (ratio*value.length-from)/(to-from) : ratio;
    preview.scrollTop=(preview.scrollHeight-preview.clientHeight)*clamp(fraction,0,1);
  }
  function updatePreview(focus) {
    const prev=lastPreview;
    if (prev && prev.value===value && prev.runs===runs &&
        (!prev.from || focus>=prev.from+256) && (prev.to===value.length || focus<=prev.to-256)) {
      syncPreview();
      return;
    }
    const {runs:parts,from,to}=captionPreview({...t,text:value,runs,gen:value===t.text?t.gen:null,
      font:t.font||editor.doc.styleOf(t).captionFont},focus);
    lastPreview={value,runs,from,to};
    const content=document.createDocumentFragment();
    if (parts.length && from) content.append('…');
    for (let i=0;i<parts.length;i++) {
      const r=parts[i];
      if (r.s==='\n') { content.append('\n'); continue; }
      if (r.script==='sub') {
        // As on paper, put a following charge directly above the subscript.
        let end=i+1;
        while (parts[end]?.script==='sub') end++;
        const stack=parts[end]?.script==='super';
        const row=document.createElement('span');
        for (;i<end;i++) row.append(styledSpan(parts[i]));
        if (stack) {
          const pair=document.createElement('span'); pair.className='script-pair';
          const charge=document.createElement('span'); charge.append(styledSpan(parts[i]));
          pair.append(row,charge); content.append(pair);
        } else { content.append(row); i--; }
      } else content.append(styledSpan(r));
    }
    if (parts.length && to<value.length) content.append('…');
    preview.replaceChildren(content); preview.hidden=!parts.length;
    position();
  }
  function refresh() {
    const {active,scripts,pressed}=currentStyle();
    buttonStates.forEach(([b,k,v])=>{
      b.setAttribute('aria-pressed',String(pressed(k,v)));
      if (k==='script') b.disabled=scripts?.visible===null;
    });
    font.value=active.font || ''; color.value=active.color || (/^#[a-f\d]{6}$/i.test(t.color || '')?t.color:'#222222');
    updatePreview(ta.selectionStart);
  }
  function restore(s) {
    value=s.value; ta.value=value; runs=s.runs; pending=s.pending;
    ta.setSelectionRange(s.start,s.end); refresh();
    if (s.start===value.length) ta.scrollTop=ta.scrollHeight;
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
  const formats=document.createElement('div');
  formats.className='text-formats'; bar.append(formats);
  for (const [label,glyph,k,v,key] of [
    [tr('粗体'),'textBold','bold',true,'B'], [tr('斜体'),'textItalic','italic',true,'I'],
    [tr('上标'),'textSuper','script','super'], [tr('下标'),'textSub','script','sub']
  ]) {
    const b=control('button',label);
    b.innerHTML=icon(glyph);
    if(key){b.title=label+shortcut(' (Ctrl+'+key+')'); b.setAttribute('aria-keyshortcuts','Control+'+key);}
    b.addEventListener('mousedown',e=>e.preventDefault());
    // Selection can change before the queued select event refreshes aria-pressed.
    b.addEventListener('click',()=>{
      const {scripts,pressed}=currentStyle();
      const target=pressed(k,v)?(k==='script'?'normal':false):v;
      // Restoring an automatic subscript should clear its override, so
      // later changes to the formula can still update it automatically.
      apply(k,k==='script' && target===scripts?.natural?undefined:target);
    });
    buttonStates.push([b,k,v]); formats.append(b);
  }
  font.addEventListener('change',()=>apply('font',font.value||undefined));
  color.addEventListener('change',()=>apply('color',color.value));
  const symbols=control('select',tr('插入科研符号')); symbols.add(new Option(tr('符号'),''));
  for (const symbol of ['α','β','γ','δ','ε','λ','μ','ν','π','σ','φ','ω','Δ','Φ','Ω','Å','°','±','×','·','→','⇌','∞','≤','≥','≈','−']) symbols.add(new Option(symbol,symbol));
  const paragraphStyle=()=>({font:t.font||editor.doc.styleOf(t).captionFont,bold:!!t.bold,italic:!!t.italic,color:t.color||'#000000'});
  function insert(text,rich,sourceBase) {
    const s=state(), {start,end}=s;
    const room=ta.maxLength-(value.length-end+start);
    if (text.length>room) {
      text=text.slice(0,Math.max(0,room));
      if (/[\ud800-\udbff]$/.test(text)) text=text.slice(0,-1);
      if (!text) return;
    }
    let next=rich===undefined?[{start:0,end:text.length,...caretStyle(),...pending}]:normalizeTextRuns(text,rich);
    if (sourceBase) {
      const defaults=paragraphStyle(), base=textStyle(sourceBase);
      for (const k of Object.keys(base)) if (base[k]===defaults[k]) delete base[k];
      if (Object.keys(base).length) next=selectedTextRuns(text,next,0,text.length).map(r=>({...base,...r}));
    }
    if (!replace(s,start,end,text,next)) return;
    ta.setRangeText(text,start,end,'end'); value=ta.value;
    remember(s); before=null; ta.focus({preventScroll:true}); refresh();
    if (ta.selectionStart===value.length) ta.scrollTop=ta.scrollHeight;
  }
  symbols.addEventListener('change',()=>{ if (symbols.value) insert(symbols.value); symbols.value=''; });
  bar.append(font,color,symbols);
  ta.style.fontFamily=fontStack(t.font||editor.doc.styleOf(t).captionFont);
  ta.style.textAlign=t.align; ta.style.fontWeight=t.bold?'700':'400'; ta.style.fontStyle=t.italic?'italic':'normal'; ta.style.color=t.color||'';
  Object.assign(preview.style,{fontFamily:ta.style.fontFamily,fontWeight:ta.style.fontWeight,fontStyle:ta.style.fontStyle,color:ta.style.color,textAlign:ta.style.textAlign});
  ta.addEventListener('beforeinput',e=>{
    // Chromium can split a single multiline insertion into two input
    // events per line. Keep one edit, one undo and one layout pass.
    if (e.cancelable && !e.isComposing && e.inputType==='insertText' && /[\r\n]/.test(e.data||'')) {
      e.preventDefault(); insert(e.data.replace(/\r\n?/g,'\n')); return;
    }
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
  preview.addEventListener('mousedown',e=>{
    if (e.button!==0) return;
    const r=preview.getBoundingClientRect();
    if (e.clientX<r.left+preview.clientWidth && e.clientY<r.top+preview.clientHeight) {
      // Reading the preview must not commit the draft or lose its caret.
      // Keep native scrollbar interaction and keyboard scrolling available.
      e.preventDefault(); ta.focus({preventScroll:true});
    }
  });
  preview.addEventListener('keydown',e=>{
    if (e.key==='Enter' && !e.ctrlKey && !e.metaKey && !e.isComposing) {
      e.preventDefault(); e.stopPropagation(); ta.focus({preventScroll:true});
    }
  });
  ta.addEventListener('selectionchange',()=>{ if (editor.editing?.input===ta) refresh(); });
  ta.addEventListener('scroll',()=>{
    if (editor.editing?.input!==ta) return;
    const range=ta.scrollHeight-ta.clientHeight;
    if (range>0 && lastPreview && (lastPreview.from || lastPreview.to<value.length)) {
      updatePreview(Math.round(value.length*ta.scrollTop/range));
    } else syncPreview();
  });
  if(t.gen){
    const link=()=>{if(editor.editing?.input===ta)editor.requestOverlay();};
    for(const event of ['selectionchange','select','input','keyup','pointerup'])ta.addEventListener(event,link);
  }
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
