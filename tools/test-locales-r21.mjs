// Check the actual runtime resources, including punctuation variants and data slots.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import { tr, languages, language, useLanguage } from '../frontend/dist/js/i18n.js';
import {nameReason,hasOriginalReason} from '../frontend/dist/js/naming-diagnostics.js';
import {diagnosticAliases} from '../frontend/dist/js/naming-diagnostic-keys.js';
import {DECLARATION_FIELDS} from '../frontend/dist/js/record-declarations.js';
import {SOLVENTS} from '../frontend/dist/js/solvate.js';
import {TEMPLATE_GROUPS} from '../frontend/dist/js/templates.js';
const root = new URL('../frontend/dist/',import.meta.url);
const read = name => fs.readFileSync(new URL(name,root),'utf8');
// The CLI and workers use the installed strings, without the desktop UI's
// dynamic locale imports. Run the actual packager's dependency walk here.
const inventory = execFileSync(process.execPath, [fileURLToPath(new URL('./mcp-package-files.mjs',import.meta.url))],
  {encoding:'utf8'}).trim().split(/\r?\n/);
assert(inventory.includes('frontend/dist/js/locale-core.js'));
assert(!inventory.some(p=>p==='frontend/dist/js/i18n.js'||p.startsWith('frontend/dist/locales/')));
const dialogs=JSON.parse(fs.readFileSync(new URL('../native_dialogs.json',import.meta.url),'utf8'));
assert.deepEqual(Object.keys(dialogs).sort(),Object.keys(languages).sort());
import {nativeMessages,nativeError,nativeMessage} from '../frontend/dist/js/native-problems.js';
const literals = new Set(Object.values(nativeMessages));
const sources = [...fs.readdirSync(new URL('js/',root)).filter(f=>f.endsWith('.js')).map(f=>'js/'+f),'guide/reader.js'];
for (const name of sources) {
  const source=read(name);
  if(name==='js/substituents.js'){
    const messages=[...source.matchAll(/\bfail\('([^'\n]+)'\)/g)];
    assert(messages.length>=10,'Expected substituent validation messages');
    for(const [,key] of messages)literals.add(key);
  }
  for(const m of source.matchAll(/\btr\(\s*(['"])((?:\\.|(?!\1)[^\\\r\n])*)\1/g)) {
    const value = m[2].replace(/\\(['"\\nrt])/g, (_,c)=>({n:'\n',r:'\r',t:'\t'}[c]??c));
    literals.add(value);
  }
}
// Keys supplied through a variable have the same coverage requirements as
// literals. Inspect the actual tables, without executing the desktop shell.
const corpus=sources.map(read).concat(read('index.html')).join('\n');
for(const name of ['CHECK_SHORT','CDXML_NOTES','CDXML_LEFT','DIAG_WORD','DIAG_RESULT','MOL_LOST_STYLES','BOND_TYPE_NAME']){
  const raw=corpus.match(new RegExp('const\\s+'+name+'\\s*=\\s*\\{([\\s\\S]*?)\\}\\s*[;,]'))?.[1];
  assert(raw,name+' translation table missing');
  const values=[...raw.matchAll(/:\s*'([^'\n]+)'/g)].map(m=>m[1]);
  assert(values.length,name);
  for(const value of values)literals.add(value);
}
for(const [,key] of corpus.matchAll(/\bconst\s+(?:\w+_TIP|solvateConflictReason|unlocatedAnchorReason|(?:geometry|declaration)(?:Ownership|Export)Reason|templateStereo|templateLimit)\s*=\s*'([^'\n]+)'/g)){
  if(/\p{Script=Han}/u.test(key))literals.add(key);
}
for(const [,key] of read('js/ui.js').match(/const RADICAL_OPTIONS = \[(.+?)\];/)[1].matchAll(/'([^']+)'/g))literals.add(key);
for(const {zh} of SOLVENTS.values())literals.add(zh);
for(const description of Object.values(DECLARATION_FIELDS))literals.add(description);
// Both worker startup failures and unclassified calculation failures are
// translated by the receiving window, using the current display language.
for(const source of ['js/series-desk.js','js/series-worker.js']){
  const error=read(source).match(/\berror:\s*(?:e\?\.message\s*\|\|\s*)?'([^'\n]+)'/);
  assert(error,source+' worker fallback');literals.add(error[1]);
}
for(const group of TEMPLATE_GROUPS){
  literals.add(group.name);
  for(const item of group.items)literals.add(item.name);
}
literals.add('用户自定义样式');
assert(literals.has('部分内容有简化') && literals.has('{0}%'));
assert(literals.size>1000);
// Dynamic UI tables and the initial HTML also supply complete keys. Comparing
// substrings keeps obsolete translations alive when a longer label is added.
const declared=new Set(literals);
for(const [, ,v] of corpus.matchAll(/(['"\x60])((?:\\.|(?!\1)[^\\\r\n])*)\1/g))
  declared.add(v.replace(/\\(['"\\nrt])/g,(_,c)=>({n:'\n',r:'\r',t:'\t'}[c]??c)));
for(const [,v] of read('index.html').matchAll(/>([^<>]+)</g))declared.add(v.trim());
for(const [,v] of diagnosticAliases)declared.add(v);
assert(declared.has('导出全部批次') && !declared.has('全部批次'));
const fullWidth=/[。、，。！？；：（）「」『』《》【】\u3000]/u;
const wrongTW=/(?:滷|擴充套件環號|型別|丰度|字母后|几何|許可權|賬戶|釋出|簽名|宣告|熒光|氨基酸|甘氨酸|丙氨酸|半胱氨酸|酪氨酸|色氨酸|賴氨酸|脯氨酸|亞氨酸酯|氨基甲酸|苯並|官能團|摩爾質量|資源管理器|配體|異構體|當前|拖動|字號|應用(?!程式))/u;
function checkWords(code,key,value){
  assert(!value.includes('.…'),code+' duplicated ellipsis '+key);
  if(!['zh-TW','ja'].includes(code))assert(!fullWidth.test(value),code+' full-width punctuation '+value);
  if(code==='en')assert(!/centre|labelled|labelling|cancelled|grey|colour/i.test(value),'US spelling: '+value);
  if(code==='zh-TW'){
    assert(!wrongTW.test(value),'zh-TW terminology: '+value);
    assert(!/[“”]|選中|未響應/u.test(value),'zh-TW interface wording: '+value);
    if(!key.includes('通过 PubChem')&&!key.includes('磷氧桥骨架'))assert(!value.includes('透過'),key);
    if(key.includes('映射'))assert(!value.includes('對映'),key);
    if(key.includes('连接')&&!/(?:GitHub|断开|网络|服务器|连接线)/.test(key))assert(!value.includes('連線'),key);
    if(key!=='另存为…')assert(!value.includes('另存新檔'),key);
  }
}
const menuNames=['文件','视图','结构','首选项…','历史与恢复','更多命名方式','结构显示','恢复未保存的绘图…','Word / PPT 双击编辑…','显示 R/S、E/Z 标记','生成中文名称','生成英文名称'];
function checkMenu(key,value,dict,code){
  if(!/(?:文件|视图|结构) → /.test(key))return;
  for(const name of menuNames){
    if(['文件','视图','结构'].includes(name)?!key.includes(name+' → '):!key.includes(name.replace(/…$/,'')))continue;
    assert(value.includes(dict[name].replace(/…$/,'')),code+' menu item '+name+' in '+value);
  }
}
const slots = value => (value.match(/\{\d+\}/g)||[]).sort();
const report=[];
let keys;
const countKey='{0} 峰 · {1} 个核';
const singularPeak={
  'zh-CN':'1 峰 · 1 个核','zh-TW':'1 峰 · 1 個核',ja:'ピーク 1 本 · 核 1 個',ko:'피크 1개 · 핵 1개',
  en:'1 peak · 1 nucleus',de:'1 Peak · 1 Kern',fr:'1 pic · 1 noyau',es:'1 pico · 1 núcleo',
  pt:'1 pico · 1 núcleo',ru:'Пиков: 1 · ядер: 1'
};
const prior=language();
assert.equal(await useLanguage('../js/main',false),false);
assert.equal(await useLanguage('toString',false),false);
assert.equal(await useLanguage('en',false,()=>false),false);
assert.equal(language(),prior);
const raw='复制 · 文件 · [C@@H] · {1} · $& · <b>keep</b>';
for(const code of Object.keys(languages)) {
  assert(await useLanguage(code,false));
  assert.equal(language(),code);
  const literal='中文.chem {1} ①';
  const disk=nativeError({code:'file.changed'});
  assert.equal(disk.code,'file.changed');
  assert.equal(disk.message,tr(nativeMessages['file.changed']));
  assert.equal(nativeError({code:'fileType.unsupported',args:[literal]}).message,
    tr(nativeMessages['fileType.unsupported'],literal));
  assert(nativeMessage({code:'office.restore',cause:{code:'system.error',args:['5']}}).includes('5'));
  assert.equal(nativeError({code:'office.register',scope:'machine',unchanged:true}).unchanged,true);
  assert.equal(nativeMessage({code:'__proto__'}),tr('未知错误'));
  const prompts=dialogs[code];
  assert.equal(prompts.Untitled,tr('未命名'),code+' native filename');
  assert(prompts.ExitDesktop.includes([tr('文件'),tr('历史与恢复'),tr('恢复未保存的绘图…')].join(' → ')),code+' recovery menu');
  assert.equal(prompts.ReplacePrompt.split('{file}').length,2);
  assert(!prompts.ExitEmbedded.includes('→') && prompts.ExitEmbedded.includes('Word'));
  if(!['zh-CN','zh-TW','ja'].includes(code))assert(!/\p{Script=Han}/u.test(JSON.stringify(prompts)),code+' native fallback');
  assert.equal(tr(raw),raw);
  const label=tr('已保存“{0}”',raw,12);
  assert(label.includes(raw),code+' must not reinterpret interpolated values');
  assert.equal(tr(countKey,1,1),singularPeak[code],code);
  if(code==='zh-CN')continue;
  const {default:dict,oneForms}=await import(new URL('locales/'+code+'.js',root));
  for(const [key,choices] of Object.entries(oneForms||{})){
    assert(Object.hasOwn(dict,key),key);
    const args=slots(key).map(()=>2);
    const render=(t,a)=>t.replace(/\{(\d+)\}/g,(_,i)=>String(a[i]));
    assert.equal(tr(key,...args),render(dict[key],args));
    for(const [indices,form] of Object.entries(choices)){
      checkWords(code,key,form);
      assert.deepEqual(slots(form),slots(key),key);
      assert(!/[\x00-\x08\uFFFD\u202a-\u202e\u2066-\u2069]/u.test(form));
      const singular=indices.split(',').map(Number);
      const test=args.map((n,i)=>singular.includes(i)?1:n);
      assert.equal(tr(key,...test),render(form,test),code+' '+key+' '+indices);
      assert.notEqual(form,dict[key],code+' '+key);
    }
  }
  if(code==='en'){
    assert.equal(tr('骨架含 {0} 个重原子 · {1} 个取代位点',9,1),'Core of 9 heavy atoms · 1 substitution site');
    assert.equal(tr(countKey,1,3),'1 peak · 3 nuclei');
    assert.equal(tr(countKey,2,1),'2 peaks · 1 nucleus');
    assert.equal(tr(countKey,0,0),'0 peaks · 0 nuclei');
    assert.equal(tr('读入时有 {0} 个结构待核对：{1}{2}',1,raw,''),'1 imported structure to review. '+raw);
    assert.equal(tr('未命名记录 {0}（{1} 个原子）',1,2),'Unnamed record 1 (2 atoms)');
  }
  if(code==='fr')assert.equal(tr(countKey,0,2),'0 pic · 2 noyaux');
  // Both count and kind are interpolated into the same sidebar notice.
  // Keep the Russian noun governed by "всех" even with 2–4 items.
  const scope=(n,key)=>tr('新值将应用于所选 {0} {1}',n,tr(key));
  if(code==='ja'){
    assert.equal(scope(2,'个原子'),'選択した2個の原子に同じ値を適用');
    assert.equal(scope(3,'根键'),'選択した3本の結合に同じ値を適用');
  }
  if(code==='ko'){
    assert.equal(scope(2,'个原子'),'선택한 원자 2개에 같은 값 적용');
    assert.equal(scope(3,'根键'),'선택한 결합 3개에 같은 값 적용');
  }
  if(code==='ru'){
    for(const n of [2,3,4,5,11,21,22,101]){
      assert.equal(scope(n,'个原子'),'Новое значение для всех выбранных атомов (всего '+n+')');
      assert.equal(scope(n,'根键'),'Новое значение для всех выбранных связей (всего '+n+')');
    }
    assert.equal(tr(countKey,21,22),'Пиков: 21 · ядер: 22');
    const {countForms}=await import(new URL('locales/ru.js',root));
    for(const [key,forms] of Object.entries(countForms)){
      assert(Object.hasOwn(dict,key));
      for(const [n,cat] of [[0,'many'],[1,'one'],[2,'few'],[5,'many'],[11,'many'],[12,'many'],[21,'one'],[22,'few'],[25,'many'],[101,'one']]){
        const form=forms[cat];
        checkWords(code,key,form);
        assert.deepEqual(slots(form),slots(key));
        assert.equal(tr(key,n),form.replace('{0}',String(n)));
      }
    }
    assert.equal(tr('{0} 个原子',21),'21 атом');
    assert.equal(tr('{0} 个结构',22),'22 структуры');
    assert.equal(tr('{0} 个箭头',12),'12 стрелок');
    assert.equal(tr('{0} 个原子','21'),dict['{0} 个原子'].replace('{0}','21'));
  }
  assert(Object.isFrozen(dict));
  const names=Object.keys(dict).sort();
  if(!keys){
    const orphans=names.filter(key=>!declared.has(key));
    assert.deepEqual(orphans,[],'Unreferenced translations: '+JSON.stringify(orphans));
  }
  keys??=names;
  assert.deepEqual(names,keys,code+' inconsistent key set');
  // Grouped diagnostics are looked up dynamically, so a literal-only scan
  // cannot catch a typo in a key or a missing translated family.
  for(const [raw,key] of diagnosticAliases){
    assert(Object.hasOwn(dict,key),code+' missing diagnostic '+key);
    assert.equal(nameReason(raw),dict[key],code+' '+raw);
    assert(!diagnosticAliases.has(key),key+' chained aliases');
  }
  for(const [value,parts] of [
    ['含不支持的元素：Xe',['Xe']],['环中含当前规则不支持的元素：Te',['Te']],
    ['记录中的结构过多（超过 12 个），不作为一个化合物命名',['12']],
    ['未知的稠环母体（6 元环与 9 元环稠合）：当前规则只支持已列出的稠环',['6','9']],
    ['含不支持的原子立体描述（TEST_A）',['TEST_A']],['含不支持的键立体描述（TEST_B）',['TEST_B']],
    ['暂不支持硼氧桥的核素位次',[]],['暂不支持硼氧桥的构型位次',[]],
    ['无法保留自由基信息',[]],['含同位素标记，无法编号',[]]
  ]){
    const msg=nameReason(value);
    assert.notEqual(msg,tr('当前命名规则不支持此结构'),value);
    for(const field of parts)assert(msg.includes(field),code+' '+msg);
    if(!['ja','zh-TW'].includes(code))assert(!/\p{Script=Han}/u.test(msg),code+' '+msg);
  }
  const err='命名程序出错：PRIVATE_PATH';
  assert(!hasOriginalReason(err)&&!nameReason(err).includes('PRIVATE_PATH'));
  for(const name of literals)assert(Object.hasOwn(dict,name),code+' missing '+JSON.stringify(name));
  const identical=[], han=[];
  for(const [key,value] of Object.entries(dict)) {
    checkWords(code,key,value);
    checkMenu(key,value,dict,code);
    assert(value?.trim().length,code+' blank '+key);
    assert.deepEqual(slots(value),slots(key),code+' '+key);
    assert(!/[\x00-\x08\uFFFD\u202a-\u202e\u2066-\u2069]/u.test(value),code+' invalid control '+key);
    assert(!/<\/?(?:script|span|img|button|div|svg|style|input|a)\b/i.test(value),code+' markup '+key);
    if(value===key)identical.push(key);
    if(!['zh-TW','ja'].includes(code)&&/\p{Script=Han}/u.test(value))han.push([key,value]);
    assert.equal(tr(key),value);
  }
  if(han.length)console.log(code,'Han',han.slice(0,8));
  if(!['zh-TW','ja'].includes(code))assert.deepEqual(han,[],code+' untranslated text');
  report.push(code+' '+names.length);
}
await useLanguage('en',false);
assert.equal(tr(countKey,1,1),singularPeak.en);
await useLanguage('zh-CN',false);
assert.equal(tr(countKey,1,1),singularPeak['zh-CN']);
assert.equal(Object.keys(languages).length,10);
console.log('Validated',literals.size,'UI literals and all language packs:',report.join(' | '));
