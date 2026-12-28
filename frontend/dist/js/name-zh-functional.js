// Inverse grammar for functional classes which do not follow the ordinary
// "prefix + parent + suffix" order. All productions here propose a structure;
// the main Chinese reader must re-name it and check the complete original
// before it can be returned. No locants are inferred from reference samples.
export function functionalClass(s,{branches,parent,esterGroup,alkyl,c,chain,translate}){
  const pre=(tail,en)=>s.endsWith(tail)?branches(s.slice(0,-tail.length))+en:null;
  const halide=/^([氟氯溴碘])化(.+)汞$/.exec(s);
  if(halide)return branches(halide[2])+'mercury '+({氟:'fluoride',氯:'chloride',溴:'bromide',碘:'iodide'})[halide[1]];
  const phosphonate=/^P,P'-\(([\p{Script=Han}]{1,5})-([1-9]\d?),([1-9]\d?)-叉基\)二膦酸四(.+)酯$/u.exec(s);
  if(phosphonate){
    const [,root,i,j,r]=phosphonate,n=c.indexOf(root);
    if(+i>=+j||+j>n)return null;
    const wrapped=/^\(([\p{Script=Han}]+)\)$/u.exec(r);
    const tail=wrapped?esterGroup(wrapped[1]):esterGroup(r);
    // "tetradecyl" can denote one C14 group. Group a repeated C10
    // radical explicitly, likewise all longer or substituted groups.
    const groups=tail.startsWith('(')?'tetrakis'+tail:
      wrapped||tail.includes('decyl')?'tetrakis('+tail+')':'tetra'+tail;
    return groups+" P,P'-("+chain[n]+'ane-'+i+','+j+'-diyl)bis(phosphonate)';
  }
  const repeated=/^((?:N[1-9]\d?'*,){1,5}N[1-9]\d?'*)-([二三四])(.+?)(乙二脒|\[1,1'-联苯\]-4,4'-二胺)$/.exec(s);
  if(repeated){
    const [,loc,m,r,core]=repeated;
    if(loc.split(',').length!=='一二三四'.indexOf(m)+1)return null;
    const target=core==='乙二脒'?'ethanediimidamide':"[1,1'-biphenyl]-4,4'-diamine";
    return loc+'-'+branches(m+r)+target;
  }
  const same=/^N,N',S-三(.+)异硫脲$/.exec(s);
  if(same)return 'S-'+esterGroup(same[1])+" N,N'-"+branches('二'+same[1])+'carbamimidothioate';
  const sFirst=/^S-(.+)-(N,N'-二.+)异硫脲$/.exec(s),nFirst=/^(N,N'-二.+)-S-(.+)异硫脲$/.exec(s);
  if(sFirst||nFirst){
    const [alk,n]=sFirst?[sFirst[1],sFirst[2]]:[nFirst[2],nFirst[1]];
    return 'S-'+esterGroup(alk)+' '+branches(n)+'carbamimidothioate';
  }
  const imidate=/^(O-(.+)异脲|苯亚氨甲酸(.+)酯)$/.exec(s);
  if(imidate)return esterGroup(imidate[2]||imidate[3])+(imidate[2]?' carbamimidate':' benzenecarboximidate');
  const peroxy=/^过氧苯甲酸(.+)酯$/.exec(s);
  if(peroxy)return esterGroup(peroxy[1])+' benzenecarboperoxoate';
  const imine=/^(.+)-5-\(([^()]+)氨亚基\)-1,2,4-二硫氮杂环戊-3-酮$/.exec(s);
  if(imine)return branches(imine[1])+'-5-('+esterGroup(imine[2])+'imino)-1,2,4-dithiazolidin-3-one';
  const acetal=/^(.*)甲二醇二(.+酸)酯$/.exec(s);
  const diol=/^(.+)-(\d+'?,\d+'?)-二(?:醇|酚)二(.+酸)酯$/.exec(s);
  if(acetal||diol){
    const acid=parent((acetal||diol).at(-1));
    if(!acid||!/^[a-z]+ic acid$/.test(acid))return null;
    const ester=' di'+acid.replace(/ic acid$/,'ate');
    if(acetal)return branches(acetal[1])+'methylene'+ester;
    const linked=/^(.+)\[(\d+,\d+')-联\((1,3-二氧杂环己烷)\)\]$/.exec(diol[1]);
    const spiro=/^(.*)螺\[2-苯并呋喃-1,9'-呫吨\]$/.exec(diol[1]);
    const root=linked?branches(linked[1])+'['+linked[2]+'-bi(1,3-dioxane)]':
      spiro?branches(spiro[1])+"spiro[[2]benzofuran-1,9'-xanthene]":null;
    return root?root+'-'+diol[2]+'-diyl'+ester:null;
  }
  // In a malonate the two carboxyl groups are symmetry related. Require
  // exactly one split into two different, simple esterifying groups.
  const mixed=/^(.+)丙二酸([\p{Script=Han}]{2,32})酯$/u.exec(s);
  if(mixed&&!alkyl.has(mixed[2])){
    const tail=mixed[2],pairs=[];
    for(let i=1;i<tail.length;i++){
      const a=alkyl.get(tail.slice(0,i)),b=alkyl.get(tail.slice(i));
      if(a&&b&&a!==b)pairs.push(a+' '+b);
    }
    if(pairs.length===1)return pairs[0]+' '+branches(mixed[1])+'propanedioate';
  }
  const salt=/^(.*?苯(?:-1-)?磺酸)-?(.+(?:铵|正离子))$/.exec(s);
  if(salt&&!salt[2].includes('磺酸')){
    const cation=translate(salt[2])?.translation,acid=parent(salt[1]);
    if(cation&&/sulfonic acid$/.test(acid))return cation+' '+acid.replace(/ic acid$/,'ate');
  }
  const iminium=/^硫酸氢-(.+)环己-2,5-二烯-1-亚铵$/.exec(s);
  if(iminium)return branches(iminium[1])+'cyclohexa-2,5-dien-1-iminium hydrogen sulfate';
  const fusion=/^(.*)二苊并\[([\d,':a-z-]+)\](噻吩|呋喃|吡咯)$/.exec(s);
  if(fusion)return branches(fusion[1])+'diacenaphthyleno['+fusion[2]+']'+parent(fusion[3]);
  const linked=/^(\d+,\d+')-联(氧杂环丙烷|硫杂环丙烷|氮杂环丙烷)$/.exec(s);
  if(linked)return linked[1]+'-bi'+parent(linked[2]);
  for(const [zh,en] of [
    ['氨基替硫代磷酰二氯','phosphoramidothioic dichloride'],
    ['硫代磷酰三胺','phosphorothioic triamide'],['磷酰三胺','phosphoric triamide'],['膦酰二胺','phosphonic diamide'],
    ['硅二胺','silanediamine'],['肼-1-硫代甲酰肼','hydrazine-1-carbothiohydrazide'],
    ['四硫代氨基甲过酸酐','thiuram disulfide'],['三硫代氨基甲酸酐','thiuram monosulfide'],
    ['甲脒基氰胺','carbamimidoylcyanamide'],['氰胺','cyanamide'],['丙氮-1-烯','triaz-1-ene'],
    ['[1,2,3]噁二唑并[5,4-d]嘧啶二醇','[1,2,3]oxadiazolo[5,4-d]pyrimidinediol'],
  ]){
    const v=pre(zh,en);
    if(v)return v.replace(/(^|-)ditert-/g,'$1di-tert-');
  }
  return null;
}
