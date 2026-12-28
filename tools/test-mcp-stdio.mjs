// Run against the working tree or an extracted distribution's real server.
// All structures in this test are synthetic, passed inline over standard I/O.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { copyFile, mkdtemp, rmdir, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';

const server = process.argv[2] || fileURLToPath(new URL('../mcp/server.mjs', import.meta.url));
const current = '2026-07-28';
const meta = { 'io.modelcontextprotocol/protocolVersion':current, 'io.modelcontextprotocol/clientCapabilities':{} };
const info = { name:'OpenDraw regression', version:'1' };
const request = (id, method, params) => ({ jsonrpc:'2.0', id, method, params });
const wire = value => JSON.stringify(value) + '\n';
const tool = (id, name, structure, extra = {}) => request(id, 'tools/call', {
  _meta:meta, name, arguments:{ format:'smiles', structure, ...extra },
});
const ids = ['opendraw_analyze_structure', 'opendraw_create_document', 'opendraw_name_structure'];
function launch(entry = server) {
  const child = spawn(process.execPath, [entry], { cwd:tmpdir(), windowsHide:true, stdio:'pipe' });
  const closed = once(child, 'close');
  const lines = createInterface({ input:child.stdout, crlfDelay:Infinity });
  const iter = lines[Symbol.asyncIterator]();
  let diagnostics = '';
  child.stderr.on('data', b => { diagnostics += b.toString(); });
  const timeout = setTimeout(() => { child.kill(); }, 45000);
  closed.then(() => clearTimeout(timeout), () => clearTimeout(timeout));
  async function read() {
    const { value, done } = await iter.next();
    assert.equal(done, false, 'server disconnected unexpectedly');
    const msg = JSON.parse(value); // stdout must contain protocol messages only
    assert.equal(msg.jsonrpc, '2.0');
    return msg;
  }
  return {
    child, read, closed, diagnostics:() => diagnostics,
    async ask(value) {
      child.stdin.write(wire(value));
      const reply = await read();
      assert.equal(reply.id, value.id);
      return reply;
    },
    async end() {
      child.stdin.end();
      const [code] = await closed; assert.equal(code, 0);
      assert.equal((await iter.next()).done, true, 'unexpected data after final response');
      assert.equal(diagnostics, '', 'protocol operation should be quiet');
    },
  };
}

for (const wanted of ['2025-11-25', '2025-06-18', '2000-01-01']) {
  const s = launch();
  try {
    const init = await s.ask(request(1, 'initialize', { protocolVersion:wanted, capabilities:{}, clientInfo:info }));
    assert.equal(init.result.protocolVersion, wanted === '2000-01-01' ? '2025-11-25' : wanted);
    assert.equal(init.result.serverInfo.version, '2.0.0');
    assert.deepEqual(init.result.capabilities, { tools:{} });
    assert.equal((await s.ask(request(2, 'tools/list', {}))).error.code, -32602);
    s.child.stdin.write(wire({ jsonrpc:'2.0', method:'notifications/initialized' }));
    assert.deepEqual((await s.ask(request(3, 'ping'))).result, {});
    const tools = (await s.ask(request(4, 'tools/list'))).result.tools;
    assert.deepEqual(tools.map(t => t.name).sort(), [...ids,'opendraw_name_batch','opendraw_structure_from_name',
      'opendraw_analyze_batch','opendraw_structures_from_names','opendraw_spectra_batch','opendraw_reactions_batch'].sort());
    assert(tools.every(t => t.inputSchema.type === 'object'));
    if (wanted !== '2000-01-01') {
      const answer = (await s.ask(request(5, 'tools/call', { name:ids[2], arguments:{ format:'smiles', structure:'CCO' } }))).result;
      assert(!answer.isError); assert.match(JSON.stringify(answer.structuredContent), /乙醇/);
      assert.equal(Object.hasOwn(answer, 'resultType'), false);
    }
    assert.equal((await s.ask(request(6, 'unavailable'))).error.code, -32601);
    await s.end();
  } finally { if (s.child.exitCode === null) s.child.kill(); }
}

const s = launch();
try {
  const { result:discovery } = await s.ask(request('d', 'server/discover', { _meta:meta }));
  assert.equal(discovery._meta['io.modelcontextprotocol/serverInfo'].version, '2.0.0');
  assert.deepEqual(discovery.supportedVersions, [current, '2025-11-25', '2025-06-18']);
  assert.equal(discovery.resultType, 'complete');
  assert(discovery.ttlMs >= 0 && Number.isInteger(discovery.ttlMs));
  assert.equal(discovery.cacheScope, 'public');
  assert.equal((await s.ask(request('missing', 'tools/list', { _meta:{ 'io.modelcontextprotocol/protocolVersion':current } }))).error.code, -32602);
  const badVersion = { ...meta, 'io.modelcontextprotocol/protocolVersion':'2099-01-01' };
  const future = (await s.ask(request('future', 'server/discover', { _meta:badVersion }))).error;
  assert.equal(future.code, -32022);
  assert.deepEqual(future.data.supported, discovery.supportedVersions);
  assert.equal((await s.ask(request(9, 'tools/call', { _meta:meta, name:'missing_tool', arguments:{} }))).error.code, -32602);
  assert.equal((await s.ask(request(10, 'tools/list', { _meta:meta, cursor:'not-issued' }))).error.code, -32602);

  // UTF-8 characters can straddle writes. Include CRLF (Windows) framing.
  const fragmented = Buffer.from(wire(request('对照', 'tools/list', { _meta:meta })).replace(/\n$/, '\r\n'));
  const split = fragmented.indexOf(Buffer.from('对')) + 1;
  s.child.stdin.write(fragmented.subarray(0, split));
  await new Promise(resolve => setTimeout(resolve, 20));
  s.child.stdin.write(fragmented.subarray(split));
  const listed = await s.read(); assert.equal(listed.id, '对照');
  assert(listed.result.ttlMs >= 0 && Number.isInteger(listed.result.ttlMs));
  assert.equal(listed.result.cacheScope, 'public');
  s.child.stdin.write(Buffer.from([0xff, 10]));
  assert.equal((await s.read()).error.code, -32700);
  s.child.stdin.write('x'.repeat(2 * 1024 * 1024 + 1) + '\n');
  assert.equal((await s.read()).error.code, -32600);

  // All three tool types, via different workers, with no request-order dependence.
  const calls = [tool('name', ids[2], 'CCO'), tool('info', ids[0], 'CCO'), tool('document', ids[1], 'CCO')];
  s.child.stdin.write(calls.map(wire).join(''));
  const results = new Map();
  for (const _ of calls) {
    const { id, result } = await s.read();
    assert.equal(result.resultType, 'complete'); assert(!result.isError);
    assert.equal(Object.hasOwn(result, 'cacheScope'), false);
    assert.equal(result.content[0].type, 'text'); assert(result.structuredContent);
    results.set(id, result.structuredContent);
  }
  assert.match(JSON.stringify(results.get('name')), /ethanol/i);
  assert.match(JSON.stringify(results.get('info')), /C[₂2]H[₆6]O/);
  assert.match(JSON.stringify(results.get('document')), /atoms/);
  const drawn=(await s.ask(request('inverse','tools/call',{_meta:meta,name:'opendraw_structure_from_name',
    arguments:{name:'(S)-2-羟基丙酸'}}))).result.structuredContent;
  assert.equal(drawn.smiles,'C[C@H](O)C(=O)O');assert.match(drawn.mol,/M  END/);
  const batch=(await s.ask(request('batch','tools/call',{_meta:meta,name:'opendraw_name_batch',arguments:{
    records:['CCO','C1','CC[Zn]Cl'].map(structure=>({format:'smiles',structure})),
  }}))).result.structuredContent;
  assert.deepEqual(batch.rows.map(r=>[r.index,r.ok]),[[1,true],[2,false],[3,true]]);
  assert.equal(batch.rows[2].names.zh,'氯化乙基锌');
  const submit=async(name,args)=>{
    const {result}=await s.ask(request(name,'tools/call',{_meta:meta,name:'opendraw_'+name,arguments:args}));
    assert(!result.isError,JSON.stringify(result.content).slice(0,260));
    assert.deepEqual(JSON.parse(result.content[0].text),result.structuredContent);
    return result.structuredContent.rows;
  };
  const inverse=await submit('structures_from_names',{names:['乙醇','二氯苯','benzene']});
  assert.deepEqual(inverse.map(r=>r.smiles||r.ok),['CCO',false,'c1ccccc1']);
  const acidEsters=await submit('structures_from_names',{names:[
    '硫酸乙甲酯','ethyl methyl sulfate','硫酸癸壬酯','硫酸乙烯丙酯','硫酸乙烯基丙基酯','硫酸乙基烯丙基酯',
    '碳酸氢乙酯','ethyl hydrogen carbonate','碳酸氢二乙酯',
    '碳酸氢乙炔基酯','硫酸氢乙炔基酯','硫酸乙炔丙酯','硫酸乙炔基丙基酯','硫酸乙基炔丙基酯'
  ]});
  assert.deepEqual(acidEsters.map(r=>r.smiles||r.ok),[
    'CCOS(=O)(=O)OC','CCOS(=O)(=O)OC','CCCCCCCCCCOS(=O)(=O)OCCCCCCCCC',
    false,'C=COS(=O)(=O)OCCC','C=CCOS(=O)(=O)OCC','CCOC(=O)O','CCOC(=O)O',false,
    'C#COC(=O)O','C#COS(=O)(=O)O',false,'C#COS(=O)(=O)OCCC','C#CCOS(=O)(=O)OCC'
  ]);
  const stereochemical=await submit('structures_from_names',{names:[
    'DL-苏氨酸','异亮氨酸','DL-N-acetyl-threonine','N-acetyl-DL-threonine','methyl (2R)-threoninate',
    '(2R,3R)-threonine hydrochloride','DL-苏氨酸一水合物','cis-4,5-difluoroethylene carbonate'
  ]});
  assert.deepEqual(stereochemical.map(r=>r.ok),[true,true,true,true,true,false,true,true]);
  assert.equal(stereochemical[4].smiles,'COC(=O)[C@H](N)[C@H](C)O');
  for(const i of [0,1,2,3,6,7]){
    const r=stereochemical[i],raw=r.mol||r.sdf;
    assert.match(raw,/V3000/);
    assert.match(raw,i===1||i===7?/STEREL1 ATOMS=\(2 \d+ \d+\)/:/STERAC1 ATOMS=\(2 \d+ \d+\)/);
    assert.ok(!r.smiles&&!r.inchi&&!r.inchiKey);
    if(i===6){
      assert.ok(!r.mol);
      assert.match(raw,/OPENDRAW_SOLVATE>\r?\nwater 1/);
    }
  }
  const saltsWithGroups=await submit('structures_from_names',{names:[
    'DL-乳酸钙','calcium isoleucinate','DL-丙氨酸铝','双(DL-苏氨酸根)镁一水合物',
    'methyl (S)-2,3-dihydroxybutanoate','(R)-1-phenylethyl (S)-2,3-dihydroxybutanoate'
  ]});
  for(const [i,count,size]of [[0,2,1],[1,2,2],[2,3,1],[3,2,2]]){
    const r=saltsWithGroups[i],raw=r.mol||r.sdf;
    assert.ok(r.ok&&raw&&!r.smiles&&!r.inchi&&!r.inchiKey);
    assert.match(raw,/V3000/);
    const groups=[...raw.matchAll(/MDLV30\/(STERAC|STEREL)(\d+) ATOMS=\((\d+)((?: \d+)+)\)/g)];
    assert.equal(groups.length,count);
    assert.equal(new Set(groups.map(g=>g[2])).size,count);
    const sites=groups.flatMap(g=>g[4].trim().split(' '));
    assert.equal(new Set(sites).size,count*size);
    assert(groups.every(g=>g[1]===(i===1?'STEREL':'STERAC')&&Number(g[3])===size));
    if(i===3)assert.match(r.sdf,/OPENDRAW_SOLVATE>\r?\nwater 1/);
  }
  for(const r of saltsWithGroups.slice(4))assert.ok(!r.ok&&!r.mol&&!r.sdf&&!r.smiles);
  const fractional=await submit('structures_from_names',{names:[
    '双(DL-苏氨酸根)镁半水合物','magnesium DL-threoninate sesquihydrate',
    'aluminium rel-isoleucinate hemihydrate','1-ethyl 4-methyl (S)-2,3-dihydroxybutanedioate',
    'iron (II) (S)-2,3-dihydroxybutanoate','N-methyl-(S)-2,3-dihydroxybutanamide'
  ]});
  for(const [i,n,tag,water]of [[0,4,'STERAC','1/2'],[1,4,'STERAC','3/2'],[2,6,'STEREL','1/2']]){
    const r=fractional[i];
    assert.ok(r.ok&&r.sdf&&!r.mol&&!r.smiles&&!r.inchi&&!r.inchiKey);
    assert.ok(r.sdf.replaceAll('\r','').includes('OPENDRAW_SOLVATE>\nwater '+water+'\n'));
    const sets=[...r.sdf.matchAll(/MDLV30\/(STERAC|STEREL)(\d+) ATOMS=\(2 (\d+) (\d+)\)/g)];
    assert.ok(sets.every(m=>m[1]===tag));
    assert.equal(sets.length,n);
    assert.equal(new Set(sets.map(m=>m[2])).size,n);
    assert.equal(new Set(sets.flatMap(m=>m.slice(3))).size,2*n);
  }
  for(const r of fractional.slice(3))assert.ok(!r.ok&&!r.sdf&&!r.mol&&!r.smiles);
  const faces=await submit('structures_from_names',{names:[
    '(cis)-1-bromo-2-chlorocyclohexane','methyl trans-2-methylcyclohexanecarboxylate',
    '(R)-1-phenylethyl (cis)-2-methylcyclohexanecarboxylate','(cis)-hepta-2,4-diene'
  ]});
  for(const r of faces.slice(0,3)){
    assert.ok(r.ok&&r.mol&&!r.smiles&&!r.inchi&&!r.inchiKey);
    assert.match(r.mol,/STEREL1 ATOMS=\(2 \d+ \d+\)/);
  }
  assert.match(faces[2].mol,/STEABS ATOMS=\(1 \d+\)/);
  assert.ok(!faces[3].ok&&!faces[3].mol&&!faces[3].sdf);
  const mixed=await submit('structures_from_names',{names:[
    '(RS)-1-phenylethyl (cis)-2-methylcyclohexanecarboxylate',
    'cis-2-methylcyclohexyl (RS)-2-hydroxypropanoate',
    '(R*)-1-phenylethyl trans-2-methylcyclohexanecarboxylate',
    'cis-2-methylcyclohexyl cis-2-methylcyclohexanecarboxylate'
  ]});
  for(const [i,r] of mixed.entries()){
    assert.ok(r.ok&&r.mol&&!r.smiles&&!r.inchi&&!r.inchiKey);
    assert.doesNotMatch(r.mol,/STEABS/);
    const groups=[...r.mol.matchAll(/MDLV30\/(STERAC|STEREL)(\d+) ATOMS=\((\d+) ([\d ]+)\)/g)];
    assert.equal(new Set(groups.map(v=>v[1]+v[2])).size,2);
    assert.deepEqual(groups.map(v=>v[1]+v[3]).sort(),
      [i<2?'STERAC1':i===2?'STEREL1':'STEREL2','STEREL2']);
    assert.equal(new Set(groups.flatMap(v=>v[4].trim().split(/\s+/))).size,i===3?4:3);
  }
  const globalStereo=await submit('structures_from_names',{names:[
    'rac-(R)-1-phenylethyl (S)-2-hydroxypropanoate',
    'rel-(R)-1-phenylethyl (S)-2-hydroxypropanoate',
    '(R*)-1-phenylethyl (S)-2-hydroxypropanoate',
    'rel-(2R)-2-[(1S)-1-phenylethoxy]propanoic acid',
    'rel-(1R,3R,5S)-1-{[(2S)-butan-2-yl]oxy}-3-chloro-5-nitrocyclohexane'
  ]});
  for(const [i,r]of globalStereo.entries()){
    assert.ok(r.ok&&r.mol&&!r.smiles&&!r.inchi&&!r.inchiKey);
    const sets=[...r.mol.matchAll(/MDLV30\/(STERAC|STEREL)\d+ ATOMS=\((\d+) ([\d ]+)\)/g)];
    assert.equal(sets.length,1);
    assert.equal(sets[0][1],i?'STEREL':'STERAC');
    assert.equal(+sets[0][2],[2,2,1,2,4][i]);
    assert.equal(r.mol.includes('STEABS'),i===2);
  }
  // Enhanced stereo and solvent ratios survive together in the record.
  const groupRecords=await submit('structures_from_names',{names:[
    'magnesium bis(rel-(2R)-2-[(1S)-1-phenylethoxy]propanoate) hemihydrate',
    'rel-(2R)-2-[(1S)-1-phenylethoxy]propan-1-aminium rac-(2S)-2-[(1S)-1-phenylethoxy]propanoate',
    'rel-(2R)-2-[(1R)-1-phenylethoxy]propanoic acid ethanol solvate (2/1)',
    'rel-(2R)-2-[(1R)-1-phenylethoxy]propanoic acid—ethanol—water (1/1/2)',
    'Ala-ambo-Ile-Cys','ambo-Leu-ambo-Ala',
    'rel-Ala-ambo-Leu','rel-rac-(2R)-2-[(1S)-1-phenylethoxy]propanoic acid'
  ]});
  assert.equal(groupRecords.length,8);
  for(const [i,r] of groupRecords.entries()){
    if(i>5){
      assert(!r.ok&&!r.sdf&&!r.mol&&!r.smiles);
      continue;
    }
    assert.ok(r.ok&&!r.smiles&&!r.inchi&&!r.inchiKey);
    const block=r.sdf||r.mol;
    const groups=[...block.matchAll(/MDLV30\/STER(AC|EL)\d+ ATOMS=\((\d+) ([\d ]+)\)/g)];
    const want=[['EL2','EL2','EL2','EL2'],['AC2','EL2'],['EL2','EL2'],['EL2'],['AC2'],['AC1','AC1']];
    assert.deepEqual(groups.map(m=>m[1]+m[2]).sort(),want[i]);
    const sites=groups.flatMap(m=>m[3].trim().split(/\s+/));
    assert.equal(sites.length,new Set(sites).size);
    const field=['water 1/2',null,'ethanol 1/2','ethanol 1; water 2'][i];
    if(field)assert(r.sdf.includes('>  <OPENDRAW_SOLVATE>\n'+field+'\n'));
    assert.equal(block.includes('STEABS'),i===4);
  }
  const wrappedBase='(2R)-2-[(1S)-1-phenylethoxy]propanoic acid';
  const wrapped=await submit('structures_from_names',{names:[
    '(rel-'+wrappedBase+') · 2 H2O','（±）-'+wrappedBase+'; water',
    'water; {rel-'+wrappedBase+'}','(rel-'+wrappedBase+') sodium salt',
    'rel-(R)-1-phenylethan-1-aminium (rac-(2R)-2-[(1S)-1-phenylethoxy]propanoate)',
    'rac-(rel-'+wrappedBase+')','calcium direl-(2R)-2-[(1S)-1-phenylethoxy]propanoate'
  ]});
  const expectedGroups=[['EL2'],['AC2'],['EL2'],['EL2'],['AC2','EL1']];
  assert.equal(wrapped.length,7);
  for(const [i,r]of wrapped.entries()){
    if(i>=expectedGroups.length){
      assert(!r.ok&&!r.mol&&!r.smiles&&!r.sdf);continue;
    }
    assert(r.ok&&!r.smiles&&!r.inchi&&!r.inchiKey);
    const block=r.sdf||r.mol;
    assert.equal(block.includes('OPENDRAW_SOLVATE'),i===0);
    if(!i)assert.match(block,/<OPENDRAW_SOLVATE>\nwater 2\n/);
    const groups=[...block.matchAll(/MDLV30\/STER(AC|EL)\d+ ATOMS=\((\d+) /g)];
    assert.deepEqual(groups.map(m=>m[1]+m[2]).sort(),expectedGroups[i]);
  }
  const esterL='(2R)-2-[(1S)-1-phenylethoxy]propyl',esterR='(2R)-2-[(1S)-1-phenylethoxy]propanoate';
  const esters=await submit('structures_from_names',{names:[
    '(rel-'+esterL+') '+esterR, esterL+' (rac-'+esterR+')',
    '(rel-'+esterL+') (rel-'+esterR+')', 'rel-'+esterL+' '+esterR
  ]});
  assert.equal(esters.length,4);
  const siteSets=esters.map(r=>{
    assert(r.ok&&!r.smiles&&!r.inchi&&!r.inchiKey);
    return [...(r.sdf||r.mol).matchAll(/MDLV30\/STER(AC|EL)\d+ ATOMS=\((\d+) ([\d ]+)\)/g)]
      .map(m=>[m[1],m[3].trim().split(/\s+/).sort()]);
  });
  const leftSites=siteSets[0][0][1],rightSites=siteSets[1][0][1];
  assert.equal(leftSites.length,2);assert.equal(rightSites.length,2);
  const allSites=[...leftSites,...rightSites].sort();
  assert.equal(new Set(allSites).size,4);
  assert.deepEqual(siteSets.slice(0,2),[[['EL',leftSites]],[['AC',rightSites]]]);
  assert.deepEqual(siteSets[2].sort(),[['EL',leftSites],['EL',rightSites]].sort());
  assert.deepEqual(siteSets[3],[['EL',allSites]]);
  // Grouped output from the offline reader is separate from public
  // SMILES input, where titles and arbitrary CX fields are disallowed.
  const external=await submit('name_batch',{records:[
    {format:'smiles',structure:'N[C@@H](C)C(=O)O |&1:1|'},
    {format:'smiles',structure:'N[C@@H](C)C(=O)O label'},
    {format:'smiles',structure:'Br[C@H](F)Cl.Br[C@H](F)Cl |&1:1,&2:5|'}
  ]});
  assert.deepEqual(external.map(r=>r.ok),[false,false,false]);
  const complementary=await submit('structures_from_names',{names:['L-alanyl-DL-threonine','(2S,3S)-threonine HCl']});
  assert.deepEqual(complementary.map(r=>r.ok),[true,false]);
  assert.match(complementary[0].mol,/STERAC1 ATOMS=\(2 7 8\)/);
  assert.match(complementary[0].mol,/STEABS ATOMS=\(1 2\)/);
  const sites=await submit('structures_from_names',{names:['2,2-二溴-9,9-二辛基芴','9,9-二溴芴','2,2-dichloroindole','2,7-二溴-9,9-二辛基芴']});
  assert.deepEqual(sites.map(r=>r.ok),[false,true,false,true]);
  assert.ok(!sites[0].mol&&!sites[0].smiles&&!sites[2].mol&&!sites[2].smiles);
  assert.equal(sites[1].smiles,'BrC1(Br)c2ccccc2-c2ccccc21');
  const positions=await submit('structures_from_names',{names:[
    '2,2-二溴-9-氧代芴','2,7-二溴-9-氧代芴','N-ethyl-2,2-dibromocarbazole','N-ethyl-2,7-dibromocarbazole',
    '2-溴吡啶-2-甲酸','3-溴吡啶-2-甲酸','2-溴芴-2-甲酸','9-溴芴-9-甲酸',
    '4a,8a-dibromonaphthalene','4a,8a-dibromo-4a,8a-dihydronaphthalene'
  ]});
  // NMRexp literature-next L0016a, CCS 2017 pp. 76–78 and damaged locant lists.
  const paths=await submit('structures_from_names',{names:[
    ...['2-(二甲氨基)-4-(萘-2-基)-10H-二苯并[2,3:6,7]氧杂环辛熳并[5,4-d]嘧啶-10-酮',
      '2-(dimethylamino)-4-(naphthalen-2-yl)-10H-dibenzo[2,3:6,7]oxocino[5,4-d]pyrimidin-10-one']
      .flatMap(label=>['2,3:6,7','2,3:6,6,7','2,3:6,8','2,3:3,4'].map(m=>label.replace('2,3:6,7',m))),
    '2-苯基菲并[9,10,10-b]呋喃-3-甲腈','2-bromopyrazolo[1,1,5-a]pyridine',
    '呋喃并[3″,2″:4′,5′]吡咯并[2′,3′:4,5]吡喃并[4′,3′:5,6]吡喃并[3,2-b]吡啶','二呋喃并[3,2-b:3′,4′-e]吡啶','1H-咪唑并[5,1-d][1,2,4]三唑','1H-咪唑并[5,1-c][1,2,4]三唑'
  ]});
  assert.equal(paths.length,14);
  paths.forEach((r,i)=>assert.ok([0,4,10,11,13].includes(i)?r.ok&&r.mol&&r.smiles:!r.ok&&!r.mol&&!r.smiles,i+''));
  assert.equal(paths[0].smiles,paths[4].smiles);
  assert.equal(paths[0].smiles,'CN(C)c1nc(-c2ccc3ccccc3c2)c2c(n1)-c1ccccc1C(=O)Oc1ccccc1-2');
  const junction='(2R,4a′S,7′S,7a′R,9a′R)-6′,7′-二甲基-3′-氧亚基-1′,7′,7a′,9a′-四氢-3′H-螺[氧杂环丙烷-2,4′-并环戊二烯并[1,6a-c]吡喃]-9′-甲酸根离子';
  const fusedIon=await submit('structures_from_names',{names:[junction,junction.replace('1,6a-c','1,6a,6a-c')]});
  assert.deepEqual(fusedIon.map(r=>r.ok),[true,false]);
  assert.ok(fusedIon[0].mol&&!fusedIon[1].mol&&!fusedIon[1].smiles);
  const abbreviated=await submit('structures_from_names',{names:[
    '环戊熳并[4,5]吡咯并[2,3-c]吡啶','cyclopenta[4,4,5]pyrrolo[2,3-c]pyridine',
    'benzo[4,5]imidazo[1,2-a]pyridine','苯并[4,4,5]咪唑并[1,2-a]吡啶',
    '1H-吡咯','1H-苯','9H-芴-9-酮','1H-furan',
    '4H-二苯并[f,i]喹唑啉','3H-二苯并[f,i]喹唑啉',
    '5,6-dihydro-4H-dibenzo[f,i]cinnoline','6H-dibenzo[f,i]cinnoline',
    '2,2′-spirobi[1,3-benzodioxole]','9H-蒽',
    '2,2′-spirobi[1,3-dithiolane]','4aH-二苯并[f,i]噌啉'
  ]});
  assert.equal(abbreviated.length,16);
  abbreviated.forEach((r,i)=>assert(i%2?!r.ok&&!r.mol&&!r.smiles:r.ok&&r.mol&&r.smiles,i+''));
  assert.equal(abbreviated[4].smiles,'c1cc[nH]c1');
  assert.equal(abbreviated[8].smiles,'C1=CC2=Cc3ccccc3C3=CN=CNC23C=C1');
  assert.equal(abbreviated[12].smiles,'c1ccc2c(c1)OC1(O2)Oc2ccccc2O1');
  assert.equal(abbreviated[14].smiles,'C1CSC2(S1)SCCS2');
  const copyInput=await submit('structures_from_names',{names:[
    '1H–benzene','1H-硒吩','1H-碲吩','5H-phenoselenazine','10H-phenoselenazine',
    '1-methyl-1H-pyrrole','(1H)indole','1H-indol-2(3H)-one'
  ]});
  assert.equal(copyInput.length,8);
  copyInput.forEach((r,i)=>assert(i<4?!r.ok&&!r.mol&&!r.smiles:r.ok&&r.mol&&r.smiles,i+''));
  const chargedInput=await submit('structures_from_names',{names:[
    '1H-pyridinium','1H-吡啶-1-氧化物','2, 2-dibromofluorene','2,2—dibromofluorene',
    'pyridinium','pyridine 1-oxide','9, 9-dibromofluorene','1H-imidazol-3-ium'
  ]});
  assert.equal(chargedInput.length,8);
  chargedInput.forEach((r,i)=>assert(i<4?!r.ok&&!r.mol&&!r.smiles:r.ok&&r.mol&&r.smiles,i+''));
  assert.equal(chargedInput[4].smiles,'c1cc[nH+]cc1');
  assert.equal(chargedInput[5].smiles,'[O-][n+]1ccccc1');
  const typed=await submit('structures_from_names',{names:[
    '2，2-difluorobenzene','2，2-dibromo-9，9-dioctylfluorene',
    'cyclopenta[4，4，5]pyrrolo[2,3-c]pyridine','2-bromopyrazolo［1,1,5-a］pyridine',
    '2-甲基-1H-吡啶-2-醇','2-methyl-1H-pyridin-2-yl',
    '6-methyl-1H-pyridin-6-amine','2，2-二溴-9，9-二辛基芴',
    '1，2-difluorobenzene','２，７－二溴－９，９－二辛基芴',
    'cyclopenta【4，5】pyrrolo［2，3-c］pyridine','2-bromopyrazolo［1，5-a］pyridine',
    '3-methylpyridin-2-ol','2-methyl-1,2-dihydropyridin-2-ol',
    '3，3-二甲基-3H-吲哚','2，7-dibromo-9，9-dioctylfluorene',
  ]});
  assert.equal(typed.length,16);
  typed.forEach((r,i)=>assert(i<8?!r.ok&&!r.mol&&!r.smiles:r.ok&&r.mol&&r.smiles,i+''));
  assert.equal(typed[8].smiles,'Fc1ccccc1F');
  assert.equal(typed[9].smiles,'CCCCCCCCC1(CCCCCCCC)c2cc(Br)ccc2-c2ccc(Br)cc21');
  assert.equal(typed[9].smiles,typed[15].smiles);
  assert.equal(typed[13].smiles,'CC1(O)C=CC=CN1');
  const oxo=await submit('structures_from_names',{names:[
    '4,4-二甲基-1,1-二氧亚基-3,4-二氢-2H-1λ⁶-1-苯并噻喃',
    '4,4-dimethylthiochroman 1,1-dioxide','3,3-dimethyl-1,1-dioxothiolane',
    '5,5-dimethyl-1,1-dioxo-3,4-dihydro-2H-1λ⁶-1-benzothiopyran'
  ]});
  assert.equal(oxo.length,4);
  oxo.forEach((r,i)=>assert(i===3?!r.ok&&!r.mol&&!r.smiles:r.ok&&r.mol&&r.smiles,i+''));
  assert.equal(oxo[0].smiles,'CC1(C)CCS(=O)(=O)c2ccccc21');
  assert.equal(oxo[1].smiles,oxo[0].smiles);
  assert.equal(oxo[2].smiles,'CC1(C)CCS(=O)(=O)C1');
  const symbols=await submit('structures_from_names',{names:[
    '甲基-λ⁶-硫烷','三苯基-λ⁵-磷烷','1λ⁴,3-噻嗪','8δ²-苯并[9]轮烯','2λ⁴δ²,5λ⁴δ²-噻吩并[3,4-c]噻吩',
    'methyl-λ⁶-sulfane','triphenyl-λ⁵-phosphane','1λ⁴,3-thiazine','8δ²-benzo[9]annulene','2λ⁴δ²,5λ⁴δ²-thieno[3,4-c]thiophene',
    '8-甲基-8δ²-苯并[9]轮烯','3-methyl-1λ⁴,3-thiazine','2λ⁴δ²,2λ⁴δ²-噻吩并[3,4-c]噻吩','甲基-λ⁴-磷烷'
  ]});
  assert.equal(symbols.length,14);
  symbols.forEach((r,i)=>assert(i<10?r.ok&&r.mol&&r.smiles:!r.ok&&!r.mol&&!r.smiles,'lambda or delta '+i));
  assert.deepEqual(symbols.slice(0,5).map(r=>r.smiles),symbols.slice(5,10).map(r=>r.smiles));
  assert.equal(symbols[0].smiles,'C[SH5]');
  const oxideCases=await submit('structures_from_names',{names:[
    'triphenyl-λ⁵-phosphane oxide','triphenylphosphine oxide',
    'methyl-λ7-oxidane 1-oxide','methyl-λ6-azane 1,1-dioxide','methyl-λ7-oxidane oxide hydrochloride'
  ]});
  assert.equal(oxideCases.length,5);
  assert.equal(oxideCases[0].smiles,oxideCases[1].smiles);
  oxideCases.forEach((r,i)=>assert(i<2?r.ok&&r.mol&&r.smiles:!r.ok&&!r.mol&&!r.smiles,'oxide '+i));
  const spaced=await submit('structures_from_names',{names:[
    'methyl-λ 3-sulfane','methyl-λ 5-sulfane','methyl-λ 4-phosphane',
    'methyl-λ 2-phosphane','methyl-λ 1-sulfane','methyl-λ 2-azane',
    'methyl-λ 1-oxidane',
    'methyl-λ 6-sulfane',
    'methylλ4sulfane',
    'methyl-lambda5-phosphane',
    '1,1-dioxo-3,4-dihydro-2H-1λ⁶,2-benzothiazine',
    '3,3-dimethyl-1,1-dioxo-3,4-dihydro-2H-1λ⁶,2-benzothiazine',
    '3,3-二甲基-1,1-二氧亚基-3,4-二氢-2H-1λ⁶,2-苯并噻嗪'
  ]});
  assert.equal(spaced.length,13);
  spaced.forEach((r,i)=>assert(i<7?!r.ok&&!r.mol&&!r.smiles:r.ok&&r.mol&&r.smiles,'spaced lambda '+i));
  assert.deepEqual(spaced.slice(7,10).map(r=>r.smiles),['C[SH5]','C[SH3]','C[PH4]']);
  assert.equal(spaced[11].smiles,spaced[12].smiles);
  assert.notEqual(spaced[10].smiles,spaced[11].smiles);
  const variantNames=[
    'methyl-λ<3>-sulfane',
    'methyl-λ<5>-sulfane',
    'methyl-λ<4>-phosphane',
    'methyl-λ<2>-phosphane',
    'methyl-λ<1>-sulfane',
    'methyl-λ<2>-azane',
    'methyl-λ<1>-oxidane',
    'methyl-.lambda.3-sulfane',
    'methyl-&lambda;3-sulfane',
    'methyl-&lambda;2-azane',
    'methyl-.lambda.2-methane',
    'methyl-λ{sup 3}-sulfane',
    'methyl-λ*3*-sulfane',
    'methyl-λ~3~-sulfane',
    'methyl-λ[SUP 3]-sulfane',
    'methyl-λ<4>-sulfane',
    'methyl-λ<5>-phosphane',
    '1-methyl-1λ<6>-thiane',
    '甲基-λ<6>-硫烷',
    '1λ(sup 4),3-噻嗪',
  ];
  const marked=[];
  for(const start of [0,10])marked.push(...await submit('structures_from_names',{names:variantNames.slice(start,start+10)}));
  assert.equal(marked.length,20);
  marked.forEach((r,i)=>assert(i<15?!r.ok&&!r.mol&&!r.smiles:r.ok&&r.mol&&r.smiles,'marked lambda '+i));
  assert.deepEqual(marked.slice(15,19).map(r=>r.smiles),['C[SH3]','C[PH4]','C[SH3]1CCCCC1','C[SH5]']);
  const salts=await submit('structures_from_names',{names:[
    'phenol sodium salt',
    'sodium phenolate',
    '苯酚钠',
    'methanethiol sodium salt',
    'methylsulfane sodium salt',
    'sodium ethylsulfide',
    '乙(基)硫(化)钠',
    '二正丙醇镁',
    'magnesium dipropoxide',
    'propan-2-ol magnesium salt',
    '4-hydroxybenzoic acid calcium salt',
    '2,4-dinitrophenol potassium salt',
    '(2R)-butan-2-ol sodium salt',
    '甲氧(化)钠',
    'sodium salt of ethanol',
  ]});
  assert.equal(salts.length,15);
  for(const r of salts)assert(r.ok&&r.mol&&r.smiles&&r.formula,r.name||JSON.stringify(r));
  const formulas=['C6H5NaO','C6H5NaO','C6H5NaO','CH3NaS','CH3NaS','C2H5NaS','C2H5NaS',
    'C6H14MgO2','C6H14MgO2','C6H14MgO2','C14H10CaO6','C6H3KN2O5','C4H9NaO','CH3NaO','C2H5NaO'];
  assert.deepEqual(salts.map(r=>r.formula),formulas);
  for(const [i,j]of [[0,1],[0,2],[3,4],[5,6],[7,8]])assert.equal(salts[i].smiles,salts[j].smiles);
  assert.notEqual(salts[7].smiles,salts[9].smiles);
  const badSalts=await submit('structures_from_names',{names:[
    'hydroquinone sodium salt',
    'ethane-1,2-diol sodium salt',
    'benzene sodium salt',
    'methanol disodium salt',
    '2-mercaptoethanol potassium salt',
    'ferrocene sodium salt',
    'phenol disodium salt',
    'sodium dimethylsulfide',
    'phenol zinc salt',
    'phenol copper salt',
    'phenol iron(II) salt',
    'phenol ammonium salt',
  ]});
  assert.equal(badSalts.length,12);
  for(const r of badSalts)assert(!r.ok&&!r.mol&&!r.smiles&&/成盐位点/.test(r.error),JSON.stringify(r));
  const stoich=await submit('structures_from_names',{names:[
    '二(苯基甲醇)钙','calcium bis(phenylmethanolate)','二苯基甲醇钙','calcium diphenylmethanolate',
    '二(氯乙酸)钙','calcium bis(chloroacetate)','二氯乙酸钙','calcium dichloroacetate',
    '双(丁二酸乙酯根)钙','calcium bis(ethyl butanedioate)','琥珀酸钠乙(基)酯','sodium ethyl succinate',
    'phenol sodium salt dihydrate','sodium ethylsulfide hemihydrate','sodium phenolate dihydrate monohydrate'
  ]});
  assert.equal(stoich.length,15);
  for(let i=0;i<12;i+=2){
    assert.ok(stoich[i].ok&&stoich[i+1].ok&&stoich[i].smiles);
    assert.equal(stoich[i].smiles,stoich[i+1].smiles);
  }
  assert.notEqual(stoich[0].smiles,stoich[2].smiles);
  assert.notEqual(stoich[4].smiles,stoich[6].smiles);
  assert.equal(stoich[8].formula,'C12H18CaO8');
  assert.match(stoich[12].sdf,/>  <OPENDRAW_SOLVATE>\nwater 2\n/);
  assert.match(stoich[13].sdf,/>  <OPENDRAW_SOLVATE>\nwater 1\/2\n/);
  assert(!stoich[14].ok&&!stoich[14].sdf&&!stoich[14].smiles);
  const ordinaryOxides=await submit('structures_from_names',{names:[
    'methylphosphane dioxide',
    'methylsilane oxide',
    'methylazane oxide',
    'methylazane dioxide',
    'methyloxidane dioxide',
    'methylammonia oxide',
    'methylgermane oxide',
    'methylborane oxide',
    'methyloxane dioxide',
    'trimethylamine oxide',
    'pyridine N-oxide',
    'triphenylphosphine oxide',
    'methylphosphane oxide',
    'dimethyl sulfoxide',
  ]});
  assert.equal(ordinaryOxides.length,14);
  ordinaryOxides.forEach((r,i)=>assert(i<9?!r.ok&&!r.mol&&!r.smiles:r.ok&&r.mol&&r.smiles,'ordinary oxide '+i));
  const partial=await submit('structures_from_names',{names:[
    'calcium bis [ethyl malonate]','calcium bis ((ethyl malonate))','双(丙二酸乙酯根)钙','calcium ethylmalonate',
    'calcium bis(methyl hydrogen phosphate)','双(磷酸氢甲酯根)钙','aluminium tris(methyl butanedioate)','叁(丁二酸甲酯根)铝',
    'aluminum tris [methyl hydrogen phosphate]','叁(磷酸氢甲酯根)铝','bis(ethyl malonate) calcium monohydrate',
    'calcium bis(ethylmalonate)','sodium bis(ethyl malonate)','calcium tris(methyl hydrogen phosphate)',
    'calcium bis(ethyl malonate) hydrate','calcium(III) bis(ethyl malonate)'
  ]});
  assert.equal(partial.length,16);
  for(const r of partial.slice(0,10))assert(r.ok&&r.mol&&r.smiles&&r.formula,JSON.stringify(r));
  for(const [i,j]of [[0,1],[0,2],[4,5],[6,7],[8,9]])assert.equal(partial[i].smiles,partial[j].smiles);
  assert.equal(partial[0].formula,'C10H14CaO8');
  assert.equal(partial[3].formula,'C5H6CaO4');
  assert.equal(partial[4].formula,'C2H8CaO8P2');
  assert.equal(partial[6].formula,'C15H21AlO12');
  assert.equal(partial[8].formula,'C3H12AlO12P3');
  assert.equal(partial[10].formula,'C10H16CaO9');
  assert.match(partial[10].sdf,/>  <OPENDRAW_SOLVATE>\nwater 1\n/);
  assert(!partial[10].smiles&&!partial[10].mol);
  for(const r of partial.slice(11))assert(!r.ok&&!r.mol&&!r.smiles&&!r.sdf&&/成盐位点/.test(r.error),JSON.stringify(r));
  const esterPair=await submit('structures_from_names',{names:[
    '4-hydroxybenzoic acid acetate','4-羟基苯甲酸乙酸酯','4-乙酰氧基苯甲酸','4-acetoxybenzoic acid',
    '4-acetylbenzoic acid','2-hydroxybenzoic acid acetate','水杨酸乙酸酯','3-hydroxybenzoic acid acetate',
    '3-氯-邻苯二甲酸氢-1-乙(基)酯','1-ethyl hydrogen 3-chlorophthalate','硫酸氢乙(基)酯','ethyl hydrogen sulfate',
    '溴化[2-(乙氧羰基)乙基]三甲铵','[2-(ethoxycarbonyl)ethyl]trimethylammonium bromide',
    'hydroxybenzoic acid acetate','2,4-dihydroxybenzoic acid acetate'
  ]});
  assert.equal(esterPair.length,16);
  for(const r of esterPair.slice(0,14))assert(r.ok&&r.mol&&r.smiles&&r.formula,JSON.stringify(r));
  for(const [i,j]of [[0,1],[0,2],[0,3],[5,6],[8,9],[10,11],[12,13]])assert.equal(esterPair[i].smiles,esterPair[j].smiles);
  assert.equal(esterPair[0].formula,'C9H8O4');
  assert.equal(esterPair[4].formula,'C9H8O3');
  assert.equal(new Set([0,5,7].map(i=>esterPair[i].smiles)).size,3);
  assert(!esterPair[0].smiles.includes('.'));
  for(const r of esterPair.slice(14))assert(!r.ok&&!r.smiles&&!r.sdf&&!r.mol);
  const ionPairs=await submit('structures_from_names',{names:[
    'calcium bis(tetrafluoroborate)','calcium bis(tetrafluoroborate) monohydrate',
    'zinc bis(tetrachloroaluminate)','zinc bis(tetrachloroaluminate) monohydrate',
    '溴化(3-乙氧基-3-氧亚基丙基)(三甲基)铵','硝酸四甲基铵','4-hydroxybenzoic acid acetate monohydrate',
    'vanillic acid acetate','香草酸乙酸酯','1,1,1-叁(羟甲基)乙烷','己硫代酸-S-乙(基)酯','六氯合铋(III)酸钾',
    '氯化(三甲基)(三乙基)铵','vanillic acid acetate hydrate','magnesium tris(tetrafluoroborate)','四氯合铝(II)酸钠'
  ]});
  assert.equal(ionPairs.length,16);
  for(const [i,r]of ionPairs.slice(0,12).entries()){
    assert(r.ok&&r.formula,JSON.stringify(r));
    if([1,3,6].includes(i)){
      assert.match(r.sdf,/>  <OPENDRAW_SOLVATE>\nwater 1\n/);
      assert(!r.smiles&&!r.mol);
    }else assert(r.mol&&r.smiles,JSON.stringify(r));
  }
  assert.equal(ionPairs[6].formula,'C9H10O5');
  assert.equal(ionPairs[7].formula,'C10H10O5');
  assert.equal(ionPairs[7].smiles,ionPairs[8].smiles);
  assert.equal(ionPairs[9].formula,'C5H12O3');
  assert.match(ionPairs[11].mol,/V3000/);
  assert.equal((ionPairs[11].mol.match(/M  V30 \d+ 9 /g)||[]).length,6);
  for(const r of ionPairs.slice(12))assert(!r.ok&&!r.smiles&&!r.mol&&!r.sdf);
  const surfactants=await submit('structures_from_names',{names:[
    '十六烷基(三甲基)铵','hexadecyl(trimethyl)ammonium',
    '溴化十六烷基三甲基铵','十六烷基三甲基溴化铵','hexadecyltrimethylammonium bromide',
    '十四烷基二甲基苄基氯化铵','tetradecylbenzyldimethylammonium chloride',
    'diethyl-trimethylammonium bromide','triethyl trimethylammonium bromide',
    'triethyl-trimethylammonium bromide','trimethyl-triethylammonium bromide'
  ]});
  assert.equal(surfactants.length,11);
  for(const v of surfactants.slice(0,7))assert(v.ok&&v.mol&&v.smiles);
  for(const [i,j]of [[0,1],[2,3],[2,4],[5,6]])assert.equal(surfactants[i].smiles,surfactants[j].smiles);
  assert.equal(surfactants[4].formula,'C19H42BrN');
  assert.equal(surfactants[6].formula,'C23H42ClN');
  for(const r of surfactants.slice(7))assert(!r.ok&&!r.smiles&&!r.mol&&!r.sdf);
  const attachments=await submit('structures_from_names',{names:[
    '二烯丙基二甲基氯化铵','diallyldimethylammonium chloride',
    '双(2-羟乙基)二甲基溴化铵','[dimethyl(bis(2-hydroxyethyl))ammonium] bromide',
    '(diethyl-trimethylammonium) bromide','diethyl(trimethylammonium) chloride',
    'dimethyl(tris(2-hydroxyethyl))ammonium bromide','二烯丙基三甲基氯化铵',
    'diallyltrimethylammonium chloride','diisopropyltrimethylammonium chloride',
    'dicyclohexyltrimethylammonium chloride','[diethyl-trimethylammonium] chloride monohydrate'
  ]});
  assert.equal(attachments.length,12);
  for(const [i,formula]of [[0,'C8H16ClN'],[2,'C6H16BrNO2']]){
    for(const v of attachments.slice(i,i+2))assert(v.ok&&v.mol&&v.smiles&&v.formula===formula);
    assert.equal(attachments[i].smiles,attachments[i+1].smiles);
  }
  for(const r of attachments.slice(4))assert(!r.ok&&!r.smiles&&!r.mol&&!r.sdf&&!r.formula);
  const parentIons=await submit('structures_from_names',{names:[
    '二甲基氧正离子','二甲基甲氧烷正离子','dimethyloxonium','dimethyloxidanium',
    '溴化四乙基甲磷烷正离子','tetraethylphosphonium bromide','tetraethylphosphanium bromide',
    '三乙基三甲基砷正离子','二苯基二甲基碘正离子','三乙基二甲基硫正离子',
    'diethyltrimethylphosphonium bromide','triethyltrimethylamine'
  ]});
  assert.equal(parentIons.length,12);
  for(const r of parentIons.slice(0,7))assert(r.ok&&r.mol&&r.smiles);
  for(const i of [1,2,3])assert.equal(parentIons[0].smiles,parentIons[i].smiles);
  for(const i of [5,6])assert.equal(parentIons[4].smiles,parentIons[i].smiles);
  for(const r of parentIons.slice(7))assert(!r.ok&&!r.smiles&&!r.mol&&!r.sdf&&!r.formula);
  const groups=await submit('structures_from_names',{names:[
    '硝酰氯','nitryl chloride','氯化硝基正离子','nitrylium chloride',
    '氮正离子','铵离子','硝酰基正离子','nitronium ion',
    '{[1-(叔丁氧羰基)哌啶-4-亚基](氟)甲基}(4-甲氧基苯基)碘正离子',
    '{[1-(tert-butoxycarbonyl)piperidin-4-ylidene](fluoro)methyl}(4-methoxyphenyl)iodanium',
    'methyl(cyclobutyl)iodonium bromide','[(cyclobutyl)methyl]iodonium bromide',
    '(cyclobutyl)methyliodonium bromide','(phenylethynyl)tetramethylammonium chloride','titanium ion'
  ]});
  assert.equal(groups.length,15);
  for(const r of groups.slice(0,12))assert(r.ok&&r.smiles&&r.mol&&r.formula);
  for(const i of [0,2,4,6,8])assert.equal(groups[i].smiles,groups[i+1].smiles);
  assert.equal(groups[0].formula,'ClNO2');
  assert.equal(groups[2].formula,'ClNO2');
  assert(!groups[0].smiles.includes('.')&&groups[2].smiles.includes('.'));
  assert.notEqual(groups[10].smiles,groups[11].smiles);
  for(const r of groups.slice(12))assert(!r.ok&&!r.smiles&&!r.mol&&!r.sdf&&!r.formula);
  const isotopePair=await submit('structures_from_names',{names:[
    '[¹³C]甲烷','(¹³C)甲烷','[O,2,2,2-2H4]ethanol','[²H₁]甲烷',
    '[2H]methane','[13C]ethanol','[2-²H]乙醇','[O,2-²H]乙醇','[def13C]chloroform'
  ]});
  assert.deepEqual(isotopePair.slice(0,4).map(r=>r.formula),['[¹³C]H4','¹³CH4','C2H2[²H4]O','CH3[²H]']);
  for(const i of [0,2,3]){
    const row=isotopePair[i];
    assert.match(row.sdf,/<OPENDRAW_ISOTOPE_LABEL>\nspecific/);
    assert(row.warnings.some(s=>s.includes('丰度')));
    assert(!row.mol&&!row.smiles&&!row.inchi);
  }
  assert(isotopePair[1].mol&&isotopePair[1].smiles&&!isotopePair[1].sdf);
  for(const row of isotopePair.slice(4))assert(!row.ok&&!row.sdf&&!row.formula&&!row.mol);
  const backLabels=await submit('name_batch',{records:isotopePair.slice(0,4).map(row=>
    row.sdf?{format:'sdf',structure:row.sdf}:{format:'mol',structure:row.mol})});
  assert.deepEqual(backLabels.map(r=>r.names?.zh),['[¹³C]甲烷','(¹³C)甲烷','[2,2,2-²H₃]乙[²H]醇','[²H₁]甲烷']);
  const checkedLabels=await submit('analyze_batch',{tasks:['properties'],records:[
    {format:'sdf',structure:isotopePair[0].sdf},
    {format:'sdf',structure:isotopePair[0].sdf.replace('\nspecific\n','\nvariable\n')},
    {format:'sdf',structure:inverse[0].mol.trimEnd()+'\n>  <OPENDRAW_ISOTOPE_LABEL>\nspecific\n\n$$$$\n'}
  ]});
  assert.equal(checkedLabels[0].results.properties.formula,'[¹³C]H4');
  assert(!checkedLabels[1].ok&&!checkedLabels[2].ok);
  const group14=await submit('structures_from_names',{names:[
    'methyl(trimethylsilyl)iodonium chloride','氯化甲基(三甲基硅基)碘正离子',
    '氯化叔丁基(甲基)碘正离子','丙基自由基','羟基自由基','环丁基自由基',
    'tetramethylammonium triiodide','tetrabutylammonium tribromide',
    'tetramethylammonium dichloride','ethane-1,2-diaminium chloride','(adamantyl)trimethylammonium chloride'
  ]});
  assert.equal(group14[0].smiles,group14[1].smiles);
  assert.equal(group14[0].formula,'C4H12ClISi');
  assert.equal(group14[2].formula,'C5H12ClI');
  for(const r of group14.slice(3,6))assert.match(r.mol,/M  RAD| RAD=/);
  assert.equal(group14[6].formula,'C4H12I3N');
  for(const r of group14.slice(7))assert(!r.ok&&!r.smiles&&!r.mol&&!r.formula);
  const badAza=await submit('structures_from_names',{names:[
    '1-甲基吡啶','1-甲基吡啶N-氧化物','N-ethylpyridine','1-methylquinoline N-oxide','3-methyloxazole',
    '2-(pyridin-1-yl)ethanol','1-乙基噻吩','3-甲基哒嗪N-氧化物','(1-methylphenyl) acetate','ethanesulfonothioic acid'
  ]});
  for(const r of badAza)assert(!r.ok&&!r.smiles&&!r.mol&&!r.sdf&&!r.formula);
  const citrateSalts=await submit('structures_from_names',{names:[
    '二水合柠檬酸锌','tricalcium dicitrate tetrahydrate','iron(III) tris(succinate)','iron(III) lactate',
    'iron(III) monolactate','iron(III) dilactate','magnesium(II) monosalicylate',
    'triiron(III) dicitrate','triammonium dihydrogen citrate','三水合二乳酸铁(III)'
  ]});
  assert.deepEqual(citrateSalts.slice(0,4).map(r=>r.formula),
    ['C12H14O16Zn3','C12H18Ca3O18','C12H12Fe2O12','C9H15FeO9']);
  assert(citrateSalts[0].sdf.includes('>  <OPENDRAW_SOLVATE>\nwater 2\n'));
  assert(citrateSalts[1].sdf.includes('>  <OPENDRAW_SOLVATE>\nwater 4\n'));
  for(const r of citrateSalts.slice(4))assert(!r.ok&&!r.smiles&&!r.mol&&!r.sdf&&!r.formula);
  const saltsAndHydrides=await submit('structures_from_names',{names:[
    '硼砂','sodium tetraborate pentahydrate','iron(III) nitrate trihydrate','magnesium dinitrate dihydrate',
    'sodium tetraborate','sodium disilicate','iron(III) mononitrate trihydrate','iron(II) tetranitrate dihydrate',
    'magnesium(II) mononitrate dihydrate'
  ]});
  assert.deepEqual(saltsAndHydrides.slice(0,4).map(r=>r.formula),['B4H20Na2O17','B4H10Na2O12','FeH6N3O12','H4MgN2O8']);
  for(const [i,n] of [8,3,3,2].entries()){
    const r=saltsAndHydrides[i];
    assert(r.ok&&!r.mol&&!r.smiles&&r.sdf.includes('>  <OPENDRAW_SOLVATE>\nwater '+n+'\n'));
  }
  for(const r of saltsAndHydrides.slice(4))assert(!r.ok&&!r.smiles&&!r.mol&&!r.sdf&&!r.formula);
  const hydrogenSites=await submit('structures_from_names',{names:[
    '1,2,3,4-四氢化萘','3-羧基-1-甲基吡啶氯化盐','3-(过氧羧基)-1-甲基吡啶氯化盐',
    '3-methylfurazan 2-oxide','3-methylfurazan 5-oxide','氯化钙二水合物','五水合硫酸铜','硫酸钠·10H₂O',
    '2,4,6,8-四氢化萘','pyrazine-2-carboxylic acid N-oxide','3-methylfurazan N-oxide',
    'pyridine chloride dihydrate','tetramethylammonium dichloride dihydrate','pentamethylpyrrole chloride dihydrate'
  ]});
  assert.deepEqual(hydrogenSites.slice(0,8).map(r=>r.formula),[
    'C10H12','C7H8ClNO2','C7H8ClNO3','C3H4N2O2','C3H4N2O2','CaCl2H4O2','CuH10O9S','H20Na2O14S']);
  assert.notEqual(hydrogenSites[3].smiles,hydrogenSites[4].smiles);
  for(const [i,n] of [2,5,10].entries()){
    const r=hydrogenSites[5+i];
    assert(r.ok&&!r.mol&&!r.smiles&&r.sdf.includes('>  <OPENDRAW_SOLVATE>\nwater '+n+'\n'));
  }
  for(const r of hydrogenSites.slice(8))assert(!r.ok&&!r.smiles&&!r.mol&&!r.sdf&&!r.formula);
  const heteroSites=await submit('structures_from_names',{names:[
    '2-甲基吡啶N-氧化物','1-甲基-1,2-二氢吡啶N-氧化物','1-甲基哌啶N-氧化物','3-甲基哒嗪1-氧化物','3-甲基哒嗪2-氧化物',
    '萘-2-二氨亚基替磺酸','乙羟氨亚基替磺酸','乙硫代磺-S-酸','乙硫代磺-O-酸','乙酸2-氟苯酯','乙酸2-氟苄酯'
  ]});
  assert.deepEqual(heteroSites.map(r=>r.formula),[
    'C6H7NO','C6H9NO','C6H13NO','C5H6N2O','C5H6N2O','C10H10N2OS','C2H7NO3S','C2H6O2S2','C2H6O2S2','C8H7FO2','C9H9FO2'
  ]);
  for(const [a,b] of [[3,4],[7,8]]){
    assert(heteroSites[a].smiles&&heteroSites[b].smiles);
    assert.notEqual(heteroSites[a].smiles,heteroSites[b].smiles);
  }
  const branches=await submit('structures_from_names',{names:[
    '甲酸[三(甲硅基)甲基]酯','trisilylmethyl formate','甲酸[(三甲基硅基)甲基]酯',
    '己二(硫代)-S-酸','己二(硫代)-O-酸','己二(二硫代)酸','hexanebis(dithioic) acid',
    '4-[(甲硫基)羰基]苯甲酸','4-[甲氧基(硫代羰基)]苯甲酸','4-[(甲硫基)(硫代羰基)]苯甲酸',
    '哌啶-1-二硫代甲酸','4-(氢硒基羰基)苯甲酸','4-[羟基(硒代羰基)]苯甲酸'
  ]});
  const ambiguousBranches=await submit('structures_from_names',{names:[
    '三甲硅基甲醇','甲酸(三甲硅基甲基)酯','己二(硫代)酸','hexanedithioic S-acid',
    '苯硒代甲酸','hexaneselenothioic acid','3-(硫代羧基)丙酸'
  ]});
  assert.deepEqual(branches.map(r=>r.formula),[
    'C2H10O2Si3','C2H10O2Si3','C5H12O2Si','C6H10O2S2','C6H10O2S2','C6H10S4','C6H10S4',
    'C9H8O3S','C9H8O3S','C9H8O2S2','C6H11NS2','C8H6O3Se','C8H6O3Se'
  ]);
  assert.equal(branches[0].smiles,branches[1].smiles);
  assert.equal(branches[5].smiles,branches[6].smiles);
  for(const i of [3,7,11])assert.notEqual(branches[i].smiles,branches[i+1].smiles);
  assert.equal(ambiguousBranches.length,7);
  for(const r of ambiguousBranches)assert(!r.ok&&!r.mol&&!r.smiles&&!r.formula);
  const branchesBack=await submit('name_batch',{records:branches.map(r=>({format:'mol',structure:r.mol}))});
  assert.deepEqual(branchesBack.map(r=>r.names?.zh),[
      "甲酸[三(甲硅基)甲基]酯",
      "甲酸[三(甲硅基)甲基]酯",
      "甲酸[(三甲基硅基)甲基]酯",
      "己二(硫代)-S-酸",
      "己二(硫代)-O-酸",
      "己二(二硫代)酸",
      "己二(二硫代)酸",
      "4-[(甲硫基)羰基]苯甲酸",
      "4-[甲氧基(硫代羰基)]苯甲酸",
      "4-[(甲硫基)(硫代羰基)]苯甲酸",
      "哌啶-1-二硫代甲酸",
      "4-(氢硒基羰基)苯甲酸",
      "4-[羟基(硒代羰基)]苯甲酸"
  ]);
  const combined=await submit('structures_from_names',{names:[
    '2,2-二溴-3,3-二甲基-1H-吲哚','2,2-二溴-3,3-二甲基-2,3-二氢-1H-吲哚',
    '2,2-dibromo-3,3-dimethyl-1H-indole','2,2-dibromo-3,3-dimethyl-2,3-dihydro-1H-indole',
    '2,2-二氯-3,3-二溴芘','1,2-二氯-3,4-二溴芘',
    '2,2-dibromo-3,3-dimethylbenzothiophene','2,2-二溴-3,3-二甲基-2,3-二氢苯并噻吩'
  ]});
  assert.equal(positions.length,10);
  assert.equal(combined.length,8);
  assert.equal(combined[1].smiles,'CC1(C)c2ccccc2NC1(Br)Br');
  assert.equal(combined[3].smiles,combined[1].smiles);
  assert.equal(combined[7].smiles,'CC1(C)c2ccccc2SC1(Br)Br');
  for(const batch of [positions,combined])batch.forEach((r,i)=>assert(i%2?r.ok&&r.mol&&r.smiles:!r.ok&&!r.mol&&!r.smiles));
  assert.equal(positions[1].smiles,'O=C1c2cc(Br)ccc2-c2ccc(Br)cc21');
  const [p,absent]=await submit('analyze_batch',{records:[{format:'mol',structure:inverse[0].mol},
    {format:'smiles',structure:'C1'}],solvent:'CDCl3',
    tasks:['names','properties','hrms','isotopes','descriptors','aqueous','nmr','svg']});
  assert.ok(p.ok&&!p.partial&&!absent.ok);
  assert.equal(p.results.names.names.zh,'乙醇');
  assert.equal(p.results.properties.formula,'C2H6O');
  assert.equal(p.results.hrms[0].mz,p.results.isotopes.peaks[0].mz);
  assert.equal(p.results.nmr['13C'].length,2);assert.equal(p.results.nmr['1H'].length,3);
  assert.equal(p.results.descriptors.NumHBD,1);
  assert.ok(p.results.aqueous.logS.value>0);assert.match(p.results.svg,/<svg /);
  const [photo]=await submit('spectra_batch',{records:[{emission:[500,0,510,1,520,0],absorption:[410,0,420,1,430,0]}]});
  assert.equal(photo.emission.width,10);assert.equal(photo.stokes.nm,90);assert.ok(photo.cie1931.y>0.7);
  const [step]=await submit('reactions_batch',{records:[{format:'rsmi',reaction:'[CH3:2][OH:3]>O>[CH2:2]=[O:3]'}]});
  assert.equal(step.steps[0].mapping.matched,2);assert.equal(step.steps[0].balanced,false);
  const invalid = (await s.ask(tool(11, ids[2], ''))).result;
  assert.equal(invalid.isError, true);

  // Queue pressure must leave simple operations responsive. All requests
  // arrive in one frame sequence before a fresh worker has returned.
  const many = Array.from({length:9}, (_, i) => tool('bulk' + i, ids[2], 'CCO'));
  const cancellations = many.slice(0, 8).map(({id}) => ({
    jsonrpc:'2.0', method:'notifications/cancelled', params:{requestId:id},
  }));
  s.child.stdin.write([...many, ...cancellations, request('control', 'ping', {_meta:meta})].map(wire).join(''));
  const busy = await s.read(); assert.equal(busy.id, 'bulk8'); assert.equal(busy.result.isError, true);
  assert.equal((await s.read()).id, 'control');

  // Notification cancellation must stop the active worker and suppress its reply.
  const cancel = { jsonrpc:'2.0', method:'notifications/cancelled', params:{ requestId:'abandon' } };
  s.child.stdin.write(wire(tool('abandon', ids[2], 'CCO')) + wire(cancel) + wire(tool('later', ids[2], 'CCO')));
  assert.equal((await s.read()).id, 'later');
  await s.end();
} finally { if (s.child.exitCode === null) s.child.kill(); }

// A deterministic slow tool makes timeouts testable without relying on a
// particular RDKit version or providing an artificial option in the product.
const dir = await mkdtemp(path.join(tmpdir(), 'opendraw-mcp-timer-'));
const files = ['server.mjs', 'worker.mjs', 'tools.mjs', 'frames.mjs', 'chemistry.mjs'];
try {
  for (const f of files.slice(0, -1)) await copyFile(path.join(path.dirname(server), f), path.join(dir, f));
  await writeFile(path.join(dir, files.at(-1)),
    "export async function runTool() { await new Promise(done => setTimeout(done, 60000)); }\n");
  const slow = launch(path.join(dir, files[0]));
  try {
    const reply = await slow.ask(tool('slow', ids[2], 'CCO'));
    assert.equal(reply.result.isError, true); assert.match(reply.result.content[0].text, /超时/);
    slow.child.stdin.write(wire(tool('closing', ids[2], 'CCO')));
    const t = Date.now();
    await slow.end();
    assert(Date.now() - t < 5000, 'EOF should stop work promptly');
  } finally { if (slow.child.exitCode === null) slow.child.kill(); }
} finally {
  for (const f of files) await unlink(path.join(dir, f)).catch(err => { if (err.code !== 'ENOENT') throw err; });
  await rmdir(dir);
}
console.log('MCP stdio OK: discovery and metadata, two legacy handshakes, nine real chemistry tools, limits, cancellation, timeout and clean exit.');
