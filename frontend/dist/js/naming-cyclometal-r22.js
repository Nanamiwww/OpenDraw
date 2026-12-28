// C^N-chelating aryl ligands. IUPAC Red Book IR-9.2 and examples
// Acta Cryst. E (2016) wm5336 and E (2008) hy2145. Donor labels are
// independent of SMILES numbering. Position 1 is the metal-bound C⁻,
// position 2 carries the N-heterocycle. Do not infer a C–H activation.
export const cyclometalated=[];
const ring=[
  ['c2cccc[n:1]2','pyridin-2-yl','吡啶-2-基'],
  ['c2ccc3ccccc3[n:1]2','quinolin-2-yl','喹啉-2-基'],
  ['c2[n:1]ccc3ccccc23','isoquinolin-1-yl','异喹啉-1-基'],
  ['c2[n:1]c3ccccc3s2','1,3-benzothiazol-2-yl','1,3-苯并噻唑-2-基'],
  ['c2[n:1]c3ccccc3o2','1,3-benzoxazol-2-yl','1,3-苯并噁唑-2-基'],
  ['c2[n:1]c3ccccc3[nH]2','1H-benzimidazol-2-yl','1H-苯并咪唑-2-基'],
  ['c2[n:1]ccs2','1,3-thiazol-2-yl','1,3-噻唑-2-基'],
  ['c2[n:1]cco2','1,3-oxazol-2-yl','1,3-噁唑-2-基'],
  ['c2[n:1]cccn2','pyrimidin-2-yl','嘧啶-2-基'],
  ['c2[n:1]ccnc2','pyrazin-2-yl','吡嗪-2-基'],
  ['c2cc(C)c(-c3ccccc3)c[n:1]2','4-methyl-5-phenylpyridin-2-yl','4-甲基-5-苯基吡啶-2-基'],
];
const groups=[
  ['F','fluoro','氟'],['Cl','chloro','氯'],['Br','bromo','溴'],['C','methyl','甲基'],
  ['OC','methoxy','甲氧基'],['C(C)(C)C','tert-butyl','叔丁基'],['C#N','cyano','氰基'],
  ['C(F)(F)F','trifluoromethyl','三氟甲基'],['-c4ccccc4','phenyl','苯基']
];
for(const [x,en,zh] of groups) for(const i of [3,4,5,6]){
  const path=[3,4,5,6].map(j=>'c'+(i===j?'('+x+')':'')).join('');
  ring.push(['c2'+path+'[n:1]2',i+'-'+en+'pyridin-2-yl',i+'-'+zh+'吡啶-2-基']);
}
const patterns=[['cccc','','','',[]]];
for(const [x,e,z] of groups)for(const loc of [[3],[4],[5],[6],...(['F','Cl','C','OC'].includes(x)?[[3,5],[4,6],[3,4],[4,5],[3,6],[5,6]]:[])]){
  const core=[6,5,4,3].map(i=>'c'+(loc.includes(i)?'('+x+')':'')).join('');
  const pre=loc.join(',')+'-';
  const two=loc.length===2;
  const multi=e==='trifluoromethyl';
  patterns.push([core,pre+(two?'di':'')+(multi?'('+e+')':e),pre+(two?'二':'')+(multi?'('+z+')':z),e.replace(/^tert-/,''),loc]);
}
for (const [tail,en,zh] of ring) for(const [head,enPre,zhPre,key,sites] of patterns) {
  // With a substituent on the N heterocycle, compare the whole substituted
  // ligand prefix. Avoid two different spellings for the same achiral graph.
  if(enPre && !['fluoro','chloro','methyl'].includes(key) && !['pyridin-2-yl','quinolin-2-yl','isoquinolin-1-yl'].includes(en))continue;
  const k=en.replace(/^[\d,-]+/,'').replace(/^tert-/,'');
  const first=key<k;
  // Compare both numberings with the donor as 1. Resolve an equal set
  // by the prefix cited first, e.g. 2-fluoro-6-(pyridin-2-yl)phenyl.
  const locs=[2,...sites], reverse=locs.map(i=>8-i).reverse();
  const flip=reverse.join('')<locs.join('') || (reverse.join('')===locs.join('') && first);
  const newLoc=sites.map(i=>8-i).reverse().join(',');
  const fmt=(name,pre)=>{
    const fragment=(flip?6:2)+'-('+name+')';
    if(flip)pre=pre.replace(/^[0-9,]+/,newLoc);
    if(!pre)return fragment;
    return first?pre+'-'+fragment:fragment+'-'+pre;
  };
  cyclometalated.push(['[c-:1]1'+head+'c1-'+tail,
    fmt(en,enPre)+'phenyl-κ²C¹,N',fmt(zh,zhPre)+'苯基-κ²C¹,N','2C',true,true]);
}
