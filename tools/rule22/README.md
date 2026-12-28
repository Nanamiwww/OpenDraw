# 规则 22 测试数据

`ccs-zh.txt` 的首列为《有机化合物命名原则 2017》印刷页码。逐项给出结构及独立编写的中文预期。条款应用和书图差异见[命名说明](../../docs/naming-144-r22.md)。`series.mjs` 生成的衍生物用于检查同一规则在换位、同系物、重编号和电荷变化下的行为。

## 外部结构

`chebi-258.json` 和 `natural-keys.json` 源自 [ChEBI](https://www.ebi.ac.uk/chebi/)，EMBL-EBI，版本 258，2026-12-17。[原始数据](https://www.ebi.ac.uk/chebi/downloads/) 按 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 提供。这两份衍生数据保留此许可。第一份为筛选并经 RDKit 规范化的 `[ChEBI 编号, 异构 SMILES]` 列表。第二份记录天然产物的标准 InChIKey。原数据库不对软件生成的名称背书。

筛选范围为含碳、单组分、3 至 48 个非氢原子的三星条目，元素限 H、B、C、N、O、F、Si、P、S、Cl、Se、Br、I。核对标准 InChIKey 后按异构 SMILES 去重，排除选样时已收集的开发样例。将 SMILES 的 UTF-8 字节取 SHA-256，摘要首字节小于 42 的条目留至规则实现后首次检验。开发期间独立生成的同类骨架或衍生物仍可能重合。留出组现已公开，供后续回归。

`chebi-first.json` 列出首次检验时两种语言均无结果、仅英文有结果、中文回读失败、英文回读失败的 ChEBI 编号。后续回归同时核对原来成功的每个编号和总数。

运行 `node tools/test-chebi-r22.mjs`。加 `--baseline <原版源码根目录>` 可比较输入相同的两版。脚本离线读取结构，检查中英文命名、置换原子、名称还原及一处芳环电荷表达差异，运行时不加载外部结构表。

### 文献结构与异构体

`literature.json` 收录 Wang 和 Zhu 的 [NMRexp 2025](https://doi.org/10.5281/zenodo.17296666) 中的结构与论文出处，按 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 许可保留。参见[数据论文](https://doi.org/10.1038/s41597-025-06245-5)。保留原 SMILES、页码和 DOI，另加 RDKit 规范化结构、去立体图、分子式和骨架，未载入光谱或论文原文。作者提供的 SI 提取值不能代替逐篇人工核对。用于命名的样本按骨架划分，核磁训练与验证另计。

- 用 RDKit 与 DuckDB 执行 `python tools/rule22/literature-split.py NMRexp_10to24_1_1004.parquet tools/rule22/literature-excluded.sha256 output`。源文件 SHA-256 为 `f438d0052f3b36594e35f7141257b1533be2ec5f1680019e62ee556964281b7d`。排除表只包含已收集的 16,080 个既有开发及测试骨架的摘要。脚本先按文献分组，再按 Bemis–Murcko 骨架分组，保留每组的全部异构体对在同一集合。选入验收的 1,408 个结构分属 1,216 个骨架。审查结构真值后提前写下的 38 对名称另见 `literature-check.txt`，允许母体、取代命名方式、常用名等差别。
- 以任意全新文件名执行 `node tools/rule22/literature-run.mjs tools/rule22/literature.json run.json . opsin-cli-2.10.0-jar-with-dependencies.jar` 和 `python tools/rule22/literature-score.py tools/rule22/literature.json run.json judged.json`。首测清单见 `literature-first.json`，其中记录两版的完整输出摘要、首测未通过编号和原版可生成双语名的编号。额外的英文回读使用外部 Java CLI。两个界面语言的内置回读共享 OPSIN 语法，故不能算两个独立判据。
- 后续回归用 `node tools/test-literature-r22.mjs`。先核对封存集的 SHA-256 和分组，比较命名覆盖、原子重排、结构反解与完整立体标记，再核对以旧位次生成的名称迁移和三组卤素取代位置。修改后的回归结果和首测分开报告。

## 第二批外部结构

`literature-next.json` 沿用上节 Wang 和 Zhu 的 NMRexp 2025 数据、出处及 CC BY 4.0 许可。冻结首次候选后执行同一抽样脚本，排除表换成 `literature-next-excluded.sha256`，在输出目录参数后追加 `6000` 跳过前 6,000 篇。第二组含 997 篇、1,216 种骨架、1,408 个结构。与第一组之间的论文 DOI、骨架和结构均无重合。ID 在各组内编号，跨组时需注明组别。

`literature-next-first.json` 记录首次双语和三条反查结果的例外编号。独立 OPSIN CLI 反查和内置反查分别计数，二者使用同源解析器。文献抽取结果 L0534a 的环内为亚甲基，[论文补充材料](https://doi.org/10.1021/acs.orglett.5c00682.s001) 第 S23 页化合物 5 的环内为氧。按原始输入保留统计，另外单列含氧结构和对映体。测试仅检查给定图与名称之间的一致性，未逐篇核定补充材料。

## 第三批外部结构

`literature-third.json` 同样采用 Wang 和 Zhu 的 [NMRexp 2025](https://doi.org/10.5281/zenodo.17296666)，按 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 许可保留。对公开 SMILES 进行规范化、去重、骨架抽取和分组，原始结构、DOI 和页码均在各行中。排除表为 `literature-third-excluded.sha256`，抽样参数为 `12000`。含 981 篇、1,216 种骨架、1,408 个结构。与前两批的论文、骨架及结构无重合。第三批的 1,024 个单独结构和 192 对异构体在首轮命名前已封存。

`literature-third-first.json` 单列上传版和第一次命名的结果编号，回归检查见 `literature-third-check.json`，保留 67 个缺名编号、2 个电荷位置不同的咪唑鎓和 1 个桥头标记有别的结构。运行 `node tools/test-literature-third-r22.mjs` 核对三组之间的划分、首次与回归边界，以及图、名称和构型。外部 OPSIN 的执行方式同第一组。

`tools/test-recapture-r22.mjs` 还使用上述数据中的部分结构，按位次、连接与对映体构造派生对照，并保留出处。含硼稠环的 6 和 7 来自 [JACS 补充材料](https://doi.org/10.1021/jacs.4c06997.s001)，另行重绘并生成编号、取代和骨架变体。派生结构未计作文献盲测。

## 验收与历史结果

- `chebi-first.json`、`literature-first.json` 与 `literature-next-first.json` 保留首次抽样和首次执行的编号。各输入和首次结果都有 SHA-256 断言。
- `unnamed-regression.json` 保留中间回归曾缺少双语名的编号，分别为 237、56、60 条。ChEBI 新增 5 个共顶点稠环结果后缺名 232 条。文献第一组已恢复 L0471a，第二组已恢复 L0016a、L0622a、L0661a。两组当前分别 55、57 条缺名。回归同时逐项检查上传版已有的 1,250 个双语结果均能保留。新生成的结果也必须能从中文和英文名称分别读回。ChEBI 17825 的电荷位置作为单独的共振对照。
- 运行 `node tools/test-chebi-r22.mjs`、`node tools/test-literature-r22.mjs` 和 `node tools/test-literature-next-r22.mjs` 检查上述编号、结构和原子重排结果。外部 Java CLI 须按上文另行运行。最新结果和未通过的原因见[命名说明](../../docs/naming-144-r22.md)。
