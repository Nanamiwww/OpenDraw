// Import editable two-dimensional CDXML drawings. Parse into a detached
// document. No source DOM, external resource, or creation metadata is ever
// attached to the editor, clipboard, or native document.
// A file that is malformed or unsafe is refused. Anything else is read as far
// as the editor can hold it, and what had to be changed or left out is listed
// (ctx.note): the caller shows it and keeps it as an import check.
import {elementList,bondDetails,freeLabel,inhibitionGroupName,inhibitionMarker,setDepictionStereo} from './cdx-details.js';
import { inspectUnits, validRepeatLabel, MAX_SRU } from './repeat-units.js';
import {tr, listSep, clauseSep} from './locale-core.js';
import {Doc,MAX_ATOM_LABEL,MAX_LONE_PAIRS} from './model.js';
import {symbolOf,MAX_ISO,MAX_ATOM_H} from './elements.js';
import {analyze,atomKind} from './chem.js';
import {kekulize,valenceList} from './smiles.js';
import {graphBudget} from './graph-limits.js';
import {resolveAbbr,parseLabel,linkerText,reverseLabel,formulaComposition,labelFromLeft,labelText,cleanNick,abbrMol,marked,plainScripts,splitCharge,NICK_STEREO} from './abbrev.js';
import {makeStyle,scaledStyle,styleEquals,PRESETS,NUM_RANGE,safeFontName,documentFontFace,metrics} from './styles.js';
import {ASCENT} from './textmetrics.js';
import {MAX_TEXT_RUNS} from './text-runs.js';
import {buildScene,arrowGeometry,doublePosition,doublePlacement,labelBonds,labelReach,labelRunsLeft} from './render.js';
import {setEnd,endLook,endPlace,startsNear} from './label-ends.js';
import {drawnPlaces} from './label-places.js';
import {applyLabel,cipLabels,setImportedH} from './io.js';
import {rdkitReady} from './rdkit.js';
import {graphicAtoms,graphicGeometry} from './graphics.js';
import {readReaction} from './reaction-source.js';
import {v,DEG,median,pointSegDist} from './util.js';

import {cdxmlRoot as rootOf,cdxmlId as identity,cdxmlNumber as number,bondDimensions,checkedCharge,invalid,limit,textDefaults,textStyleValue} from './cdxml-root.js';
const attr=(node,key,fallback=null)=>node.getAttribute(key)??fallback;
const children=(n,k)=>Array.from(n.children).filter(c=>c.localName===k);
const words=(node,key)=>attr(node,key,'').trim().split(/\s+/).filter(Boolean);
// a value from a fixed list; one that is not on it is noted and read as `fallback`
const field=(ctx,n,k,table,fallback,note='attribute')=>{
  const key=attr(n,k,fallback);
  if(Object.hasOwn(table,key))return table[key];
  ctx.note(note);
  return table[fallback];
};
const int=(node,key,fallback,min=0,max=2147483647)=>node.hasAttribute(key)?number(attr(node,key),min,max,true):fallback;
const coords=(node,key,n)=>{
  const list=words(node,key);
  if(list.length!==n)invalid();
  return list.map(s=>number(s));
};
const point3=(node,key)=>{const [x,y]=coords(node,key,3);return {x,y};};
const ids=(node,key)=>words(node,key).map(Number).filter(Number.isSafeInteger);
const yes=(node,key)=>['yes','true','1'].includes(attr(node,key,'no').toLowerCase());

// What a note says. {0} is how often it happened (or the names for `left`).
import {receiveRecords} from './cdxml-records.js';
import {CONDITION_TAG,restoreCondition,swapStepSides} from './cdxml-conditions.js';
import {restoreCrossings} from './cdxml-crossings.js';
import {isStepArrow} from './rigid-units.js';
const CDXML_NOTES={
  recdata:'{0} 条记录的字段与当前结构不符或未能读回',
  mapping:'{0} 个反应步骤的原子映射不完整或相互冲突，已省略无法确认的对应关系',
  reaction:'{0} 个反应步骤的角色或箭头关联不完整',
  condition:'{0} 处条件文字按原位置保留，未绑定到箭头',
  parts:'{0} 处反应条件的分栏信息与文字不符，已保留文字',
  query:'{0} 处查询条件没有保留',
  keptquery:'已保留 {0} 处查询条件，确定元素和键级后可计算',
  order:'{0} 根键的键级没有对应画法，按最接近的键级读入',
  aromatic:'{0} 根 1.5 级键无法归属单双键，按单键读入',
  bond:'{0} 根键的线型已简化',
  label:'{0} 个原子的文字与文件中的元素数据不一致，按文字读入',
  data:'{0} 个原子的部分属性没有保留',
  oddradical:'{0} 个原子的自旋标记与价态不符，已按单电子自由基读入，请核对',
  stereo:'{0} 个中心的增强立体标记不完整，没有保留',
  bold:'{0} 根粗键或平行虚键改为楔形键，以保留手性',
  chiral:'{0} 个手性中心与文件中的 R/S 标记不一致或无法确定，请与原图核对',
  hidden:'{0} 处顺反或手性写在标签里，页面上看不出来，按未指定读入',
  expanded:'{0} 个连接多根键的缩写已展开成结构',
  kept:'{0} 个连接多根键的缩写保留为文字，只能计算组成',
  named:'{0} 个连接多根键的标签保留为文字，按未定义基团处理',
  undefined:'{0} 个标签在文件中没有结构，按未定义基团读入',
  variable:'{0} 处可变连接位置改为连接线',
  size:'{0} 段文字含多种字号，已统一',
  text:'{0} 段文字的下划线、边框等格式没有保留',
  arrow:'{0} 个箭头的样式已简化',
  sru:'{0} 个重复单元的成员或连接方式未能保留',
  shape:'{0} 个图形的阴影、渐变等效果已简化',
  attribute:'{0} 处未识别的属性按默认值读入',
  left:'未导入：{0}',
};
const CDXML_LEFT={
  embeddedobject:'嵌入的图片或对象',table:'表格',tlcplate:'TLC 板',gepplate:'电泳图',spectrum:'谱图',
  geometry:'几何标注',constraint:'约束标注',plasmidmap:'质粒图',bioshape:'生物图形',sequence:'序列',
  stoichiometrygrid:'计量表',templategrid:'模板表',crossreference:'交叉引用',curve:'没有坐标的曲线',border:'页面边框',
  rlogic:'R 基逻辑',splitter:'分页标记',fragment:'没有坐标的结构',
};

function describeNotes(notes) {
  const messages=[],left=[];
  for(const [kind,value] of notes) {
    if(kind==='left')left.push(Object.hasOwn(CDXML_LEFT,value)?tr(CDXML_LEFT[value]):value);
    else if(Object.hasOwn(CDXML_NOTES,kind))messages.push(tr(CDXML_NOTES[kind],value));
    else return null;
  }
  if(left.length)messages.push(tr(CDXML_NOTES.left,[...new Set(left)].join(listSep())));
  return messages;
}

// A legacy CDXML check stored rendered sentences, with no locale tag.
// Match only whole application templates, including the count's position.
// Unknown text, including unrecognized XML element names, is kept verbatim.
function originalNotes(text, lookup) {
  const codes=[];
  for(const part of text.split(/；| · /)) {
    let matched=false;
    for(const [kind,key] of Object.entries(CDXML_NOTES)) {
      const [prefix,suffix]=lookup(key).split('{0}');
      if(suffix==null||!part.startsWith(prefix)||!part.endsWith(suffix))continue;
      const value=part.slice(prefix.length,part.length-suffix.length);
      if(kind==='left'&&value) {
        for(const word of value.split(/、|, /)) {
          const label=Object.keys(CDXML_LEFT).find(k=>lookup(CDXML_LEFT[k])===word);
          codes.push(['left',label||word]);
        }
      }else if(kind!=='left'&&/^[1-9]\d*$/.test(value)&&Number.isSafeInteger(+value)){
        codes.push([kind,+value]);
      }else continue;
      matched=true;break;
    }
    if(!matched)return null;
  }
  return codes;
}
export function cdxmlCheckText(item) {
  const notes=item.notes||originalNotes(item.text,key=>key)||originalNotes(item.text,tr);
  return (notes&&describeNotes(notes)?.join(clauseSep()))||null;
}
export function legacyCdxmlText(text,pack) {
  const notes=originalNotes(text,key=>pack[key]??key);
  return notes&&describeNotes(notes)?.join(clauseSep());
}
// elements that only help ChemDraw itself
const SILENT=new Set(['objecttag','annotation','chemicalproperty','bracketedgroup','represent','regnum','marker','dynamicproperties','splitter','border']);

// Text in the Symbol font is stored as the letters of its keys: "b" is β.
// The drawing holds the sign itself, in its ordinary font.
const SYMBOL=' !∀#∃%&∋()∗+,−./0123456789:;<=>?≅ΑΒΧΔΕΦΓΗΙϑΚΛΜΝΟΠΘΡΣΤΥςΩΞΨΖ[∴]⊥_‾αβχδεφγηιϕκλμνοπθρστυϖωξψζ{|}∼',SYMBOL_HIGH='€ϒ′≤⁄∞ƒ♣♦♥♠↔←↑→↓°±″≥×∝∂•÷≠≡≈…⏐⎯↵ℵℑℜ℘⊗⊕∅∩∪⊃⊇⊄⊂⊆∈∉∠∇®©™∏√⋅¬∧∨⇔⇐⇑⇒⇓◊〈';
const bytes=new Map();
function symbolText(s,charset) {
  const page=/mac/i.test(charset)?'macintosh':'windows-1252';
  if(!bytes.has(page))bytes.set(page,new Map([...new TextDecoder(page).decode(Uint8Array.from({length:256},(_,i)=>i))].map((c,i)=>[c,i])));
  return [...s].map(c=>{
    const code=c.codePointAt(0),b=code>=0xf020&&code<=0xf0ff?code-0xf000:bytes.get(page).get(c);
    return (b<127?SYMBOL[b-32]:SYMBOL_HIGH[b-160])||c;
  }).join('');
}

// Some RDKit / Revvity exports have BondLength="" in XML, or 14
// *fixed-point units* in the binary document. Treat only these absent or
// unusably small dimensions as unspecified. Never relax atom coordinates.
function measuredStyle(root){
  const points=new Map(),lengths=[];
  for(const n of root.getElementsByTagName('n')){
    if(!n.hasAttribute('p'))continue;
    const [x,y]=words(n,'p').map(Number);
    if(Number.isFinite(x)&&Number.isFinite(y))points.set(attr(n,'id'),{x,y});
  }
  for(const b of root.getElementsByTagName('b')){
    const a=points.get(attr(b,'B')),z=points.get(attr(b,'E'));
    if(!a||!z)continue;
    const len=Math.hypot(a.x-z.x,a.y-z.y);
    if(len>=2&&len<=300)lengths.push(len);
  }
  if(!lengths.length)return {};
  const line=lengths.sort((a,b)=>a-b)[lengths.length>>1];
  return scaledStyle(PRESETS[0],line/PRESETS[0].bondLength);
}
function documentStyle(root,ctx) {
  const signs=new Map();
  for(const table of children(root,'fonttable'))for(const f of children(table,'font')){
    const id=identity(f),name=safeFontName(attr(f,'name'));
    if(/^symbol( mt)?$/i.test(name))signs.set(id,attr(f,'charset',''));
    else ctx.fonts.set(id,name);
  }
  if(signs.size)for(const s of root.querySelectorAll('s')){
    const f=textStyleValue(s,'font',null);
    const font=Number(f??textDefaults(s.parentNode).font);
    if(signs.has(font))s.textContent=symbolText(s.textContent,signs.get(font));
  }
  for(const table of children(root,'colortable'))for(const c of children(table,'color')){
    ctx.colors.push('#'+['r','g','b'].map(k=>Math.round(number(attr(c,k),0,1)*255).toString(16).padStart(2,'0')).join(''));
  }
  // light ink on a dark page would vanish on white paper
  const paper=ctx.colors[int(root,'bgcolor',1)]||'#ffffff';
  ctx.dark=[1,3,5].reduce((s,i)=>s+parseInt(paper.slice(i,i+2),16),0)<240;
  const raw=attr(root,'BondLength');
  const infer=raw!=null&&(raw.trim()===''||number(raw,0)<.001);
  const source={...(infer?measuredStyle(root):{}),name:'CDXML'};
  for(const k of ['BondLength','BondSpacing','LineWidth','BoldWidth','HashSpacing','MarginWidth'])
    if(root.hasAttribute(k)&&!(infer&&k==='BondLength'))source[k[0].toLowerCase()+k.slice(1)]=number(attr(root,k),0);
  for(const k of ['Caption','Label']){
    const key=k.toLowerCase();
    if(textStyleValue(root,k+'Size',null)!=null)source[key+'Size']=number(attr(root,k+'Size'),0);
    if(textStyleValue(root,k+'Font',null)!=null)source[key+'Font']=ctx.fonts.get(int(root,k+'Font'));
  }
  const style=makeStyle(source);
  return makeStyle(PRESETS.find(s=>styleEquals(s,style))||style);
}
// the ink of an object, or undefined for the document's own black
function inkOf(ctx,node,fallback=null) {
  const i=int(node,'color',null,0,65535),c=i==null?fallback:ctx.colors[i];
  return c&&c!=='#000000'&&!(ctx.dark&&c==='#ffffff')?c:undefined;
}

// ------------------------------------------------------------------ structures
// A label on two lines, such as Cl2 above Zr, as one that starts at its atom.
const oneLine=s=>{
  const lines=s.split(/[\r\n]+/).map(l=>l.replace(/\s+/g,' ').trim()).filter(Boolean);
  if(lines.length===2&&/^(?:H|D|F|Cl|Br|I|Me|Et|Pr|Bu|Ph|Cy|Bn|Cp)(?:_?\{?\d+\}?)?(?:\^?\+)?$/.test(lines[0]))lines.reverse();
  return lines.reduce((t,l)=>t+(/[a-z]{3}$/.test(t)&&/^[a-z]{3}/.test(l)?' ':'')+l,'');
};
function nodeText(node,native) {
  const t=children(node,'t').find(x=>attr(x,'Visible','yes')!=='no');
  if(!t)return null;
  const spans=children(t,'s');
  const raw=spans.length?spans.map(s=>s.textContent).join(''):t.textContent,text=oneLine(raw);
  if(text.length>MAX_ATOM_LABEL)limit();
  // raised and lowered characters that the editor would not set itself: Rᵃ, BArᶠ₄
  const runs=[];
  for(const s of spans){
    const face=int(s,'face',0,0,65535)&96,up=face===64?true:face===32?false:null;
    if(!s.textContent)continue;
    if(runs.at(-1)?.up===up)runs.at(-1).s+=s.textContent;else runs.push({s:s.textContent,up});
  }
  let look=text;
  if(/[\\^_]/.test(text)||runs.some(r=>r.up!==null)){
    look=plainScripts(oneLine(runs.map(({s,up},i)=>s.trim()?s.replace(s.trim(),m=>marked(m,up,runs[i+1]?.s[0]||'')):s).join('')),{house:!native});
    if(look.length>MAX_ATOM_LABEL)look=text;
  }
  // a label that grows to the left is stored as it reads on the page
  const side=attr(t,'LabelAlignment',attr(t,'LabelJustification','')),left=/^Right$/i.test(side);
  return {text,look,left,stacked:/\S\s*[\r\n]\s*\S/.test(raw),size:raw.length,sided:/^(?:Left|Right)$/i.test(side),bold:spans.some(s=>int(s,'face',0,0,65535)&~98),color:spans.map(s=>s.hasAttribute('color')?int(s,'color'):null).find(c=>c!=null)??int(t,'color',null),node:t};
}

// Does the caption of an element agree with its data? It may omit decorations
// stored on the node but cannot add or contradict them.
function labelAgrees(a,h,label) {
  const word=label.normalize('NFKC').replace(/\s/g,'').replace(/[−–]/g,'-').replace(/\ufffd/g,a.rad?'•':'');
  const symbols=[a.el];
  if(a.iso)symbols.push(a.iso+a.el);
  if(a.el==='H'&&(a.iso===2||a.iso===3))symbols.push(a.iso===2?'D':'T');
  const hyd=h?'H'+(h>1?h:''):'';
  const signs=[''],n=Math.abs(a.charge),sign=a.charge>0?'+':'-';
  if(n)signs.push(sign.repeat(n),n+sign,sign+n);
  const dots=[''];
  if(a.rad)dots.push('·'.repeat(a.rad),'•'.repeat(a.rad));
  for(const symbol of symbols) {
    const cores=[symbol+hyd,hyd+symbol];
    if(a.el!=='H'||!h)cores.push(symbol);
    if(a.el==='H'&&h===1&&!a.iso)cores.push('H2');
    for(const core of cores)for(const s of signs)for(const d of dots)
      if(word===core+s+d||word===core+d+s||word===s+core+d)return true;
  }
  return false;
}

const radicals={None:0,Doublet:1,Triplet:2,Singlet:0};
const stereoType={Unspecified:0,Absolute:0,Abs:0,And:1,Or:-1};
const QUERY=['Substituents','SubstituentsUpTo','SubstituentsExactly','FreeSites','Unsaturated','UnsaturatedBonds','RingBondCount','AbnormalValence','ReactionStereo','RxnStereo','ReactionChange','ImplicitHydrogens','Translation','IsotopicAbundance','ElementList','GenericList','LinkCountLow','LinkCountHigh'];

function placeOf(n,near) {
  if(n.hasAttribute('p')){const [x,y]=coords(n,'p',2);return {x,y};}
  if(n.hasAttribute('xyz')){const [x,y]=coords(n,'xyz',3);return {x,y};}
  return near;
}
// One drawn atom. Its label text is applied once the bonds are known.
function readAtom(ctx,n,type,at) {
  const el=symbolOf(int(n,'Element',6,1,118)),label=nodeText(n,ctx.native);
  const node=identity(n),charge=checkedCharge(int(n,'Charge',0,-1e6,1e6),node);
  const a={x:at.x,y:at.y,el,charge,iso:int(n,'Isotope',0,0,MAX_ISO),rad:field(ctx,n,'Radical',radicals,'None','data'),hc:int(n,'NumHydrogens',null,0,MAX_ATOM_H),node};
  if(attr(n,'Radical')==='Singlet')ctx.singlets.add(a.node);
  if(yes(n,'NeedsClean')&&a.hc!=null)ctx.requestedClean.add(a.node);
  const list=type==='ElementList'&&elementList(attr(n,'ElementList'));
  if(QUERY.some(k=>n.hasAttribute(k)&&attr(n,k)!=='no'&&!(list&&k==='ElementList')))ctx.note('query');
  const color=inkOf(ctx,n,ctx.colors[label?.color]),hl=ctx.colors[int(n,'highlightColor',-1,-1)];
  if(color)a.color=color;
  if(hl)a.hl=hl;
  if(label?.bold)a.bold=true;
  const cip=attr(n,'AS');
  if(cip==='R'||cip==='S')ctx.cip.set(a.node,cip);
  const sg=field(ctx,n,'EnhancedStereoType',stereoType,'Unspecified','stereo'),g=int(n,'EnhancedStereoGroupNum',null,0);
  if(type!=='Element'&&type!=='LinkNode'){
    if(list&&(a.iso||a.rad||a.hc!=null))ctx.note('query');
    const shown=(label?.look||attr(n,'GenericNickname','')).trim()||(type==='ElementList'?'['+words(n,'ElementList').join(',')+']':'R');
    Object.assign(a,{el:'C',charge:0,iso:0,rad:0,hc:null,size:label?.size,caption:shown.slice(0,MAX_ATOM_LABEL),left:!!label?.left,sided:!!label?.sided,stacked:!!label?.stacked,generic:type==='GenericNickname',unnamed:!label?.text&&!n.hasAttribute('GenericNickname')});
    if(list){
      a.cdElements=list.list;a.caption=list.label;a.generic=true;a.sided=false;a.charge=charge;
      ctx.note('keptquery');
    }else if(type==='ElementList'||type==='ElementListNickname')ctx.note('query');
  }else if(label?.text)a.shown=[label.text,label.look];
  if(sg){
    if(g&&!a.caption)a.mdlRelative=sg*g;else ctx.note('stereo');
  }
  return a;
}

const displays={Solid:'',WedgeBegin:'wedge',WedgeEnd:'wedge',WedgedHashBegin:'hashw',WedgedHashEnd:'hashw',
  Bold:'bold',Hash:'hash',Dash:'dash',Wavy:'wavy',HollowWedgeBegin:'wedge',HollowWedgeEnd:'wedge',WavyWedgeBegin:'wavy',WavyWedgeEnd:'wavy',Dot:'dash',DashDot:'dash'};
const orders={'1':1,'2':2,'3':3,'1.5':1.5,dative:9,'0.5':.5,'2.5':2,'3.5':3,'4':3,'4.5':3,'5':3,'5.5':3,'6':3,ionic:'ionic',hydrogen:'hydrogen',threecenter:'threecenter'};
function edge(ctx,b,refs) {
  const B=int(b,'B',null,1,4294967295),E=int(b,'E',null,1,4294967295);
  if(B==null||E==null||B===E||!refs.has(B)||!refs.has(E))invalid();
  if(['Query','QueryType','BondQuery'].some(k=>b.hasAttribute(k)))ctx.note('query');
  const raw=attr(b,'Order','1').trim();
  let order=Object.hasOwn(orders,raw)?orders[raw]:undefined;
  let query=false;
  if(order===undefined){
    // several allowed orders make a query: draw the first of them
    const first=raw.split(/\s+/);
    if(!first[0]||first.some(w=>/[^\w.]/.test(w)))invalid();
    query=first.length>1||raw==='any';
    if(!query)ctx.note('order');
    order=orders[first[0]]===1.5||first.length>1?Math.max(1,Math.floor(Number(orders[first[0]])||1)):1;
  }else if(['2.5','3.5','4','4.5','5','5.5','6'].includes(raw))ctx.note('order');
  // (a delocalised bond is drawn by its ring, whatever its line style says)
  const display=order===1.5?'Solid':attr(b,'Display','Solid');
  let stereo=Object.hasOwn(displays,display)?displays[display]:undefined;
  if(stereo===undefined){ctx.note(display==='Query'?'query':'bond');stereo='';}
  else if(/^(Hollow|Wavy).|^Dot$|^DashDot$/.test(display))ctx.note('bond');
  if(order===2&&stereo==='wavy')stereo='either';
  if(stereo&&stereo!=='either'&&typeof order==='number'&&order!==1&&order!==.5){ctx.note('bond');stereo='';}
  if(order!==1.5&&attr(b,'Display2','Solid')!=='Solid')ctx.note('bond');
  const flip=display.endsWith('End');
  const e={id:int(b,'id',null,1,4294967295),a:flip?E:B,b:flip?B:E,order,stereo,
    dbl:field(ctx,b,'DoublePosition',doublePosition,'Auto','bond'),color:inkOf(ctx,b),hl:ctx.colors[int(b,'highlightColor',-1,-1)]};
  if(b.hasAttribute('Z')){
    const z=attr(b,'Z').trim();
    if(/^[+-]?\d+$/.test(z)&&+z>=-32768&&+z<=32767)e.crossingZ=+z;
    else ctx.note('bond');
  }
  for(const [name,key] of bondDimensions)if(b.hasAttribute(name))
    (e.dimensions??={})[key]=number(attr(b,name),0,1e4);
  if(b.hasAttribute('BondSpacingAbs'))(e.dimensions??={}).absolute=number(attr(b,'BondSpacingAbs'),0,1e4);
  const rawLine=attr(b,'Display','Solid').replace(/End$/,'Begin');
  const topology=attr(b,'Topology'),reaction=attr(b,'RxnParticipation',attr(b,'ReactionParticipation'));
  const extraLine=(order===1.5||!stereo||/^(Hollow|Wavy).|^Dot$|^DashDot$/.test(display))?rawLine:null;
  e.detail=bondDetails({order:order===1.5?1:order,stereo},{
    base:order===1.5?1:order,line:stereo,order:raw,topology,reaction,
    display:extraLine,second:attr(b,'Display2')
  });
  if(query||topology&&topology!=='Unspecified')ctx.note((!query||e.detail?.order)&&(!topology||e.detail?.topology)?'keptquery':'query');
  if(reaction&&reaction!=='Unspecified'&&!e.detail?.reaction)ctx.note('query');
  const num=k=>int(b,k,null,0,65535);
  e.numA=num(flip?'EndExternalNum':'BeginExternalNum');e.numB=num(flip?'BeginExternalNum':'EndExternalNum');
  // the character of a label it starts at
  e.charA=num(flip?'EndAttach':'BeginAttach');e.charB=num(flip?'BeginAttach':'EndAttach');
  return e;
}

// Nodes and bonds of one <fragment>. A contracted label keeps its own little
// graph (`inner`), used later as its definition or expanded in place.
function readGraph(f,ctx,near=null) {
  const nodes=new Map(),bonds=[],refs=new Set();
  for(const n of children(f,'n')){
    const id=identity(n),type=attr(n,'NodeType','Element'),sub=children(n,'fragment')[0];
    let at=placeOf(n,near),inner=null;
    if(sub&&(type==='Fragment'||type==='Nickname'||type==='Unspecified')){
      // some programs give only the atoms inside a label their positions
      inner=readGraph(sub,ctx,at);
      at??=[...inner.nodes.values()].find(k=>k.type==='atom'&&k.at)?.at;
    }
    if(!at&&type!=='ExternalConnectionPoint')invalid();
    refs.add(id);
    if(type==='ExternalConnectionPoint'){nodes.set(id,{id,type:'port',at,num:int(n,'ExternalConnectionNum',null,0,65535)});continue;}
    if(type==='MultiAttachment'||type==='VariableAttachment'){nodes.set(id,{id,type:'centre',at,to:ids(n,'Attachments'),variable:type==='VariableAttachment'});continue;}
    const item={id,type:'atom',at,labelType:type,atom:readAtom(ctx,n,type==='Fragment'||type==='Nickname'?'Label':type,at)};
    // These two lists are positional. Dropping even one malformed ID can
    // reverse an asymmetric group (e.g. –CH2O–) without changing its formula.
    if(inner)Object.assign(item,{inner,order:words(n,'BondOrdering').map(Number),ports:words(sub,'ConnectionOrder').map(Number)});
    nodes.set(id,item);
  }
  for(const b of children(f,'b'))bonds.push(edge(ctx,b,refs));
  return {nodes,bonds};
}

// The inner graph of a label as [atoms, bonds, ports]: ports are the atoms its
// outside bonds lead to, in order. null when it cannot be read that way.
function contents(item) {
  const {nodes,bonds}=item.inner,ports=[...nodes.values()].filter(n=>n.type==='port');
  const numbered=new Map();
  if(ports.length>1){
    // An external connection number names a point. Its position in
    // ConnectionOrder can be different, e.g. both lists are reversed.
    const numbers=new Map(),used=new Set();
    for(const p of ports)if(p.num){
      if(used.has(p.num))invalid();
      used.add(p.num);numbers.set(p.id,p.num);
    }
    if(used.size&&used.size<ports.length){
      if(ports.length-used.size===1&&[...used].every(n=>n<=ports.length)){
        let free=1;while(used.has(free))free++;
        numbers.set(ports.find(p=>!p.num).id,free);
      }else if(!item.ports.length)invalid();
    }
    if(item.ports.length){
      const order=new Map(item.ports.map((id,i)=>[id,i]));
      if(order.size!==ports.length||order.size!==item.ports.length||ports.some(p=>!order.has(p.id)))invalid();
      ports.sort((p,q)=>order.get(p.id)-order.get(q.id));
    }else if(numbers.size)ports.sort((p,q)=>numbers.get(p.id)-numbers.get(q.id));
    ports.forEach((p,k)=>{if(numbers.has(p.id))numbered.set(numbers.get(p.id),k);});
  }
  const links=new Map(),inside=[];
  for(const b of bonds){
    const a=nodes.get(b.a).type==='port',z=nodes.get(b.b).type==='port';
    if(!a&&!z){inside.push(b);continue;}
    const port=a?b.a:b.b;
    links.set(port,links.has(port)||a&&z?null:a?b.b:b.a);
  }
  const to=ports.map(p=>links.get(p.id)??null);
  return {atoms:[...nodes.values()].filter(n=>n.type==='atom'),bonds:inside,to,ports,numbered};
}

const connected=(atoms,bonds)=>{
  if(!atoms.length)return false;
  const near=new Map(atoms.map(n=>[n.id,[]])),seen=new Set([atoms[0].id]);
  for(const b of bonds){near.get(b.a)?.push(b.b);near.get(b.b)?.push(b.a);}
  for(const id of seen)for(const k of near.get(id)||[])seen.add(k);
  return seen.size===atoms.length;
};

const plainSigns=text=>text.replace(/[−–]/g,'-');

// The atom inside a label that each of its bonds in `g` leads to, or null when
// the file has no connection point for one of them.
function ends(g,item) {
  const {to,numbered}=contents(item),out=new Map(),first=item.inner.nodes.get(to[0]);
  const own=g.bonds.filter(b=>b.a===item.id||b.b===item.id);
  const order=new Map(item.order.map((id,i)=>[id,i]));
  if(to.length>1&&order.size){
    const valid=new Set(own.map(b=>b.id));
    if(order.size!==item.order.length||item.order.some(id=>!valid.has(id)))invalid();
  }
  // all of them lead to one metal: so do any more bonds
  const metal=first?.type==='atom'&&to.every(id=>id===to[0])&&!valenceList(first.atom.el,first.atom.charge);
  // Reserve explicit assignments first. In XML a numbered bond may follow
  // one with no number. Neither can consume the other's attachment point.
  const used=new Set(),slots=new Map();
  for(const b of own){
    const num=b.a===item.id?b.numA:b.numB,i=order.get(b.id);
    const k=num?(numbered.size?numbered.get(num):num-1):i;
    if(num&&k==null)invalid();
    if(k==null)continue;
    if(to.length>1&&(k>=to.length||used.has(k)||i!=null&&i!==k))invalid();
    slots.set(b,k);used.add(k);
  }
  if(!metal&&own.length>to.length)return null;
  if(slots.size&&slots.size<own.length&&to.length-used.size>1&&!metal)invalid();
  let next=0;
  for(const b of own){
    while(used.has(next))next++;
    const id=to[slots.get(b)??next++]??(metal?to[0]:null);
    if(id==null||!item.inner.nodes.has(id))return null;
    out.set(b,id);
  }
  return out;
}

// The page does not show cis and trans at a double bond to a label whose atom
// has others behind it, nor a centre inside that a bond of the page belongs to:
// both stay open (see label-places.js). Only a centre at the first atom, with one
// bond of the page, is told by the definition alone.
// ports: the places the bonds of the label lead to; spots: those of its atoms,
// with the neighbour of the first one at (0, 0). Returns the bonds of the
// definition, and how much is left open.
const WEDGE=/^(?:wedge|hashw)$/;
function openStereo(g,item,edges,own,ports,spots) {
  let hidden=0;
  const at=(list,id)=>list.filter(e=>e.a===id||e.b===id),far=(e,id)=>e.a===id?e.b:e.a;
  const alone=own.filter(b=>ports.get(b)===0).length===1;
  // what stands on the other end of a double bond: two alike (CMe2=) have no sides
  const sides=b=>{
    const x=far(b,item.id),rest=at(g.bonds,x).filter(e=>e!==b).map(e=>g.nodes.get(far(e,x)));
    return rest.length>0&&!(rest.length===2&&rest.every(n=>n.atom&&!n.inner&&!n.atom.caption&&at(g.bonds,n.id).length===1&&n.atom.el===rest[0].atom.el));
  };
  for(const b of own){
    if(!at(edges,ports.get(b)).length)continue;
    if(b.order===2&&b.stereo!=='either'&&sides(b))hidden++;
    if(b.order!==1||!WEDGE.test(b.stereo)||b.a!==item.id)continue;
    // a wedge from the label to its neighbour becomes one of the definition
    const next=ports.get(b)===0&&alone&&foldWedge(b.stereo,at(edges,0),spots);
    if(next)edges=edges.map(e=>e===next.edge?next.to:WEDGE.test(e.stereo)&&e.a===0?{...e,stereo:''}:e);
    else hidden++;
  }
  if(own.length<2)return {edges,hidden};
  const held=new Set(ports.values()),end=i=>at(edges,i).length===1&&!held.has(i);
  const inRing=e=>{const seen=new Map([[e.a,0]]);for(const [i,d] of seen)for(const k of at(edges,i))if(k!==e&&d<7&&!seen.has(far(k,i)))seen.set(far(k,i),d+1);return seen.has(e.b);};
  const kept=edges.map(e=>{
    const centre=WEDGE.test(e.stereo)&&held.has(e.a)&&!(e.a===0&&alone),double=e.order===2&&e.stereo!=='either'&&(held.has(e.a)||held.has(e.b))&&!end(e.a)&&!end(e.b)&&!inRing(e);
    if(centre||double)hidden++;
    return centre?{...e,stereo:''}:double?{...e,stereo:'either'}:e;
  });
  return {edges:kept,hidden};
}

// The handedness of a centre with three or four neighbours in this order, as the
// sign of a number; near 0 the drawing does not tell it. Each neighbour is its
// direction on the page with z: 1 on a wedge, -1 on a hashed one.
const height=s=>s==='wedge'?1:s==='hashw'?-1:0;
function hand(list) {
  const o=list.length>3?list[3]:{x:0,y:0,z:0},[a,b,c]=list.map(q=>({x:q.x-o.x,y:q.y-o.y,z:q.z-o.z}));
  return a.x*(b.y*c.z-b.z*c.y)-a.y*(b.x*c.z-b.z*c.x)+a.z*(b.x*c.y-b.y*c.x);
}
// The same centre said by a wedge on another of its bonds: {edge, to}, or null
// where the neighbours lie too evenly to be sure. The centre is at (1, 0).
function foldWedge(stereo,edges,spots) {
  const list=edges.map(e=>({e,d:v.norm(v.sub(spots[e.a===0?e.b:e.a],spots[0])),z:e.a===0?height(e.stereo):0}));
  if(list.length<2||list.length>3||list.some(n=>n.e.order!==1))return null;
  const told=z=>hand([{x:-1,y:0,z:z[0]},...list.map((n,i)=>({...n.d,z:z[i+1]}))]),want=told([height(stereo),...list.map(n=>n.z)]);
  let best=null;
  for(const [i,n] of list.entries())for(const s of ['wedge','hashw']){
    const got=told([0,...list.map((_,k)=>k===i?height(s):0)]);
    if(got*want>0&&Math.abs(got)>.2&&(!best||Math.abs(got)>best.size))best={size:Math.abs(got),edge:n.e,to:{...n.e,a:0,b:n.e.a===0?n.e.b:n.e.a,stereo:s}};
  }
  return Math.abs(want)>.2?best:null;
}

// Atoms inside a label without a place of their own: in a zigzag behind the
// first one. null for a ring.
function zigzag(n,edges) {
  const at=[{x:0,y:0}],turn=[0],list=[0],near=i=>edges.filter(e=>e.a===i||e.b===i).map(e=>e.a===i?e.b:e.a);
  if(edges.length!==n-1)return null;
  for(const i of list){
    const next=near(i).filter(j=>!at[j]);
    next.forEach((j,k)=>{
      const way=next.length===1?(turn[i]>0?-60:60):[60,-60,0,120][k]??0;
      const to=(turn[i]+way)*DEG;
      at[j]={x:at[i].x+Math.cos(to),y:at[i].y+Math.sin(to)};turn[j]=turn[i]+way;list.push(j);
    });
  }
  return list.length===n?at:null;
}

// The first atom is the external attachment. Identical composition is
// insufficient (e.g. n-propyl and isopropyl). A bounded comparison that
// cannot prove equivalence falls back to the explicit nested definition.
function sameAbbreviation(mol,atoms,bonds){
  if(!mol||mol.atoms.length!==atoms.length||mol.bonds.length!==bonds.length||
     atoms.length>200||bonds.some(e=>e.stereo)||mol.bonds.some(e=>e.stereo))return false;
  function prep(at,bs){
    const adj=at.map(()=>new Map());
    for(const e of bs){if(!adj[e.a]||!adj[e.b]||adj[e.a].has(e.b))return null;
      adj[e.a].set(e.b,e.order);adj[e.b].set(e.a,e.order);}
    const key=at.map((x,i)=>[x.el,x.charge||0,x.iso||0,...[...adj[i].values()].sort()].join('/'));
    return {adj,key};
  }
  const a=prep(atoms,bonds),b=prep(mol.atoms,mol.bonds);
  if(!a||!b||a.key[0]!==b.key[0]||[...a.key].sort().join(';')!==[...b.key].sort().join(';'))return false;
  const walk=new Set([0]);
  for(const i of walk)for(const j of a.adj[i].keys())walk.add(j);
  if(walk.size!==atoms.length)return false;
  const order=[...walk],mapped=new Map([[0,0]]),used=new Set([0]);
  let budget=4000;
  function extend(k){
    if(k===order.length)return true;
    const i=order[k],seen=[...a.adj[i]].filter(([j])=>mapped.has(j));
    for(const j of b.adj[mapped.get(seen[0][0])].keys()){
      if(--budget<0)return false;
      if(used.has(j)||a.key[i]!==b.key[j]||seen.some(([q,o])=>b.adj[j].get(mapped.get(q))!==o))continue;
      mapped.set(i,j);used.add(j);
      if(extend(k+1))return true;
      mapped.delete(i);used.delete(j);
    }
    return false;
  }
  return extend(1);
}

// A label is kept as the author drew it, with its structure as the definition;
// a built-in abbreviation needs no definition of its own. With several bonds
// `places` tells the atom of the definition each of them leads to.
function definition(ctx,g,item) {
  const own=g.bonds.filter(b=>b.a===item.id||b.b===item.id);
  if(!own.length||item.atom.unnamed)return null;
  const {atoms,bonds,to,ports}=contents(item),text=plainSigns(item.atom.caption),many=own.length>1||to.length>1;
  const targets=many?ends(g,item):null,neighbour=b=>b&&g.nodes.get(b.a===item.id?b.b:b.a)?.at;
  if(many?!targets||to.some(id=>id==null):!to.length)return null;
  // the definition starts where the text does: at the bond on that side
  // (with two bonds to one atom it cannot stay a label)
  if(new Set(own.map(b=>b.a===item.id?b.b:b.a)).size<own.length)return null;
  const side=b=>{const d=v.sub(neighbour(b)||item.at,item.at);return d.x/(v.len(d)||1)*(item.atom.left?1:-1);};
  // (in a file of the program itself the atoms stand in their order)
  const start=own.reduce((p,q)=>side(q)>side(p)?q:p),first=many&&ctx.native&&atoms.length?atoms[0].id:many&&side(start)>.2?targets.get(start):to[0];
  const parent=neighbour(many?own.find(b=>targets.get(b)===first):own[0]);
  // a label the editor knows stands for itself when its graph is incomplete
  const label=item.atom.left?labelFromLeft(text):text,known=many?null:resolveAbbr(label)||resolveAbbr(text),whole=connected(atoms,bonds);
  if(known&&!whole)return {label:known.left===text&&text!==known.key?known.key:label};
  if(to[0]==null||!whole||!atoms.length||atoms.some(n=>n.inner||n.atom.caption||n.atom.rad||n.atom.mdlRelative)||bonds.some(b=>typeof b.order!=='number'))return null;
  const list=[atoms.find(n=>n.id===first),...atoms.filter(n=>n.id!==first)];
  if(!list[0])return null;
  const index=new Map(list.map((n,i)=>[n.id,i]));
  let edges=bonds.map(b=>({a:index.get(b.a),b:index.get(b.b),order:b.order,stereo:b.stereo}));
  if(edges.some(e=>e.a==null||e.b==null))return null;
  if(edges.some(e=>e.order===1.5)){
    const mol=list.map(n=>({...n.atom,aromatic:edges.some(e=>e.order===1.5&&(list[e.a]===n||list[e.b]===n)),bracket:n.atom.hc!=null,hcount:n.atom.hc||0}));
    edges=edges.map(e=>({...e,aromatic:e.order===1.5,order:e.order===1.5?1:e.order}));
    if(!kekulize({atoms:mol,bonds:edges},false,ctx))return null;
  }
  if(many&&(parseLabel(text)?.kind==='element'||own.some(b=>b.order===1.5)))return null;
  const ab=known;
  if(ab&&!ab.nick){
    if(sameAbbreviation(abbrMol(ab),list.map(n=>n.atom),edges))return {label:ab.left===text&&text!==ab.key?ab.key:label};
  }
  // frame: the neighbour at (0, 0), the first atom at (1, 0)
  const length=places=>edges.length?edges.reduce((t,e)=>t+v.dist(places[e.a],places[e.b]),0)/edges.length:1;
  let places=list.map(n=>n.at),unit=length(places);
  if(!(unit>1e-3)){places=zigzag(list.length,edges);if(!places)return null;unit=1;}
  const o=places[0],clear=p=>p&&v.dist(p,o)>unit*.05&&v.sub(o,p);
  // The label's own connection point says where the neighbour was when the group
  // was drawn. The neighbour on the page does too, unless the file keeps the atoms
  // inside the label somewhere else. (One without a place got that of the label.)
  const port=ports[Math.max(0,to.indexOf(first))].at,told=port&&v.dist(port,item.at)>1e-6&&v.dist(port,o)>unit*.3&&v.dist(port,o)<unit*3;
  const from=told?port:!many&&parent?v.add(parent,v.sub(o,item.at)):parent;
  // (where the first atom lies on its neighbour: away from the atoms behind it)
  const d=places[0]===list[0].at&&(clear(from)||clear(ports[0].at))||edges.filter(e=>e.a===0||e.b===0).reduce((t,e)=>v.add(t,v.norm(v.sub(places[e.a===0?e.b:e.a],o))),{x:0,y:0}),L=v.len(d),c=L>1e-6?d.x/L:1,s=L>1e-6?d.y/L:0;
  const r=x=>Math.round(x*1e4)/1e4+0,spots=places.map(p=>{const x=(p.x-o.x)/unit,y=(p.y-o.y)/unit;return {x:r(1+x*c+y*s),y:r(y*c-x*s)};});
  let hidden;
  ({edges,hidden}=openStereo(g,item,edges,own,new Map(own.map(b=>[b,index.get(targets?targets.get(b):first)])),spots));
  // Keep the entered spelling. Determine the hidden side only after the ports are known.
  const {body}=splitCharge(label),sign=label.slice(body.length),other=labelText(label,atomKind({label}),true).text;
  const left=item.atom.left?text:(many&&other===body&&formulaComposition(body)?reverseLabel(body):other)+sign;
  const nick=cleanNick({atoms:list.map((n,i)=>[n.atom.el,n.atom.charge,n.atom.iso,spots[i].x,spots[i].y]),
    bonds:edges.map(e=>[e.a,e.b,e.order,...(NICK_STEREO[e.order]?.includes(e.stereo)?[e.stereo]:[])]),...(left!==label?{left}:{}),
    ...(many?{links:[...to,...[...targets.values()].slice(to.length)].map(id=>index.get(id))}:{})});
  let key=label;
  if(nick&&own.length===2&&own.every(b=>b.order===1)){
    const pair=linkerText(nick);
    if(pair&&text===pair[item.atom.left?1:0]){
      key=pair[0];
      if(pair[1]!==key)nick.left=pair[1];else delete nick.left;
    }
  }
  return nick&&{label:key,nick,hidden,places:targets&&new Map([...targets].map(([b,id])=>[b,index.get(id)]))};
}

// Which of `labels` can be drawn out where they stand: label → the atom for each
// of its bonds. Their atoms need a place of their own, at the usual distances;
// any other label stays as the author drew it. Of the residues of a chain (Gly,
// Cys …) all are drawn out, or none.
function drawnOut(g,labels,usual) {
  const out=new Map(),named=labels.filter(item=>(parseLabel(item.atom.caption)?.kind??'generic')==='generic'),atoms=[...g.nodes.values()].filter(n=>n.type==='atom'&&n.at);
  for(const item of labels){
    const to=ends(g,item),own=contents(item);
    if(own.atoms.some(n=>n.inner||n.atom.caption))continue; // (FMOC as F–M–O–C)
    const size=own.atoms.length>1?median(own.bonds.map(b=>v.dist(item.inner.nodes.get(b.a).at,item.inner.nodes.get(b.b).at))):usual;
    if(to&&size>usual*.5&&size<usual*1.7)out.set(item,to);
  }
  const reach=usual*.42;
  for(let again=true;again&&out.size;){
    again=false;
    const where=(item,b)=>out.has(item)?item.inner.nodes.get(out.get(item).get(b)).at:item.at;
    const spots=atoms.flatMap(item=>out.has(item)?contents(item).atoms.map(n=>({item,at:n.at})):[{item,at:item.at}]),bad=new Set();
    const lines=[];
    for(const b of g.bonds){
      const A=g.nodes.get(b.a),B=g.nodes.get(b.b);
      if(A.type!=='atom'||B.type!=='atom'||!A.at||!B.at)continue;
      const p=where(A,b),q=where(B,b),d=v.dist(p,q);
      lines.push({p,q,of:[A,B]});
      if(d>Math.max(usual*1.8,v.dist(A.at,B.at)*1.2))for(const item of [A,B])bad.add(item);
    }
    for(const item of out.keys())for(const b of contents(item).bonds)lines.push({p:item.inner.nodes.get(b.a).at,q:item.inner.nodes.get(b.b).at,of:[item]});
    spots.forEach((s,i)=>{
      if(!out.has(s.item)||bad.has(s.item))return;
      if(spots.some((q,j)=>j!==i&&v.dist(s.at,q.at)<reach)||lines.some(l=>v.dist(l.p,s.at)>.01&&v.dist(l.q,s.at)>.01&&pointSegDist(s.at,l.p,l.q).d<reach*.6))bad.add(s.item);
    });
    if(named.some(item=>bad.has(item)||!out.has(item)))for(const item of named)bad.add(item);
    for(const item of bad)if(out.delete(item))again=true;
  }
  return out;
}

// Put one <fragment> into the document; returns the ids of its atoms.
function attach(doc,f,ctx) {
  const graph=readGraph(f,ctx),made=[],byNode=ctx.atoms;
  const strokes=[];
  const degree=new Map();
  for(const b of graph.bonds)for(const id of [b.a,b.b])degree.set(id,(degree.get(id)||0)+1);
  const links=[];
  const add=item=>{
    const {x,y,hc,shown,caption:word,left,sided,stacked,generic,node,unnamed,bold,size,...props}=item.atom;
    const a=doc.addAtom(x,y,props);
    if(stacked)ctx.stacked.add(a);
    if(bold)ctx.note('text');
    made.push(a.id);byNode.set(node,a.id);
    if(shown)ctx.labels.set(a,shown);
    if(hc!=null)ctx.hydrogens.set(a,hc);
    if(word)ctx.captions.set(a,{text:word,left,generic,sided});
    return a;
  };
  const plain=graph.bonds.map(b=>[graph.nodes.get(b.a),graph.nodes.get(b.b)]).filter(([p,q])=>[p,q].every(k=>k.type==='atom'&&k.at&&!k.inner)).map(([p,q])=>v.dist(p.at,q.at)).filter(d=>d>1e-3);
  const usual=plain.length?median(plain):doc.style.bondLength;
  // which atom of an expanded label a bond is attached to
  const place=(g,outer)=>{
    const at=new Map(),bonds=new Map(),defs=new Map();
    for(const b of g.bonds)for(const id of [b.a,b.b])bonds.set(id,(bonds.get(id)||0)+1);
    const labels=[...g.nodes.values()].filter(item=>item.type==='atom'&&item.inner&&!(outer&&!degree.get(item.id)&&item.atom.caption));
    for(const item of labels){const def=definition(ctx,g,item);if(def)defs.set(item,def);}
    // (one whose stereochemistry would be lost is better drawn out; in a file of the
    // program itself it has been a label before)
    const opened=drawnOut(g,labels.filter(item=>!defs.get(item)||defs.get(item).hidden&&!ctx.native),usual);
    for(const item of opened.keys())defs.delete(item);
    for(const item of g.nodes.values()){
      if(item.type!=='atom')continue;
      const n=outer?degree.get(item.id)||0:bonds.get(item.id)||0;
      if(!item.inner){
        if(outer&&!n&&item.atom.caption&&!item.atom.cdElements&&!(parseLabel(item.atom.caption)?.kind==='element')){
          // a reagent typed as an atom label stands alone: plain text
          loneLabel(doc,item,ctx);
          continue;
        }
        at.set(item.id,()=>a.id);
        const a=add(item);
        // In OpenDraw's own writer NeedsClean distinguishes inferred H
        // from an author's fixed count, even when both are currently zero.
        // Do not infer an H lock for external files or inner label atoms.
        if(outer&&ctx.native&&item.atom.hc!=null&&!ctx.requestedClean.has(item.id))
          setImportedH(a,item.atom.hc);
        continue;
      }
      if(!n&&outer&&item.atom.caption){loneLabel(doc,item,ctx);continue;}
      const def=defs.get(item);
      if(def){
        const a=add({atom:{...item.atom,caption:undefined}});
        a.label=def.label;if(def.nick)a.nick=def.nick;
        if(def.hidden)ctx.note('hidden',def.hidden,a.id);
        if(item.atom.sided)ctx.sided.push([a,item.atom.left]);
        at.set(item.id,()=>a.id);
        continue;
      }
      const twice=bonds.get(item.id)>new Set(g.bonds.filter(b=>b.a===item.id||b.b===item.id).map(b=>b.a===item.id?b.b:b.a)).size;
      const to=opened.get(item)||(item.atom.unnamed||twice?ends(g,item):null);
      if(!to&&!item.atom.unnamed){
        const a=add(item),kind=parseLabel(item.atom.caption)?.kind;
        at.set(item.id,()=>a.id);
        if(n<2)continue; // read like a label without a structure
        ctx.captions.get(a).kept=true;
        if(kind!=='element')ctx.note(kind==='formula'||kind==='abbr'?'kept':'named');
        continue;
      }
      const inner=place(item.inner,false),first=contents(item).to[0]??item.inner.nodes.keys().next().value;
      ctx.note('expanded');ctx.expanded++;
      at.set(item.id,bond=>inner.get(to?.get(bond)??first)?.(bond));
    }
    // where the file puts the atom behind each bond of a centre next to such a label
    for(const item of g.nodes.values()){
      const own=g.bonds.filter(b=>b.a===item.id||b.b===item.id);
      if(item.type!=='atom'||item.inner||own.length<3||own.length>4||!own.some(b=>b.a===item.id&&WEDGE.test(b.stereo)))continue;
      const near=own.map(b=>{const n=g.nodes.get(b.a===item.id?b.b:b.a),to=defs.get(n)?.places&&ends(g,n)?.get(b);return {b,at:to!=null?n.inner.nodes.get(to).at:n.at,held:to!=null};});
      if(near.some(n=>n.held)&&near.every(n=>n.at))ctx.centres.push({at:item.at,id:at.get(item.id)(),near});
    }
    const aromatic=[];
    for(const b of g.bonds){
      const A=g.nodes.get(b.a),B=g.nodes.get(b.b);
      if(A.type==='port'||B.type==='port')continue;
      if(A.type==='centre'||B.type==='centre'){links.push({g,at,b,A,B});continue;}
      const i=at.get(b.a)?.(b),j=at.get(b.b)?.(b);
      if(i==null||j==null)continue;
      if(typeof b.order==='string'||b.order===.5){links.push({ends:[[i],[j]],style:b.order==='hydrogen'?'hbond':'dash',color:b.color,cdLink:b.order});continue;}
      if((i===j||doc.bondBetween(i,j))&&(A.inner||B.inner)){ctx.note('bond');continue;}
      if(i===j||doc.bondBetween(i,j))invalid();
      const bd=doc.addBond(i,j,{order:b.order===1.5?1:b.order,stereo:b.stereo,dbl:b.dbl,...(b.color?{color:b.color}:{}),...(b.hl?{hl:b.hl}:{})});
      if(!bd)invalid();
      if(b.dimensions)strokes.push([bd,b.dimensions]);
      if(b.detail)bd.cdBond=b.detail;
      for(const [item,id,char] of [[A,i,b.charA],[B,j,b.charB]]){
        const place=defs.get(item)?.places?.get(b);
        if(place)setEnd(bd,id,place,0);
        else if(char!=null&&item.atom.caption&&bonds.get(item.id)>1&&char!==(item.atom.left?item.atom.size-1:0))ctx.near.push([bd,id]);
      }
      ctx.bondNodes.set(b.id,bd.id);
      if(b.crossingZ)ctx.crossingZ.set(bd.id,b.crossingZ);
      if(b.order===1.5)aromatic.push(bd);
    }
    if(aromatic.length)kekuleBonds(doc,aromatic,ctx);
    return at;
  };
  const at=place(graph,true);
  for(const l of links){
    if(l.ends){ctx.later.push(()=>doc.addGraphic('link',{a:l.ends[0],b:l.ends[1],style:l.style,color:l.color,cdLink:l.cdLink}));continue;}
    const centre=l.A.type==='centre'?l.A:l.B,other=centre===l.A?l.B:l.A;
    if(other.type!=='atom'){ctx.note('attribute');continue;}
    const id=(l.at||at).get(other.id)?.(l.b);
    if(centre.variable)ctx.note('variable');
    ctx.later.push(()=>{
      const to=centre.to.map(n=>byNode.get(n)).filter(x=>x!=null&&x!==id);
      if(id==null||!to.length)return ctx.note('attribute');
      // the bond may be drawn either way: a dative one starts at its donor
      const donorIsCentre=l.b.order===9&&l.g.nodes.get(l.b.a)===centre;
      doc.addGraphic('link',{a:donorIsCentre?to:[id],b:donorIsCentre?[id]:to,style:l.b.order===9?'arrow':l.b.stereo==='dash'?'dash':'solid',color:l.b.color});
    });
  }
  if(made.length>4000)limit();
  for(const id of made)if(doc.degree(id)>32)limit();
  ownSize(doc,f,made,ctx.styleBatch);
  for(const [bond,dimensions] of strokes)restoreBondStyle(doc,ctx,bond,dimensions);
  // atom numbers, (R) and (S), or the words of a query shown beside an atom or bond
  const seen=el=>attr(el,'Visible','yes')!=='no';
  for(const el of [...children(f,'n'),...children(f,'b')])for(const tag of children(el,'objecttag').filter(seen))
    for(const t of children(tag,'t').filter(t=>seen(t)&&t.hasAttribute('p')))ctx.tags.push(caption(doc,t,ctx));
  return made;
}

// A wider stroke is not a stereo instruction. Resolve local paper
// dimensions only after the size of the whole fragment is known.
function restoreBondStyle(doc,ctx,bond,dimensions) {
  const base=doc.styleOf(bond),next={...base};
  let changed=false,loss=false;
  const apply=(key,value)=>{
    if(value==null)return;
    const [lo,hi]=NUM_RANGE[key];
    if(value<lo||value>hi){loss=true;return;}
    if(Math.abs(base[key]-value)>=.00005){next[key]=value;changed=true;}
  };
  for(const [,key] of bondDimensions)if(key!=='bondSpacing')apply(key,dimensions[key]);
  // CDX 0x0822 is an absolute distance and takes precedence over 0x0804
  // (a percentage of BondLength), including in mixed-scale drawings.
  let spacing=dimensions.bondSpacing;
  if(dimensions.absolute!=null){
    const [lo,hi]=NUM_RANGE.bondSpacing,pct=100*dimensions.absolute/next.bondLength;
    const rounded=Math.max(lo,Math.min(hi,pct));
    if(Math.abs(pct-rounded)*next.bondLength/100<=.0001)spacing=rounded;
    else loss=true;
  }
  apply('bondSpacing',spacing);
  if(loss)ctx.note('bond');
  if(!changed)return;
  const key=[bond.sid||'',...bondDimensions.map(([,k])=>next[k])].join(':');
  let sid=ctx.strokeStyles.get(key);
  if(!sid){
    ctx.graphBudget.take('entities');
    sid=doc.ensureStyle(makeStyle({...next,id:'cdw-'+Math.round(next.lineWidth*10000)}),ctx.styleBatch);
    ctx.strokeStyles.set(key,sid);
  }
  bond.sid=sid;
}

// A structure drawn smaller or larger than the document's style: its labels have
// another size, or its bonds another width, all of them the same.
function ownSize(doc,f,made,styleBatch) {
  const one=list=>list.length&&list.every(x=>Math.abs(x-list[0])<.05*list[0]+.005)?list[0]:null,base=doc.style;
  const sizes=children(f,'n').map(n=>children(children(n,'t')[0]||n,'s').filter(s=>s.hasAttribute('size'))).filter(s=>s.length).map(s=>Math.max(...s.map(x=>number(attr(x,'size'),0,1e4))));
  const widths=k=>{
    const values=children(f,'b').map(b=>b.hasAttribute(k)?number(attr(b,k),0,1e4):base[k[0].toLowerCase()+k.slice(1)]);
    const [lo,hi]=NUM_RANGE[k[0].toLowerCase()+k.slice(1)];
    if(values.some(v=>v<lo||v>hi||Math.abs(v-values[0])>=.00005))return null;
    return values[0]??null;
  };
  const label=one(sizes),line=widths('LineWidth');
  if(!(label&&Math.abs(label/base.labelSize-1)>.03)&&!(line&&Math.abs(line/base.lineWidth-1)>.03))return;
  const next=scaledStyle(base,label?label/base.labelSize:line/base.lineWidth),bonds=doc.bondsWithin(new Set(made));
  for(const k of ['LineWidth','BoldWidth','MarginWidth','HashSpacing','BondSpacing'])next[k[0].toLowerCase()+k.slice(1)]=widths(k)??base[k[0].toLowerCase()+k.slice(1)];
  if(bonds.length)next.bondLength=Math.round(doc.medianBondLength(made)*100)/100;
  const sid=doc.ensureStyle(makeStyle(next),styleBatch);
  for(const id of made)doc.atoms.get(id).sid=sid;
  for(const b of bonds)b.sid=sid;
}

// A reagent typed as a label without bonds: the text as it stands on the page.
function loneLabel(doc,item,ctx) {
  const node=ctx.labelNode.get(item.id),size=doc.style.labelSize;
  const t=node?caption(doc,node,ctx):doc.addText(item.at.x,item.at.y-size*.6,item.atom.caption,{size,chem:true,align:'center'});
  if(t&&node?.hasAttribute('BoundingBox')){const b=coords(node,'BoundingBox',4);t.align='left';t.x=Math.min(b[0],b[2]);}
  if(t&&item.atom.color&&!t.runs?.length)t.color=item.atom.color;
  if(!t||t.text!==item.atom.caption)return;
  // Standalone labels remain editable captions, distinct from reagent
  // molecules. Keep only a connected, well-defined nested graph, if any.
  if(item.atom.generic||!item.inner&&item.labelType==='Unspecified')t.cdLabel={kind:item.labelType,label:t.text};
  else if(item.inner){
    const {atoms,bonds,ports}=contents(item),byId=new Map(atoms.map((a,i)=>[a.id,i]));
    if(!atoms.length||atoms.length>200||ports.length||atoms.length!==item.inner.nodes.size||
       atoms.some(n=>n.inner||n.atom.caption&&!n.atom.generic||n.atom.rad||n.atom.mdlRelative)||
       bonds.some(b=>b.detail||![1,2,3].includes(b.order))||!connected(atoms,bonds)){ctx.note('data');return;}
    const o=atoms[0].at,scale=doc.style.bondLength;
    const def={atoms:atoms.map(n=>[n.atom.el,n.atom.charge,n.atom.iso,(n.at.x-o.x)/scale,(n.at.y-o.y)/scale]),
      bonds:bonds.map(b=>[byId.get(b.a),byId.get(b.b),b.order,b.stereo])};
    const names=atoms.map(n=>n.atom.generic?n.atom.caption:null);
    const d=freeLabel({...t,cdLabel:{kind:item.labelType,label:t.text,def,hc:atoms.map(n=>n.atom.hc),...(names.some(Boolean)?{names}:{})}});
    if(d)t.cdLabel=d;else ctx.note('data');
  }
}

// Require actual closed aromatic systems, never turn a query or an isolated
// fractional bond into an ordinary double bond.
function kekuleBonds(doc,list,ctx) {
  if(list.length>256)limit();
  const near=new Map();
  for(const b of list)for(const [i,j] of [[b.a,b.b],[b.b,b.a]]){if(!near.has(i))near.set(i,[]);near.get(i).push(j);}
  const closed=({a,b})=>{
    const seen=new Set([a]);
    for(const i of seen)for(const j of near.get(i))if(!(i===a&&j===b))seen.add(j);
    return seen.has(b);
  };
  const index=new Map([...near.keys()].map((id,i)=>[id,i]));
  const atoms=[...index.keys()].map(id=>doc.atoms.get(id));
  // bonds leaving the system count towards the valences
  const edges=list.map(b=>({a:index.get(b.a),b:index.get(b.b),order:1,aromatic:true,bd:b}));
  const all=atoms.map(a=>({...a,aromatic:true,bracket:ctx.hydrogens.has(a),hcount:ctx.hydrogens.get(a)||0}));
  for(const [i,a] of atoms.entries())for(const n of doc.neighbors(a.id))if(!index.has(n.atom.id)){edges.push({a:i,b:all.length,order:n.bond.order===9?1:n.bond.order,aromatic:false});all.push({...n.atom,aromatic:false,bracket:true,hcount:0});}
  // (the carbon of Cp⁻ keeps its lone pair: tried where the plain way has no answer)
  const solved=()=>kekulize({atoms:all,bonds:edges},true,ctx)||kekulize({atoms:all,bonds:edges,guessNH:true},true,ctx);
  if(!list.every(closed)||atoms.some(a=>a.label||a.rad||!['C','N','S','O','P','B','Se'].includes(a.el))||!solved()){ctx.note('aromatic',list.length);return;}
  for(const e of edges)if(e.bd){
    e.bd.order=e.order;
    const d=e.bd.cdBond;
    if(d){delete e.bd.cdBond;const rest=bondDetails(e.bd,{...d,base:e.order,order:null,display:null,second:null});if(rest)e.bd.cdBond=rest;}
  }
  doc.touch();
  const set=new Set(list.map(b=>b.id));
  ctx.later.push(()=>{for(const r of analyze(doc).rings.list)if(r.bonds.every(id=>set.has(id))&&r.atoms.length<=60)markRing(doc,r.atoms,{circle:true});});
}
// a ring has one object for its colour and its circle
function markRing(doc,atoms,look) {
  const same=[...doc.graphics.values()].find(g=>g.kind==='ring'&&g.atoms.length===atoms.length&&atoms.every(id=>g.atoms.includes(id)));
  if(!same)return doc.addGraphic('ring',{atoms,...look});
  doc.touch();
  return Object.assign(same,look);
}

// ------------------------------------------------------------------ text
function caption(doc,node,ctx) {
  if(attr(node,'Visible','yes')==='no')return null;
  const styled=children(node,'s');
  if(styled.length>MAX_TEXT_RUNS)limit();
  const [x,y]=coords(node,'p',2),runs=[];
  let text='',size,chem=false;
  const base=textDefaults(node);
  if(!styled.length)styled.push(node);
  else if(Array.from(node.childNodes).some(child=>child.nodeType===3&&child.textContent.trim()))invalid();
  for(const s of styled){
    const word=s.textContent.replace(/\r\n?/g,'\n');
    if(!word)continue;
    const value=(key,fallback)=>textStyleValue(s,key,base[key]??String(fallback));
    const px=number(value('size',doc.style.captionSize),0.5,2000);
    if(size==null)size=Math.max(2,Math.min(400,px));
    else if(Math.abs(px-size)>.01)ctx.note('size',1,node);
    const face=number(value('face',0),0,65535,true);
    if(face&~99)ctx.note('text',1,node);
    const pos=face&96;
    if(pos===96)chem=true;
    const font=ctx.fonts.get(number(value('font',0),0,65535,true));
    let color=ctx.colors[number(value('color',0),0,65535,true)];
    if(ctx.dark&&color==='#ffffff')color=null;
    const run={start:text.length,end:text.length+word.length};
    // Coalesce the fallback spans written by our own exporter without
    // losing explicit typeface choices from another application.
    if(font&&font!==doc.style.captionFont&&(!ctx.native||[...word].some(ch=>documentFontFace(doc.style.captionFont,ch)!==font)))run.font=font;
    if(color&&color!=='#000000')run.color=color;
    if(face&1)run.bold=true;
    if(face&2)run.italic=true;
    if(pos===32||pos===64)run.script=pos===32?'sub':'super';
    else if(pos===0&&/\d/.test(word))run.script='normal';
    runs.push(run);
    text+=word;
    if(text.length>100000)limit();
  }
  if(!text.trim())return null;
  if(attr(node,'FrameType','None')!=='None')ctx.note('text',1,node);
  const rotation=int(node,'RotationAngle',0,-2147483648,4294967295)/65536;
  const rad=rotation*Math.PI/180;
  const just=base.align??attr(node,'LabelJustification','Left');
  const align={Center:'center',Right:'right'}[just]||'left';
  const props={size,chem:chem&&!/[\\_^]/.test(text),align,runs,rotation};
  // Keep uniform formatting as editable paragraph defaults. Otherwise
  // replacing a digit in a coloured reaction time resets only that digit.
  if(node.parentNode?.localName!=='n'){
    const visible=runs.filter(r=>/[^\n]/.test(text.slice(r.start,r.end)));
    for(const k of ['bold','italic','color','font']){
      const v=visible[0]?.[k];
      if(v==null||!visible.every(r=>r[k]===v))continue;
      props[k]=v;
      for(const r of runs)delete r[k];
    }
  }
  if(!props.chem)for(const r of runs)if(r.script==='normal')delete r.script;
  const lh=base.height??'auto';
  if(/^\d+(\.\d+)?$/.test(lh)&&Number(lh)>1)props.lineHeight=Number(lh)/size;
  if(node.hasAttribute('WordWrapWidth')&&number(attr(node,'WordWrapWidth'),0,1e6)>0)props.maxWidth=Math.min(10000,number(attr(node,'WordWrapWidth'),0,1e6));
  return doc.addText(x+ASCENT*size*Math.sin(rad),y-ASCENT*size*Math.cos(rad),text,props);
}

// ------------------------------------------------------------------ arrows, curves and shapes
const heads={Full:'Full',HalfLeft:'HalfLeft',HalfRight:'HalfRight',None:'None',Unspecified:'None'};
// line style of an object: {dash, bold, wavy, double}
const lineOf=node=>{const t=attr(node,'LineType','Solid');return {dash:/Dashed|Dotted/.test(t),bold:/Bold/.test(t),wavy:/Wavy/.test(t),double:/Double/.test(t)};};
// Never discard a failed-reaction marker while interpreting line styles,
// arrowheads or a legacy graphic that accompanies a modern arrow.
const noGoMark=node=>{const m=attr(node,'NoGo','None');return m==='Cross'||m==='Hash'?m:!/^(?:None|Unspecified)$/.test(m)?'Hash':/\bNoGo\b/.test(attr(node,'ArrowType',''))?'Cross':'';};

// points of an elliptical arc as cubic pieces: centre, half axes, from, to (rad)
function arcPath(c,a,b,t0,t1) {
  const n=Math.max(1,Math.ceil(Math.abs(t1-t0)/(Math.PI/2)-1e-6)),d=(t1-t0)/n,k=4/3*Math.tan(d/4);
  const P=t=>v.add(c,v.add(v.mul(a,Math.cos(t)),v.mul(b,Math.sin(t)))),D=t=>v.add(v.mul(a,-Math.sin(t)),v.mul(b,Math.cos(t)));
  const p0=P(t0),out=[p0.x,p0.y];
  for(let i=0;i<n;i++){
    const s=t0+i*d,e=s+d,p=P(s),q=P(e),c1=v.add(p,v.mul(D(s),k)),c2=v.sub(q,v.mul(D(e),k));
    out.push(c1.x,c1.y,c2.x,c2.y,q.x,q.y);
  }
  return out;
}
const reversed=pts=>{const out=[];for(let i=pts.length-2;i>=0;i-=2)out.push(pts[i],pts[i+1]);return out;};
const bend=(p,q,c)=>{const d=v.sub(q,p);return v.cross(d,v.sub(c,p))/(v.dot(d,d)||1);};
const lookOf=(ctx,node,line=lineOf(node))=>{
  const M=metrics(ctx.style),color=inkOf(ctx,node);
  return {...(color?{color}:{}),...(line.dash?{dash:'dash'}:{}),...(line.bold?{lw:M.bold}:{})};
};

// A drawn curve as an arrow (one head, gently bent) or as a free curve.
function curveObject(doc,ctx,node,pts,head,tail,closed=false,fill=null) {
  const line=lineOf(node),look=lookOf(ctx,node,line);
  if(head==='None'&&tail!=='None'){pts=reversed(pts);[head,tail]=[tail,'None'];}
  const both=tail!=='None',half=head==='HalfLeft'||head==='HalfRight';
  if(noGoMark(node))ctx.note('arrow');
  if(!closed&&!both&&head!=='None'&&pts.length===8&&!line.dash&&!line.bold){
    const p={x:pts[0],y:pts[1]},q={x:pts[6],y:pts[7]},c1={x:pts[2],y:pts[3]},c2={x:pts[4],y:pts[5]};
    const A=v.sub(v.mul(c1,1.5),v.mul(p,.5)),B=v.sub(v.mul(c2,1.5),v.mul(q,.5)),L=v.dist(p,q),u=v.sub(q,p);
    const curv=L>.1?bend(p,q,A):9;
    // a symmetrical quadratic: the same curve as the editor's bent arrow
    if(L>.1&&v.dist(A,B)<.08+L*.002&&Math.abs(v.dot(v.sub(A,p),u)/v.dot(u,u)-.5)<.025&&Math.abs(curv)<=1.51){
      const right=head==='HalfRight',flat=Math.abs(curv)<1e-4;
      if(half&&!flat&&right!==(curv<0))ctx.note('arrow');
      const r=doc.addArrow(p.x,p.y,q.x,q.y,{kind:half?'fishhook':'curved',curv:flat?0:Math.max(-1.5,Math.min(1.5,curv)),...(right&&flat?{flatHeadRight:true}:{}),...(look.color?{color:look.color}:{})});
      return {arrow:r};
    }
  }
  const kind={Full:'end',HalfLeft:'left',HalfRight:'right'}[head];
  return {graphic:doc.addGraphic('path',{pts,closed,...(kind&&!closed?{head:both&&kind==='end'?'both':kind}:{}),...look,...(fill?{fill,...(line.dash?{}:{line:false,color:undefined})}:{})})};
}

function arrowObject(doc,ctx,node) {
  let p=point3(node,'Tail3D'),q=point3(node,'Head3D');
  let head=field(ctx,node,'ArrowheadHead',heads,'None','arrow'),tail=field(ctx,node,'ArrowheadTail',heads,'None','arrow');
  const line=lineOf(node),look=lookOf(ctx,node,line),mark=noGoMark(node),color=look.color?{color:look.color}:{};
  const turn=node.hasAttribute('AngularSize')?number(attr(node,'AngularSize'),-3600,3600):0;
  if(Math.abs(turn)>1&&node.hasAttribute('Center3D')&&node.hasAttribute('MajorAxisEnd3D')&&node.hasAttribute('MinorAxisEnd3D')){
    const c=point3(node,'Center3D'),a=v.sub(point3(node,'MajorAxisEnd3D'),c),b=v.sub(point3(node,'MinorAxisEnd3D'),c),r=v.sub(p,c);
    if(v.len(a)>.01&&v.len(b)>.01){
      const t0=Math.atan2(v.dot(r,b)/v.dot(b,b),v.dot(r,a)/v.dot(a,a)),t1=t0-turn*DEG;
      const round=Math.abs(v.len(a)/v.len(b)-1)<.02,one=(head==='None')!==(tail==='None');
      const mid=v.add(c,v.add(v.mul(a,Math.cos((t0+t1)/2)),v.mul(b,Math.sin((t0+t1)/2)))),sag=v.dist(mid,v.mid(p,q)),L=v.dist(p,q);
      if(one&&round&&!line.dash&&!line.bold&&L>.1&&2*sag/L<=1.5){
        // a circular arc under half a turn is the editor's bent arrow
        let curv=2*sag/L*Math.sign(v.cross(v.sub(q,p),v.sub(mid,p)));
        if(head==='None'){[p,q]=[q,p];head=tail;curv=-curv;}
        const fish=head!=='Full',right=head==='HalfRight';
        if(mark||(fish&&right!==(curv<0)))ctx.note('arrow');
        return {arrow:doc.addArrow(p.x,p.y,q.x,q.y,{kind:fish?'fishhook':'curved',curv,...color})};
      }
      return curveObject(doc,ctx,node,arcPath(c,a,b,t0,t1),head,tail);
    }
  }
  // a shaft without a head is a line, unless something else makes it an arrow
  if(head==='None'&&tail==='None'&&(mark||ctx.stepArrows.has(int(node,'id',0,1,4294967295))))head='Full';
  if(head==='None'&&tail==='None'){
    if(v.dist(p,q)<.01)return {};
    if(line.double)ctx.note('shape');
    return {graphic:doc.addGraphic('line',{x1:p.x,y1:p.y,x2:q.x,y2:q.y,...look,lw:undefined,...(line.wavy?{style:'wavy'}:line.bold?{style:'bold'}:{})})};
  }
  if(head==='None'){[p,q]=[q,p];[head,tail]=[tail,'None'];}
  const both=tail!=='None',full=head==='Full',type=attr(node,'ArrowheadType','Solid');
  if(both&&full!==(tail==='Full'))ctx.note('arrow');
  let kind=both?(full?'resonance':'equil'):(full?'arrow':'fishhook');
  const wide=line.double||int(node,'ArrowShaftSpacing',0)>100,more={};
  if(mark){
    if(kind!=='arrow')ctx.note('arrow');
    // the editor uses a crossed shaft for both no-reaction styles
    if(mark==='Hash'||line.dash||line.bold||wide)ctx.note('arrow');
    kind='noreact';
  }else if(kind==='arrow'){
    if(yes(node,'Dipole'))kind='dipole';
    else if(type==='Angle'&&wide)kind='retro';
    else if(type==='Hollow')kind='block';
    else if(line.dash)kind='dashed';
    if(kind!=='retro'&&(type==='Angle'||wide&&type==='Solid')||(line.dash&&kind!=='dashed')||line.bold||line.wavy)ctx.note('arrow');
  }else{
    if(kind==='equil'){const ratio=int(node,'ArrowEquilibriumRatio',100,0,100000);if(ratio>100)more.bias='forward';else if(ratio&&ratio<100)more.bias='reverse';}
    if(line.dash||line.bold||line.wavy||type!=='Solid')ctx.note('arrow');
    if(kind==='fishhook'&&head==='HalfRight')more.flatHeadRight=true;
  }
  return {arrow:doc.addArrow(p.x,p.y,q.x,q.y,{kind,...more,...color})};
}

// <graphic GraphicType="Line"> as older programs write arrows
const legacyArrows={'':null,NoHead:null,FullHead:'arrow',Equilibrium:'equil',Resonance:'resonance',RetroSynthetic:'retro',HalfHead:'fishhook',Hollow:'block',Dipole:'dipole'};
// Never infer an arrow from an unmarked T or merge lines that a user
// restyled or moved. CDXML coordinates are written to 0.01 pt. Compare
// both endpoints of the cap with the renderer, including short shafts.
function inhibitionPair(doc,ctx,group) {
  if (group.children.length!==2 || !group.hasAttribute('id') || group.attributes.length!==2) return;
  const name=attr(group,'Name'),local=name!==inhibitionGroupName;
  let style=doc.style;
  if (local) {
    if (name.length>48) return;
    const parts=name.split('/');
    if (parts.length!==3) return;
    // Only the two bounded dimensions affect this arrow. A clamped,
    // missing or non-canonical value must not turn graphics into an arrow.
    style=makeStyle({...doc.style,id:'scaled',name:'CDXML',bondLength:+parts[1],lineWidth:+parts[2]});
    if (inhibitionMarker(style)!==name) return;
  }
  const [shaft,cap]=group.children;
  const widths=local||shaft.hasAttribute('LineWidth')||cap.hasAttribute('LineWidth');
  for (const line of [shaft,cap]) {
    if (line.localName!=='graphic' || line.children.length || attr(line,'GraphicType')!=='Line' ||
        !line.hasAttribute('id') || !line.hasAttribute('BoundingBox') ||
        line.hasAttribute('LineWidth')!==widths ||
        line.attributes.length!==3+Number(line.hasAttribute('color'))+Number(widths)) return;
  }
  if (attr(shaft,'color')!==attr(cap,'color')) return;
  const [x2,y2,x1,y1]=coords(shaft,'BoundingBox',4);
  const [stem,expected]=arrowGeometry(doc,{kind:'inhibit',x1,y1,x2,y2},style).items;
  if (!expected) return;
  if (widths && !(Math.abs(+attr(shaft,'LineWidth')-stem.w)<.0002 &&
                  Math.abs(+attr(cap,'LineWidth')-expected.w)<.0002)) return;
  const actual=coords(cap,'BoundingBox',4);
  if ([expected.x2,expected.y2,expected.x1,expected.y1].some((v,i)=>Math.abs(v-actual[i])>.025)) return;
  const color=inkOf(ctx,shaft);
  return {x1,y1,x2,y2,kind:'inhibit',...(color?{color}:{}),...(local?{sid:doc.ensureStyle(style,ctx.styleBatch)}:{})};
}

function legacyArrow(doc,ctx,node) {
  const [x2,y2,x1,y1]=coords(node,'BoundingBox',4),mark=noGoMark(node),line=lineOf(node),look=lookOf(ctx,node,line);
  const key=attr(node,'ArrowType','').trim().split(/\s+/).filter(t=>t!=='NoGo').join(' ')||(mark?'FullHead':'');
  let kind=legacyArrows[key];
  if(kind===undefined){ctx.note('arrow');kind='arrow';}
  if(!kind&&!mark)return {graphic:doc.addGraphic('line',{x1,y1,x2,y2,...look,lw:undefined,...(line.wavy?{style:'wavy'}:line.bold?{style:'bold'}:{})})};
  if(mark){if(kind!=='arrow'||line.dash||line.bold)ctx.note('arrow');kind='noreact';}
  else if(line.dash&&kind==='arrow')kind='dashed';
  else if(line.dash||line.bold)ctx.note('arrow');
  return {arrow:doc.addArrow(x1,y1,x2,y2,{kind,...(look.color?{color:look.color}:{})})};
}

function curveNode(doc,ctx,node) {
  const p=words(node,'CurvePoints').map(s=>number(s)),n=p.length/6;
  if(!Number.isInteger(n)||n<2||n>2000){ctx.leave('curve');return {};}
  const type=int(node,'CurveType',0),closed=!!(type&1)||yes(node,'Closed'),pts=[p[2],p[3]];
  for(let i=1;i<n;i++)pts.push(p[6*i-2],p[6*i-1],p[6*i],p[6*i+1],p[6*i+2],p[6*i+3]);
  if(closed)pts.push(p[6*n-2],p[6*n-1],p[0],p[1],p[2],p[3]);
  const head=node.hasAttribute('ArrowheadHead')?field(ctx,node,'ArrowheadHead',heads,'None','arrow'):type&8?'Full':type&32?'HalfLeft':'None';
  const tail=node.hasAttribute('ArrowheadTail')?field(ctx,node,'ArrowheadTail',heads,'None','arrow'):type&16?'Full':type&64?'HalfLeft':'None';
  if(type&(256|512))ctx.note('shape');
  if(!node.hasAttribute('LineType')&&type&6)node.setAttribute('LineType',type&4?'Bold':'Dashed');
  const filled=type&(128|256)||/Filled|Shaded/.test(attr(node,'FillType',''));
  return curveObject(doc,ctx,node,pts,head,tail,closed,closed&&filled?inkOf(ctx,node)||'#000000':null);
}

const soft=c=>'#'+[1,3,5].map(i=>Math.round(255-(255-parseInt(c.slice(i,i+2),16))*.35).toString(16).padStart(2,'0')).join('');
// the box of a rectangle or oval: centre, sides and turn
function boxOf(node) {
  if(node.hasAttribute('Center3D')&&node.hasAttribute('MajorAxisEnd3D')&&node.hasAttribute('MinorAxisEnd3D')){
    const c=point3(node,'Center3D'),a=v.sub(point3(node,'MajorAxisEnd3D'),c),b=v.sub(point3(node,'MinorAxisEnd3D'),c);
    if(v.len(a)>.05&&v.len(b)>.05)return {...c,w:2*v.len(a),h:2*v.len(b),rot:Math.atan2(a.y,a.x)/DEG};
  }
  const [x1,y1,x2,y2]=coords(node,'BoundingBox',4);
  return {x:(x1+x2)/2,y:(y1+y2)/2,w:Math.abs(x2-x1),h:Math.abs(y2-y1)};
}
function shapeNode(doc,ctx,node,kind) {
  const type=attr(node,kind==='rect'?'RectangleType':'OvalType',''),box=boxOf(node),color=inkOf(ctx,node),M=metrics(ctx.style);
  if(kind==='ellipse'&&/Circle/.test(type)&&!node.hasAttribute('Center3D')){const [x,y,cx,cy]=coords(node,'BoundingBox',4),r=Math.hypot(x-cx,y-cy);Object.assign(box,{x:cx,y:cy,w:2*r,h:2*r});}
  if(!(box.w>.3||box.h>.3))return {};
  if(/Shadow|Shaded/.test(type))ctx.note('shape');
  const white=ctx.colors[int(node,'color',0)]==='#ffffff',ink=white?'#ffffff':color||'#000000',fill=/Filled/.test(type)?ink:/Shaded/.test(type)?soft(ink):null;
  return {graphic:doc.addGraphic(kind,{...box,w:Math.max(.5,box.w),h:Math.max(.5,box.h),...(color&&!white?{color}:{}),...(fill?{fill,...(/Dashed|Bold/.test(type)?{}:{line:/Shaded/.test(type)})}:{}),
    ...(/Dashed/.test(type)?{dash:'dash'}:{}),...(/Bold/.test(type)?{lw:M.bold}:{}),
    ...(kind==='rect'&&/RoundEdge/.test(type)?{r:node.hasAttribute('CornerRadius')?M.lw*number(attr(node,'CornerRadius'),0,1e5)/100:M.bl*.35}:{})}),filled:!!fill};
}
const orbitals={s:'s',oval:'oval',lobe:'lobe',p:'p',hybridPlus:'hybrid',hybridMinus:'hybrid',dz2Plus:'dz2',dz2Minus:'dz2',dxy:'d'};
function orbitalNode(doc,ctx,node) {
  const m=/^(s|oval|lobe|p|hybridPlus|hybridMinus|dz2Plus|dz2Minus|dxy)(Shaded|Filled)?$/.exec(attr(node,'OrbitalType','p'));
  const [x1,y1,x2,y2]=coords(node,'BoundingBox',4),type=orbitals[m?.[1]]||'p',color=inkOf(ctx,node);
  if(!m)ctx.note('shape');
  if(type==='oval'){
    const box=boxOf(node);
    if(!node.hasAttribute('Center3D'))Object.assign(box,{x:x2,y:y2,w:2*Math.hypot(x1-x2,y1-y2),h:Math.hypot(x1-x2,y1-y2)});
    const fill=m[2]==='Filled'?color||'#000000':m[2]?soft(color||'#808080'):null;
    return {graphic:doc.addGraphic('ellipse',{...box,...(color?{color}:{}),...(fill?{fill}:{})})};
  }
  const L=Math.hypot(x1-x2,y1-y2);
  if(L<.2)return {};
  return {graphic:doc.addGraphic('orbital',{type,x:x2,y:y2,size:type==='s'?2*L:L,rot:type==='s'?0:Math.atan2(y1-y2,x1-x2)/DEG+90,
    shade:m?.[2]==='Filled'?'solid':m?.[2]==='Shaded'||['hybrid','d','dz2'].includes(type)?'grey':'none',...(/Minus$/.test(m?.[1]||'')?{flip:true}:{}),...(color?{color}:{})})};
}
const symbols={LonePair:'lone-pair',Electron:'electron',RadicalCation:'radical-cation',RadicalAnion:'radical-anion',CirclePlus:'circle-plus',CircleMinus:'circle-minus',Dagger:'dagger',DoubleDagger:'ddagger'};
const signs={Plus:'+',Minus:'−',Racemic:'(±)',Absolute:'Abs',Relative:'Rel'};
function symbolNode(doc,ctx,node) {
  const type=attr(node,'SymbolType','LonePair'),[x1,y1,x2,y2]=coords(node,'BoundingBox',4),color=inkOf(ctx,node);
  const target=children(node,'represent').map(r=>[attr(r,'attribute'),ctx.atoms.get(int(r,'object',null,1,4294967295))]).find(([,id])=>doc.atoms.has(id));
  if(target){
    // charge and radical signs are drawn from the atom itself; electron pairs
    // become part of it
    const a=doc.atoms.get(target[1]);
    if(type==='LonePair'){a.lp=Math.min(MAX_LONE_PAIRS,(a.lp||0)+1);return {};}
    if(target[0]==='Charge'&&a.charge||target[0]==='Radical'&&a.rad)return {};
  }
  const across=Math.abs(x1-x2)>Math.abs(y1-y2);
  // ChemDraw writes the centre first (an electron pair: second)
  const at=type==='LonePair'?{x:x2,y:y2}:ctx.chemdraw||across?{x:x1,y:y1}:{x:(x1+x2)/2,y:(y1+y2)/2};
  if(signs[type]){
    const size=type==='Plus'||type==='Minus'?Math.max(Math.hypot(x1-x2,y1-y2),doc.style.bondLength*.8):doc.style.captionSize;
    return {text:doc.addText(at.x,at.y-(ASCENT-.33)*size,signs[type],{size,align:'center',chem:false,...(color?{color}:{})})};
  }
  if(!symbols[type]){ctx.note('shape');return {};}
  // the box runs from the centre to three quarters of the text size
  const reach=Math.hypot(x1-x2,y1-y2)/(type==='LonePair'?.375:.75),size=reach>3&&reach<60&&(ctx.native||type!=='LonePair')?Math.round(reach*10)/10:metrics(ctx.style).size;
  return {graphic:doc.addGraphic('symbol',{type:symbols[type],x:at.x,y:at.y,size,...(type==='LonePair'?{rot:Math.atan2(y1-y2,x1-x2)/DEG+90}:{}),...(color?{color}:{})})};
}
function bracketNode(doc,ctx,node) {
  const type=attr(node,'BracketType','SquarePair'),[x1,y1,x2,y2]=coords(node,'BoundingBox',4),color=inkOf(ctx,node),M=metrics(ctx.style);
  const style=/Round/.test(type)?'round':/Curly/.test(type)?'curly':'square';
  if(!/^(Round|Square|Curly)(Pair)?$/.test(type))ctx.note('shape');
  const tag=children(node,'objecttag').filter(t=>attr(t,'Visible','yes')!=='no').flatMap(t=>children(t,'t')).find(t=>attr(t,'Visible','yes')!=='no');
  const mark=tag?tag.textContent.trim().slice(0,40):'',look={style,...(color?{color}:{}),...(mark?{sub:mark}:{})};
  const pair=/Pair$/.test(type)||!/^(?:Round|Square|Curly)$/.test(type)&&Math.abs(x1-x2)>1&&Math.abs(y1-y2)>1;
  if(pair)return {graphic:doc.addGraphic('bracket',{x:(x1+x2)/2,y:(y1+y2)/2,w:Math.max(1,Math.abs(x1-x2)),h:Math.max(1,Math.abs(y1-y2)),...look})};
  // one side: it opens to the right of the direction it is drawn in
  const d={x:x2-x1,y:y2-y1},L=v.len(d);
  if(L<.5)return {};
  const w=M.bl*.8,open={x:-d.y/L,y:d.x/L},rot=Math.atan2(open.y,open.x)/DEG,side=Math.abs(rot)>90.01?'right':'left';
  const g=doc.addGraphic('bracket',{x:(x1+x2)/2+open.x*w/2,y:(y1+y2)/2+open.y*w/2,w,h:L,side,rot:side==='right'?rot+180:rot,...look});
  if(g)ctx.sides.set(int(node,'id',null,1,4294967295)??-ctx.sides.size-1,{g,x:(x1+x2)/2,y:(y1+y2)/2,h:L,turn:(g.rot||0)*DEG,group:node.parentNode,pattern:attr(node,'PolymerRepeatPattern','')});
  return {graphic:g};
}
// Two facing single brackets are one pair here: first those ChemDraw lists as
// one repeat unit, then those that stand level with nothing like them between.
// A tilted pair is level along its own axis.
const along=(a,b)=>v.rot({x:b.x-a.x,y:b.y-a.y},-a.turn);
const facing=(a,b)=>{
  if(a.g.side!=='left'||b.g.side!=='right'||Math.abs(a.h-b.h)>=2||a.g.style!==b.g.style||(a.g.color||'')!==(b.g.color||'')||a.group!==b.group||Math.abs(Math.sin((a.turn-b.turn)/2))>.02)return false;
  const d=along(a,b);
  return d.x>0&&Math.abs(d.y)<1;
};
function joinBrackets(doc,a,b,mark='') {
  Object.assign(a.g,{x:(a.x+b.x)/2,y:(a.y+b.y)/2,w:v.dist(a,b),h:(a.h+b.h)/2});
  delete a.g.side;
  const text=a.g.sub||b.g.sub||mark.slice(0,40);
  if(text)a.g.sub=text;
  doc.graphics.delete(b.g.id);
  a.done=b.done=true;
}
function repeatGroup(doc,ctx,group,list,mark,ancestors){
  const multiple=attr(group,'BracketUsage')==='MultipleGroup';
  const label=mark||list.find(s=>s.g.sub)?.g.sub||'n';
  if(multiple&&!/^[1-9]\d{0,5}$/.test(label))return false;
  const patterns=new Set([attr(group,'PolymerRepeatPattern',''),...list.map(x=>x.pattern)].filter(Boolean));
  if(patterns.size>1||new Set(list.map(s=>s.g.style)).size>1)return false;
  // Per CDX Polymer_RepeatPattern (0x0A25), absence for a linear
  // SRU means head to tail. MultipleGroup specifies a count, not a pattern.
  const connect=({HeadToTail:'HT',HeadToHead:'HH',EitherUnknown:'EU'})[[...patterns][0]||(multiple?'EitherUnknown':'HeadToTail')];
  if(!['HT','HH','EU'].includes(connect)||!validRepeatLabel(label)||doc.repeatUnits.length>=MAX_SRU||
     (attr(group,'PolymerFlipType','Unspecified')!=='Unspecified'&&attr(group,'PolymerFlipType')!=='NoFlip'))return false;
  const all=words(group,'BracketedObjectIDs').map(Number);
  if(!all.length||all.some(i=>!ctx.atoms.has(i)&&!ctx.bondNodes.has(i)))return false;
  const atoms=all.filter(i=>ctx.atoms.has(i)).map(i=>ctx.atoms.get(i)),chosen=new Set(atoms);
  if(ancestors.length>=8||doc.repeatUnits.some(u=>!ancestors.includes(u)&&u.atoms.some(i=>chosen.has(i))))return false;
  const parent=ancestors.at(-1);
  if(parent){
    const inside=new Set(parent.atoms);
    if(chosen.size>=inside.size||atoms.some(i=>!inside.has(i)))return false;
  }
  const shape=list[0]?.g.style;
  if(multiple&&connect!=='EU')return false;
  const unit={atoms,label,connect,...(multiple?{multiple:true}:{}),...(shape&&shape!=='square'?{shape}:{})},[info]=inspectUnits(doc,[unit]);
  if(!info.valid)return false;
  for(const id of all)if(ctx.bondNodes.has(id)){
    const b=doc.bonds.get(ctx.bondNodes.get(id));
    if(!b||!chosen.has(b.a)||!chosen.has(b.b))return false;
  }
  const attachments=children(group,'bracketattachment');
  const links=attachments.flatMap(a=>children(a,'crossingbond'));
  if(links.length){
    const declared=new Set();
    for(const c of links){
      const bid=ctx.bondNodes.get(int(c,'BondID',null,1,4294967295));
      const inner=ctx.atoms.get(int(c,'InnerAtomID',null,1,4294967295));
      if(declared.has(bid)||!info.cross.some(x=>x.id===bid&&x.inside===inner))return false;
      declared.add(bid);
    }
    if(declared.size!==2)return false;
  }
  if((attachments.length&&list.length!==2)||new Set(list).size!==list.length)return false;
  for(const side of list){side.done=true;doc.graphics.delete(side.g.id);}
  doc.repeatUnits.push(unit);return true;
}
function pairBrackets(doc,ctx,group,ancestors=[]) {
  const list=children(group,'bracketattachment').map(a=>ctx.sides.get(int(a,'GraphicID',null,1,4294967295))).filter(s=>s&&!s.done);
  const usage=attr(group,'BracketUsage'),multiple=usage==='MultipleGroup';
  const count=int(group,'RepeatCount',0,0);
  const mark=multiple?String(count):attr(group,'SRULabel',count>1?attr(group,'RepeatCount'):'')||'';
  if(usage==='SRU'||multiple){
    if(ancestors&&(!multiple||count>0)&&repeatGroup(doc,ctx,group,list,mark,ancestors)){
      const next=[...ancestors,doc.repeatUnits.at(-1)];
      for(const child of children(group,'bracketedgroup'))pairBrackets(doc,ctx,child,next);
      return;
    }
    ctx.note('sru');
  }
  if(group.getElementsByTagName('bracketedgroup').length)ctx.note('sru');
  if(list.length!==2)return;
  const [a,b]=list.sort((p,q)=>p.x-q.x);
  if(facing(a,b))joinBrackets(doc,a,b,mark);
  else if(mark&&!a.g.sub&&!b.g.sub)b.g.sub=mark.slice(0,40);
}
function pairLoose(doc,ctx) {
  const open=[...ctx.sides.values()].filter(s=>!s.done).sort((p,q)=>p.x-q.x||p.y-q.y);
  for(let i=open.length-1;i>=0;i--){
    if(open[i].done||open[i].g.side!=='left')continue;
    // the nearest one level with it, whichever way it opens
    const level=open.filter(s=>s!==open[i]&&!s.done&&s.group===open[i].group&&Math.abs(s.h-open[i].h)<2&&along(open[i],s).x>0&&Math.abs(along(open[i],s).y)<1);
    const mate=level.sort((p,q)=>along(open[i],p).x-along(open[i],q).x)[0];
    if(mate&&facing(open[i],mate))joinBrackets(doc,open[i],mate);
  }
  // our own files carry the marks of a bracket as small texts where it draws them
  if(ctx.native)for(const t of [...doc.texts.values()]){
    if(t.text.length>40||t.rotation||t.runs?.length>1||/\n/.test(t.text))continue;
    const base=t.y+ASCENT*t.size;
    find:for(const g of doc.graphics.values())if(g.kind==='bracket')for(const key of ['sub','sup']){
      if(g[key])continue;
      const at=graphicGeometry(doc,{...g,sub:undefined,sup:undefined,[key]:t.text},{itemBox:()=>null}).items.find(i=>i.t==='text');
      if(!at||Math.abs(at.x-t.x)>.1||Math.abs(at.y-base)>.1||Math.abs(at.size-t.size)>.1)continue;
      g[key]=t.text;doc.texts.delete(t.id);break find;
    }
  }
}

// ------------------------------------------------------------------ page
function readPage(page,style,ctx) {
  const doc=new Doc();doc.style=style;
  ctx.strokeStyles=new Map();ctx.styleBatch={};ctx.conditionTags=new Map();ctx.crossingZ=new Map();
  Object.assign(ctx,{style,singlets:new Set(),requestedClean:new Set(),printed:new Map(),hydrogens:new Map(),labels:new Map(),captions:new Map(),atoms:new Map(),bondNodes:new Map(),later:[],sides:new Map(),replaced:new Map(),owned:new Map(),arrows:new Map(),labelNode:new Map(),cip:new Map(),tags:[],sided:[],stacked:new Set(),near:[],centres:[]});
  for(const n of page.getElementsByTagName('n')){const t=children(n,'t')[0];if(t&&n.hasAttribute('id')&&t.hasAttribute('p'))ctx.labelNode.set(Number(n.getAttribute('id')),t);}
  const marks=[],steps=[],areas=[],pairs=[],known=new Map(),groups=[],tagOwners=[],textIds=new Map();
  // objects of a ChemDraw group stay grouped (the outermost group counts)
  const keep=(group,...objects)=>{if(group)for(const o of objects)if(o)group.push(o);};
  function scan(container,group,depth,inside=false){
    if(depth>20)limit();
    for(const el of container.children){
      if(inside&&(el.localName==='n'||el.localName==='b'))continue;
      const id=el.hasAttribute('id')?identity(el):null;
      switch(el.localName){
        case 'fragment':{
          const before=doc.texts.size,list=attach(doc,el,ctx);
          if(id)ctx.owned.set(id,list);
          tagOwners.push([el,list]);
          keep(group,...list.map(i=>doc.atoms.get(i)),...[...doc.texts.values()].slice(before));
          // atom numbers and (R) move with their structure
          const tags=ctx.tags.splice(0).filter(Boolean);
          if(!group&&tags.length&&list.length)groups.push([...list.map(i=>doc.atoms.get(i)),...tags]);
          scan(el,group,depth+1,true);
          break;
        }
        case 'group':{
          const name=attr(el,'Name','');
          if (ctx.native && (name===inhibitionGroupName || name.startsWith(inhibitionGroupName+'/'))) {
            const arrow=inhibitionPair(doc,ctx,el);
            if (arrow) { marks.push([el,group,arrow]);break; }
            ctx.note('arrow',1,el);
          }
          const own=group||[],start=own.length;
          if(!group)groups.push(own);
          scan(el,own,depth+1);
          if(id){
            const members=own.slice(start),atoms=members.filter(o=>doc.atoms.has(o.id)).map(o=>o.id);
            ctx.owned.set(id,atoms);
            // A step may reference a group rather than the displayed
            // text ID. Resolve wrappers only, never an arbitrary member
            // of a composed figure. Graphics are drawn after this pass.
            if(!atoms.length&&members.some(o=>doc.texts.has(o.id))){
              let item=el;
              while(item.localName==='group'&&item.children.length===1)item=item.firstElementChild;
              const single=item.localName==='t'&&members.length===1&&!ctx.printed.has(id);
              ctx.printed.set(id,single?members[0]:null);
            }
          }
          break;
        }
        case 't':{
          const t=caption(doc,el,ctx);
          if(id&&t){
            textIds.set(t,id);
            ctx.printed.set(id,ctx.printed.has(id)?null:t);
          }
          if(ctx.native&&id&&t){
            const tags=children(el,'objecttag').filter(x=>attr(x,'Name')===CONDITION_TAG);
            if(tags.length)ctx.conditionTags.set(t,tags.length===1&&attr(tags[0],'TagType')==='String'?attr(tags[0],'Value'):null);
          }
          keep(group,t);break;
        }
        case 'graphic':case 'arrow':case 'curve':marks.push([el,group]);if(id)known.set(id,el);break;
        case 'bracketedgroup':pairs.push(el);break;
        case 'scheme':for(const step of children(el,'step'))steps.push(step);break;
        case 'step':steps.push(el);break;
        case 'ColoredMolecularArea':areas.push(el);break;
        case 'altgroup':ctx.note('query');scan(el,group,depth+1);break;
        default:if(!SILENT.has(el.localName))ctx.leave(el.localName);
      }
    }
  }
  scan(page,null,0);
  // A later duplicate text ID invalidates its earlier wrapper aliases too.
  for(const [id,t] of ctx.printed)if(textIds.has(t)&&ctx.printed.get(textIds.get(t))!==t)ctx.printed.set(id,null);
  ctx.stepArrows=new Set(steps.flatMap(el=>ids(el,'ReactionStepArrows')));
  // Resolve aliases before drawing anything. A fallback Graphic may
  // follow the modern arrow and carry its only crossed-out marking.
  const superseded=new Set();
  for(const [el] of marks){
    const id=el.hasAttribute('id')?identity(el):null;
    if(el.hasAttribute('SupersededBy')){
      const target=known.get(int(el,'SupersededBy',null,0,4294967295));
      if(target&&!target.hasAttribute('SupersededBy')){
        const mark=noGoMark(el);
        if(mark&&!noGoMark(target)&&(target.localName!=='graphic'||attr(target,'GraphicType')==='Line'))
          target.setAttribute('NoGo',mark);
        if(id)ctx.replaced.set('node'+id,identity(target));
        if(ctx.stepArrows.has(id))ctx.stepArrows.add(identity(target));
        superseded.add(el);
      }
    }
  }
  for(const [el,group,inhibition] of marks){
    if(superseded.has(el))continue;
    const id=el.hasAttribute('id')?identity(el):null;
    ctx.mark=el;
    const made=inhibition
      ? {arrow:doc.addArrow(inhibition.x1,inhibition.y1,inhibition.x2,inhibition.y2,inhibition)}
      : markNode(doc,ctx,el);
    ctx.mark=null;
    if(made.arrow&&id)ctx.arrows.set(id,made.arrow.id);
    if(made.filled&&made.graphic&&covers(page,el,made.graphic))made.graphic.z=1;
    keep(group,made.arrow,made.graphic,made.text);
  }
  for(const f of ctx.later)f();
  joinOutlines(doc);
  for(const el of pairs)pairBrackets(doc,ctx,el);
  pairLoose(doc,ctx);
  for(const el of areas)colourArea(doc,ctx,el);
  const n=doc.atoms.size;
  if(n)finishAtoms(doc,ctx);
  receiveRecords(doc,tagOwners,ctx);
  readSteps(doc,ctx,steps);
  let next=0;
  for(const list of groups){
    const members=[...new Set(list)].filter(o=>['atoms','texts','arrows','graphics'].some(k=>doc[k].get(o.id)===o));
    const pieces=new Set(members.map(o=>doc.atoms.has(o.id)?'f'+Math.min(...doc.fragmentOf(o.id)):o.id));
    if(pieces.size<2)continue;
    next++;
    for(const o of members)o.grp=next;
  }
  // links and the colours of rings go with the group of their atoms
  for(const g of doc.graphics.values()){
    const on=graphicAtoms(g),own=on&&doc.atoms.get(on[0])?.grp;
    if(own&&on.every(id=>doc.atoms.get(id)?.grp===own))g.grp=own;
  }
  return doc;
}

function markNode(doc,ctx,el) {
  if(el.localName==='arrow')return arrowObject(doc,ctx,el);
  if(el.localName==='curve')return curveNode(doc,ctx,el);
  const type=attr(el,'GraphicType','Line');
  if(!el.hasAttribute('BoundingBox')){ctx.note('shape');return {};}
  switch(type){
    case 'Line':return legacyArrow(doc,ctx,el);
    case 'Arc':{
      // BoundingBox: head and centre; the arc runs back from the head
      const [hx,hy,cx,cy]=coords(el,'BoundingBox',4),turn=number(attr(el,'AngularSize','90'),-3600,3600)*DEG,r=Math.hypot(hx-cx,hy-cy);
      if(r<.1)return {};
      const t1=Math.atan2(hy-cy,hx-cx),head=/Half/.test(attr(el,'ArrowType',''))?'HalfLeft':/^(?:|NoHead)$/.test(attr(el,'ArrowType',''))?'None':'Full';
      return curveObject(doc,ctx,el,arcPath({x:cx,y:cy},{x:r,y:0},{x:0,y:r},t1+turn,t1),head,'None');
    }
    case 'Rectangle':return shapeNode(doc,ctx,el,'rect');
    case 'Oval':return shapeNode(doc,ctx,el,'ellipse');
    case 'Orbital':return orbitalNode(doc,ctx,el);
    case 'Symbol':return symbolNode(doc,ctx,el);
    case 'Bracket':return bracketNode(doc,ctx,el);
    default:ctx.note('shape');return {};
  }
}
// A filled shape and its outline are two objects in a file, one here.
function joinOutlines(doc) {
  const same=(a,b)=>a.kind==='path'?a.closed&&b.closed&&a.pts.length===b.pts.length&&a.pts.every((x,i)=>Math.abs(x-b.pts[i])<.06):
    ['x','y','w','h','rot','r'].every(k=>Math.abs((a[k]||0)-(b[k]||0))<.06);
  let last=null;
  for(const g of [...doc.graphics.values()]){
    if(last&&last.kind===g.kind&&['rect','ellipse','path'].includes(g.kind)&&last.fill&&last.line===false&&!g.fill&&same(last,g)){
      delete last.line;
      for(const k of ['color','dash','lw'])if(g[k]!=null)last[k]=g[k];else delete last[k];
      doc.graphics.delete(g.id);
      continue;
    }
    last=g;
  }
}
// a filled shape above every atom and text it covers hides them on purpose
function covers(page,el,g) {
  const z=int(el,'Z',null);
  if(z==null)return false;
  let top=-1;
  for(const tag of ['n','t'])for(const n of page.getElementsByTagName(tag)){
    if(!n.hasAttribute('p')||!n.hasAttribute('Z'))continue;
    const [x,y]=coords(n,'p',2);
    if(Math.abs(x-g.x)<g.w/2&&Math.abs(y-g.y)<g.h/2)top=Math.max(top,int(n,'Z'));
  }
  return top>=0&&z>top;
}

// With several bonds the text of a label runs to the side it has in the file,
// along the bond there, where the editor would choose the other one.
function runLabel(doc,a,left) {
  const near=doc.neighbors(a.id).map(({bond,atom})=>({bond,d:v.norm(v.sub(atom,a))}));
  if(near.length<2||labelRunsLeft(doc,a,near.map(n=>n.d))===left)return;
  const to=near.filter(n=>(left?-1:1)*n.d.x>.2).sort((p,q)=>Math.abs(q.d.x)-Math.abs(p.d.x))[0];
  if(to)setEnd(to.bond,a.id,endPlace(to.bond,a),endLook(to.bond,a.id)|1);
}

// A label with several bonds and no structure shows the words of the file.
function sayAs(doc,a,text) {
  const turned=labelRunsLeft(doc,a,doc.neighbors(a.id).map(({atom})=>v.norm(v.sub(atom,a)))),bare=splitCharge(text).body;
  const fits=t=>{const shown=labelText(t,atomKind({label:t}),turned,labelBonds(doc,a)).text;return shown===text||shown===bare;};
  if(a.label&&fits(a.label))return;
  a.label=[text,reverseLabel(text)].find(fits)??text;
  // (CH2HC in a chain)
  if(!fits(a.label)){const {bond}=doc.neighbors(a.id)[0];setEnd(bond,a.id,endPlace(bond,a),endLook(bond,a.id)|2);}
}

// A bond that goes straight on behind the text of a label in a chain starts at its
// last letter, also where the file does not say so. (Not for one on two lines.)
function endLetters(doc,stacked) {
  const wide=[...doc.atoms.values()].filter(a=>a.label&&a.label.length>1&&doc.degree(a.id)>1&&!stacked.has(a));
  if(!wide.length)return;
  const {labels}=buildScene(doc,{only:{atoms:new Set(wide.map(a=>a.id)),bonds:new Set(),texts:new Set(),arrows:new Set(),graphics:new Set()}});
  for(const a of wide)for(const {atom,bond} of doc.neighbors(a.id)){
    if(startsNear(bond,a))continue;
    const [x1,x2]=labelReach(a,labels.get(a.id)),end=atom.x>a.x?x2:x1,beyond=(atom.x-end)*Math.sign(atom.x-a.x);
    if(Math.abs(end-a.x)>Math.min(a.x-x1,x2-a.x)+doc.styleOf(a).labelSize*.3&&beyond>doc.styleOf(a).bondLength*.4&&Math.abs(atom.y-a.y)<beyond*.15)setEnd(bond,a.id,endPlace(bond,a),endLook(bond,a.id)|4);
  }
}

function finishAtoms(doc,ctx) {
  for(const [a,left] of ctx.sided)runLabel(doc,a,left);
  // labels first: they decide what the atoms are
  for(const [a,{text,left,sided,generic,kept}] of ctx.captions){
    if(a.cdElements){a.label=text;continue;}
    if(kept){ // words on the page, whatever the same label means elsewhere
      if(parseLabel(text)?.kind==='element'){applyLabel(doc,a,text);continue;}
      if(sided)runLabel(doc,a,left);
      sayAs(doc,a,text);
      continue;
    }
    const label=left&&!generic?labelFromLeft(plainSigns(text)):text,p=parseLabel(label);
    if(generic||!p){a.label=label;}
    else applyLabel(doc,a,label,{outwards:true});
    if(a.label&&sided)runLabel(doc,a,left);
    if(a.label&&atomKind(a).kind!=='abbr'&&doc.degree(a.id)>1&&!ctx.stacked.has(a))sayAs(doc,a,plainSigns(text));
    if(a.label&&parseLabel(a.label)?.kind==='generic'&&!/^(?:R\S{0,3}|[A-Z]|Ar\d?|EWG|EDG|LG|Nu|Het|Hal)$/.test(a.label.replace(/[\^_{}]/g,'')))ctx.note('undefined',1,a.id);
  }
  for(const [b,id] of ctx.near)if(doc.atoms.get(id)?.label)setEnd(b,id,endPlace(b,doc.atoms.get(id)),endLook(b,id)|4);
  endLetters(doc,ctx.stacked);
  // (these bonds too say where the text runs: it keeps the side it has in the file)
  for(const [a,left] of [...ctx.sided,...[...ctx.captions].filter(([,c])=>c.sided).map(([a,c])=>[a,c.left])])if(a.label)runLabel(doc,a,left);
  // a centre that the atoms inside a label and the page tell differently
  if(ctx.centres.length){
    const seen=drawnPlaces(doc);
    for(const {at,id,near} of ctx.centres){
      const centre=doc.atoms.get(id),list=near.map(n=>({...n,bond:doc.bonds.get(ctx.bondNodes.get(n.b.id))}));
      if(!centre||list.some(n=>!n.bond))continue;
      const told=place=>hand(list.map(n=>({...v.norm(place(n)),z:n.bond.a===id?height(n.bond.stereo):0})));
      const file=told(n=>v.sub(n.at,at)),page=told(n=>v.sub(seen(doc.other(n.bond,id),n.bond),centre));
      if(Math.abs(file)>.1&&(file*page<0||Math.abs(page)<.1))ctx.note('chiral',1,id);
    }
  }
  // Some writers mark R2N–O• or •CH3 as "Singlet" but explicitly
  // specify zero or three hydrogens. Only recover a single unpaired
  // electron for an unambiguous neutral odd-valence C/N/O site. A genuine
  // two-electron singlet (e.g. :CH2) is never turned into a doublet.
  for(const node of ctx.singlets){
    const a=doc.atoms.get(ctx.atoms.get(node)),valence=({C:4,N:3,O:2})[a?.el];
    if(a&&valence&&!a.charge&&!a.label&&ctx.hydrogens.has(a)){
      const orders=doc.bondIdsOf(a.id).map(id=>doc.bonds.get(id).order);
      if(orders.every(o=>[1,2,3].includes(o))&&orders.reduce((n,o)=>n+o,ctx.hydrogens.get(a))===valence-1){
        a.rad=1;
        ctx.note('oddradical',1,a.id);continue;
      }
    }
    ctx.note('data',1,a?.id);
  }
  let state=analyze(doc);
  // CDXML uses the same spelling for automatic and explicit positions.
  // Let an ordinary inner ring line follow the ring when it is redrawn, and a
  // line where it would be anyway. Different placements remain explicit.
  for(const b of doc.bonds.values()){
    if(b.order!==2||!['left','right','center'].includes(b.dbl))continue;
    const auto=doublePlacement(doc,{...b,dbl:'auto'},state),own=doublePlacement(doc,b,state);
    if(auto.side===own.side&&(auto.mode==='center')===(own.mode==='center'))b.dbl='auto';
  }
  for(const [a,[text,label]] of ctx.labels){
    // (Rᵃ is a group, also where the file calls it radium)
    if(!/^[A-Z][\^_]\{?[a-z]/.test(label)&&labelAgrees(a,ctx.hydrogens.get(a)??state.info.get(a.id).h,text)){
      if(a.el==='C'&&!a.iso&&doc.degree(a.id))a.cshow=true;
      continue;
    }
    // the page shows the text: take it, and say so
    const {charge}=a;
    applyLabel(doc,a,label);
    if(charge&&!a.charge&&!/[+\-−]\s*$/.test(label)&&!a.label)a.charge=charge;
    ctx.hydrogens.delete(a);
    ctx.note('label',1,a.id);
  }
  state=analyze(doc);
  // Preserve nonstandard labels such as [nH] and free ions. Avoid locking
  // ordinary inferred hydrogens, so later bond edits update the formula.
  for(const [a,h] of ctx.hydrogens)if(!a.label&&(state.info.get(a.id).h!==h||a.hc===h))setImportedH(a,h);
  for(const node of ctx.requestedClean){
    const a=doc.atoms.get(ctx.atoms.get(node));
    if(a&&a.hc!=null)a.cdAutoH=a.hc;
  }
  doc.touch();
  checkStereo(doc,ctx);
}

// ChemDraw reads plain bold and hashed bonds as stereo bonds. Where they alone
// carry a centre they become wedges with the narrow end there; afterwards the
// centres are compared with the labels ChemDraw saved.
function checkStereo(doc,ctx) {
  const want=new Map([...ctx.cip].map(([n,label])=>[ctx.atoms.get(n),label]).filter(([id])=>doc.atoms.has(id)));
  if(!want.size)return;
  const fixed=new Set(),changed=[];
  for(const b of doc.bonds.values())if(b.order===1&&(b.stereo==='wedge'||b.stereo==='hashw'))fixed.add(b.a);
  for(const b of doc.bonds.values()){
    if(b.order!==1||(b.stereo!=='bold'&&b.stereo!=='hash'))continue;
    let ends=[b.a,b.b].filter(id=>want.has(id));
    if(ends.length===2)ends=ends.filter(id=>!fixed.has(id));
    if(ends.length!==1)continue;
    changed.push([b,b.a,b.b,b.stereo,b.cdBond]);
    if(b.a!==ends[0])[b.a,b.b]=[b.b,b.a];
    setDepictionStereo(b,b.stereo==='bold'?'wedge':'hashw');
  }
  doc.touch();
  // a label of undefined groups or of a racemic mixture says nothing here
  const frags=rdkitReady()&&doc.atoms.size<=3000?doc.fragments().filter(f=>f.length<400&&f.some(id=>want.has(id))&&
    !f.some(id=>{const a=doc.atoms.get(id);return a.mdlRelative||atomKind(a).kind==='generic';})):[];
  let got=cipLabels(doc,frags).atoms;
  const wrong=changed.filter(([b])=>want.has(b.a)&&got.has(b.a)&&got.get(b.a)!=='?'&&got.get(b.a)!==want.get(b.a));
  if(wrong.length){
    // several bold bonds at one centre mean something else: leave it open
    // rather than state the opposite
    for(const [b,x,y,was,detail] of wrong){
      Object.assign(b,{a:x,b:y,stereo:was});
      if(detail)b.cdBond=detail;else delete b.cdBond;
    }
    doc.touch();
    got=cipLabels(doc,frags).atoms;
  }
  if(changed.length>wrong.length)ctx.note('bold',changed.length-wrong.length);
  for(const f of frags)for(const id of f)if(want.has(id)&&got.get(id)!==want.get(id))ctx.note('chiral',1,id);
}

// <ColoredMolecularArea>: the rings made of the listed atoms or bonds
function colourArea(doc,ctx,el) {
  const fill=ctx.colors[int(el,'bgcolor',-1,-1)],list=new Set();
  for(const id of ids(el,'BasisObjects')){
    if(ctx.atoms.has(id))list.add(ctx.atoms.get(id));
    const b=doc.bonds.get(ctx.bondNodes.get(id));
    if(b){list.add(b.a);list.add(b.b);}
  }
  if(!fill||!list.size)return;
  let n=0;
  for(const r of analyze(doc).rings.list)if(r.atoms.every(id=>list.has(id))&&r.atoms.length<=60&&markRing(doc,r.atoms,{fill}))n++;
  if(!n)ctx.note('shape');
}

// Direct references and group aliases can name the same caption. Count
// claims per caption, not per external ID, on each side of each step.
const stepLabels=(el,key,ctx)=>[...new Set(ids(el,key).filter(id=>ctx.printed.has(id)).map(id=>ctx.printed.get(id)))];

// <step>: which structures an arrow connects, kept with the arrow
function readSteps(doc,ctx,steps){
  // A graphic and its SupersededBy replacement can be aliases for one
  // shaft. Two different arrows, missing IDs or two steps claiming the
  // same shaft do not provide a unique mapping. Keep all visible objects.
  const count=new Map(),labels=new Map(),pending=[];
  const add=(m,id)=>m.set(id,(m.get(id)||0)+1);
  for(const el of steps){
    const refs=words(el,'ReactionStepArrows');
    const targets=new Set(refs.map(s=>{
      const id=/^\d+$/.test(s)?Number(s):null;
      return ctx.arrows.get(ctx.replaced.get('node'+id)??id);
    }));
    const arrow=targets.size===1&&doc.arrows.get([...targets][0]);
    for(const id of targets)if(id!=null)add(count,id);
    for(const key of ['ReactionStepObjectsAboveArrow','ReactionStepObjectsBelowArrow'])
      for(const t of stepLabels(el,key,ctx))if(t)add(labels,t.id);
    pending.push({el,arrow});
  }
  for(const {el,arrow} of pending){
    if(!arrow||count.get(arrow.id)!==1){
      if([...el.attributes].some(a=>a.name.startsWith('ReactionStep')&&a.value.trim()))ctx.note('reaction');
      continue;
    }
    reactionStep(doc,ctx,el,arrow,labels);
  }
}
function reactionStep(doc,ctx,el,arrow,labelCount) {
  const atomsById=id=>ctx.owned.get(id)||(ctx.atoms.has(id)?[ctx.atoms.get(id)]:[]);
  const atomsOf=key=>[...new Set(ids(el,key).flatMap(atomsById))].filter(id=>doc.atoms.has(id));
  const left=atomsOf('ReactionStepReactants'),right=atomsOf('ReactionStepProducts');
  const inputs=new Set(left),outputs=new Set(right);
  const agents=[...new Set([...atomsOf('ReactionStepObjectsAboveArrow'),...atomsOf('ReactionStepObjectsBelowArrow')])]
    .filter(id=>!inputs.has(id)&&!outputs.has(id));
  // A standalone, explicitly associated label may follow its arrow. Preserve
  // arrays of labels or manually offset third-party annotations in place.
  const swap=swapStepSides(arrow);
  for(const [side,key] of [[swap?'below':'above','ReactionStepObjectsAboveArrow'],[swap?'above':'below','ReactionStepObjectsBelowArrow']]){
    const labels=stepLabels(el,key,ctx);
    if(labels.some(t=>!t||labelCount.get(t.id)>1)){ctx.note('condition');continue;}
    if(!labels.length)continue;
    const t=labels[0],x=(arrow.x1+arrow.x2)/2,y=(arrow.y1+arrow.y2)/2;
    const dx=arrow.x2-arrow.x1,dy=arrow.y2-arrow.y1,L=Math.hypot(dx,dy);
    const close=t?.align==='center'&&!t.rotation&&L>0&&Math.abs((t.x-x)*dx+(t.y-y)*dy)/L<doc.style.bondLength*.6&&
      Math.hypot(t.x-x,t.y-y)<doc.style.bondLength*3;
    // readSteps admits only one step per arrow, and each side is visited
    // once. Do not rescan every previous caption on multi-step pages.
    if(labels.length!==1||!t||t.arrowAnchor||(!ctx.native&&!close)||arrow.curv){
      ctx.note('condition');continue;
    }
    t.arrowAnchor={id:arrow.id,side};doc.arrowCaptions.add(t.id);
    if(isStepArrow(arrow)&&ctx.conditionTags.has(t)&&!restoreCondition(t,ctx.conditionTags.get(t)))
      ctx.note('parts');
  }
  if(!left.length&&!right.length&&!el.hasAttribute('ReactionStepReactants')&&!el.hasAttribute('ReactionStepProducts'))return;
  // A partially resolved list changes the chemical meaning. Do not
  // silently balance or map just the remaining reactants and products.
  for(const key of ['ReactionStepReactants','ReactionStepProducts']){
    if(words(el,key).some(token=>{
      const part=/^\d+$/.test(token)?atomsById(Number(token)):[];
      return !part.length||part.some(id=>!doc.atoms.has(id));
    })){ctx.note('reaction');return;}
  }
  for(const side of [inputs,outputs]){
    for(const id of side)if(doc.neighbors(id).some(n=>!side.has(n.atom.id))){ctx.note('reaction');return;}
  }
  // Parse mixed manual/automatic listings and skip both sides of conflicts.
  // A bad token invalidates its pair only. Dropping it before grouping would
  // move all subsequent IDs to the wrong side.
  const pairs=new Map(),owners=new Map(),bad=new Set();
  let loss=false;
  for(const key of ['ReactionStepAtomMap','ReactionStepAtomMapManual','ReactionStepAtomMapAuto']){
    const arr=words(el,key);
    if(arr.length%2||arr.length>1998)loss=true;
    for(let i=0;i+1<arr.length&&i<1998;i+=2){
      const [p,q]=[arr[i],arr[i+1]].map(token=>/^\d+$/.test(token)?doc.atoms.get(ctx.atoms.get(Number(token))):null);
      if(!p||!q||!inputs.has(p.id)||!outputs.has(q.id)||p.el!==q.el||(p.iso||0)!==(q.iso||0)||p.label||q.label||p.el==='H'&&!p.iso){
        loss=true;continue;
      }
      if(pairs.has(p.id)&&pairs.get(p.id)!==q.id){bad.add(p.id);bad.add(pairs.get(p.id));loss=true;}
      if(owners.has(q.id)&&owners.get(q.id)!==p.id){bad.add(q.id);bad.add(owners.get(q.id));loss=true;}
      pairs.set(p.id,q.id);owners.set(q.id,p.id);
    }
  }
  const numbers=new Map();
  let n=0;
  for(const [p,q] of pairs){
    if(bad.has(p)||bad.has(q)||n>=999){loss=true;continue;}
    ++n;numbers.set(p,n);numbers.set(q,n);
  }
  if(loss)ctx.note('mapping');
  const rxn=readReaction([left,agents,right].map((list,i)=>list.map(id=>[id,i===1?0:numbers.get(id)||0])),doc.atoms);
  if(rxn&&!arrow.rxn)arrow.rxn=rxn;else ctx.note('reaction');
}

export function cdxmlDrawing(text,options) {
  const work=graphBudget(options);
  if(typeof text==='string')work.take('chars',text.length);
  const root=rootOf(text),notes=new Map(),left=new Set(),focus=new Set(),once=new Map();
  const program=attr(root,'CreationProgram','');
  const ctx={graphBudget:work,fonts:new Map(),colors:['#000000','#ffffff'],expanded:0,native:program==='OpenDraw',chemdraw:/^ChemDraw/i.test(program),
    // key: what happened (NOTES), n: how often, on: an atom id, or a text node
    // that counts once however many of its runs are affected
    note(key,n=1,on=null){
      if(key==='arrow'||key==='shape')on??=this.mark; // (once for each drawing object)
      if(on&&typeof on==='object'){if(once.get(key)?.has(on))return;if(!once.has(key))once.set(key,new Set());once.get(key).add(on);}
      else if(on)focus.add(on);
      notes.set(key,(notes.get(key)||0)+n);
    },
    leave(name){left.add(name.slice(0,40));}};
  const style=documentStyle(root,ctx);
  const pages=children(root,'page');
  if(!pages.length)invalid();
  work.take('atoms',root.getElementsByTagName('n').length);
  work.take('bonds',root.getElementsByTagName('b').length);
  work.take('entities',root.getElementsByTagName('*').length);
  if(pages.length>64||root.getElementsByTagName('n').length>8000||root.getElementsByTagName('b').length>14000||
    root.getElementsByTagName('t').length>9000)limit();
  for(const el of root.children)if(!['page','fonttable','colortable'].includes(el.localName)&&!SILENT.has(el.localName))ctx.leave(el.localName);
  const doc=new Doc();doc.style=style;
  let bottom=null;
  for(const page of pages){
    focus.clear();
    const part=readPage(page,style,ctx);
    if(part.isEmpty())continue;
    const b=restoreCrossings(part,buildScene(part),ctx.crossingZ,()=>buildScene(part),ctx).bbox;
    if(!b)invalid();
    const dy=bottom===null?0:bottom+3*style.bondLength-b.y1;
    const marked=new Set(focus),added=doc.insertFragment(part.toJSON(),0,dy);
    [...part.atoms.keys()].forEach((id,i)=>{if(marked.has(id))ctx.focus=(ctx.focus||[]).concat(added.atoms[i]);});
    bottom=b.y2+dy;
  }
  if(doc.isEmpty())invalid();
  const codes=[...notes,...[...left].map(name=>['left',name])];
  const said=describeNotes(codes);
  recordNotes(doc,said,ctx.focus||[],codes);
  return {doc,count:doc.fragments().length||1,expanded:ctx.expanded,simplified:said.length>0,notes:said};
}

// Keep what the import changed with the structures, for 结构 → 导入检查.
function recordNotes(doc,said,focus,notes) {
  const stereo=[...doc.atoms.values()].filter(a=>a.mdlRelative),text=said.join(clauseSep());
  if(stereo.length){
    const c=doc.addCheck('CDXML',[{kind:'stereo-groups',text:'',retained:true},...(text?[{kind:'cdxml',text,notes}]:[])],stereo.map(a=>a.id));
    if(!c)limit();
    for(const a of stereo)a.chk=c.id;
  }
  const rest=[...doc.atoms.values()].filter(a=>a.chk==null);
  if(!text||!rest.length)return;
  const c=doc.addCheck('CDXML',[{kind:'cdxml',text,notes}],focus);
  if(c)for(const a of rest)a.chk=c.id;
}
