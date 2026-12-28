// Localize presentation only. Keep worker results, molecule names, MCP
// payloads and saved documents independent of the desktop language.
import {tr,language,hasTranslation} from './locale-core.js';
import {diagnosticAliases} from './naming-diagnostic-keys.js';

const brief=new Map([
  ['生化专用名暂未覆盖该结构、构型或电荷状态',
   '没有与此结构、构型或电荷状态匹配的生化专用名。请尝试系统命名。'],
  ['含 R 基、未知标签或无法展开的缩写','请检查 R 基、未知标签及未展开的缩写。'],
  ['含未知原子、R 基、缩写或查询原子','请检查未知原子、R 基和查询原子，并展开缩写。'],
  ['含画在双键或芳环原子上的楔形键（如联芳基的轴手性），这类立体信息当前规则无法表示，不命名',
   '名称无法表达双键或芳环原子上楔形键所示的构型。'],
  ['导入时丢失了混合 / 相对立体分组（AND / OR），不能给出确定的名称',
   '导入时丢失了 AND / OR 立体分组，无法确定构型。'],
  ['此结构属于多组分记录。请选中整条记录后命名','请选中完整的多组分记录后命名。'],
  ['各组分的电荷之和不为零，无法作为一个盐命名','各组分的净电荷之和不为零。请核对离子配比。'],
  ['没有可命名的原子','没有可命名的结构。'],
  ['所选结构包含多个未连接的组分','所选结构含多个独立组分，请核对选区。']
]);

const formatted=[
  [/^记录中的结构过多（超过 (\d+) 个）/,n=>tr('每条记录最多支持 {0} 个组分',n)],
  [/^单个结构最多支持 (\d+) 个非氢原子$/,n=>tr('单个结构最多支持 {0} 个非氢原子',n)],
  [/^单个结构含 (\d+) 个非氢原子，超出 (\d+) 个的命名上限$/,(n,max)=>tr('结构含 {0} 个非氢原子，最多支持 {1} 个',n,max)],
  [/^结构过大（(\d+) 个非氢原子）：最多命名 (\d+) 个$/,(n,max)=>tr('结构含 {0} 个非氢原子，最多支持 {1} 个',n,max)],
  [/^环中含当前规则不支持的元素：(.+)$/,el=>tr('环中不支持元素 {0}',el)],
  [/^含不支持的元素：(.+)$/,el=>tr('不支持元素 {0}',el)],
  [/^含不支持的原子立体描述（(.+)）$/,s=>tr('原子立体描述 {0} 暂不支持',s)],
  [/^含不支持的键立体描述（(.+)）$/,s=>tr('键立体描述 {0} 暂不支持',s)],
  [/^未知的稠环母体（(\d+) 元环与 (\d+) 元环稠合）/,(x,y)=>tr('未知的稠环母体（{0} 元环与 {1} 元环稠合）',x,y)],
  [/^(?:含同位素标记，.+|暂不支持.+的核素位次)$/,()=>tr('无法标明该核素的位置')],
  [/^暂不支持.+的构型位次$/,()=>tr('该构型无法标明位次')]
];
const pending=/^导入检查尚未核对（(.+)），请在“结构 → 导入检查”中查看$/;
export function nameReason(value){
  if(!value||typeof value!=='string')return value;
  if(value.startsWith('命名程序出错：'))return tr('命名计算失败，请重试');
  if(language()==='zh-CN'&&brief.has(value))return brief.get(value);
  const key=diagnosticAliases.get(value)||value;
  if(hasTranslation(key))return tr(key);
  if(language()==='zh-CN'||!/\p{Script=Han}/u.test(value))return value;
  for(const [pattern,label] of formatted){
    const args=value.match(pattern);
    if(args)return label(...args.slice(1));
  }
  const check=value.match(pending);
  if(check)return tr('请在“{0} → {1}”中核对 {2}',tr('结构'),tr('导入检查{0}…','').replace(/…$/,''),
    check[1].split('、').map(k=>tr(k)).join(', '));
  if(value.includes('中文写法') || value.includes('暂不给中文名'))return tr('暂不支持该结构的中文命名');
  return tr('当前命名规则不支持此结构');
}

export function hasOriginalReason(value){
  if(!value||typeof value!=='string'||value.startsWith('命名程序出错：'))return false;
  if(language()==='zh-CN')return brief.has(value)&&value.length>30;
  return /\p{Script=Han}/u.test(value)&&nameReason(value)!==value&&
    (diagnosticAliases.has(value)||!hasTranslation(value)||value.length>=24);
}
