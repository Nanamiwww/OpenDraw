// The desktop shell installs its own dictionary. Workers and MCP can run the
// same format readers without browser resources or a DOM. Never look up data.
let active='zh-CN', strings=null, singular=null, plurals=null, counts=null;
export const language=()=>active;
export function installLocale(code,pack,oneForms=null,countForms=null) {
  active=code;
  strings=pack;
  singular=oneForms;
  counts=countForms;
  plurals=(singular||counts)?new Intl.PluralRules(code):null;
}
export const hasTranslation=key=>!!strings&&Object.hasOwn(strings,key);
export function tr(message,...values) {
  if(typeof message!=='string')return message;
  let text=hasTranslation(message)?strings[message]:message;
  if(!values.length)return text;
  // A translation may inflect more than one independent count. Only inspect
  // explicitly marked numeric slots, before inserting any application data.
  if(singular&&Object.hasOwn(singular,message)){
    const choices=singular[message];
    const slots=Object.keys(choices).filter(k=>/^\d+$/.test(k)&&
      Number.isSafeInteger(values[k])&&plurals.select(values[k])==='one');
    text=choices[slots.join(',')]??text;
  }
  if(counts&&Object.hasOwn(counts,message)&&Number.isSafeInteger(values[0])){
    const forms=counts[message];
    text=forms[plurals.select(values[0])]??text;
  }
  return text.replace(/\{(\d+)\}/g,(m,k)=>k<values.length?String(values[k]):m);
}

// 拼接界面文字用的标点，跟随当前语言
const cjk=()=>/^(zh|ja)/.test(active);
const QUOTES={'zh-CN':['“','”'],de:['„','“'],fr:['«\u00a0','\u00a0»'],es:['«','»'],ru:['«','»'],
  ko:['‘','’'],en:['“','”'],pt:['“','”']};
export const paren=s=>cjk()?`（${s}）`:` (${s})`;
export const quoted=s=>{const [a,b]=QUOTES[active]||['「','」'];return a+s+b;};
export const colon=()=>cjk()?'：':active==='fr'?'\u00a0: ':': ';
export const listSep=()=>cjk()?'、':', ';
export const commaSep=()=>active==='ja'?'、':cjk()?'，':', ';
export const clauseSep=()=>cjk()?'；':' · ';
export const gap=()=>cjk()?'\u3000':' · ';
export const wordSpace=()=>cjk()?'':' ';
