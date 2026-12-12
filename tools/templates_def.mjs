// Structure template definitions (SMILES; atom 0 = default attachment atom,
// except adamantane, attached through its outer bridgehead). The default fusion
// bond is picked by tools/gen_templates.mjs (a ring C–C edge near atom 0), which
// also generates the RDKit coordinates into frontend/dist/js/templates.js.
export const GROUPS = [
  { id: 'hetero', name: '芳香杂环', items: [
    ['吡啶', 'c1ccccn1'], ['嘧啶', 'c1ncccn1'], ['吡嗪', 'c1cnccn1'], ['哒嗪', 'c1cccnn1'], ['1,3,5-三嗪', 'c1ncncn1'],
    ['呋喃', 'c1ccco1'], ['噻吩', 'c1cccs1'], ['吡咯', 'c1ccc[nH]1'], ['咪唑', 'c1ncc[nH]1'], ['吡唑', 'c1cc[nH]n1'],
    ['噁唑', 'c1ncco1'], ['噻唑', 'c1nccs1'], ['1,2,3-三唑', 'c1c[nH]nn1'], ['四唑', 'c1nnn[nH]1'],
  ] },
  { id: 'satur', name: '饱和杂环', items: [
    ['哌啶', 'N1CCCCC1'], ['吡咯烷', 'N1CCCC1'], ['吗啉', 'N1CCOCC1'], ['哌嗪', 'N1CCNCC1'], ['四氢呋喃', 'C1CCCO1'],
    ['四氢吡喃', 'C1CCCCO1'], ['1,4-二氧六环', 'C1COCCO1'], ['环氧乙烷', 'C1CO1'], ['氮杂环丁烷', 'N1CCC1'], ['四氢噻吩', 'C1CCCS1'],
  ] },
  { id: 'fused', name: '稠环', items: [
    ['萘', 'c1ccc2ccccc2c1'], ['蒽', 'c1ccc2cc3ccccc3cc2c1'], ['菲', 'c1ccc2c(c1)ccc1ccccc12'], ['芘', 'c1cc2ccc3cccc4ccc(c1)c2c34'],
    ['芴', 'C1c2ccccc2-c2ccccc21'], ['茚', 'C1C=Cc2ccccc21'], ['四氢萘', 'C1CCc2ccccc2C1'],
    ['吲哚', 'c1ccc2[nH]ccc2c1'], ['苯并呋喃', 'c1ccc2occc2c1'], ['苯并噻吩', 'c1ccc2sccc2c1'], ['苯并咪唑', 'c1ccc2[nH]cnc2c1'],
    ['苯并噻唑', 'c1ccc2scnc2c1'], ['喹啉', 'c1ccc2ncccc2c1'], ['异喹啉', 'c1ccc2cnccc2c1'], ['喹喔啉', 'c1ccc2nccnc2c1'],
    ['嘌呤', 'c1ncnc2[nH]cnc12'], ['咔唑', 'c1ccc2c(c1)[nH]c1ccccc12'], ['吖啶', 'c1ccc2nc3ccccc3cc2c1'],
    ['吩噻嗪', 'c1ccc2c(c1)Nc1ccccc1S2'], ['吩噁嗪', 'c1ccc2c(c1)Nc1ccccc1O2'],
  ] },
  { id: 'dyes', name: '荧光团 / 染料', items: [
    ['香豆素', 'c1cc2oc(=O)ccc2cc1'], ['1,8-萘酰亚胺', 'N1C(=O)c2cccc3cccc(C1=O)c23'],
    ['萘二酰亚胺 (NDI)', 'N1C(=O)c2ccc3C(=O)NC(=O)c4ccc(C1=O)c2c34'],
    ['苝二酰亚胺 (PDI)', 'N1C(=O)c2ccc3c4ccc5C(=O)NC(=O)c6ccc(c7ccc(C1=O)c2c37)c4c56'],
    ['BODIPY', 'C1=C2C=CC=[N+]2[B-](F)(F)n2cccc12'], ['荧光素', 'c1cc2C(=O)OC3(c2cc1)c1ccc(O)cc1Oc1cc(O)ccc13'],
    ['罗丹明 B', 'c1cc2C(=O)OC3(c2cc1)c1ccc(N(CC)CC)cc1Oc1cc(N(CC)CC)ccc13'],
    ['三苯胺', 'c1ccc(cc1)N(c1ccccc1)c1ccccc1'], ['四苯乙烯', 'c1ccc(cc1)C(=C(c1ccccc1)c1ccccc1)c1ccccc1'],
    ['卟啉', 'c1c2ccc(n2)cc3ccc([nH]3)cc4ccc(n4)cc5ccc1[nH]5'], ['苯并噻二唑 (BTD)', 'c1cccc2nsnc12'],
  ] },
  { id: 'bio', name: '生物分子', items: [
    ['甘氨酸', 'NCC(=O)O'], ['L-丙氨酸', 'N[C@@H](C)C(=O)O'], ['L-苯丙氨酸', 'N[C@@H](Cc1ccccc1)C(=O)O'], ['L-半胱氨酸', 'N[C@@H](CS)C(=O)O'],
    ['L-酪氨酸', 'N[C@@H](Cc1ccc(O)cc1)C(=O)O'], ['L-色氨酸', 'N[C@@H](Cc1c[nH]c2ccccc12)C(=O)O'], ['L-赖氨酸', 'N[C@@H](CCCCN)C(=O)O'],
    ['L-脯氨酸', 'N1[C@@H](CCC1)C(=O)O'],
    ['腺嘌呤', '[nH]1cnc2c(N)ncnc12'], ['鸟嘌呤', '[nH]1cnc2c1nc(N)[nH]c2=O'], ['胞嘧啶', '[nH]1ccc(N)nc1=O'],
    ['胸腺嘧啶', '[nH]1cc(C)c(=O)[nH]c1=O'], ['尿嘧啶', '[nH]1ccc(=O)[nH]c1=O'],
  ] },
  { id: 'misc', name: '其他', items: [
    ['金刚烷', 'C1C2CC3CC1CC(C2)C3'], ['18-冠-6', 'C1COCCOCCOCCOCCOCCO1'], ['环戊二烯', 'C1C=CC=C1'],
    ['降冰片烷', 'C1CC2CCC1C2'], ['十氢萘', 'C1CCC2CCCCC2C1'], ['环己烯', 'C1=CCCCC1'], ['1,4-环己二烯', 'C1=CCC=CC1'],
    ['联苯', 'c1ccc(cc1)-c1ccccc1'],
  ] },
];

// English names and abbreviations for the template search (first entry is
// shown as the English name); generated into templates.js as `kw`.
export const KEYWORDS = {
  '吡啶': 'pyridine', '嘧啶': 'pyrimidine', '吡嗪': 'pyrazine', '哒嗪': 'pyridazine', '1,3,5-三嗪': '1,3,5-triazine|s-triazine|triazine',
  '呋喃': 'furan', '噻吩': 'thiophene', '吡咯': 'pyrrole', '咪唑': 'imidazole', '吡唑': 'pyrazole',
  '噁唑': 'oxazole', '噻唑': 'thiazole', '1,2,3-三唑': '1,2,3-triazole|triazole|click', '四唑': 'tetrazole',
  '哌啶': 'piperidine', '吡咯烷': 'pyrrolidine', '吗啉': 'morpholine', '哌嗪': 'piperazine', '四氢呋喃': 'tetrahydrofuran|THF|oxolane',
  '四氢吡喃': 'tetrahydropyran|THP|oxane', '1,4-二氧六环': '1,4-dioxane|dioxane', '环氧乙烷': 'oxirane|epoxide|ethylene oxide', '氮杂环丁烷': 'azetidine', '四氢噻吩': 'tetrahydrothiophene|thiolane',
  '萘': 'naphthalene', '蒽': 'anthracene', '菲': 'phenanthrene', '芘': 'pyrene',
  '芴': 'fluorene', '茚': 'indene', '四氢萘': 'tetralin|tetrahydronaphthalene',
  '吲哚': 'indole', '苯并呋喃': 'benzofuran', '苯并噻吩': 'benzothiophene', '苯并咪唑': 'benzimidazole',
  '苯并噻唑': 'benzothiazole', '喹啉': 'quinoline', '异喹啉': 'isoquinoline', '喹喔啉': 'quinoxaline',
  '嘌呤': 'purine', '咔唑': 'carbazole', '吖啶': 'acridine',
  '吩噻嗪': 'phenothiazine|PTZ', '吩噁嗪': 'phenoxazine|PXZ',
  '香豆素': 'coumarin', '1,8-萘酰亚胺': '1,8-naphthalimide|naphthalimide',
  '萘二酰亚胺 (NDI)': 'naphthalene diimide|NDI|naphthalenediimide',
  '苝二酰亚胺 (PDI)': 'perylene diimide|PDI|PBI|perylene bisimide|perylenediimide',
  'BODIPY': 'BODIPY|boron dipyrromethene', '荧光素': 'fluorescein',
  '罗丹明 B': 'rhodamine B|rhodamine|RhB',
  '三苯胺': 'triphenylamine|TPA', '四苯乙烯': 'tetraphenylethylene|TPE|AIE',
  '卟啉': 'porphyrin|porphine', '苯并噻二唑 (BTD)': '2,1,3-benzothiadiazole|BTD|benzothiadiazole',
  '甘氨酸': 'glycine|Gly', 'L-丙氨酸': 'L-alanine|alanine|Ala', 'L-苯丙氨酸': 'L-phenylalanine|phenylalanine|Phe', 'L-半胱氨酸': 'L-cysteine|cysteine|Cys',
  'L-酪氨酸': 'L-tyrosine|tyrosine|Tyr', 'L-色氨酸': 'L-tryptophan|tryptophan|Trp', 'L-赖氨酸': 'L-lysine|lysine|Lys',
  'L-脯氨酸': 'L-proline|proline|Pro',
  '腺嘌呤': 'adenine|Ade', '鸟嘌呤': 'guanine|Gua', '胞嘧啶': 'cytosine|Cyt',
  '胸腺嘧啶': 'thymine|Thy', '尿嘧啶': 'uracil|Ura',
  '金刚烷': 'adamantane|Ad', '18-冠-6': '18-crown-6|crown ether|18C6', '环戊二烯': 'cyclopentadiene|Cp',
  '降冰片烷': 'norbornane|bicyclo[2.2.1]heptane', '十氢萘': 'decalin|decahydronaphthalene', '环己烯': 'cyclohexene', '1,4-环己二烯': '1,4-cyclohexadiene|cyclohexadiene',
  '联苯': 'biphenyl',
};
