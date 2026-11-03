# 大版本命名开发验收

1.0.29审计修复后的统计说明：`cases-dev.json`有824个案例条目，按区分大小写的规范化异构SMILES计822个图；两条额外覆盖与正式开发图重复，不影响702正式开发/900正式索引或既有新增分母。`run-dev`现在同时报告条目数、实际规范图数和重复ID，不把语言、排列或模型未表达关系加成新结构。下面冻结2/3/4的文字与JSON属于历史记录。

`negativeAnswers`的检查应称“分类器反例字符串自测”：将故意错误的名称字符串直接交给`assessLanguage`，不运行引擎生成该错名，也不是结构扰动后必须拒绝的试验。输出新增`classifierCounterexampleStringChecks/Leaks`及明确scope，旧`wrongAnswerChecks/Leaks`仅保兼容；实际语义保持的原子/键/组分重排另计引擎调用次数。改变连接、H/q、核素或构型的结构可能仍是另一合法化合物，不能要求一律拒绝。

本版还恢复两份原作者共享CCS来源在Chinese字段中的引用链，并去掉17个当前已核条目沿用的旧pending说明；原字段/历史状态在`tools/repair129/reference-repair-original-fields.json`与作者provenanceHistory保留。121个已可解析引用不扣除，16个恢复字段不算新的独立核定，553仍是原合同下的验收数，不等于全部中文名称已人工认证。

本目录包含逐语言合同、固定900结构预算、独立规范答案、开发图及统一运行器。规范答案和错误答案由规则原文/独立推导预先冻结；当前输出不回填为正确答案。正式、额外覆盖、语言、排列、模型门槛与新增成功分别统计。

在源码根目录使用Node运行。RDKit的JS/WASM已经随源码放在`frontend/dist/lib`；测试不请求外部结构数据库，不使用桌面、Office或系统剪贴板。

```text
node tools/naming-major-acceptance/contract-test.mjs
node tools/naming-major-acceptance/runtime-test.mjs
node tools/naming-major-acceptance/validate.mjs
node tools/naming-major-acceptance/run-dev.mjs <新证据JSON路径>
node tools/naming-major-acceptance/run-dev.mjs <新证据JSON路径> --package=F05,F06,F07,F08
node tools/naming-major-acceptance/test-pbsi.mjs <新证据JSON路径>
```

`run-dev`默认读取`cases-dev.json`，输出包含输入文件与源码SHA-256，运行前后源码变化会使该次不能算完成。可用`--cases=<文件>`、`--source=<源码根目录>`、`--population=formal|coverage|all`；输出同名文件受保护。开发运行器拒绝holdout。PBSi专项检查已核正名、故意错答案、原子/键存储重排及原始非法信息变体；正式范围外拒绝与总体配额仍须统一运行器检查。

原始文档门槛采用作者文件中的`inputDocument:{format:'mol',text:'完整MOL原文'}`，不是模拟名称或补造提示标记。统一运行器执行真实MOL解析、导入、导入检查及命名前置路径，报告原始立体分组和导入检查证据。普通裸图不表达的rel/rac/轴立体关系维持未运行门槛，不阻止合法的未指定立体名称。当前自测采用源码已有`tools/office-check/样本/增强立体-AND.mol`及对应STEABS控制；此处仍是离线输入测试，不是Office操作。

重建开发清单与旧版基线：

```text
node tools/naming-major-acceptance/materialize.mjs
node tools/naming-major-acceptance/probe-baseline.mjs <新基线JSON路径>
node tools/naming-major-acceptance/materialize.mjs --baseline <新基线JSON路径>
node tools/naming-major-acceptance/validate.mjs
```

基线探测需要独立、干净的1.0.27源码；开发环境默认定位工作副本旁的`baseline127/OpenDraw`，交付源码外使用`NAMING_BASELINE_ROOT`指定保留的旧版源码根目录。基线证据包含所用路径和命名源码SHA-256；增强立体文档使用同一真实文档进行旧版输入探测。未取得基线的结构不因预算角色自动成为“新增成功”。`materialize`只归一作者资料和检查图合法性，不运行当前命名引擎；会更新本目录生成的清单和预算实际数，保留原作者资料。

最终关口为`validate.mjs --release`，必须满足900实体、18包逐语言角色/开发/保留集配额、全部正式成名案例的已核独立答案及错误答案。开发702本身不能让此关口成功；程序异常、超时、取消或空返回也不能当正确拒绝。

`remaining-pbsi.json`是已暴露的13个允许组合余项，单列为exploratory目标，永不填正式900。可用`run-dev.mjs <新证据JSON> --cases=tools/naming-major-acceptance/remaining-pbsi.json`复验；当前应报告未实现/未完成，不能将返回拒绝记作该能力通过。开发oracle自动发现还会排除名称带holdout/heldout/sealed的文件，且不递归读取封存目录。

可选离线英文反解需要另外提供OPSIN2.9.0的CLI JAR及Java17运行环境：

```text
node tools/naming-major-acceptance/opsin-offline.mjs <独立答案JSON> <新输出前缀> --java=<java.exe路径> --jar=<OPSIN.jar路径>
```

Java以隐藏子进程运行。可用`JAVA_EXE`、`OPSIN_JAR`环境变量指定。JAR/Java未作为这些脚本的隐含已安装依赖；未提供时该项不能执行。精确反解只证明当前解析器的结构对应，不能证明PIN或中文规范；不能解析、图不同及警告均保留原始证据。规范书中存在源文/原式不一致时保留历史，另以实际图和可核通则构造一般名，不迁就矛盾图式或放宽答案分类。

首次独立集暴露后的硫氮主基修复另有开发回归，不加入正式900，也不替换原封存分数：

```text
node tools/naming-major-acceptance/run-authored.mjs tools/naming-major-acceptance/postblind-sulfenamide-oracles.json <新证据JSON路径>
node tools/naming-major-acceptance/run-authored.mjs tools/naming-major-acceptance/postblind-sulfenamide-adjacent-oracles.json <另一新证据JSON路径>
node tools/naming-major-acceptance/test-sulfenamide-guards.mjs <另一新证据JSON路径>
```

前两项沿用作者运行器，需要上面说明的干净1.0.27基线；第三项只用本源码。硫氮用氮烷母体的规范依据与开发答案旧误保留在`f04-oracles.json`的`postExposurePrincipalAmineErratum/previousOracle`，不能将原S母体答案当成未发生。正例包括N上取代、环基相邻连接、¹³C、¹⁵N、N–²H和实际碳手性；¹³C在N侧和S侧不能互换。原始非法信息变体要求每次正常拒绝且不给名称；同时存在多个价态错误时，首个诊断文本可能随存储顺序变化，此观察单列，不用异常/超时当拒绝成功。S中心核素及N/S中心未能表达的CIP仍明确拒绝。O–S醚的一般母体路径本次未改，不声称PIN。

历史冻结2的正式900索引保留在[docs/m0/formal900-population-freeze2-final.json](https://github.com/Nanamiwww/OpenDraw/blob/237f06768d78450559a8586b26a71f7659c1e52f/docs/m0/formal900-population-freeze2-final.json)，组合矩阵见同目录[final-population-and-combinations-freeze2-final.md](https://github.com/Nanamiwww/OpenDraw/blob/237f06768d78450559a8586b26a71f7659c1e52f/docs/m0/final-population-and-combinations-freeze2-final.md)。`evaluated-populations/dev702-freeze2-final.json`是该次702正式开发快照；`evaluated-populations/holdout198-original-sealed2.json`保留原封存198的字节和历史字段，`exposure-after-first.json`说明它们当前都已暴露，不能重新冒称盲测。该次额外109个coverage和13个exploratory余项不进入900。

数据索引/矩阵组装工具不导入产品引擎，不核定新名称，也不修改原封存或首轮分数：

```text
node tools/naming-major-acceptance/build-population-manifest.mjs <产品freezeJSON> <当前dev运行JSON> <原198封存JSON> <原首次评估JSON> <remaining13运行JSON> <原计划工作包JSON> <新输出目录> --tag=<新标签>
```

复建索引还需交付审计证据中的freeze、首轮报告、工作包计划和对应运行记录；这些不是引擎测试的隐含网络依赖。标签决定新快照/文档文件名，已有同名文件受保护。工具实际逐一核对全部产品文件、原198SHA、900同构去重及18包role/split预算；metadata未完成会原样列出，不把900实体索引当900正确结果。自动开发数据发现仅显式纳入两份`postblind-sulfenamide-*oracles.json`覆盖文件，仍排除holdout/heldout/sealed并不递归读取评估快照目录。

[docs/m0/exposed-replay-freeze2.md](https://github.com/Nanamiwww/OpenDraw/blob/237f06768d78450559a8586b26a71f7659c1e52f/docs/m0/exposed-replay-freeze2.md) / [JSON](https://github.com/Nanamiwww/OpenDraw/blob/237f06768d78450559a8586b26a71f7659c1e52f/docs/m0/exposed-replay-freeze2.json)另列原198/120的已暴露后验复验。它保留原严格字面对照、不据当前输出修改原oracle；首次成绩、后验成绩和独立规范裁定分别保存，不能混成新的盲测成功数。

freeze2后的两条中文全酰胺N-parent闭合另见`docs/m0/f04-chinese-nparent-closure.md`；本次只新增中文一般路线，英文保持原sulfuric diamide，不能把中文反译成新的English azane别名。先冻独立gold、错误答案和分子式/H账本，再改代码；旧null/draft在原作者文件保留。专项为：

```text
node tools/naming-major-acceptance/test-f04-cn-nparent.mjs <新证据JSON路径>
```

11个具体输入及金例均随源码提供；默认502检查，若加`--english-before=<修改前run-f04证据JSON>`则增加11条已实测英文未变比较，共513项。9个必要邻例是coverage，不占900、不算新盲；包括同分子式不同N取代连接和二(十二基)/二十二基数量错误。S/N/O中心未映射核素/CIP仍拒绝，不能将此当核素能力已完成。

历史冻结3的完整开发结果见[docs/m0/final-m0-freeze3-summary.md](https://github.com/Nanamiwww/OpenDraw/blob/237f06768d78450559a8586b26a71f7659c1e52f/docs/m0/final-m0-freeze3-summary.md) / [JSON](https://github.com/Nanamiwww/OpenDraw/blob/237f06768d78450559a8586b26a71f7659c1e52f/docs/m0/final-m0-freeze3-summary.json)，正式900索引和组合矩阵分别为[formal900-population-freeze3-final-2.json](https://github.com/Nanamiwww/OpenDraw/blob/237f06768d78450559a8586b26a71f7659c1e52f/docs/m0/formal900-population-freeze3-final-2.json)、[combination-matrix-freeze3-final-2.json](https://github.com/Nanamiwww/OpenDraw/blob/237f06768d78450559a8586b26a71f7659c1e52f/docs/m0/combination-matrix-freeze3-final-2.json)；对应开发快照为`evaluated-populations/dev702-freeze3-final-2.json`。702正式开发英文558正名/中文553正名；仍有5个中文未实现目标和12个模型门槛，`complete=false`。当时另有118个coverage（旧109+独立9邻例）和13个已知允许组合余项，均不计正式900或新盲成功。源码默认`run-dev.mjs`直接使用交付的`cases-dev.json`，无需外部旧版源码；只有重新探测基线或作者专项的显式before比较才需要相应外部资料。

冻结3之后原13项的已核语言继续实现，以上冻结3数字是历史快照，不能覆盖后续新冻结的实际结果。专项自包含命令为：

```text
node tools/naming-major-acceptance/test-pbsi-residual.mjs <新证据JSON>
node tools/naming-major-acceptance/test-pbsi-residual-guards.mjs <另一新证据JSON>
node tools/naming-major-acceptance/audit-p2-legacy-protection.mjs <第三新证据JSON>
```

前两项只需本源码、Node和包内RDKit。第一项17图有31个独立已核语言名、63错答、272重排，共370检查；另3个中文规范待核目标必须正常拒绝且`complete=false`，不会计成完整中文能力。第二项对同批输入核独立总式/H/q账本及16种未消费/非法原始信息保护，共343检查；原始变体不算新增化学实体。所有gold来自修改前独立冻结的P/B作者资料，有限确切一般名备选存于JSON，不扩大公共分类器。

第三项用包内15图的实际1.0.27观测快照监测旧能力，默认只实际运行当前源码。要实时重跑旧版，加`--baseline=<独立干净1.0.27源码根目录>`；只在该模式才可称本次实际执行了旧版。旧名字是工程保护观察，不是自动规范gold；13个旧有名图双语exact恢复与2个旧拒现名观察分开统计，后者不自动算规范成功/900/新盲。范围、角色纠错和原13字节历史见`remaining-pbsi.json`与`remaining-pbsi-original-unimplemented.json`，非对称C桥已从早期误标target准确纠为双语control。

最终冻结4的实际统一结果见`docs/m0/final-m0-freeze4-summary.md/json`：824=702正式+122额外覆盖（118+4个不重图邻例）；无标签邻例复用既有正式M1，不加覆盖分母。正式结果558EN/553ZH、新增420/421，1524坏答/11136重排无漏差；额外344坏答/1952重排无漏差，原13另列10EN/7ZH并保3P/6CN规范缺口，`complete=false`。源码最终900索引/矩阵为`formal900-population-freeze4-final.json`与`combination-matrix-freeze4-final.json`。原198/120已暴露重放见`exposed-replay-freeze4.json`，保严格原分数/原oracle，不能称新盲。旧1630、Von-Baeyer574、PBSi3145在当前931个产品输入逐项before/after无漂移下实际复跑，独立receipt见`docs/m0/freeze4-regression-identity.json`；这不冒称重新执行了质量/MOL/模板或真实Office操作。
