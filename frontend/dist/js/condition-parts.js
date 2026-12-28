// A caption is always ordinary, editable text. Only field *lengths* are
// attached to it, so old readers get the very same caption and removed
// notes or reagents can never survive as hidden data in a file.
export const conditionKeys=side=>side==='above'?['reagent','catalyst','note']:['solvent','temperature','time','yield','note'];

// "Above" and "below" follow the drawing, including when the reaction
// direction reverses. For a vertical shaft "below" is the left side.
export function conditionNormal(arrow, side = 'below') {
  const dx=arrow.x2-arrow.x1,dy=arrow.y2-arrow.y1,length=Math.hypot(dx,dy);
  const sign=(side==='above'?-1:1)*(dx<0 || (!dx && dy<0)?-1:1);
  return length ? {x:-sign*dy/length,y:sign*dx/length} : {x:0,y:sign};
}

export function readParts(t) {
  const side=t?.arrowAnchor?.side;
  if(side!=='above'&&side!=='below'||!Array.isArray(t.parts))return null;
  const keys=conditionKeys(side);
  if(t.parts.length!==keys.length||!t.parts.slice(0,-1).some(Boolean))return null;
  const fields={};
  let offset=0;
  for(const [i,k] of keys.entries()){
    const n=t.parts[i];
    if(!Number.isSafeInteger(n)||n<0||n>(k==='note'?100000:320))return null;
    if(!n)continue;
    if(offset){
      if(t.text[offset]==='\n')offset++;
      else if(k!=='note'&&t.text.slice(offset,offset+2)===', ')offset+=2;
      else return null;
    }
    const value=t.text.slice(offset,offset+n);
    if(value.length!==n||!value.trim()||k!=='note'&&/[\r\n]/.test(value))return null;
    fields[k]=value;offset+=n;
  }
  return offset===t.text.length?fields:null;
}
