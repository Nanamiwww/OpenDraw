import { tr, language, installLocale } from './locale-core.js';
export { tr, language };
export const shortcut = key => language()==='de' ? key.replace(/\bCtrl(?=\+)/g,'Strg') : key;
export { paren, quoted, colon, listSep, commaSep, clauseSep, gap, wordSpace } from './locale-core.js';
// Only application-owned resources and keys are translated. Values are
// interpolated once and never looked up as strings, including file names,
// chemistry, user templates, arbitrary SDF fields and canvas annotations.
export const languages=Object.freeze({
  'zh-CN':'简体中文','zh-TW':'繁體中文',en:'English',ja:'日本語',ko:'한국어',
  de:'Deutsch',fr:'Français',es:'Español',pt:'Português',ru:'Русский'
});
const storage='opendraw.locale.v1';
export async function useLanguage(code,save=true,isCurrent=()=>true) {
  if(!Object.hasOwn(languages,code))return false;
  const resource=code==='zh-CN'?null:await import('../locales/'+code+'.js');
  const pack=resource?.default??null;
  if(code!=='zh-CN'&&(!pack||typeof pack!=='object'))throw Error('Missing language resources');
  if(!isCurrent())return false;
  installLocale(code,pack,resource?.oneForms,resource?.countForms);
  if(typeof document!=='undefined')document.documentElement.lang=code;
  if(save)try{localStorage.setItem(storage,code);}catch{/* Still usable for this window. */}
  return true;
}
export function preferredLanguage(tags) {
  for (const tag of tags || []) {
    if (typeof tag !== 'string') continue;
    const [base,...parts]=tag.trim().toLowerCase().split(/[-_]/);
    if (base==='zh') {
      for (const region of parts) {
        if (['hant','tw','hk','mo'].includes(region)) return 'zh-TW';
        if (['hans','cn','sg'].includes(region)) return 'zh-CN';
      }
      return 'zh-CN';
    }
    if (Object.hasOwn(languages,base)) return base;
  }
  return 'en';
}

export async function initLanguage(){
  let code;
  try { code=localStorage.getItem(storage); } catch { /* Private window. */ }
  if (!Object.hasOwn(languages,code)) {
    const nav=globalThis.navigator;
    code=preferredLanguage(nav?.languages?.length ? nav.languages : [nav?.language]);
  }
  try { await useLanguage(code,false); }
  catch { await useLanguage('zh-CN',false); }
}

// Only these static, authored elements of index.html are eligible.
const shell=new Map();
export function localizeShell(){
  if(!shell.size){
    for(const el of document.querySelectorAll('#emptyState button,#emptyState p,#menubar,#palette,#styleSwitch,#documentTabs,#inspector,#sbChecks,.ss-label')){
      const attrs={};
      for(const attr of ['title','aria-label'])if(el.hasAttribute(attr))attrs[attr]=el.getAttribute(attr);
      if(el.matches('#emptyState button,#emptyState p,.ss-label'))attrs.text=el.textContent;
      shell.set(el,attrs);
    }
  }
  for(const [el,attrs] of shell)for(const [k,v] of Object.entries(attrs)){
    if(k==='text')el.textContent=tr(v);
    else el.setAttribute(k,tr(v));
  }
}

export function chooseLanguage(ui,h,onSelected) {
  if(ui.editLocked||ui.modal||ui.app._naming||ui.ed.drag)return;
  ui.ed.finishEditing(true);
  if(ui.app.history.pending)return;
  const chooser=h('div',{class:'lang-choices'});
  const issue=h('div',{role:'status',class:'lang-issue'});
  const actions=Object.entries(languages).map(([id,name])=>{
    const b=h('button',{type:'button',lang:id,'data-locale':id,'aria-pressed':String(id===language()),class:'lang-opt'},name);
    b.addEventListener('click',async()=>{
      if(owner!==ui.modal||owner.busy)return;
      if(id===language()){
        // Confirming the detected language is also an explicit preference.
        try{localStorage.setItem(storage,id);}catch{/* Storage may be disabled. */}
        ui.closeModal();return;
      }
      owner.busy=true;
      try{
        if(!(await useLanguage(id,true,()=>owner===ui.modal)))return;
        onSelected(id);
        ui.closeModal();
        localizeShell();
        ui.buildMenubar();ui.buildQuickbar();ui.buildPalette();ui.buildZoom();ui.onView();
        ui.setInspectorHidden(!!ui.app.settings.inspectorHidden,false);
        ui.pProps?.setAttribute('aria-label',tr('属性'));
        const grip=document.querySelector('.ins-grip');
        if(grip){
          grip.title=tr('拖动调整面板宽度，双击恢复默认');
          grip.setAttribute('aria-label',tr('面板宽度，左右方向键调整，Home 恢复默认'));
        }
        document.getElementById('sdf-field-names')?.remove();
        const tabs=ui.app.tabs;
        tabs.localizeTitles();
        tabs.edgeObserver?.disconnect();tabs.renderedKeys=undefined;
        document.getElementById('documentTabs')?.replaceChildren();
        ui.syncTool();ui.refresh();ui.layoutTopbar();
        ui.app.updateTitle();ui.app.refreshInfo();
        if(ui.embed)ui.renderEmbedBar();
        ui.ed.svg.focus({preventScroll:true});
      }catch{
        if(owner===ui.modal)issue.textContent=tr('无法加载语言包');
        else ui.toast(tr('无法加载语言包'),'err');
      }finally{owner.busy=false;}
    });
    return b;
  });
  chooser.append(...actions);
  const title=tr('界面语言')+(language()==='en'?'':' · Language');
  const done=ui.openModal(title,h('div',{},chooser,issue),[{label:tr('取消'),cancel:true}]);
  const owner=ui.modal;
  return done;
}
