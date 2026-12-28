// Inspect the actual offline Markdown as distributed. A source checkout
// uses different relative paths. Reading this test never follows a URL.
import {readFileSync,readdirSync,statSync} from 'node:fs';
import {resolve,join,relative,dirname,isAbsolute} from 'node:path';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';

const project=fileURLToPath(new URL('../',import.meta.url));
const figures=['route-layout.png','perspective-comparison.png','objects.webp','snap-reaction.webp','rx-arrange.webp'];
const original=f=>join(project,f.endsWith('.png')?'docs/images':'frontend/dist/guide/figs',f);
const editions=process.argv.slice(2);
const pairManifest=JSON.parse(readFileSync(join(project,'tools/calculation-paired-samples.json'),'utf8'));
assert.equal(pairManifest.length,4);
const digestTable=pairManifest.map(({file,sha256})=>'`'+file+'` | `'+sha256+'`');
function checkPairReferences(text){
  for(const row of digestTable)assert.ok(text.includes(row),'Missing paired filename or SHA-256: '+row);
  assert.ok(!text.includes('](../tools/calculation-paired-samples.json)'), 'Link to source-only sample list');
}
for(const dir of editions.length?editions:[null]){
  const root=dir?resolve(dir):project;
  const files=dir?['QUICKSTART.md',...readdirSync(join(root,'docs')).filter(f=>f.endsWith('.md')).map(f=>'docs/'+f)]
    :['README.md','README.en.md','QUICKSTART.md','docs/drawing.md','docs/nmr.md','docs/naming-144-r22.md','docs/workflows.md',
      'docs/orbitals.md','docs/CALCULATION_IMPORT.md','docs/QUANTUM_FIELDS_PUBLIC.md','docs/LEGACY_ROUNDTRIP.md','docs/3d-runtime.md','docs/photophysics.md'];
  let links=0;
  for(const file of files){
    const input=join(root,file);
    const source=readFileSync(input,'utf8');
    if(file==='docs/CALCULATION_IMPORT.md')checkPairReferences(source);
    if(file==='docs/drawing.md')assert(source.includes('](LEGACY_ROUNDTRIP.md)'),'Missing offline diagram compatibility link');
    if(file==='docs/LEGACY_ROUNDTRIP.md')assert(source.includes('bondStacking'),'Missing crossing-order compatibility advice');
    const md=source.replace(/^```[^\n]*\n[\s\S]*?^```[^\n]*/gm,'').replace(/`[^`\n]*`/g,'');
    for(const [,target] of md.matchAll(/\]\(([^\s)]+)\)/g)){
      if(/^(?:#|https?:\/\/|mailto:)/.test(target))continue;
      const to=resolve(dirname(input),decodeURIComponent(target.split('#')[0]));
      const local=relative(root,to);
      assert.ok(!local.startsWith('..')&&!isAbsolute(local),file+' → '+target);
      assert.ok(statSync(to).size>0,file+' → '+target);links++;
    }
  }
  if(dir){
    assert.ok(files.includes('docs/CALCULATION_IMPORT.md'),'Missing calculation reference');
    assert.ok(files.includes('docs/LEGACY_ROUNDTRIP.md'),'Missing native diagram compatibility reference');
    for(const f of figures)assert.ok(readFileSync(join(root,'docs',f)).equals(readFileSync(original(f))),f);
    for(const f of ['name-links.chemdoc','nbn-series.chemdoc'])
      assert.ok(readFileSync(join(root,f)).equals(readFileSync(join(project,'examples',f))));
  }
  console.log('Checked',files.length,'Markdown files,',links,'relative links and',dir?figures.length:0,'packaged figures.');
}
