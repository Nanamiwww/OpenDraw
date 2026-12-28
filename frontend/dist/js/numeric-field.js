// HTML number fields can silently discard a comma on a dot-decimal OS
// (or pasted text containing it). Preserve the literal entry up to parsing.
// A single dot or comma is always a decimal point. No digit grouping.
const numeric=/^[+-]?(?:[0-9]+(?:[.,][0-9]+)?|[.,][0-9]+)(?:[eE][+-]?[0-9]+)?$/;
const ascii=value=>String(value).trim().replace(/[０-９]/g,c=>String(c.charCodeAt(0)-65296))
  .replace(/[−－]/g,'-').replace(/＋/g,'+').replace(/，/g,',').replace(/．/g,'.');

export function decimalValue(value){
  const s=ascii(value);
  if(s.length>96||!numeric.test(s))return NaN;
  const n=Number(s.replace(',','.'));
  // Reject a nonzero mantissa lost to underflow.
  return Number.isFinite(n)&&(n!==0||!/[1-9]/.test(s.split(/[eE]/,1)[0]))?n:NaN;
}

export function numberValue(input){
  const n=decimalValue(input.value);
  if(input.dataset?.number!=='integer')return n;
  if(!Number.isSafeInteger(n))return NaN;
  // A literal fraction may round to an integer in IEEE double precision.
  // For counts, isotopes and charge also check its decimal representation.
  const [mantissa,exp='0']=ascii(input.value).split(/[eE]/);
  const digits=mantissa.replace(/^[+-]/,'').split(/[.,]/);
  const scale=(digits[1]?.length||0)-Number(exp);
  if(scale>0&&/[1-9]/.test(digits.join('').slice(-scale)))return NaN;
  return n;
}

export function validNumber(input){
  const n=numberValue(input);
  return Number.isFinite(n)&&(input.min===''||n>=Number(input.min))&&(input.max===''||n<=Number(input.max));
}

const synchronizers=new WeakMap();
export function syncNumber(input){
  synchronizers.get(input)?.();
}

// Use the same field for angles, lengths, scale factors and scalar settings.
// Arrow keys still step relative to the current value. Keep normal text
// editing, IME, paste and field undo under the browser's control.
export function numericField(h,attrs){
  const {integerOnly,externalValidation,...options}=attrs;
  // Omit the explicit type attribute. Selectors targeting names and
  // captions use [type=text], while the HTML default is still text.
  const el=h('input',{...options,type:undefined,role:'spinbutton',inputmode:integerOnly?'numeric':'decimal',
    'data-number':integerOnly?'integer':'decimal',autocomplete:'off',spellcheck:'false'});
  let stepping=false;
  const min=()=>el.min===''?-Infinity:Number(el.min);
  const max=()=>el.max===''?Infinity:Number(el.max);
  const set=(k,v)=>{if(Number.isFinite(v))el.setAttribute(k,String(v));else el.removeAttribute(k);};
  const sync=()=>{
    const n=numberValue(el);
    set('aria-valuemin',min());set('aria-valuemax',max());set('aria-valuenow',n);
    const bad=el.value!==''&&(!Number.isFinite(n)||n<min()||n>max());
    // A form can have additional constraints, e.g. spin multiplicity.
    if(bad)el.setAttribute('aria-invalid','true');
    else if(!externalValidation)el.removeAttribute('aria-invalid');
  };
  const finish=()=>{
    if(!stepping)return;
    stepping=false;el.dispatchEvent(new Event('change',{bubbles:true}));
  };
  el.addEventListener('input',sync,true);
  el.addEventListener('focus',sync);
  el.addEventListener('change',()=>{stepping=false;queueMicrotask(sync);},true);
  el.addEventListener('blur',finish);
  el.addEventListener('keydown',e=>{
    if(e.defaultPrevented||e.isComposing||e.keyCode===229||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey||
       el.readOnly||el.disabled||!['ArrowUp','ArrowDown'].includes(e.key))return;
    e.preventDefault();e.stopPropagation();
    const now=el.value===''?0:numberValue(el);
    if(!Number.isFinite(now))return;
    const step=Number(el.step)>0?Number(el.step):1;
    const raw=now+(e.key==='ArrowUp'?step:-step);
    const n=Math.max(min(),Math.min(max(),Number(raw.toPrecision(14))));
    if(!Number.isFinite(n)||now===n&&el.value!=='')return;
    const s=String(n);
    el.value=/[,，]/.test(el.value)?s.replace('.',','):s;
    stepping=true;el.dispatchEvent(new Event('input',{bubbles:true}));
  });
  el.addEventListener('keyup',e=>{if(e.key==='ArrowUp'||e.key==='ArrowDown')finish();});
  synchronizers.set(el,sync);
  sync();
  return el;
}
