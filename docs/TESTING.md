# 测试

## 图文手册和命名菜单

运行 `node tools/test-arrow-inspector.cjs`，在 240、296、400、560 px 宽度下检查箭头属性、上下条件、调转与撤销。窄侧栏还应检查电荷、键级、文字格式和多选排列。用长文件名和记录名打开“最近打开”和右键菜单，确认悬停可读全名、子菜单可见。打印手册时检查第 1 节的标注避开“＋”，第 16、34、39 节的模板名、图片格式和 UTF-8 不被拆开。

`test-inspector-chemistry.cjs` 在导出窗口中依次选择 V2000、自动和 V3000，比较按钮状态、提示与实际写出的结果。覆盖含配位键的铂配合物、多条记录中仅部分需要 V3000、超出计数或坐标范围及普通结构。切回其他格式后应恢复可用状态。另测首次创建记录和追加字段，字段名按 Enter 后立即输入批号，确认首字母完整保留。

在安装 Playwright 与 Chrome 的环境中运行 `node tools/test-manual.cjs`。测试加载随包图稿，右键执行两种命名，打开二级菜单与工作台，并检查手册的搜索、放大、关闭与图片解码。它还逐项比对普通窗口与嵌入窗口的菜单、绘图工具、模板和样式名称。名称覆盖检查不能代替操作验证。

`tools/test-manual.cjs` 还检查正文链接、搜索后跳转与返回、8 个记录字段名和 4 个 MCP 工具名的复制。测试以模拟接口验证复制内容与剪贴板不可用时的文本选择，不修改系统剪贴板。

修改手册后请生成独立 HTML，断网打开并检查打印预览。核对图中编号、点击位置、目录与正文跳转及分页。确认窄屏和打印时字段名、工具名可完整选取。截图使用公开示例或合成数据，避免包含个人路径和最近打开的文件。

运行 `node tools/test-inspector-chemistry.cjs`，在窄窗口检查模板搜索和收藏、原子自由基、质量单位及配位字段提示。对同属一条记录的 Na⁺ 和 Cl⁻，分别按记录和按连通结构导出 SDF，将预览的记录数、记录名与数据字段数和重新读取的结果对照。另测部分选区、超长字段、过期身份标识和不可拆分的声明。

测试结果只覆盖对应输入，不代表全部化学命名正确或所有 Office 环境均兼容。以下命令在源码根目录执行，输出放在被 `.gitignore` 排除的 `.test-output` 下；重复运行需选择新的输出目录。

## Node 化学与排版

### 规则 20

```text
node tools/test-naming-r20.mjs
node tools/test-examples-r20.mjs
node tools/test-integrity-r20.mjs
node tools/test-recovery-r20.mjs
node tools/test-name-placement-r20.mjs
```

第一项从 SMILES 生成绘图、记录和命名输入，核对完整中英文名称与原子重排结果。可加 `--baseline <规则19源码目录>` 在同一输入与相同命名方式下比较。用 `--opsin <本地OPSIN-2.10.0-JAR路径>` 调用 Java 反解标记为可反解的英文名称。OPSIN 通过不代表中文名或首选名已经审定。

| 定向用例 | 双语正例 | 其中规则 19 缺中文名 | 拒命用例 |
| --- | ---: | ---: | ---: |
| 材料 | 381 | 331 | 9 |
| 有机官能团和试剂 | 438 | 434 | 13 |
| 无机和配位 | 359 | 357 | 11 |
| 核苷和核苷酸 | 1,216 | 1,139 | 13 |
| 氨基酸和肽 | 231 | 194 | 9 |
| 合计 | 2,625 | 2,455 | 55 |

前 3 组采用系统命名，后 2 组采用生化专用名。按规范化异构 SMILES 去重后有 2,625 个正例，其中 2,423 个在规则 19 的对应模式下两种语言均未返回名称。这组用例专为检查规则变化而构造，不能据此推算任意化合物的覆盖率。

材料、有机官能团和试剂、氨基酸和肽三组共 1,050 个英文名，使用 OPSIN 反解后逐一比较规范化结构。氨基酸衍生物的检查包括环氮与酰胺氮的取代位置，以及中性单酯的游离羧基。核苷与核苷酸中 6 个用例另有 ChEBI 的 InChIKey 对照，例如 [5-溴-2′-脱氧尿苷](https://www.ebi.ac.uk/chebi/CHEBI%3A472552)。条目编号见 `tools/rule20/nucleotides.mjs`。

`test-examples-r20.mjs` 比较 8 个随包结构、[使用说明](naming-143.md)和 MCP 的双语输出。另以合成的单中心连接表逐个验证 86 个配体模式能否进入命名流程。后者使用库内模式构造输入，不计作独立参考结构。稠环位次以 [IUPAC 稠环编号规则](https://iupac.qmul.ac.uk/fusedring/)及 OPSIN 2.10.0 解析母体所得的原子位次为依据，运行时使用仓库内的连接表，不调用 Java。

其余脚本覆盖 MOL 的 SUP 标签与实际子图不符、真实原子的显示别名、数字开头的标签、SDF 分隔符和保留字、超长记录名与 Unicode 边界、越界电荷与氢数、盐酸盐误判、文档 ID 边界、恢复索引损坏和批量文字放置。放置耗时只包含布局，不含命名计算和界面绘制。

### 既有结构与排版

运行 `node tools/test-gallery.mjs` 核对[命名案例库](../examples/naming/README.md)的六组 24 例。每组四个结构，材料、同位素标记、试剂和配位化合物采用系统命名，核苷酸和短肽采用生化专用名。[首页三例](../examples/naming/showcase.chemdoc)均采用系统命名，单独核对。

`node tools/test-caption-layout.mjs` 核对同位素和离子排版、字符样式、旋转、箭头标注和模板的立体信息边界。`node tools/test_scientific_text_exports.mjs` 分别读取 SVG、EMF 与 CDXML 的文字属性。`node tools/test-caption-editor.cjs` 需要 Playwright 和 Chrome，用实际键盘检查选区、重复字符、撤销和重做。

规则 19 四个专项可分别运行 `node tools/test-covalent-reagents-r19.mjs`、`node tools/test-materials-r19.mjs`、`node tools/test-coordination-rule19.mjs`、`node tools/test-nucleosides-r19.mjs`。各专项同时覆盖正例和接近适用边界的结构。MCP 的双语结果用 `node tools/test-mcp-chemistry.mjs` 核对。[示例与适用边界](naming-142.md)

本地 MCP 的独立入口有两组回归，可分别执行 `node tools/test-mcp-chemistry.mjs` 和 `node tools/test-mcp-stdio.mjs`。后者启动真实子进程。发布时另用解压后的 `runtime/node.exe`、`mcp/server.mjs` 和实际 MCP 客户端，分别验证发现、调用和退出。测试数据使用合成结构。

[1.0.41 命名规则 17](naming-141-r17.md) 涵盖六个方向的 42 项提案。以下五个专项可从源码根目录运行。材料专项可另传一个本地 OPSIN 2.10 JAR 路径，检查适用英文名的结构反解析。[材料核对方法](materials-r17.md#核对方法)

```text
node tools/test-materials-r17.mjs
node tools/test-electron-coordination-17.mjs
node tools/test-biochemical-r17.mjs
node tools/test-solvent-electrolyte-revision17.mjs
node tools/test-record-declarations-revision17.mjs
```

Node.js 24；普通命名测试不需要安装额外 npm 包：

```text
node tools/test_naming.mjs
node tools/test_masses.mjs
node --test tools/test_export_integrity.mjs tools/test_relative_stereo_edits.mjs
node tools/test_molfile_v3000.mjs
node tools/test_template_atoms.mjs
node tools/test_aromatic_nh.mjs
node tools/test_naming_materials.mjs
node tools/test_naming_functional141.mjs
node tools/test-radicals-solvates-141.mjs
node tools/test_biochemical_names.mjs
node tools/test-coordination-141.mjs
node tools/test-naming-cumulenes.mjs
node tools/naming-major-acceptance/test-zh-compound-prefixes.mjs
node tools/naming-major-acceptance/test-halometalates.mjs
node tools/test_solvate_relative.mjs
node tools/repair129/test-reference-metadata.mjs
```

真实前端测试需要 Playwright 1.62.1 和 Windows 上已安装的 Edge。`npm install --ignore-scripts` 安装开发依赖；`package.json` 的 `private` 只用于避免误发到 npm，不限制 GitHub 上的 MIT 源码使用。

```text
node tools/test_startup_file.cjs
node tools/test_save_revision.cjs
node tools/test-workbench-r20.cjs
node tools/repair135/test-file-associations.cjs --source . --out .test-output/associations-1.json
node tools/repair129/test-frontend-transactions.cjs --source . --out .test-output/transactions-1.json
node tools/repair136/test-tabs.cjs . .test-output/multitab-1
node tools/repair139/test-layout.cjs . .test-output/layout-1
node tools/repair137/test-tabs.cjs . .test-output/tabs-1
node tools/test_naming_native_payload.cjs capture .test-output/payload-1
```

工作台测试默认使用 Chrome，设置 `OPENDRAW_BROWSER=msedge` 可改用 Edge。检查命名中、鼠标与键盘选中、取消、结果过期、复制和导出期间的文档切换、批量插入及撤销。旧版单文档用例保留原始输入，按多标签页逻辑分别检查打开后的目标、切回的源文档以及关闭时的保存决策。

启动提示测试用模拟的 Windows 设置接口，检查文件和 Office 关联共用一条提示、焦点保持、主动确认、延迟返回、提示仍在时退出，以及关闭工作台后没有设置对话框自行弹出。实机检查时在新的测试配置中打开 `rule-19.chemdoc`，直接进入命名工作台。关闭工作台和主窗口，确认无需处理关联设置。不要更改现有默认应用或 Office 注册信息。

测试从普通 `playwright` 包解析依赖。已有的 `PLAYWRIGHT_MODULE` / `OPENDRAW_PLAYWRIGHT_PATH` 参数仍可使用。部分历史脚本需要额外指定参数，先读其开头或目录说明。所有后台浏览器测试须与原生 EXE、真实 Office 分开记结果。

## Windows Go 与合成预览

```powershell
go test -count=1 ./...
go test -count=1 -tags desktop,production ./...
go test -count=1 -tags desktop,production github.com/wailsapp/wails/v2/internal/frontend/desktop/windows
go vet -tags desktop,production ./...
```

第三条命令单独覆盖本地 Wails 模块。测试模拟 WebView2 主进程退出时的消息顺序，检查后续焦点事件不会调用失效的控制器。主模块用替身验证取消、用户选择重试、启动失败和 Office 嵌入场景。两项都不会触发真实的浏览器崩溃。

可选的预览转换和缓存检查使用合成图稿。

```powershell
node tools/gen_preview_quality.mjs
$env:OPENDRAW_PREVIEW_SOURCE = (Resolve-Path 'testdata/ole/quality127.emf').Path
$env:OPENDRAW_PREVIEW_OUTPUT = Join-Path (Get-Location) '.test-output/preview-1'
go test -count=1 -run 'TestPreview(Conversion|Cache)Proof' .
```

Go内存对象载荷测试校验当前前端模块哈希。修改前端后，必须通过实际页面重新capture，不能只改旧JSON里的版本号/哈希来让测试通过。可用 `OPENDRAW_NAMING_PAYLOAD_INPUT` 指向capture结果，`OPENDRAW_NAMING_PAYLOAD_OUTPUT` 指向新的Go返回JSON；之后用载荷脚本的reload模式验证回读。

Go文件关联单元测试使用专用临时测试子键并清理，不应指向真实Classes键。真实Word/PPT诊断、系统关联切换和桌面操作不是以上后台测试的替代品；应使用独立测试文档，且不要把产生的用户路径、窗口信息或截图提交到公开仓库。

Windows 的 TestDocumentRevisionProcesses 使用两个测试进程打开同一份临时文档，检查第二次保存会报告版本冲突。前端文件保留仓库原始字节，可在开启 core.autocrlf 的新检出目录中重复运行 TestNamingFrontendPayloadInMemory，核对实际 JS 与捕获记录。

规则 18 的化学回归入口为 `node tools/test-chemistry-audit-r18.mjs`，缩写连接原子的同位素、电子态和文件回读用 `node tools/test-abbreviation-anchors.mjs` 核对。编辑器回归使用 `node tools/test-audit-editor.cjs`，需要 Playwright 和本机 Chrome，使用合成结构检查名称过期、缩写展开、多指编辑撤销及保存回执到达前的撤销与关闭。

## 桌面互操作回读

- 在真实 Word 或 PowerPoint 中粘贴一个合成可编辑对象，例如四个重原子的结构。另存文档，双击对象增添一个碳原子，点击“更新文档”并关闭嵌入编辑器。在宿主中保存并关闭文件，再重新打开。检查宿主显示的预览，然后再次双击，确认第五个原子和相连的化学键都在。用自动化验收时，分别覆盖编辑期间控制程序阻塞等待和持续读取 Word 状态的情形。编辑器退出后连续调用 Word 的 `Document.Save()` 与 `Document.Close(0)`，然后独立读取磁盘文件中的嵌入结构和 EMF 预览。
- 在 OpenDraw 中绘制无反应箭头、双电子弯箭和单电子鱼钩箭头，加入方向相反及向另一侧弯曲的样例。导出 CDXML，在目标化学绘图软件中重新打开。逐一核对交叉标记、曲线方向，以及双边和单边箭头头部。记录读取程序的名称和版本。
