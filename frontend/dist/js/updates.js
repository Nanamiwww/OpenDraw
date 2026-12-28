import { backend } from './backend.js';
import { tr,paren } from './i18n.js';

import { APP_VERSION,APP_BUILD } from './build-id.js';
export { APP_VERSION };
const day=24*3600*1000;
const modes=()=>[['manual',tr('仅手动检查')],['notify',tr('自动检查，有新版时提醒')],['auto',tr('自动下载，正常退出后安装')]];
function describe(r) {
  return ({
    idle:tr('尚未检查'),manual:tr('此安装包没有更新签名，无法自动更新。请从发布页下载新版。'),
    current:tr('当前已是最新版本'),available:tr('发现新版本 {0}',r.Latest),
    ready:tr('{0} 已就绪，正常退出后安装。',r.Latest),
    checking:tr('正在检查版本…'),downloading:tr('正在下载并验证签名…'),
    cancelled:tr('已取消更新'),offline:tr('无法连接 GitHub，请稍后重试。'),
    invalid:tr('版本或签名校验失败，已停止更新。'),changed:tr('安装目录中的文件有改动，请保留原文件并单独下载新版。'),
    local:tr('目录不可写或空间不足，请单独下载新版。'),working:tr('更新任务正在进行'),
    busy:tr('请先关闭其他 OpenDraw 窗口和 MCP 服务。'),
    assets:tr('发布文件尚不完整，请稍后重试。'),unavailable:tr('当前环境不支持在线更新'),
    missed:tr('上次更新未完成，请关闭其他窗口和 MCP 服务后再试。'),
  })[r.Status]||tr('无法检查版本');
}
export class Updates {
  constructor(app,bridge=backend) {
    this.app=app;this.bridge=bridge;
    this.mode='manual';this.last=0;this.ticket=0;this.busy=false;
    this.state={Status:'idle',Current:APP_VERSION};
  }
  init() {
    return this.initializing??=this.start();
  }
  async start() {
    if (!this.bridge.desktop || this.app.embed) return;
    const initial=await this.bridge.updateStatus().catch(()=>null);
    if (!initial?.Current) return;
    this.state=initial;
    if (!initial.Scope) {this.refresh?.();return;}
    this.key='OpenDraw.update.v1.'+initial.Scope;
    let pending;
    try {
      this.restore(localStorage.getItem(this.key));
      pending=localStorage.getItem(this.key+'.attempt');
      if(pending)localStorage.removeItem(this.key+'.attempt');
    } catch { /* manual mode */ }
    // A preference change in a second window also stops automatic work
    // in this one. Ignore queued events superseded by a later write.
    globalThis.addEventListener?.('storage',e=>{
      if(e.key!==this.key&&e.key!==null)return;
      let raw;
      try{raw=localStorage.getItem(this.key);}catch{return;}
      if(e.key!==null&&raw!==e.newValue)return;
      const previous=this.mode;this.restore(raw);
      if(this.mode!==previous&&this.needsCancel())this.cancel();
      this.refresh?.();this.tick();
    });
    if (/^\d+\.\d+\.\d+$/.test(pending)&&initial.Status!=='ready') {
      if (initial.Current===pending) this.app.ui.toast(tr('已更新到 {0}',initial.Current));
      else {this.state.Status='missed';this.notice();}
    }
    this.refresh?.();
    this.tick();
  }
  restore(raw) {
    let saved;
    try{saved=JSON.parse(raw);}catch{/* A malformed preference cannot opt in. */}
    this.mode=modes().some(([mode])=>mode===saved?.mode)?saved.mode:'manual';
    if (!this.state.Edition && this.mode==='auto') this.mode='notify';
    this.last=Number.isSafeInteger(saved?.last)?saved.last:0;
  }
  markClosing() {
    if(!this.key||this.state.Status!=='ready'||this.busy)return;
    // A second running window must not report a failed install simply
    // because the first one has downloaded a package and is still open.
    try{localStorage.setItem(this.key+'.attempt',this.state.Latest);}catch{/* feedback only */}
  }
  tick() {
    clearTimeout(this.clock);
    // One automatic check per installation per day while the desktop is open.
    const elapsed=Date.now()-this.last;
    if (this.key && this.mode!=='manual' && !this.busy && this.state.Status!=='ready' && !this.app.embed &&
        (elapsed>=day || elapsed<0)) this.check(true);
    if (this.key && this.mode!=='manual') this.clock=setTimeout(()=>this.tick(),600000);
  }
  persist() {
    if (!this.key) return;
    const v={mode:this.mode,last:this.last};
    try {localStorage.setItem(this.key,JSON.stringify(v));}
    catch {this.app.ui.toast(tr('无法保存更新偏好'),'err');}
  }
  notice() {
    if (this.refresh) return;
    this.app.ui.toast(describe(this.state),'info',{label:tr('查看更新'),run:()=>this.app.ui.showUpdates()},14000);
  }
  async check(background=false,download=false) {
    if (this.busy||this.app.embed||!this.bridge.desktop||this.state.Status==='ready'||
        background&&(this.mode==='manual'||download&&this.mode!=='auto')) return;
    const ticket=++this.ticket;
    this.busy=true;
    this.state.Status=download?'downloading':'checking';
    this.refresh?.();
    this.last=Date.now();this.persist();
    try {
      const result=await (download?this.bridge.prepareUpdate(this.state.Latest):this.bridge.checkUpdate());
      if (ticket!==this.ticket) return;
      if (!result?.Status) throw Error();
      this.state={...result,Edition:result.Status==='manual'?'':result.Edition||this.state.Edition};
      if(this.mode==='auto'&&!this.state.Edition)this.mode='notify';
    } catch {if(ticket===this.ticket)this.state.Status='offline';}
    if (ticket!==this.ticket) return;
    this.busy=false;this.persist();this.refresh?.();
    if (!download && this.mode==='auto' && this.state.Status==='available') return this.check(true,true);
    if (!this.refresh && (!background || ['ready','available','changed','invalid','local','assets'].includes(this.state.Status))) this.notice();
  }
  async cancel() {
    if(this.cancelling)return;
    ++this.ticket;this.busy=true;this.cancelling=true;this.refresh?.();
    try {await this.bridge.cancelUpdate();this.state.Status='cancelled';}
    catch {
      try{const now=await this.bridge.updateStatus();if(now?.Status)this.state=now;}catch{/* retain previous status */}
      this.app.ui.toast(tr('取消失败，请重试'),'err');
    }
    this.cancelling=false;this.busy=false;this.refresh?.();
  }
  needsCancel() {
    return this.mode==='manual'&&this.busy || this.mode!=='auto'&&['downloading','ready'].includes(this.state.Status);
  }
  async changeMode(value) {
    if (!modes().some(([mode])=>mode===value)||value==='auto'&&!this.state.Edition) return;
    const optIn=value==='auto'&&this.mode!=='auto';
    this.mode=value;
    if (this.needsCancel()) await this.cancel();
    this.persist();
    // A release found by a manual check should not have to wait a day
    // when the user subsequently chooses automatic installation.
    if (optIn && this.state.Status==='available') this.check(true,true);
    this.tick();this.refresh?.();
  }
  show(ui,h) {
    if (this.app.embed || !this.bridge.desktop || ui.modal || ui.editLocked) return;
    const mode=h('select',{'aria-label':tr('更新方式')},modes().map(([id,label])=>h('option',{value:id},label)));
    mode.onchange=()=>this.changeMode(mode.value);
    const version=h('strong'),status=h('div',{class:'update-message',role:'status'}),meta=h('div',{class:'hint'});
    const body=h('div',{class:'update-panel'},
      h('div',{class:'update-head'},version),
      h('div',{class:'update-line'},status,meta),
      h('label',{},tr('更新方式'),mode),
      h('details',{class:'update-privacy'},h('summary',{},tr('更新与隐私')),
        h('p',{class:'hint'},tr('自动模式每天检查一次 GitHub。请求不包含图稿、文件名或本机路径。')),
        h('p',{class:'hint'},tr('仅安装同类型的签名包，并备份旧版。其他窗口或 MCP 服务仍在运行、安装文件已修改时，暂停安装。'))));
    const done=ui.openModal(tr('软件更新'),body,[
      {label:tr('发布页'),run:()=>{this.bridge.openReleases();return false;}},
      {label:tr('立即检查'),run:()=>{
        if (this.busy || this.state.Status==='ready') this.cancel();
        else this.check(false,this.state.Status==='available');
        return false;
      }},
      {label:tr('关闭'),cancel:true}
    ],{onClose:()=>{this.refresh=null;owner.resolve();}});
    const owner=ui.modal,action=owner.dlg.querySelectorAll('.dfoot button')[1];
    this.refresh=()=>{
      const r=this.state;
      version.textContent='OpenDraw '+r.Current+(r.Edition==='mcp'?' MCP':'')+paren(tr('构建 {0}',APP_BUILD));
      meta.textContent=r.Size&&['available','downloading','ready'].includes(r.Status) ? (r.Size/1048576).toFixed(1)+' MiB' : '';
      status.textContent=describe(r);
      mode.value=this.mode;
      mode.disabled=action.disabled=!!this.cancelling;
      mode.querySelector('[value=auto]').disabled=!r.Edition;
      action.textContent=this.busy?tr('取消'):r.Status==='available'?tr('下载更新'):r.Status==='ready'?tr('取消安装'):tr('立即检查');
      action.classList.toggle('primary',r.Status==='available');
    };
    this.refresh();
    return done;
  }
}
