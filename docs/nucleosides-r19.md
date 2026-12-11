# 核苷与核苷酸的双语专用名

核苷专用名读取整幅分子结构。嘌呤的 N9 或嘧啶的 N1 必须与糖环的 C1′ 形成 β-N-糖苷键。糖环须画明 β-D-呋喃核糖或其 2′-脱氧形式的全部碳立体中心。胸苷本身含 2′-脱氧核糖，带普通核糖的对应物显示为 5-甲基尿苷。[IUPAC P-105](https://iupac.qmul.ac.uk/BlueBook/P10.html#105) · [中国化学会《有机化合物命名原则 2017》第 8.6 节](https://www.chemsoc.org.cn/library/copy/24.html) · [胸苷](https://www.ebi.ac.uk/chebi/CHEBI:17748) · [5-甲基尿苷](https://www.ebi.ac.uk/chebi/CHEBI:45996)

| 碱基 | 核糖形式 | 2′-脱氧形式 |
| --- | --- | --- |
| 腺嘌呤 | 腺苷 / adenosine | 2′-脱氧腺苷 / 2′-deoxyadenosine |
| 鸟嘌呤 | 鸟苷 / guanosine | 2′-脱氧鸟苷 / 2′-deoxyguanosine |
| 胞嘧啶 | 胞苷 / cytidine | 2′-脱氧胞苷 / 2′-deoxycytidine |
| 尿嘧啶 | 尿苷 / uridine | 2′-脱氧尿苷 / 2′-deoxyuridine |
| 胸腺嘧啶 | 5-甲基尿苷 / 5-methyluridine | 胸苷 / thymidine |

每个核苷可带一条单、二或三磷酸链。普通核糖支持 2′、3′、5′ 三个酯化位置，2′-脱氧核糖支持 3′、5′ 两个位置。名称保留糖上氧原子的实际位次，二、三磷酸酯另写出三个或四个游离酸氢。各磷酸之间须以氧桥连接，未形成酯键的酸羟基按中性游离酸绘制。[IUPAC P-106](https://iupac.qmul.ac.uk/BlueBook/P10.html#106) · [腺苷-2′-单磷酸](https://www.ebi.ac.uk/chebi/CHEBI:28223) · [腺苷-5′-单磷酸](https://www.ebi.ac.uk/chebi/CHEBI:16027)

| 画出的化合物 | 中文显示 | 英文显示 |
| --- | --- | --- |
| 腺苷，3′-OH 酯化 | 腺苷-3′-单磷酸 | adenosine 3′-monophosphate |
| 鸟苷，5′-OH 连二磷酸 | 鸟苷-5′-(二磷酸三氢酯) | guanosine 5′-(trihydrogen diphosphate) |
| 腺苷，5′-OH 连三磷酸 | 腺苷-5′-(三磷酸四氢酯) | adenosine 5′-(tetrahydrogen triphosphate) |

游离反离子、带电磷酸、碱基质子化、缺失或反转的糖环构型、相对或混合立体分组、指定磷原子立体构型、同位素标记、其他互变异构体、环磷酸酯及多处酯化均超出本规则范围。碳连假尿苷和 N7 连糖的嘌呤也会在专用名模式提示范围。专用名只覆盖单个核苷或单个核苷酸分子。[假尿苷结构](https://pubchem.ncbi.nlm.nih.gov/compound/15047) · [中性 dCTP](https://www.ebi.ac.uk/chebi/CHEBI:16311) · [dCTP 四价阴离子](https://www.ebi.ac.uk/chebi/CHEBI:61481)

## 复验

运行 `node tools/test-nucleosides-r19.mjs`。85 个不同结构由 10 个未磷酸化核苷、45 个核糖磷酸酯及 30 个 2′-脱氧核糖磷酸酯组成。测试从与实现不同的原子顺序及碱基键型表示生成结构，检查桌面选区快照、原生文档原子和键重排、SDF 往返及 MCP 生化模式。16 个输入另与公开标准 InChIKey 核对，包括全部 10 个核苷，另有 2′/3′/5′-AMP、5′-ATP、5′-GDP 及 5′-dCTP。[3′-AMP](https://pubchem.ncbi.nlm.nih.gov/compound/41211) · [ATP](https://www.ebi.ac.uk/chebi/CHEBI:15422) · [GDP](https://www.ebi.ac.uk/chebi/CHEBI:17552) · [2′-脱氧腺苷](https://precision.fda.gov/uniisearch/srs/unii/P582C98ULC) · [2′-脱氧鸟苷](https://www.ebi.ac.uk/pdbe-srv/pdbechem/chemicalCompound/show/L1J) · [2′-脱氧胞苷](https://pubchemlite.lcsb.uni.lu/e/compound/13711) · [2′-脱氧尿苷](https://precision.fda.gov/uniisearch/srs/unii/W78I7AY22C)

运行 `node tools/test-nucleosides-r19.mjs --baseline <规则18源码或便携包根目录>` 可对同一批输入重放原有 MCP 生化专用名。规则 18 对全部 85 个输入返回超出专用规则范围。
