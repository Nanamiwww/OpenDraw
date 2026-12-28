import {gap} from './locale-core.js';
import {svg,svgLines,moleculeView,ink,muted} from './research-ui.js';
import {displayFormula} from './stoichiometry.js';

// Use separate grids on the reactant and product sides. Never shrink all
// components to a single row. A common row height keeps formulas clear of
// the structures even for long labelled/isotopic formulas.
export function reactionDiagram({doc,groups,sides,labels,pins,marks,links,anchor}){
  const sideWidth=475,width=1080;
  const entries=groups.map(list=>list.map(r=>({r,text:r.index+gap()+displayFormula(r.formula)})));
  const counts=entries.map(list=>{
    const cols=Math.min(3,list.length);
    let lines=Math.ceil(list.length/cols);
    if(cols===3 && list.some(a=>svgLines(a.text,sideWidth/cols-19,14).length>1))
      lines=Math.ceil(list.length/2);
    return lines;
  });
  const n=Math.max(...counts);
  let captionLines=1;
  entries.forEach((list,j)=>{
    let k=0;
    for(let i=0;i<counts[j];i++){
      const inRow=Math.ceil((list.length-k)/(counts[j]-i));
      const cell=sideWidth/inRow;
      for(let col=0;col<inRow;col++){
        const entry=list[k++];
        entry.caption=svgLines(entry.text,cell-19,14);
        captionLines=Math.max(captionLines,entry.caption.length);
        Object.assign(entry,{x:(j?598:7)+col*cell,cell,col,line:i});
      }
    }
  });
  const rowHeight=(n>1?158:222)+18*(captionLines-1);
  const height=rowHeight*n,cy=Math.round(height/2);
  const diagram=svg('svg',{class:'rx-map-board',xmlns:'http://www.w3.org/2000/svg',viewBox:'0 0 '+width+' '+height,
    'font-family':'Arial, Microsoft YaHei, sans-serif'});
  if(n>1)diagram.append(svg('path',{d:'M540 16 V'+(cy-29)+' M540 '+(cy+29)+' V'+(height-16),stroke:'#dce2e8',fill:'none'}));
  diagram.append(svg('path',{d:'M497 '+cy+' h84 m-12 -6 12 6 -12 6',stroke:ink,'stroke-width':2.3,fill:'none'}));
  const boards=[];
  for(const [j,list] of entries.entries()){
    const numbers=labels[j],side=sides[j];
    const fixed=new Map(pins.map(p=>[p[j],String(numbers.get(p[j]))+'•']));
    const margin=(n-counts[j])*rowHeight/2;
    list.forEach(({r,caption,x,cell,col,line})=>{
      const box=moleculeView(doc,r.atoms,{numbers,marks:fixed,highlight:marks[j],bondIds:links[j],
        onPick:id=>anchor(side,id),accent:j?'#b5cde5':'#f3c9a9'});
      boards.push({j,box,r});
      const board=box.board;
      board.classList.remove('rx-molecule');
      const y=margin+line*rowHeight,imageHeight=rowHeight-28-18*captionLines;
      for(const [key,v] of Object.entries({x:x+11,y:y+7,width:cell-22,height:imageHeight}))board.setAttribute(key,v);
      diagram.append(board);
      for(const [i,s] of caption.entries()){
        diagram.append(svg('text',{x:x+cell/2,y:y+imageHeight+25+18*i,'text-anchor':'middle','font-size':14,fill:muted},s));
      }
      if(col)diagram.append(svg('text',{x,y:y+14+imageHeight/2,'text-anchor':'middle','font-size':21,fill:muted},'+'));
    });
  }
  // A small coproduct such as water must not fill a whole cell at several
  // times the surrounding bond scale. Limit enlargement, while keeping a
  // large substrate from making every other molecule illegible.
  const scales=boards.map(({box:{board}})=>{
    const v=board.viewBox.baseVal;
    return Math.min(+board.getAttribute('width')/v.width,+board.getAttribute('height')/v.height);
  });
  const sorted=scales.slice().sort((a,b)=>a-b);
  const typical=sorted[Math.floor((sorted.length-1)/2)];
  const limit=Math.min(typical*1.08,Math.max(typical*.87,sorted[0]*1.38));
  for(const [i,{box:{board}}] of boards.entries())if(scales[i]>limit){
    const v=board.viewBox.baseVal,ratio=scales[i]/limit;
    board.setAttribute('viewBox',[v.x-v.width*(ratio-1)/2,v.y-v.height*(ratio-1)/2,v.width*ratio,v.height*ratio].join(' '));
  }
  return {diagram,boards,lines:n};
}
