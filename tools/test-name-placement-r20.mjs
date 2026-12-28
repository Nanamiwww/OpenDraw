import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const frontend = pathToFileURL(resolve(process.argv[2] || '.', 'frontend/dist/js') + '/');
const url = new URL('main.js', frontend).href;

registerHooks({
  load(candidate, context, nextLoad) {
    const result = nextLoad(candidate, context);
    if (candidate !== url) return result;
    const startup = /const app = new App\(\);\s*\/\/ The offline browser fixtures[\s\S]*?window\.__app = app;\s*app\.init\(\);/;
    const source = Buffer.from(result.source).toString('utf8');
    assert.match(source, startup);
    return { ...result, source: source.replace(startup, '') };
  },
});

const { App } = await import(url);
const { Editor } = await import(new URL('editor.js', frontend));
globalThis.document = { activeElement: null };

import { createHash } from 'node:crypto';
const {buildScene}=await import(new URL('render.js',frontend));

function benchmark(n) {
  const app = new App(), d = app.doc;
  let scenes=0;
  app.editor={currentScene(){scenes++;return buildScene(d);}};
  const targets=[];
  for (let i=0;i<n;i++) {
    const ids=[];
    for(let k=0;k<6;k++) {
      const t=k*Math.PI/3;
      ids.push(d.addAtom(i%20*86+14.4*Math.cos(t),Math.floor(i/20)*75+14.4*Math.sin(t)).id);
    }
    for(let k=0;k<6;k++)d.addBond(ids[k],ids[(k+1)%6],{order:1+k%2});
    targets.push(ids);
  }
  d.addArrow(-30,24,160,24);
  d.addText(24,21,'EtOH');
  d.touch();
  const placed=[], start=performance.now();
  for(const ids of targets) app.placeName(d,ids,'苯','zh',placed,20,'OpenDraw 1.0.43',{key:'test',geo:'test'});
  const ms=performance.now()-start;
  assert.equal(placed.length,n);
  assert.equal(d.texts.size,n+1);
  for(let i=0;i<n;i++) for(let j=0;j<i;j++) {
    const a=placed[i], b=placed[j];
    assert.ok(a.x2<=b.x1||b.x2<=a.x1||a.y2<=b.y1||b.y2<=a.y1);
  }
  if(!process.argv.includes('--baseline')) assert.equal(scenes,1,'must share the immutable drawing geometry');
  const positions=[...d.texts.values()].map(t=>[t.x.toFixed(4),t.y.toFixed(4)]);
  return {ms,scenes,digest:createHash('sha256').update(JSON.stringify(positions)).digest('hex').slice(0,16)};
}
for (const n of [50,100,200,300]) {
  const runs=Array.from({length:3},()=>benchmark(n));
  console.log(JSON.stringify({n,...runs.sort((a,b)=>a.ms-b.ms)[1]}));
}
