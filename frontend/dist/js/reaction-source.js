// Correspondences belong to one imported arrow, never to a standalone
// molecule. Keep file numbers out of the molecular graph and the user's
// temporary mapping drafts. Everything here is a reference to a live atom.
export function readReaction(value,atoms,remap=null) {
  if(!Array.isArray(value)||value.length!==3)return null;
  const seen=new Set(),out=[],byNumber=new Map();
  for(const [index,part] of value.entries()){
    if(!Array.isArray(part)||part.length>2048||(!part.length&&index!==1))return null;
    const row=[],used=new Set();
    for(const pair of part){
      if(!Array.isArray(pair)||pair.length!==2)return null;
      const id=remap?remap.get(pair[0]):pair[0],n=pair[1],atom=atoms.get(id);
      if(!atom||seen.has(id)||!Number.isSafeInteger(n)||n<0||n>999)return null;
      if(n){
        if(index===1||used.has(n)||atom.label||(atom.el==='H'&&!atom.iso))return null;
        const tag=atom.el+'-'+(atom.iso||0);
        if(byNumber.has(n)&&byNumber.get(n)!==tag)return null;
        used.add(n);byNumber.set(n,tag);
      }
      seen.add(id);row.push([id,n]);
    }
    out.push(row);
  }
  return out;
}

// Use declarations only when every imported participant belongs to the same
// side of the arrow as before (or all sides were reversed). Additional
// participants can stand over the shaft. Extra rows from an unrelated scheme on
// the same page stay excluded.
export function sourceRoles(doc,arrow,rows,roleAt){
  const rxn=readReaction(arrow?.rxn,doc.atoms);
  if(!rxn)return null;
  const side=new Map(),numbers=new Map();
  rxn.forEach((part,i)=>part.forEach(([id,n])=>{side.set(id,i);if(n)numbers.set(id,n);}));
  const members=new Map();
  let count=0;
  for(const row of rows){
    const k=side.get(row.atoms[0]);
    if(row.atoms.some(id=>side.get(id)!==k))return null;
    if(k!=null)count+=row.atoms.length;
    members.set(row,k);
  }
  if(count!==side.size)return null;
  const ordinary=inlineRoles(members,arrow,roleAt,doc.style.bondLength);
  // A centred shaft may project a substrate from the previous row
  // onto the arrow, with its product to the left on the next row.
  // Trust a verified continuation before that apparent reversal.
  const y=(arrow.y1+arrow.y2)/2,bl=doc.style.bondLength;
  let across=false,beside=false;
  if(ordinary&&Math.abs(arrow.y2-arrow.y1)<=Math.abs(arrow.x2-arrow.x1)*.12){
    for(const [row,k] of members){
      if(k!==0&&k!==2)continue;
      if(Math.abs(row.y-y)>bl*1.5)across=true;
      else if(roleAt(row,arrow)!=='omit')beside=true;
    }
  }
  if(ordinary&&!across)return {roles:ordinary,numbers};
  const wrapped=wrappedRoles(doc,members,arrow,roleAt);
  if(wrapped)return {roles:wrapped,numbers,wrapped:true};
  return ordinary&&beside?{roles:ordinary,numbers}:null;
}

// A worksheet keeps the user's measurements through moves and undo. Its
// chemistry can be used only while both sides still match the imported step.
// Optional agents and unrelated structures are not measured participants.
export function matchesSourceRoles(source,rows){
  if(!source)return false;
  const assigned=new Map();
  for(const r of rows){
    if(r.role!=='in'&&r.role!=='out')continue;
    for(const id of r.atoms??r.ids){
      if(assigned.has(id))return false;
      assigned.set(id,r.role);
    }
  }
  for(const [row,role] of source.roles){
    if(role!=='in'&&role!=='out')continue;
    for(const id of row.atoms){
      if(assigned.get(id)!==role)return false;
      assigned.delete(id);
    }
  }
  return assigned.size===0;
}

function inlineRoles(members,arrow,roleAt,bl){
  const roles=new Map(),over=[],ends=new Set();
  let reversed=null;
  for(const [row,k] of members){
    if(k==null){roles.set(row,'omit');continue;}
    const role=roleAt(row,arrow);
    if(k===1){
      if(role!=='omit')return null;
      roles.set(row,'agent');
    }else if(role==='omit'){
      // CDX and CDXML write the current direction. After reversing a
      // step, a co-reactant over the shaft comes back as a co-product.
      // Never infer direction from that mark or from a whole displaced side.
      if(k===2){
        const dx=arrow.x2-arrow.x1,dy=arrow.y2-arrow.y1;
        const distance=Math.abs(dx*(row.y-arrow.y1)-dy*(row.x-arrow.x1));
        if(distance<bl*.25*Math.hypot(dx,dy))return null;
      }
      over.push([row,k]);
    }else{
      ends.add(k);
      const rev=(role==='out')===(k===0);
      if(reversed!==null&&rev!==reversed)return null;
      reversed=rev;roles.set(row,role);
    }
  }
  if(over.length&&reversed===null)return null;
  for(const [row,k] of over){
    if(k===2&&ends.size!==2)return null;
    roles.set(row,(k===0)!==reversed?'in':'out');
  }
  return roles;
}

// A line break can put both sides on the same side of the shaft in X.
// Keep the imported atom sets and mapping numbers. One complete side must
// still be in line with the arrow, the other on the adjacent row. Never use
// the next molecule on the page to fill in a missing imported participant.
function wrappedRoles(doc,members,arrow,roleAt){
  const {x1,y1,x2,y2}=arrow,bl=doc.style.bondLength,y=(y1+y2)/2;
  if(!bl||arrow.curv||Math.abs(x2-x1)<bl/2||Math.abs(y2-y1)>Math.abs(x2-x1)*.12)return null;
  const groups=[[],[],[]],roles=new Map();
  for(const [row,k] of members){
    if(k==null){roles.set(row,'omit');continue;}
    const b=doc.atomBox(row.atoms);
    if(!b||!Number.isFinite(row.y))return null;
    const dy=row.y-y;
    if(k===1){
      if(roleAt(row,arrow)!=='omit')return null;
      roles.set(row,'agent');continue;
    }
    const band=b.y2<y-bl&&dy<-bl*1.5?-1:b.y1>y+bl&&dy>bl*1.5?1:0;
    if(Math.abs(dy)>30*bl)return null;
    groups[k].push({row,band,box:b});
  }
  for(const local of [0,2]){
    const here=groups[local],other=groups[2-local];
    if(!here.length||!other.length||here.some(o=>o.band))continue;
    // A shaft at the left margin follows the previous line. A shaft at
    // the right margin precedes the next one. Reversing its endpoints
    // must still reverse the reaction, just as for an inline step.
    const margin=here.every(o=>o.row.x>=Math.max(x1,x2))?-1:
      here.every(o=>o.row.x<=Math.min(x1,x2))?1:0;
    if(!margin||other.some(o=>o.band!==margin))continue;
    const oneLine=list=>{
      const ys=list.map(o=>o.row.y);
      return ys.length&&Math.max(...ys)-Math.min(...ys)<=bl*1.5;
    };
    if(!oneLine(other)){
      // A co-reactant above a row of agents can sit between the line
      // of the incoming intermediate and the shaft. Require a real
      // connection to that earlier line before bridging the extra gap.
      if(margin!==-1||!arrow.rxn[1].length)continue;
      const prior=other.filter(o=>roleAt(o.row,arrow)!=='omit'||y-o.box.y2>bl*2.5);
      if(!oneLine(prior)||!prior.some(({row})=>[...doc.arrows.values()].some(r=>{
        if(r===arrow||Math.abs((r.y1+r.y2)/2-row.y)>bl*1.5)return false;
        const step=readReaction(r.rxn,doc.atoms);
        return step&&[0,2].some(k=>step[k].some(([id])=>row.atoms.includes(id)));
      })))continue;
    }
    const role=roleAt(here[0].row,arrow);
    if(role==='omit'||here.some(o=>roleAt(o.row,arrow)!==role))continue;
    for(const {row} of here)roles.set(row,role);
    for(const {row} of other)roles.set(row,role==='in'?'out':'in');
    return roles;
  }
  return continuedSums(doc,arrow,groups,roles,roleAt);
}

// Very narrow sheets can put the break inside A + B, or even leave the
// shaft on its own line. Use only the imported sets. A split sum needs a
// visible + at each break, and a lone shaft needs a connected neighbour.
function continuedSums(doc,arrow,groups,roles,roleAt){
  const bl=doc.style.bondLength,y=(arrow.y1+arrow.y2)/2;
  const direction=Math.sign(arrow.x2-arrow.x1);
  let signs,inline=false,continuation=false;
  const positions=[];
  for(const k of [0,2]){
    const lines=[];
    let side=0;
    for(const item of groups[k]){
      const {row,box,band}=item;
      let place=band;
      if(!band){
        const role=roleAt(row,arrow);
        // An additional participant may stand next to an agent over a shaft.
        // It supplies no evidence for the direction of the step.
        if(role==='omit'){
          if(box.y2>y-bl*.25||y-box.y2>bl*2.5)return null;
          continue;
        }
        if(Math.abs(row.y-y)>bl)return null;
        place=role==='in'?-direction:direction;inline=true;
      }else continuation=true;
      if(side&&place!==side)return null;
      side=place;lines.push(item);
    }
    if(!side||positions.includes(side))return null;
    positions[k]=side;
    lines.sort((a,b)=>a.row.y-b.row.y);
    let previous;
    for(const item of lines){
      if(!previous||item.row.y-previous.y>bl*1.25){
        if(previous){
          if(item.box.y1<=previous.bottom)return null;
          signs??=[...doc.texts.values()].filter(t=>!t.arrowAnchor&&!t.rotation&&!t.gen&&t.text.trim()==='+');
          const next=lines.filter(v=>Math.abs(v.row.y-item.row.y)<bl);
          const nextX=Math.min(...next.map(v=>v.box.x1)),right=Math.max(...next.map(v=>v.box.x2));
          const i=signs.findIndex(t=>
            (Math.abs(t.y-previous.y)<bl&&t.x>previous.right&&t.x-previous.right<bl*5)||
            (Math.abs(t.y-item.row.y)<bl&&t.x<nextX&&nextX-t.x<bl*5)||
            // A plus can occupy a line by itself in a very narrow column.
            // Keep it between the ink bounds, at the margin of one of
            // the adjoining rows, or centred on a centred row.
            (t.y>previous.bottom+bl*.5&&t.y<item.box.y1-bl*.5&&
             t.y-previous.bottom<7*bl&&item.box.y1-t.y<7*bl&&
             Math.abs(t.y*2-previous.bottom-item.box.y1)<bl*2.5&&
             [nextX,previous.left,(nextX+right)/2,(previous.left+previous.right)/2]
               .some(x=>Math.abs(t.x-x)<bl)));
          if(i<0)return null;
          signs.splice(i,1);
        }
        previous={y:item.row.y,bottom:item.box.y2,left:item.box.x1,right:item.box.x2};
      }else{
        previous.bottom=Math.max(previous.bottom,item.box.y2);
        previous.left=Math.min(previous.left,item.box.x1);
        previous.right=Math.max(previous.right,item.box.x2);
      }
    }
  }
  if(!continuation)return null;
  if(!inline){
    const before=positions[0]===-1?0:2;
    // A detached shaft needs a preceding or following step with a common
    // molecule. For a multi-line sum, check the gap to that molecule too.
    const connected=(r,part,k)=>{
      const rxn=readReaction(r.rxn,doc.atoms);
      if(!rxn)return false;
      const ids=new Set(rxn[part].map(([id])=>id));
      return groups[k].some(({row})=>
        (Math.abs(r.y1-y)<8*bl||Math.abs(r.y1-row.y)<5*bl)&&row.atoms.some(id=>ids.has(id)));
    };
    if(![...doc.arrows.values()].some(r=>{
      if(r===arrow||r.curv||!r.rxn)return false;
      if(r.y1<y-bl)return connected(r,2,before);
      if(r.y1>y+bl)return connected(r,0,2-before);
      return false;
    }))return null;
  }
  for(const k of [0,2])for(const {row} of groups[k])roles.set(row,positions[k]===direction?'out':'in');
  return roles;
}

// Reading partial maps must not invent missing labels or silently optimise
// an alternative. Treat the file as a single explicit proposal.
export function sourceMapping(A,B,numbers){
  const other=new Map(),map=[],left=new Map(),right=new Map(),pins=[];
  B.atoms.forEach((b,i)=>{
    const n=numbers.get(b.id);
    if(n){right.set(b.id,n);other.set(n,i);}
  });
  for(const a of A.atoms){
    const n=numbers.get(a.id),j=other.get(n)??-1;
    if(n)left.set(a.id,n);
    if(j>=0)pins.push([a.id,B.atoms[j].id]);
    map.push(j);
  }
  if(left.size+right.size!==numbers.size)return null;
  return {left,right,pins,results:[map],matched:pins.length};
}
