// A separately identified source CTAB. Preserve numeric columns, precision,
// atom order, parity and bonds, never the input name, program, comment,
// SD metadata, data groups or free-form labels. A drawing subset cannot
// expose an entire source molecule. Unknown CTAB extensions fail closed.
import {isElement} from './elements.js';
const header='\n  OpenDraw          3D\n\n';
const limit=512*1024;
const element=s=>isElement(s)||s==='D'||s==='T';
const numeric=v=>/^[+-]?(?:\d+\.?\d*|\.\d+)(?:[Ee][+-]?\d+)?$/.test(v)&&Number.isFinite(+v)&&Math.abs(+v)<1e6;
const fixed=v=>numeric(v.trim());
function safe2000(lines,n){
  const a=Number(lines[0].slice(0,3)),b=Number(lines[0].slice(3,6));
  if(a!==n||!Number.isInteger(b)||b<0||a+b+2>lines.length)return false;
  let z=false;
  for(let i=1;i<=a;i++){
    const s=lines[i];
    if(s.length>120||![s.slice(0,10),s.slice(10,20),s.slice(20,30)].every(fixed)||s[30]!==' '||
      !element(s.slice(31,34).trim())||!/^[ +\d-]*$/.test(s.slice(34)))return false;
    if(+s.slice(20,30)!==0)z=true;
  }
  for(let i=a+1;i<=a+b;i++)if(!/^[ \d+-]{9,54}$/.test(lines[i]))return false;
  for(const s of lines.slice(a+b+1,-1))if(!/^M  (?:ISO|CHG|RAD) [ \d+-]+$/.test(s))return false;
  return z;
}
function safe3000(lines,n){
  let phase=0,atoms=0,z=false;
  for(const s of lines.slice(1,-1)){
    if(!s.startsWith('M  V30 ')||s.length>512)return false;
    const v=s.slice(7).trim();
    if(v==='BEGIN CTAB'&&!phase){phase=1;continue;}
    if(phase===1&&/^COUNTS \d+(?: +\d+){4}$/.test(v)&&Number(v.split(/ +/)[1])===n){phase=2;continue;}
    if(phase===2&&v==='BEGIN ATOM'){phase=3;continue;}
    if(phase===3&&v==='END ATOM'){phase=4;continue;}
    if(phase===4&&v==='BEGIN BOND'){phase=5;continue;}
    if(phase===5&&v==='END BOND'){phase=6;continue;}
    if((phase===4||phase===6)&&v==='END CTAB'){phase=7;continue;}
    if(phase===3){
      const w=v.split(/ +/);
      if(!/^\d+$/.test(w[0])||!element(w[1])||w.length<6||!w.slice(2,5).every(numeric)||w[5]!=='0'||
        !w.slice(6).every(t=>/^(?:CHG|RAD|MASS|VAL|CFG|HCOUNT|INVRET|EXACHG|STBOX)=-?\d+$/.test(t)))return false;
      atoms++;if(+w[4]!==0)z=true;
    }else if(phase===5){
      if(!/^\d+(?: +\d+){3}(?: +(?:CFG|TOPO|RXCTR|STBOX)=-?\d+)*$/.test(v))return false;
    }else return false;
  }
  return phase===7&&atoms===n&&z;
}
export function sourceBlock(lines,ci,n){
  if(!Number.isInteger(n)||n<1||n>2500||ci<0)return null;
  const end=lines.findIndex((s,i)=>i>ci&&/^M  END *$/.test(s));
  if(end<ci+2||end-ci>10000)return null;
  const rows=lines.slice(ci,end+1);
  if(!/^[ 0-9]{6,72}V[23]000 *$/.test(rows[0])||rows.some(x=>x.length>512||/[^\x20-\x7e]/.test(x)))return null;
  if(!(/V2000/.test(rows[0])?safe2000(rows,n):safe3000(rows,n)))return null;
  const text=header+rows.join('\n')+'\n';
  return text.length<=limit?text:null;
}
export function checkedSource(value){
  const ids=value?.ids,b=value?.block;
  if(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).length!==2||
    typeof b!=='string'||b.length>limit||!b.startsWith(header)||!Array.isArray(ids)||ids.length>2500||
    ids.some(i=>!Number.isSafeInteger(i)||i<1)||new Set(ids).size!==ids.length||
    sourceBlock(b.split('\n'),3,ids.length)!==b)return null;
  return {ids:ids.slice(),block:b};
}
export function withoutSource(check){
  if(!check.items.some(x=>x.source3d))return check;
  return {...check,items:check.items.map(({source3d,...rest})=>rest)};
}
