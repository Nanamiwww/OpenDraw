// Numbered cyclic esters, amidates, chalcogenides and related heterocycles.
// The terminal heteroatom of X=E has no locant of its own. It must be
// present, terminal and doubly bonded, even if an aromatic bond shifts.
export const cyclicReagents=[];
const pairs=[
  ['O','O','dioxa','二氧'],['S','S','dithia','二硫'],['O','S','oxathia','氧硫'],
  ['O','N','oxaza','氧氮'],['S','N','thiaza','硫氮'],['N','N','diaza','二氮']
];
const chalcogens=[['O',' 2-oxide',' 2-氧化物'],['S',' 2-sulfide',' 2-硫化物'],['Se',' 2-selenide',' 2-硒化物']];
const number='戊己庚辛壬癸';
function parent(pair,element,root,cn,h,degree,extra=['','','']) {
  const [a,b,title,z]=pair, [oxo,end,suffix]=extra;
  const fused=degree===0, aza=a==='N' || b==='N';
  const last=fused?'ole':degree===5 && aza?'olidine':degree===6 && element==='P'?'orinane':
    degree===6 && ['S','Se','Te'].includes(element)?'ane':['olane','inane','epane','ocane','onane','ecane'][degree-5];
  const prefix=root.startsWith('a')?title.slice(0,-1):title;
  const en='1,3,2-'+(fused?'benzo':'')+prefix+root+last+end;
  const zh='1,3,2-'+(fused?'苯并':'')+z+cn+'杂环'+(fused?'戊烯':number[degree-5]+'烷')+suffix;
  const nodes=[a+'/'+(a==='N'?1:0)+'/0/1',element+'/'+h+'/0/2',b+'/'+(b==='N'?1:0)+'/0/3'];
  const bonds=['0-1','1-2'];
  if (fused) {
    for (const k of ['3a',4,5,6,7,'7a']) nodes.push('C/'+(typeof k==='string'?0:1)+'/0/'+k+'/1');
    bonds.push('2-3','3~4','4~5','5~6','6~7','7~8','3~8','8-0');
  } else {
    for (let i=3;i<degree;i++) {
      nodes.push('C/2/0/'+(i+1));
      bonds.push((i-1)+'-'+i);
    }
    bonds.push((degree-1)+'-0');
  }
  for (const el of oxo==='OO'?['O','O']:oxo?[oxo]:[]) {
    bonds.push('1='+nodes.length);
    nodes.push(el+'/0/0/-');
  }
  cyclicReagents.push([en,zh,'optoelectronic',nodes.join(' '),bonds.join(' ')]);
}
for (const pair of pairs) {
  for (const degree of [5,6,7,8,9,10]) {
    parent(pair,'P','phosph','磷',1,degree);
    for (const extra of chalcogens) parent(pair,'P','phosph','磷',1,degree,extra);
  }
  if (pair[1]==='N') continue;
  for (const degree of [0,5,6,7,8]) {
    if (!degree) {
      parent(pair,'P','phosph','磷',1,degree);
      for (const e of chalcogens) parent(pair,'P','phosph','磷',1,degree,e);
    }
    for (const [el,name,cn,h] of [
      ['As','ars','砷',1],['Sb','stib','锑',1],['Bi','bism','铋',1],
      ['Ge','germ','锗',2],['Sn','stann','锡',2],['Si','sil','硅',2],['B','bor','硼',1]
    ]) {
      parent(pair,el,name,cn,h,degree);
      if (el==='As') for (const e of chalcogens.slice(0,2)) parent(pair,el,name,cn,h,degree,e);
    }
  }
}
for (const [el,stem,cn] of [['S','thi','硫'],['Se','selen','硒'],['Te','tellur','碲']])
  for (const degree of [0,5,6,7,8,9,10]) {
    for (const e of [chalcogens[0],['OO',' 2,2-dioxide',' 2,2-二氧化物']])
      parent(pairs[0],el,stem,cn,0,degree,e);
  }
