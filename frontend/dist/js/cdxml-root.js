// One grammar and one size policy for CDXML drawings and CDX conversion.
// Limits count UTF-16 code units and XML marks, independently of file bytes.
import {tr} from './locale-core.js';
import {MAX_ATOM_CHARGE} from './elements.js';

export const MAX_CDXML_CHARS=12*1024*1024,MAX_CDXML_MARKS=120000;
// A bond may override these document settings independently, even when
// the remainder of its fragment uses the document defaults.
export const bondDimensions=[
  ['LineWidth','lineWidth'],['BoldWidth','boldWidth'],['MarginWidth','marginWidth'],
  ['HashSpacing','hashSpacing'],['BondSpacing','bondSpacing'],['BondLength','bondLength']
];
export const invalid=()=>{throw new Error(tr('CDXML 内容无效，请检查文件格式、坐标和连接关系。'));};
export const limit=()=>{throw new Error(tr('CDXML 文件过大或层级过多，请分图导入。'));};
export function cdxmlNumber(value,lo=-1e6,hi=1e6,integer=false) {
  if(typeof value!=='string'||!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(value.trim()))invalid();
  const x=Number(value);
  if(!Number.isFinite(x)||x<lo||x>hi||(integer&&!Number.isSafeInteger(x)))invalid();
  return x;
}
export const cdxmlId=n=>cdxmlNumber(n.getAttribute('id'),1,4294967295,true);

// CDX stores a packed style, whereas CDXML permits each field to be
// inherited separately. A plain face (0) is an explicit override. A
// missing value or the CDX sentinel (-1) requests the containing style.
export function textDefaults(node) {
  const kind=node.parentNode?.localName==='n'?'Label':'Caption';
  const get=(key,legacy)=>{
    for(let p=node;p?.nodeType===1;p=p.parentNode){
      const value=p.getAttribute(kind+key);
      if(value!=null&&value!=='-1')return value;
      if(legacy&&p.hasAttribute(legacy))return p.getAttribute(legacy);
    }
    return null;
  };
  return {font:get('Font'),size:get('Size'),face:get('Face'),
    color:textStyleValue(node,'color',get('Color')),
    align:get('Justification','Justification'),height:get('LineHeight','LineHeight')};
}
export function textStyleValue(span,key,base) {
  const s=span.getAttribute(key);
  return s==null||s==='-1'?base:s;
}

// A formal charge belongs to the atom, not the coordinate precision of
// the drawing. Reject it before a binary cast can wrap or round it to 0.
export function checkedCharge(value,id) {
  if(!Number.isInteger(value)||Math.abs(value)>MAX_ATOM_CHARGE)
    throw Error(tr('原子 {0} 的形式电荷无效。请输入 −{1} 至 +{2} 的整数',id,MAX_ATOM_CHARGE,MAX_ATOM_CHARGE));
  return value;
}

// objects others refer to by id
const UNIQUE=new Set(['n','b','fragment','group','graphic','arrow','curve','step']);

export function cdxmlRoot(input) {
  // Some embedders already have an XMLDocument. Reapply the same text and
  // tree checks so it cannot bypass the CDXML import/export restrictions.
  if(typeof input!=='string'){
    if(input?.nodeType!==9||typeof XMLSerializer==='undefined')invalid();
    input=new XMLSerializer().serializeToString(input);
  }
  if(input.length>MAX_CDXML_CHARS)limit();
  // Recognise the conventional inert declaration and discard it BEFORE
  // parsing. Reject subsets, entities, processing instructions and namespaces.
  let xml=input.replace(/^\ufeff/,'').trimStart().replace(/^<\?xml\s+version\s*=\s*["']1\.0["'](?:\s+encoding\s*=\s*["'][\w.-]+["'])?(?:\s+standalone\s*=\s*["'](?:yes|no)["'])?\s*\?>/,'').trimStart();
  xml=xml.replace(/^<!DOCTYPE\s+CDXML(?:\s+(?:SYSTEM|PUBLIC\s+["'][^"'<>[\]]*["'])\s+["'](?:https?:\/\/[\w.-]+(?:\/[\w.-]+)*\/)?cdxml\.dtd["'])?\s*>/i,'');
  if(/<!(?!--)|<\?|\sxmlns(\s*=|:)/i.test(xml))invalid();
  let marks=0;
  for(let i=0;i<xml.length;i++)if(xml[i]==='<'&&++marks>MAX_CDXML_MARKS)limit();
  const tree=new DOMParser().parseFromString(xml,'application/xml');
  const root=tree.documentElement;
  if(root?.nodeName!=='CDXML'||tree.getElementsByTagName('parsererror').length)invalid();
  const known=new Set();
  const inspect=(node,depth)=>{
    if(depth>24||node.attributes.length>512)limit();
    if(node.namespaceURI||node.prefix||/^(?:script|style|foreignObject|iframe|link)$/i.test(node.localName))invalid();
    if(node.hasAttribute('id')&&UNIQUE.has(node.localName)){
      const k=cdxmlId(node);
      if(known.has(k))invalid();
      known.add(k);
    }
    for(const c of node.children)inspect(c,depth+1);
  };
  inspect(root,0);
  return root;
}
