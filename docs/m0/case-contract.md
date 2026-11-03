# M0 逐语言验收合同

同构且化学信息相同的正式结构基例只计一次；`id` 是记录标识，换一个id不会产生新基例。`package` 为唯一预算归属；`crossPackages` 只记组合覆盖，不重复计基例。每种语言独立保存 `baselineStatus`、`role`、`expectedStatus`、`normativeExpected`，原始 `observed` 保留，不能把当前引擎名称复制进规范答案。

角色：`target` 范围内必须成名；`control` 已有成名能力；`reject` 明确范围外；`model-gate` 数据关系/立体模型前置。目标拒绝计未实现，不能用拒绝项通过抵消。未独立核名的输出计未确认，不能算正确或新增。新增成功须同时满足目标、基线拒绝和独立核定答案匹配。

程序异常、取消、超时和缺失返回分别记为`program-error`、`interrupted`、`missing-result`，在任何角色下都不能算正确拒绝。只有带正常简短原因的安全拒绝才可计`correct-refusal`。模型门槛仍不可算完成；真实带门槛事实的输入若被猜出名称，记`unexpected-name`。

裸SMILES不能表达AND/OR、相对/外消旋或部分轴立体事实。作者可提供`inputDocument:{format:'mol',text:'完整MOL原文'}`，物化后保留为`input.document`及SHA-256。`gate.executableGuardFixture:true`且实际文档存在时，统一验收执行真实`parseMolfile→addMolToDoc→import-checks→namingInputGroup`；盐与中性组分的裸图安全边界可显式标记`plainDisconnectedGraphMustRefuse:true`。其他仅有裸SMILES的模型门槛注明未执行，不故意拒绝合法的未指定立体名称。文档的普通SMILES投影与其他正式图冲突时会报错，不把增强立体差异悄悄合并，也不靠文件文本哈希多计结构。

`normativeExpected` 为 null 表示规范尚未完成；非空时含 `name`、`acceptedAlternatives`、`sourceRefs`、`reviewState`，其中 verified 必须有实际原文/条款及独立推导记录。`claimPIN` 默认不声明。故意错答案逐语言保存 `name/violation/reason`，不得等于任何正答案。正式发布检查会拒绝无核定答案或无负答案的正式名称案例。

`population` 区分 formal / exploratory / coverage。当前250旧探测是 exploratory、开发集；计划预算和空槽不计实体正式案例。900是最终正式基例建设目标，不是已完成计数或新骨架数。跨包、语言、排列和运行次数都单列。

保留集须按规则族/新骨架/取代模式分离：`split=holdout`，`baselineStatus=not-run`，`exposure.engineRun=false`、`usedForTuning=false`。可以事先只用RDKit验证结构合法性、同构去重，但不能运行命名引擎后仍声称盲测。首次封存评估前的调试暴露会使案例转开发集，须另补保留集；正式首次封存评估本身必须保留一次性评估来源，不在修复后继续称为未暴露盲测。开发工具默认拒绝holdout，不自动读取封存目录。

可执行验证接口为 `tools/naming-major-acceptance/contract.mjs`，自测 `node tools/naming-major-acceptance/contract-test.mjs`。这是验收数据合同，不替代根代理维护的产品内部化学映射合同 `docs/naming-major-interfaces.md`。
