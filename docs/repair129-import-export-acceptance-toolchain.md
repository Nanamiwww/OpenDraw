# 1.0.29 导入、Unicode、验收工具与工具链修复

本轮仅修复合并审计确认的问题，不扩展命名范围。本文记录源码审查和已实际执行的后台测试；桌面验收进行中，最终EXE、Word/PPT、125%/150%和诊断中断清理结果见外部交付报告。隔离前端、离线OPSIN及Windows内存COM均不能代替真实Office验收。

产品绑定冻结3：932个产品输入，清单SHA-256 `552c04e960f7f536c7a1a6f6f27c7cb881a866d490537c135da375cc5789b330`。候选EXE为19,850,240字节，SHA-256 `14f9e8446fa8a5ddf8a61cb1843edb94f1f6e310245b9906dee8115f6374e3d7`；45项完整前端资源的字节在该EXE内静态核验。本文的文档更新不修改产品输入；最终源码ZIP解压重编和哈希比较由外部交付记录给出，不在源码中预填结果。

## IMPORT-28-01：损坏MOL/SDF不能静默改图

旧解析器将缺行、非法端点等当成可继续的输入，导致误建原子或丢键。现在`frontend/dist/js/molfile.js`的`parseMolfile`、`parseMolfileV3000`统一通过`invalidMol`标记完整性错误：核对计数、原子坐标与编号、键端点/重复/自连接、结束标记、属性引用以及V3000块、列表和续行。声明计数之外的额外原子/键行、块外连接记录也拒绝。

`frontend/dist/js/io.js`遇完整性错误不再交给RDKit“修复”为另一张图。多记录SDF按原文件序号报告成功/跳过及原因；单记录失败或所有记录失败时清楚返回失败。RDKit冷启动状态单独处理，不记为正常化学拒绝。

最终专项54/54满足断言；同54条件的旧源码46项不满足。正常V2000/V3000、编号/属性引用错误、冷/暖RDKit以及混合有效/损坏SDF均在控制内。原有MOL/V3000回归首轮131/132的日志保留：仅将“非空但无结构的数据记录2被默默省略”的旧统计期望修为明确报告记录2及3，读入的两个有效结构不变，复跑132/132。依据见`tools/repair129/changed-test-expectations.json`；没有放宽原子或键期望。

## IMPORT-28-02：异常SMILES有限返回

旧实现对`C%(1`等找不到右括号时取得`-1`，继而将读取位置设回0，循环无法完成。`frontend/dist/js/smiles.js:parseSmiles`现在检查扩展环号右括号、数字格式和读取位置必须前进；拒绝未闭合分支、空/错位分支、末尾孤键、非法环闭合、自连接/重复键及不一致的环端键型。`/`和`\\`在比较单键键级时仍视为单键，不因两个方向符号不同而误拒绝合法环。

有限读取边界为字符串200,000字符、10,000原子、20,000键、分支深度256；扩展环号`%(...)`接受1至5位数字，`%nn`为两位数字。这是当前解析边界，不宣称覆盖所有SMILES方言。已关闭的环号从开放表删除，保留合法复用，例如`C1CC1C1CC1`及`C%12CC%12.C%12CC%12`。

最终专项42/42：21个合法/异常输入分别经过真实最小解析器和产品导入路径。每次在自建子进程完成启动后给600ms看门狗，30秒启动超时另列；超时不是正常拒绝。同条件旧源码12项不满足，包含看门狗捕获的未返回与非法输入被接受；这些旧失败不能算产品通过。

## EXPORT-28-01：UTF-16代理对与字符宽度

旧EMF文字循环按Unicode码点迭代，却只写每个码点的首个UTF-16单元，截断补充平面字符。`frontend/dist/js/emf.js`现在把每个码点的全部UTF-16单元写入`EMR_EXTTEXTOUTW`，`nChars`和`dx`均按单元计数；代理对的完整进位放在首单元，次单元为0，后续文字起点不变。现有Unicode下标转普通数字的分段仍保留完整代理对。

`frontend/dist/js/textmetrics.js:isWide`补充CJK扩展区，缺少浏览器画布测量时按一个汉字方格计宽。数据不截断与某台Office的字体是否显示该字符是不同检查。

最终专项49/49，同49条件旧源码33项不满足。四种字体和六组文字覆盖`𫫇唑`、`噁唑`、`A𫫇B`、连续/混合补充字符、普通拉丁字及下标；逐条核对Doc JSON、SVG实际文本、EMF解码、代理对完整性及`dx`数量，另有补充CJK计宽控制。`AUDIT_129`的下划线按现有化学下标规则处理，不要求SVG内部原字符串逐字不分段。初始误把SVG的`title`计入文字、未设置真实`captionFont`等测试断言错误已纠正，原失败日志保留；没有改产品迎合断言。原EMF回归540字形、220下标、5字体、4样式通过，数量是检查数，不是分子数。

## TEST-28-01：OPSIN必须读取实际候选名

`tools/naming-major-acceptance/opsin-input.mjs:selectOpsinEntries`明确区分当前统一输出`languages.en.result`、旧直接输出、独立期望、历史基线与纯oracle清单。`observed`始终记为`baseline-output`；缺候选、未知/歧义schema、重复ID、缺结构和中断结果会报错，不默默只验证期望名。明确的oracle清单可单独校验期望，但输出计数必须表明候选名为0，不得当作产品验证。未执行和正常拒绝也分别记录。

显式输入合同：

```json
{"schemaVersion":"opendraw.opsin-input.v1","rows":[{"id":"example","input":{"smiles":"CC(=N)N"},"independentExpected":{"name":"ethanimidamide"},"actual":{"ok":true,"name":"ethanimidamide"},"baseline":{"ok":false,"reason":"previously unsupported"}}]}
```

`opsin-offline.mjs`保留每种名称的标签和原始结果；非基线名称无法反解或反解图不同返回非零码。9/9适配器测试包括真实本地Java17/OPSIN2.9执行：对`CC(=N)N`故意提供候选`ethane`，独立期望仍为正确名称，必须读到候选、报告`graph-difference`并退出1；正确候选精确对应。同条件旧源码4项不满足。这里的错误候选是测试夹具，不是产品曾输出该答案；结构反解相同也不证明PIN或中文规范。

## TEST-28-02：异常、中断、缺结果不等于正确拒绝

旧分类器将一般`ok=false`按拒绝处理，可能把异常、取消或缺失结果计为正确拒绝。旧验收器与major验收器现共用`tools/naming-major-acceptance/result-contract.mjs:executionState`：程序异常为`program-error`，超时/取消/终止为`interrupted`，缺结果、缺合法布尔`ok`、成功却无名字、拒绝却无有效原因为`missing-result`；仅完整的`{ok:false,reason}`可按预期判为化学拒绝。

120/120检查覆盖两分类器、两语言、正例和拒绝目标，并保留正常名称/正常拒绝控制；同条件旧源码54项不满足。该数为合同组合检查数，不是120种化合物。修复并不把所有未完成结果变成化学错误，也不把拒绝算新增命名成功。

## TEST-28-03：移除不保语义的中文归一化

`tools/naming-acceptance/classify.mjs`移除全局“酚→醇”及删除轴描述符的规则。没有模型或独立依据时记`unconfirmed`，不自动判变体等价。原有有依据的逐例备选名与有限规则保留；单核括号规则仍限制在可消歧范围，不放行“二(十二基)”与“二十二基”这类不同含义。

9/9检查包括甲酚/甲醇、不应省去的描述符、磷烷/硅烷数词反例和正确控制；同条件旧源码3项不满足。旧47项分类器自测首次46/47记录保留，T39的轴模型边界由`variant`修为`unconfirmed`后47/47；这是收紧验收合同，没有修改引擎化学gold或增加增强立体支持。

“坏答案0漏”统一称为**分类器反例字符串自测**。它与真实原子/键顺序重排、结构扰动和引擎正确性不是同一种证据。最终命名824条/822唯一规范图的原5项中文未实现和模型门槛仍使`complete=false`，详见[repair129-final-naming-results.md](https://github.com/Nanamiwww/OpenDraw/blob/237f06768d78450559a8586b26a71f7659c1e52f/docs/repair129-final-naming-results.md) / [JSON](https://github.com/Nanamiwww/OpenDraw/blob/237f06768d78450559a8586b26a71f7659c1e52f/docs/repair129-final-naming-results.json)，不因本工具专项138/138就改写为全绿。

## DEP-28-01：实际更新Go工具链

旧EXE元信息为Go1.24.7。官方[GO-2026-4340](https://pkg.go.dev/vuln/GO-2026-4340)列出的受影响范围包括该版本；审计确认PubChem HTTPS调用到相关TLS握手路径，未构造攻击或观察到泄露，不称远程代码执行。

2026-10-31按[官方发布页](https://go.dev/dl/)和[支持政策](https://go.dev/doc/devel/release#policy)取得当前受支持的Go1.27.3 Windows/amd64便携工具链。官方ZIP为79,010,309字节，SHA-256 `f26081f438319757f8a1b46d7d0b2c5ec7583d4038e485e0aa725cfde7885fff`；实际`go.exe` SHA-256 `83b7ba66215e696414fa49462d0db2da4f4cf15c7bebd42f0b189fa04866999d`，版本输出`go version go1.27.3 windows/amd64`。只置于任务工作区，未更改系统PATH或运行安装器。`go.mod`约定及候选EXE构建元信息均已更新，详情见[BUILD-1.0.29.md](https://github.com/Nanamiwww/OpenDraw/blob/237f06768d78450559a8586b26a71f7659c1e52f/docs/BUILD-1.0.29.md)。

冻结3下普通和`desktop`构建各有64个顶层/114个含子测试、2个包通过，均0失败/0跳过；`go vet`通过。不能将两个构建重复计算为228个独立场景。首次受本机网络许可限制的HTTPS测试服务器失败日志保留，同断言在许可允许的后台环境重跑通过。未声称完成所有依赖漏洞扫描，也未把构建成功当作实际EXE/Office验证。

## 可重复命令和原始证据

在源码根目录使用本地Node。所有输出目录必须是全新位置；测试自行拒绝覆盖。导入导出测试仅对其自建子进程使用看门狗，不结束用户进程。适配器实测另需本地Java/OPSIN，路径要求见测试文件；这些工具二进制、缓存及规范PDF不打入源码包。

```text
node tools/repair129/test-import-export.mjs --source=<源码根目录> --out=<全新目录>
node tools/repair129/test-acceptance-tools.mjs --source=<源码根目录> --out=<全新目录>
node tools/test_molfile_v3000.mjs
node tools/naming-acceptance/classifier-test.mjs
```

工作证据以`work/repair129/`为共同前缀，外部交付按实际打包路径索引：

| 原始结果 | SHA-256 | 实际含义 |
| --- | --- | --- |
| `import-export-evidence/freeze3-final/results.json` | `aa476d75c2e08bae3a255f2ff1bd014753b7a6f08911fb15a1ac544585cf567a` | 最终145/145，相关源码前后hash相同 |
| `import-export-evidence/baseline128-matching-final/results.json` | `4436a75a44664f79d6b01996bee99991f67d128cc9b08daacad73be195363690` | 同145条件旧版91项不满足，是失败复现 |
| `acceptance-evidence/freeze2-final/results.json` | `75b3c38b30eef20602dbb180f8a1aa92f026765232f1413c81b897a77f2ba22d` | 工具138/138，后续工具源码未改变，不伪记为freeze3重跑 |
| `acceptance-evidence/baseline128/results.json` | `5aeffcdabbb38b8bf55412a1a0ffa24d844b34e3e1c46e272da62679e33baccf` | 同138条件旧版61项不满足 |
| `toolchain/verified-toolchain.json` | `5e5fc6cf0a2749879c8fb3f7d06ffe4d6b6b36f893aad72ec3274b53c206744e` | 官方下载/归档/实际go.exe逐项校验 |
| `backend-evidence/full-Go-freeze3-summary.json` | `a9ceb7f333ce36658add29340207b839afba01ae628d31f4c9c7403dd65c8cf6` | 两构建测试、vet和源指纹，无Office结论 |

原始测试首次失败、旧版复现、历史审计和规范资料均保留。最终真实桌面结论和最终ZIP重编比较只从外部交付报告读取，避免将仍在执行的验收写成源码包内的预定成功。
