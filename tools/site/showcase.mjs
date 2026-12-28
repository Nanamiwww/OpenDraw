// Tour artwork is regenerated directly from editable examples. The surrounding
// Markdown owns the heading. Only structure-specific labels appear in the figure.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {Doc} from '../../frontend/dist/js/model.js';
import {namingGroups,namingInputGroup} from '../../frontend/dist/js/namer.js';
import {namePreparedStructure} from '../../frontend/dist/js/naming.js';
import {callTool} from '../../mcp/chemistry.mjs';
import {diagrams,html} from './molecules.mjs';

const file='examples/naming/showcase.chemdoc';
const labels=[
  ['含硼螺环','Spiro compound',['10-苯基-2,7-二(4,4,5,5-四甲基-','1,3,2-二氧硼杂环戊烷-2-基)-','10H-螺[吖啶-9,9′-芴]']],
  ['三联吡啶铁配合物','Iron terpyridine complex',['氯化二(2,2′:6′,2″-三联吡啶-','κ³N,N′,N″)合铁(II)']],
  ['腺苷三磷酸（游离酸）','Adenosine triphosphate (free acid)',['三磷酸四氢-O⁵-{[(2R,3S,4R,5R)-','5-(6-氨基-9H-嘌呤-9-基)-3,4-二羟基','氧杂环戊烷-2-基]甲基}酯']]
];
const sketches=diagrams(file);
const doc=Doc.fromJSON(JSON.parse(fs.readFileSync(new URL('../../'+file,import.meta.url))));
const groups=namingGroups(doc,[...doc.atoms.keys()]);
await callTool('opendraw_name_structure',{format:'smiles',structure:'CCO'});
for(const [i,group] of groups.entries()){
  const name=namePreparedStructure(namingInputGroup(doc,group),'zh');
  assert.equal(name.name,labels[i][2].join(''));
}
for(const [i,lang]of ['zh','en'].entries()){
 const art=sketches.map(({ink,view},n)=>{
   const lines=labels[n][2];
   const offset=130-(lines.length-1)*18;
   return `<g transform="translate(0 ${n*256})">
    ${n?'<path d="M25 0H995" fill="none" stroke="#d9e5ee"/>':''}
    <svg x="26" y="21" width="360" height="214" viewBox="${view.join(' ')}">${ink.replaceAll('#000000','#102c46')}</svg>
    <text x="424" y="${offset-10}" font-weight="600" fill="#075fc5" font-size="21">${html(labels[n][i])}</text>
    ${lines.map((line,j)=>`<text x="424" y="${offset+29+j*36}" font-size="25" font-weight="500">${html(line).replace(/(\d)(R|S|H)(?=[-),])/g,'$1<tspan font-style="italic">$2</tspan>')}</text>`).join('\n')}
    </g>`;
 }).join('\n');
 const svg=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1020 768" width="1020" height="768" font-family="Segoe UI, Microsoft YaHei, Noto Sans CJK SC, sans-serif" fill="#102c46">
 <rect width="1020" height="768" fill="#fff"/>
 ${art}
</svg>\n`;
 const url=new URL('../../docs/images/showcase-'+lang+'.svg',import.meta.url);
 if(process.argv.includes('--check'))assert.equal(fs.readFileSync(url,'utf8').replace(/\r\n/g,'\n'),svg);
 else fs.writeFileSync(url,svg);
}
