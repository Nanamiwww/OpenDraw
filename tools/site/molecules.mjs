import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {Doc} from '../../frontend/dist/js/model.js';
import {namingGroups,namingSnapshot} from '../../frontend/dist/js/namer.js';
import {makeSvg} from '../../frontend/dist/js/exporter.js';
import {cases,groups} from './content.mjs';

const data=path=>readFileSync(new URL('../../'+path,import.meta.url));
const names=path=>data(path).toString('utf8');
export const html=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const number=x=>Number.isFinite(x)&&Math.abs(x)<100000;
export function nameParts(sample,lang) {
  return sample.parts[lang].map(({text,layer})=>layer==null ? html(text) :
    `<span class="token ${text.length<=18?'short':'long'}" role="button" tabindex="0" aria-pressed="false" data-area="${layer}">${html(text)}</span>`).join('');
}
// In these five verified samples the sole charged formula is the divalent Ru complex.
export function formula(s){
  const charged=s.endsWith('Ru2+');
  const body=charged?s.slice(0,-2):s;
  assert(!/[+−-]/.test(body),'Specify the charge separately for new ions');
  return html(body).replace(/\d+/g,n=>'<sub>'+n+'</sub>')+(charged?'<sup>2+</sup>':'');
}
export function structure(sample) {
  const {ink,view,layers,id}=sample;
  // Render only drawing primitives re-created from a tracked public structure.
  const marks=layers.map(({atoms,bonds},i)=>{
    assert(atoms.length>0 && atoms.every(a=>a.length===2&&a.every(number)));
    assert(bonds.every(a=>a.length===4&&a.every(number)));
    return `<g data-mark="${i}">`+bonds.map(([a,b,c,d])=>`<line x1="${a}" y1="${b}" x2="${c}" y2="${d}"/>`).join('')+
      atoms.map(([cx,cy])=>`<circle cx="${cx}" cy="${cy}" r="${atoms.length<4?5.6:3.4}"/>`).join('')+'</g>';
  }).join('');
  return `<svg viewBox="${view.join(' ')}" class="compound compound-${id}" aria-hidden="true"><g class="marks">${marks}</g><g class="ink">${ink}</g></svg>`;
}
function svg(doc,group) {
  const structure=Doc.fromJSON(namingSnapshot(doc,group,{polymer:true}).snapshot);
  const crowded=[...structure.bonds.values()].some(b=>{
    const [a,c]=[b.a,b.b].map(id=>structure.atoms.get(id));
    if(a.el==='C' || c.el==='C' || (a.el.length===1&&c.el.length===1))return false;
    return Math.hypot(a.x-c.x,a.y-c.y)<Math.max(structure.styleOf(a).labelSize,structure.styleOf(c).labelSize)*(b.order===9?2.3:1.85);
  });
  if(crowded) {
    for(const a of structure.atoms.values()){a.x*=1.4;a.y*=1.4;}
    for(const st of [structure.style,...Object.values(structure.styles)]) {
      st.bondLength*=1.4;st.lineWidth*=1.18;st.boldWidth*=1.18;
    }
    structure.touchGeometry();
  }
  const raw=makeSvg(structure,null,{margin:8});
  const view=raw.match(/viewBox="([^"]+)"/)[1].split(' ').map(Number);
  const ink=raw.slice(raw.indexOf('</title>')+8,raw.lastIndexOf('</svg>'));
  assert(view.length===4&&view.every(number)&&view[2]>0&&view[3]>0);
  assert(!/<(?!\/?(?:g|circle|path|line|polyline|polygon|text|tspan|rect|ellipse)\b)|\s(?:on[a-z]+|href|style|xlink:href)\s*=|url\(/i.test(ink));
  return {ink,view};
}
export function diagrams(file){
  const doc=Doc.fromJSON(JSON.parse(names(file)));
  return namingGroups(doc,[...doc.atoms.keys()]).map(g=>svg(doc,g));
}
export function readCases(){
  const samples=JSON.parse(names('tools/site/structures.json'));
  assert.deepEqual(samples.map(s=>s.id),cases.map(c=>c[0]));
  for(const [i,s] of samples.entries()){
    assert(/^examples\/(?:naming\/)?[a-z0-9-]+\.chemdoc$/.test(s.source));
    assert.equal(s.sha256,createHash('sha256').update(data(s.source)).digest('hex'));
    // The workbench may sort rows differently from the file's atom order.
    const orig=diagrams(s.source).find(d=>d.ink===s.ink);
    assert(orig,s.id+' must use the OpenDraw rendering');
    assert.deepEqual(s.view,orig.view);
    for(const lang of ['zh','en']){
      assert(s.parts[lang].some(p=>p.layer===cases[i][3]));
      for(const p of s.parts[lang]) if(p.layer!=null)assert(Number.isInteger(p.layer)&&s.layers[p.layer]);
    }
  }
  return samples;
}
export function gallery(){
  const rows=names('examples/naming/README.md').split(/\r?\n/).filter(s=>/^\|\s*\d+\s*\|/.test(s)).map(s=>s.split('|').slice(1,4).map(c=>c.trim()));
  assert.equal(rows.length,24);
  return groups.flatMap(([key],i)=>{
    const source='examples/naming/'+key+'.chemdoc';
    const figs=diagrams(source);
    assert.equal(figs.length,4);
    return figs.map(({view,ink},j)=>{
      const [n,zh,en]=rows[4*i+j];assert.equal(+n,j+1);assert(zh&&en);
      return {source,view,ink,n,zh,en,group:i,key};
    });
  });
}
