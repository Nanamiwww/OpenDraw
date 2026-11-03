# M0 当前状态

已建立逐语言case合同、可执行数据/错误夹具验证、900分配预算（开发702、原首次封存198）和独立于拒绝分支的12层覆盖/保留集构建合同。旧250探测仅作开发观察，六条English-only均保留英文control、中文target；原observed未变。以下早期“未读取封存”表述是对应快照当时的历史状态；首次评估发生后，原198已暴露，当前状态见本文末尾。

2026-10-31的首次702开发集快照有759实体，其中702正式开发、57额外覆盖；18包开发配额及逐语言角色配额均已构建且数据合同检查无错误。英文正式名称oracle558条verified，中文551条verified及7条pending；另有132个正式拒绝结构及12个模型门槛结构。198个封存保留集不在本开发运行中，也未被这些开发工具读取。900分母仍不等于完成数。

该次实际统一运行：正式英文558个名称正确、132个安全拒绝、12个门槛；中文551个名称正确、132个安全拒绝、7个未实现及12个门槛。英文新增正确420、中文419，均依据干净1.0.27实际拒绝基线及独立预期，不能把旧正确控制算新增。1512个正式错误答案检查无放行，11136个正式排列检查无差异、无程序异常，源文件运行前后哈希无变化。`complete=false`。这只是该源码快照的隔离前端/应用输入路径结果，不是Windows EXE或Office实测，也不代表冻结范围的所有组合都已实现。

七个中文未完成目标为两条硫酰二胺、两条四配位B−盐、一个重复偏酯阴离子盐、羧酸两种单18O位置。仍需真实关系模型/命名能力的12个门槛保持未完成，即使实际导入保护已能安全阻止猜名。其他允许组合缺口继续单独处理，不把它们改成范围外拒绝。

对应本工作区证据为`work/major128/m0-evidence/baseline-unified-dev-702-first.json`、`case-schema-dev-702-first.json`、`unified-dev-702-first.json`。该快照随后若改代码或预期，必须另存新运行；本页数字不是最终冻结结论。

M10产品冻结窗口前已另存一次完整开发复验：788实体=702正式开发+86额外覆盖，正式计数及上述7中文/12模型门槛结论不变；额外覆盖英文85名称正确/1安全拒绝，中文84名称正确/2安全拒绝。全部额外覆盖1376次排列无差异、211个错误答案无放行；所有正式结构仍为702个不同图，逐包逐语配额无错误、程序异常为0、运行前后源码无变化。对应证据`baseline-unified-dev-M10-freeze.json`、`case-schema-dev-M10-freeze.json`、`unified-dev-M10-freeze.json`。另13个PBSi已知允许组合余项独立保存在`remaining-pbsi.json`并以exploratory目标复验，26语言均未实现，不占702或900，也没有因为安全拒绝而算成功。封存198仍不由本开发工具读取。

命令：`node tools/naming-major-acceptance/contract-test.mjs`；`node tools/naming-major-acceptance/materialize.mjs`（不跑产品，只做数据归一/图合法性）；`node tools/naming-major-acceptance/probe-baseline.mjs <证据JSON路径>`（设置NAMING_BASELINE_ROOT可指定独立旧版源码，排除全部holdout）；然后用 `materialize.mjs --baseline <该证据JSON>` 保留实际旧输出；最后 `validate.mjs`。正式关口用 `--release`，必须满足900结构及逐包逐语言role/split配额和规范答案，不会因一个小数据集自身校验成功就放行。当前应失败，不能标产品正确。

同一canonical正式结构只计一次，跨包用途/重复来源保留在crossPackages/duplicateSources；两个已核答案发生冲突会报错，不自动判为等价。population=coverage的额外正确样本保留验证但不挤占正式预算。保留集一旦运行引擎或参与调规则即不得继续作为未暴露holdout。

本文件是进行中的里程碑记录，不是最终交付或缩减范围。产品内部信息合同由 `docs/naming-major-interfaces.md` 管理，case输入记录 `chemicalInterfaceVersion=1`。复验入口、真实MOL门槛和外部基线/解析器依赖见`tools/naming-major-acceptance/README.md`。

2026-10-31首次独立评估后，产品修复另冻结为`product-freeze-rule7-2.json`，SHA-256为`5ac802b9f391c0684a3ef63ac1a37112e11b2d5e69311ed69826279f5ef9ced2`，931个产品文件实际核对无变化。最终开发运行811案例=702正式+109额外覆盖；正式英文558正名/132正常边界拒绝/12模型门槛，中文551正名/7未实现/132边界/12门槛，新增仍为420/419。1519个正式故意错答案无放行、11136次正式存储重排无差异、0异常、运行前后源哈希未变；`complete=false`。其中I01原先拼写型英文负控和空中文负控被独立改为S→O、Na→K真实结构错误答案，旧草稿保留，1516次的先前运行也保留而不覆盖。

109个额外覆盖单列为EN107正名/2正常拒绝、ZH106正名/3拒绝；290个错误答案无漏、1744次重排无差异。原始运行器给出的coverage相对旧版增量仅是后验开发观察，不计900、不与正式新增相加、不算新盲成功。13个PBSi允许组合余项仍独立双语未实现，208次重排无差异，没有改角色来提高通过率。12模型门槛的真实导入/断连图保护虽已执行，仍不代表其模型和命名能力完成。

正式900现有900个不同图的可核来源索引，各包逐语言role/split预算无错误，见[formal900-population-freeze2-final.json](https://github.com/Nanamiwww/OpenDraw/blob/237f06768d78450559a8586b26a71f7659c1e52f/docs/m0/formal900-population-freeze2-final.json)、[combination-matrix-freeze2-final.json](https://github.com/Nanamiwww/OpenDraw/blob/237f06768d78450559a8586b26a71f7659c1e52f/docs/m0/combination-matrix-freeze2-final.json)和[final-population-and-combinations-freeze2-final.md](https://github.com/Nanamiwww/OpenDraw/blob/237f06768d78450559a8586b26a71f7659c1e52f/docs/m0/final-population-and-combinations-freeze2-final.md)。702当前开发快照与原198逐字节快照随源码放在`tools/naming-major-acceptance/evaluated-populations/`，并有明确当前暴露sidecar。原198的历史字段未改，不能据其历史`engineRun=false`再称未暴露保留集。原首次字面对照与规范裁定分开保存；后续修复复跑是已暴露复验，不覆盖首轮成绩。

900原始资料的发布级metadata检查仍有18条错误：15个中文oracle未核/draft，以及其中3个待核正名缺故意错答案。它们是元数据检查项数，不是18个产品错名；已暴露规范裁定也不会偷偷改原封存标签。7中文开发未实现和12模型门槛之外的组合欠项仍须看逐包矩阵和独立评估记录，不能写900已全部完成或18类全覆盖。本统一层未执行真实Windows EXE、Office或缩放操作。

原198/120随后在freeze2执行的已暴露后验复验另见[exposed-replay-freeze2.md](https://github.com/Nanamiwww/OpenDraw/blob/237f06768d78450559a8586b26a71f7659c1e52f/docs/m0/exposed-replay-freeze2.md) / [JSON](https://github.com/Nanamiwww/OpenDraw/blob/237f06768d78450559a8586b26a71f7659c1e52f/docs/m0/exposed-replay-freeze2.json)，不是新盲；首次原分数、原预期和角色均未改。原198严格字面对照EN86正名/74差异/2未实现，ZH57正名/88差异/11未实现/6有名未核，其他边界/模型项见附表；差异须独立核定，不能直接算同数产品错名。原120未知规范标签仍保留，修好的结构不能据当前输出回填原oracle。两项严格运行均保exit1，但程序异常0、sourceChanged[]、错误答案放行0、重排差异0；15个改变语言结果逐条保before/after。

最终冻结3的实际结果另见[final-m0-freeze3-summary.md](https://github.com/Nanamiwww/OpenDraw/blob/237f06768d78450559a8586b26a71f7659c1e52f/docs/m0/final-m0-freeze3-summary.md) / [JSON](https://github.com/Nanamiwww/OpenDraw/blob/237f06768d78450559a8586b26a71f7659c1e52f/docs/m0/final-m0-freeze3-summary.json)及[formal900-population-freeze3-final.json](https://github.com/Nanamiwww/OpenDraw/blob/237f06768d78450559a8586b26a71f7659c1e52f/docs/m0/formal900-population-freeze3-final.json)。本轮两条中文硫酰二胺按独立CCS N母体一般名已闭环，正式中文553正确、5未实现；额外覆盖新增独立9例，现118。旧freeze2统计保留为历史快照，不作当前结果。其余5规范缺口、13PBSi组合及12模型门槛继续明确未完成。

最终冻结3的实际结果另见[final-m0-freeze3-summary.md](https://github.com/Nanamiwww/OpenDraw/blob/237f06768d78450559a8586b26a71f7659c1e52f/docs/m0/final-m0-freeze3-summary.md) / [JSON](https://github.com/Nanamiwww/OpenDraw/blob/237f06768d78450559a8586b26a71f7659c1e52f/docs/m0/final-m0-freeze3-summary.json)及[formal900-population-freeze3-final-2.json](https://github.com/Nanamiwww/OpenDraw/blob/237f06768d78450559a8586b26a71f7659c1e52f/docs/m0/formal900-population-freeze3-final-2.json)。本轮两条中文硫酰二胺按独立CCS N母体一般名已闭环，正式中文553正确、5未实现；额外覆盖新增独立9例，现118。旧freeze2统计保留为历史快照，不作当前结果。其余5规范缺口、13PBSi组合及12模型门槛继续明确未完成。

最终冻结4实际结果见`final-m0-freeze4-summary.md/json`及`formal900-population-freeze4-final.json`。824=702+122，正式558EN/553ZH，5CN与12模型门槛仍未完成；1524正式坏答案与11136重排无漏/差，新增仍420/421。原13单列EN10/ZH7，其中一条双语旧control恢复，单列9/6不加正式增量；剩3P/6CN是具体规范缺口。198/120最新已暴露重放是后验复验，原封存/首轮不改，不能再称新盲。freeze1/2/3的旧快照保历史，不替代本冻结。
