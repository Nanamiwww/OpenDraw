// Reproducible renderer fixture; no research molecule or Office instance.
import fs from 'node:fs';
import { itemsToEmf } from '../frontend/dist/js/emf.js';
const items=[];
const line=(x1,y1,x2,y2,w=.6,c='#000000',cap='round')=>items.push({t:'line',x1,y1,x2,y2,w,c,cap});
line(8,9,48,25);line(8,25,48,9); // diagonals, unchanged 0.6 pt
line(58,9,91,25);line(59.8,5.4,92.8,21.4); // double bond
items.push({t:'poly',pts:[100,25,131,7,134,13],fill:'#000000'}); // solid wedge
for(let i=0;i<8;i++){let x=143+i*2.8,y=25-i*2;line(x-.25*i,y-.45*i,x+.25*i,y+.45*i,.6,'#000000','butt');} // hashed wedge
items.push({t:'circle',cx:24,cy:52,r:14,stroke:'#000000',w:.6});
const arc=[];for(let i=0;i<=24;i++){const a=Math.PI*i/24;arc.push(63+13*Math.cos(a),53+13*Math.sin(a));}
items.push({t:'polyline',pts:arc,w:.6,c:'#000000',cap:'round'});
for(let i=0;i<9;i++)line(91+i*8,41,95+i*8,44,.6,'#224488','butt');
line(90,55,158,55,.6,'#882222','square');
for(const [s,x,y,size,bold,italic] of [['13',8,84,6],['C',15,89,10],['H',23,89,10],['3',30.2,92,6],['+',36,84,6],['N-NH',58,89,10],['2',85,92,6],['Arial bold',99,89,9,true],['italic',146,89,9,false,true]])items.push({t:'text',s,x,y,size,font:'Arial',bold,italic,c:'#000000'});
fs.writeFileSync(new URL('../testdata/ole/quality127.emf',import.meta.url),itemsToEmf(items,{x1:0,y1:0,x2:180,y2:100},{margin:0}));
