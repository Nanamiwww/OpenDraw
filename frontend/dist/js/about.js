import {APP_VERSION,APP_BUILD,AUDITED_144} from './build-id.js';
import {features,minimumReader} from './native-file.js';
import {tr,paren} from './locale-core.js';

// File versions use four components, release tags three. Leave old builds
// unnumbered unless the OS side recognized a byte-identical executable.
export function versionLabel(info){
  const value=info?.Version||'',m=/^(\d+\.\d+\.\d+)\.(\d+)$/.exec(value);
  const version=m?m[1]:value,build=info?.Build||(m?Number(m[2]):0);
  if(!version)return tr('版本未知');
  if(build)return version+paren(tr('构建 {0}',build));
  if(info?.LegacyBuild===AUDITED_144&&version==='1.0.44')return version+paren(AUDITED_144);
  return version==='1.0.44'?version+paren(tr('构建号未知')):version;
}
export function officeLabel(item){
  switch(item?.Status){
    case 'none':return tr('未启用');
    case 'incomplete':return tr('关联不完整');
    case 'missing':return tr('程序已不存在');
    case 'current':return versionLabel(item);
    case 'other':return versionLabel(item)+' · '+tr('另一份程序');
    default:return tr('版本未知');
  }
}
export function aboutBody(h,info,drawing,rdkit){
  const version=versionLabel({Version:info?.Version||APP_VERSION,Build:info?.Build||APP_BUILD});
  const head=h('div',{class:'about-heading'},
    h('span',{},tr('OpenDraw — 化学结构式编辑器')),
    h('strong',{id:'app-build'},version));
  const rows=h('dl',{class:'about-rows'});
  const row=(key,label,value)=>{
    if(value)rows.append(h('dt',{},label),h('dd',{'data-about':key},value));
  };
  // Candidate labels help distinguish otherwise identical build numbers.
  // Actual file compatibility is gated by capabilities, never label ordering.
  row('candidate',tr('候选标识'),'16F');
  const minimum=minimumReader(drawing);
  const label=minimum.LegacyBuild?minimum.Version:versionLabel(minimum);
  const keys=features(drawing);
  const extra=keys.includes('bondStacking')?'16F':keys.some(k=>k==='chargedElementList'||k==='ringAlignment')?'16D':
    keys.some(k=>['source3d','spectralUnits','calculationProperties'].includes(k))?'16C':'';
  row('minimum',tr('文档最低版本'),extra?label+'  '+extra:label);
  const office=info?.Office;
  if(office?.length){
    if(office.every(o=>officeLabel(o)===officeLabel(office[0])&&o.Status===office[0].Status))
      row('office',tr('Office 关联'),officeLabel(office[0]));
    else for(const o of office)row('office-'+o.Bits,tr('Office 关联')+paren(tr('{0} 位',o.Bits)),officeLabel(o));
  }
  row('rdkit','RDKit',rdkit);
  row('webview','WebView2',info?.WebView);
  return h('div',{class:'about-info'},head,rows);
}
