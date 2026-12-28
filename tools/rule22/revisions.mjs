// Versioned expectations for unchanged historical inputs. Keep each
// reference dataset as it was when its rule was introduced.
const corrections = new Map([
  // CCS 2017 pp.185–186 and 255–256. The sodium salt derives from a
  // phenol. Name the halide of the organomagnesium group halogen-first.
  ['A-mono-hydroxy-Na',{zh:'6′-羟基-3-氧亚基-3H-螺[2-苯并呋喃-1,9′-呫吨]-3′-酚钠'}],
  ['19-organomagnesium',{zh:'氯化苯基镁'}],
  // CCS 2017 pp. 420–422 and 434–435. Use the conventional L-residue
  // abbreviation only for the peptide, and spell out the phosphate linkage.
  ['20-cyclic-peptide',{zh:'环-(甘氨酰-丙氨酰-亮氨酰-)'}],
  ['lipids-20',{zh:'1,2-二(辛酰基)-sn-甘油-3-磷酰胆碱'}],
  // Give the ketone suffix the lower locants before comparing alkyl
  // prefixes. See CCS 2017 pp. 159–162 and IUPAC Blue Book P-58.2.2.
  ['NDI-1100',{
    en:'4-bromo-2-ethyl-7-methyl-6,8-disulfanylidene-7,8-dihydrobenzo[lmn][3,8]phenanthroline-1,3(2H,6H)-dione',
    zh:'4-溴-2-乙基-7-甲基-6,8-二硫亚基-7,8-二氢苯并[lmn][3,8]菲咯啉-1,3(2H,6H)-二酮'
  }],
  ['PDI-1100',{
    en:'9-ethyl-2-methyl-8,10-disulfanylidene-9,10-dihydroanthra[2,1,9-def:6,5,10-d′e′f′]diisoquinoline-1,3(2H,8H)-dione',
    zh:'9-乙基-2-甲基-8,10-二硫亚基-9,10-二氢蒽并[2,1,9-def:6,5,10-d′e′f′]二异喹啉-1,3(2H,8H)-二酮'
  }]
]);
export const currentExample = row => corrections.has(row.id) ? {...row, ...corrections.get(row.id)} : row;

// CCS 2017 pp. 106–109 (spiro), 185–186 (OH on a benzenoid ring) and
// 197 (additive oxide names). Parsed structures from OPSIN 2.10.0.
export const ringRevisions = new Map([
  // CCS 2017 pp. 51–54, 142–143. Seven/eight-membered hydrides,
  // with the hydro prefix before indicated H. Independent OPSIN 2.10.
  ['P1C=CC=CC=CC1',{zh:'1,2-二氢磷杂环辛熳',en:'1,2-dihydrophosphocine',parsed:'P1CC=CC=CC=C1'}],
  ['B1C=CC=CC=CC1',{zh:'1,2-二氢硼杂环辛熳',en:'1,2-dihydroborocine',parsed:'B1CC=CC=CC=C1'}],
  ['P1C=CPCC=C1',{zh:'4,5-二氢-1H-1,4-二磷杂环庚熳',en:'4,5-dihydro-1H-1,4-diphosphepine',parsed:'P1C=CPCC=C1'}],
  // CCS 2017 pp.197,284–287. Only the heteroatom is specified.
  // Independent OPSIN 2.10 readings and CIP checks for 1R vs 1S.
  ['O=[S@]1CC(C)CC1',{
    zh:'(1R)-3-甲基硫杂环戊烷 1-氧化物',en:'(1R)-3-methylthiolane 1-oxide',parsed:'CC1C[S@@](CC1)=O'
  }],
  ['C[P@]1(=O)CC(C)CC1',{
    zh:'(1R)-1,3-二甲基磷杂环戊烷 1-氧化物',en:'(1R)-1,3-dimethylphospholane 1-oxide',parsed:'C[P@@]1(CC(CC1)C)=O'
  }],
  // The spiro site fixes 1 before the alkene is numbered (CCS 2017
  // pp.106–109). Independent English parse, OPSIN CLI 2.10.
  ['C1=CCC2(C1)C=CC1=CC=CC=C12',{
    zh:'螺[环戊-3-烯-1,1′-茚]',en:'spiro[cyclopent-3-ene-1,1′-indene]',parsed:'C12(C=CC3=CC=CC=C13)CC=CC2'
  }],
  ['[nH]1c(-c2cc3ccccc3[nH]2)cc2cc(O)ccc21',{
    zh:'1H,1′H-[2,2′-联吲哚]-5-酚', en:'1H,1′H-[2,2′-biindol]-5-ol',
    parsed:'N1C(=CC2=CC(=CC=C12)O)C=1NC2=CC=CC=C2C1'
  }],
  ['[nH]1cc(-c2c[nH]c3ccccc23)c2cc(O)ccc21',{
    zh:'1H,1′H-[3,3′-联吲哚]-5-酚', en:'1H,1′H-[3,3′-biindol]-5-ol',
    parsed:'N1C=C(C2=CC(=CC=C12)O)C1=CNC2=CC=CC=C12'
  }],
  ['O=S1CCCCCCC1',{zh:'硫杂环辛烷 1-氧化物',en:'thiocane 1-oxide',parsed:'S1(CCCCCCC1)=O'}],
  ['O=S1(=O)CCS(=O)(=O)CC1',{
    zh:'1,4-二硫杂环己烷 1,1,4,4-四氧化物',en:'1,4-dithiane 1,1,4,4-tetraoxide',parsed:'S1(CCS(CC1)(=O)=O)(=O)=O'
  }],
  ['O=P1(C)CCCCCCC1',{zh:'1-甲基磷杂环辛烷 1-氧化物',en:'1-methylphosphocane 1-oxide',parsed:'CP1(CCCCCCC1)=O'}],
  ['C1=CC2=CC=CC=C2C12C=CC1=CC=CC=C12',{
    zh:'1,1′-螺二[茚]',en:'1,1′-spirobi[indene]',parsed:'C12(C=CC3=CC=CC=C13)C=CC1=CC=CC=C12'
  }],
  ['C1CCCCCCC12C=CC1=CC=CC=C12',{
    zh:'螺[环辛烷-1,1′-茚]',en:'spiro[cyclooctane-1,1′-indene]',parsed:'C12(C=CC3=CC=CC=C13)CCCCCCC2'
  }]
]);

// CCS 2017 pp.106–109, 461–462. Expected forms for the seven families
// whose previously stored whole-parent names have given way to component
// numbering. Do not regenerate these references with the naming engine.
const revisedJunctions=[
 ['spiro[2-benzofuran-3,9′-fluoren]-1-one','螺[2-苯并呋喃-3,9′-芴]-1-酮','3H-spiro[[2]benzofuran-1,9′-fluoren]-3-one','3H-螺[2-苯并呋喃-1,9′-芴]-3-酮','4-','7-'],
 ...[['fluoren','芴','芴'],['xanthen','呫吨','呫吨'],['thioxanthen','硫杂蒽','噻吨']].map(([en,was,now])=>[
   'spiro[anthracene-9,9′-'+en+']-10(9H)-one','螺[蒽-9,9′-'+was+']-10(9H)-酮',
   '10H-spiro[anthracene-9,9′-'+en+']-10-one','10H-螺[蒽-9,9′-'+now+']-10-酮','1-','1-']),
 ['1′,3′-dihydrospiro[chromene-2,2′-indole]','1′,3′-二氢螺[色烯-2,2′-吲哚]','1′,3′-dihydrospiro[[1]benzopyran-2,2′-indole]','1′,3′-二氢螺[1-苯并吡喃-2,2′-吲哚]','3-','3-'],
 ['1′,3′-dihydrospiro[thiochromene-2,2′-indole]','1′,3′-二氢螺[硫代色烯-2,2′-吲哚]','1′,3′-dihydrospiro[[1]benzothiopyran-2,2′-indole]','1′,3′-二氢螺[1-苯并噻喃-2,2′-吲哚]','3-','3-'],
 ['1′,3′-dihydrospiro[chromene-2,2′-benzo[e]indole]','1′,3′-二氢螺[色烯-2,2′-苯并[e]吲哚]','1,3-dihydrospiro[benzo[e]indole-2,2′-[1]benzopyran]','1,3-二氢螺[苯并[e]吲哚-2,2′-[1]苯并吡喃]','3-','3′-'],
];
export function reviseJunction(en,zh){
 for(const [before,oldZh,after,newZh,from,to] of revisedJunctions){
   if(!en.endsWith(before)||!zh.endsWith(oldZh))continue;
   const replace=(name,was,now)=>{
     if(name===was)return now;
     if(!name.startsWith(from))throw Error(name);
     return to+name.slice(from.length,-was.length).replace(/-$/,'')+'-'+now;
   };
   // When there is no ketone on the spiro parent the amine takes
   // suffix priority, retaining both N-phenyl groups.
   if(en.startsWith('3-(diphenylamino)-')&&!after.endsWith('-one'))
     return ['N,N-diphenyl-'+after.replace(/e\]$/,']')+'-'+to+'amine','N,N-二苯基-'+newZh+'-'+to+'胺'];
   const z=replace(zh,oldZh,newZh).replace('二氧杂硼杂环戊烷-2-基','二氧硼杂环戊烷-2-基')
      .replace('(二苯基氨基)','(二苯氨基)');
   return [replace(en,before,after),z];
 }
 // CCS 2017 pp. 51–54 and 424–425. Share the final 杂 in the Hantzsch–Widman ring.
 return [en,zh.replace(/二氧杂硼杂环/g,'二氧硼杂环')];
}
export const newlyNamed21=new Map([
  ['N1C(=N)NC(=N)NCC1',{zh:'1,3,5-三氮杂环庚-2,4-二亚胺',en:'1,3,5-triazepane-2,4-diimine'}],
  // Four ligands, no unspecified stereocentre. The two F ligands are identical.
  ['[K+].F[B-](F)(OC)OCC',{zh:'二氟·乙氧基·甲氧基合硼(III)酸钾',en:'potassium ethoxydi(fluoro)(methoxy)boranuide'}]
]);

// Apply only to the frozen optoelectronic set. Preserve the original
// words and check both spellings against each original molecular graph.
export function currentOptoelectronic([s,en,zh]){
  // CCS 2017 pp. 51–54, 106–109, 424–425 & 462.
  zh=zh.replace('二氧杂硼杂环','二氧硼杂环')
    .replace('9,9′-硫杂蒽]','9,9′-噻吨]')
    .replace('螺[吖啶-9,9′-吖啶]','9,9′-螺二[吖啶]');
  en=en.replace('spiro[acridine-9,9′-acridine]','9,9′-spirobi[acridine]');
  const sep=t=>t.replace(/^(\((?:¹⁵N|2′-¹³C)\))10H-/,'$1-10H-');
  return [s,sep(en),sep(zh)];
}
