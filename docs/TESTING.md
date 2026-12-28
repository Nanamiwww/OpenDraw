# 测试

## 2.0.0，命名规则 22

### 候选 16F

用 `npm run test:16f` 检查结构、几何、选择、历史和矢量输出。用 `node tools/run-ui-tests.mjs 16f` 在隔离的浏览器配置中实际按键、拖动、保存并回读。查看同一任务在后一版本中的结果时，应保留旧图和旧清单。

| 入口 | 检查要点 |
|---|---|
| Z 与环工具 | 在链中段改变方向，回退一段，复用新增碳数。检查两端三键、相邻游离原子、键上线型、椅式侧链和手性标记。 |
| 拼接结构 | 从两张六元环分别生成联环、螺环、稠合环。用两个普通苯环的双键共边生成萘。检查化学身份、固定端、超价拒绝、撤销和保存重开后的 SVG。 |
| 选择与变换 | 对多步反应图比较预览及落选对象。验证 Tab 顺序、按住方向键与分次按键、按 Esc 恢复、旋转固定点、构型和透视坐标。 |
| 拖合原子 | 将乙烷末端拖向新戊烷中心或醚氧，检查预警、松手回退和拖向其他落点。检查重叠楔键、不同键级、相邻端点、缩短正常键与重做栈。先选原子再拖到醚氧，确认保留两个独立片段、只显示一条拖合提示，保存重开后的 SVG 与原图一致。 |
| 图稿切换 | 用 `test_16f_notices_ui.cjs` 复查旧提示在更换图稿、选区、撤销和按钮移除后失效。 |
| 元素与编号 | 在“全部工具”核对十语元素名、悬停按键和命令搜索。对二甲苯同时改两端，再试不相容的连接。复制时区分自动编号、手写文字与反应条件。 |
| 文字、键线与交换 | 复核缩写净空、交点的前景键、手动层次的最低读取器。比较 1,800 与 1,801 根键，检查额外密集交点、深色画布和保存重开后的 SVG。核对 CDX 与 CDXML 字符集和条件归属。 |
| 反应 | 修改一组条件并联动排版，检查未改步骤、模板搜索、一次撤销、预览取消、换图和换行后的投料归属。 |
| 数值 | 分别输入小数点、小数逗号、负值与非法分隔符，用变换后的坐标或计算结果核对。 |

用 `tools/test-uv-import.mjs` 检查发射扫描的仪器头和列名，检查型号、点数、波长单位与扫描类别的矛盾。用冒号、制表符和对齐空格分别给出扫描起点和终点，核对文件、批量与文本入口。用 `tools/test-calculation-pairs.mjs` 和 `tools/test-calculations-ui.cjs` 复核 ORCA 读取、末行结束标记和互相矛盾的声明。历史读取器与保护字段见[原生图稿回读](LEGACY_ROUNDTRIP.md)。

界面回归不能替代原生 Office 激活、实机 ChemDraw 往返和签名验证。应另列 Windows 自有桌面、临时存储回放、宿主打开及原生双击编辑的实测范围。

### 候选 16E

在仓库根目录运行 `npm run test:16e` 检查绘图决策、方向与构型、反应环系、缩写和矢量输出。用 `node tools/run-ui-tests.mjs 16e` 通过独立的本地 Chrome 测试配置操作编辑器。界面测试使用随附示例或从空白画布起笔。按键、菜单和鼠标完成实际操作，读取文档模型、渲染层及下载的文件核对结果。

| 场景 | 可复查的结果 |
| --- | --- |
| Z 指定链长、外接环和吡啶 | 正反向拖到末端炔碳，核对碳数、氢数和键角。检查外接环误碰其他结构时图稿、SVG 和撤销栈不变，以及可用的普通交叉和稠合 |
| 键与原子连线定向 | 对照带实楔和虚楔的透视图，检查实际键端、锁定位置、立体标识与再导出的 SVG |
| 多步条件与排版 | 各步收率、附注、时间及样式独立保留。苯与苯酚采用不同交替双键画法时，环心落在同一基线 |
| 缩写与交换 | 检查 Boc 和 TBS 的展开身份、反应映射保护、CDX 与 CDXML 的双端连接顺序、选区断口氢数、45° 和近竖直箭头两侧的字段、试剂角色与局部样式。核对反向箭头的导出提示，再故意交换角色和改动映射位点 |
| 单步 RXN | 在画布调转箭头，分别预览、下载和重开 V2000 与 V3000。运行 `node tools/test-exchange-integrity.mjs`，检查手绘、无映射、稀疏映射、试剂、保存中撤销和旧方向文件，另设同元素位点互换的反例 |
| 键盘与语言 | 比较热点编辑与选区微移，检查十语下精确旋转的命令图标、批量条件和窄窗口排版 |
| 交叉键编辑 | 从模板库插入金刚烷，点后景短线并轻拖橡皮擦。打开立方烷，用两档缩放在交点按 2、放实楔、沿前景擦除。核对改动的键、邻接原子、撤销重做和保存重开 |
| 连续擦除 | 用透视手柄倾斜立方烷，缩小至约 154%。以不同速度从交点擦到后景短线，再试着擦到第三根键。分别核对停下、继续、按 Esc 和撤销重做后的完整图稿。拖动中滚动画布时，检查滚动本身不会扩大擦除范围 |
| 复杂图稿 | 检查 85 mm 单栏的多种输出、实际交点、缩写、同位素和键端。交互缓存按全量重绘结果核对 |

可设置 `OD_ABBR_LANGS=1` 对末端缩写预览逐语言检查。浏览器导出、Windows 内存复合存储、Office 文件往返、Office 双击激活以及原生 ChemDraw 往返分别记录。单在 OpenDraw 中回读 CDX、CDXML 不能证明外部应用保留了分栏和字形。

### 候选 16D

重复应用当前期刊样式或自动排版时，图稿内容未变就应保留重做记录。`test-history-pages.mjs` 核对普通图稿与受保护图稿，`test-perspective-ui.cjs` 在透视后切换期刊样式并复查正视键长，`test-reaction-drawing-16d.cjs` 对照单栏预设和自定义宽度。

`test-materials-ui.cjs` 和 `test-clusters-ui.cjs` 逐条下载并重开，要求每个文件只出现一次选择事件。浏览器测试从导航前开始监听文件选择，防止逐次开关事件订阅与 Ctrl+O 竞速。`test-save-recovery-16d-ui.cjs` 分别核对取消、覆盖旧选择、读取失败、控件清理及不同文稿的恢复记录。

用 `test-group-labels.cjs` 核对多连接点缩写。CH₂CH₂O 的末端键应从 O 伸出，切换字号后仍需为文字留出空间。核对斜键、双次镜像、闭环展开、末端为 CH₂ 的另一种连接顺序，以及作者明确指定的反向拼写。重复应用同一预设，重做记录应保留。另测 5 份图稿在 3 种期刊样式下的整页和选区操作，核对朝内的 C–F 键、手调的不等长两臂、旧稿、带支链的氧端及极短末端。检查样式切换、保存及重开后的方向、可见线长、主链键长、结构标识和历史位置。`test-stereo-transform-16d.mjs` 把缩写旁的两种双键取向及实楔、虚楔分别与逐原子图比较，在 9 套样式和原生重开后复查异构 SMILES、InChI 及键线起点。

用 `test-journal-ui.cjs` 同时选择标准键长和待缩放的两份结构，核对符号、弯箭头、外框和成组标注。前者应保持原位，后者应跟随结构。

`test-template-ink-16d.mjs` 在 9 套样式下改变羰基键角、朝向和画键顺序，对比完整绘图和只导出 C=O 时的端点。逐根检查交点及氧标签留白。另测 500 种模板与连接位置组合。

`tools/fixtures/wedge-reaction-legacy.json` 来自修复前的开发快照，已用 16C 源码复核其索引和 RXN。反应物三个键角均为 120°，从同一碳出发的实楔和虚楔无法确定唯一构型，产物只含一根实楔。旧索引把反应物写成 OC(F)Cl。运行 `test-reaction-catalog.mjs` 检查旧记录与备份，再用 `test-reaction-library-ui.cjs` 在临时 IndexedDB 核对旧键冲突、新增记录和事务回滚。请勿对个人资料库注入测试记录。

`test-stereo-transform-16d.mjs` 追加 28 组键序、键角与楔键组合，检查出图范围、结构检查、两种 SMILES、InChI 及不改变原图。另以 `test-mcp-chemistry.mjs` 校验 V2000 和 V3000。浏览器文件往返等待下载回执和原标签实际关闭后再打开，冷启动恢复测试先确认恢复任务已经建立。

从项目根目录执行 `npm run test:16d`，检查全部模板与五种宿主键放置、连接点和键线可见性，另测构型保护、环系排版、版面预览、原生文件完整性、图片内嵌数据、光谱单位和核磁共振等价位点。使用 `node tools/run-ui-tests.mjs 16d` 操作绘图界面。按下方 16C 说明提供计算结果目录后，才会包含通过真实轨道数据驱动的绘图和批量编号检查。需要截图和测试下载时，指定一次性空目录 `QA_DIR`。测试图稿均用独立副本。

| 要复核的行为 | 示例测试 |
| --- | --- |
| 从空白页接键、闭环、稠合、螺环、链、文件重开和 SVG | `test-sketch-16d.cjs`、`test-template-endpoints-16d-ui.cjs`、`test-template-ink-16d.mjs` |
| 旋转、缩放、翻转、选区拖动、复制、局部构型与高倍率命中 | `test-move-16d.cjs`、`test-stereo-transform-16d-ui.cjs`、`test-perspective-ui.cjs` |
| 一步和多步反应、导入检查、排版及附着条件 | `test-next-step-16d.cjs`、`test-reaction-drawing-16d.cjs`、`test-ring-alignment-16d.mjs` |
| 十语帮助、文字框、工具选择和操作反馈 | `test-command-labels-16d.cjs`、`test-caption-zoom-16d.cjs`、`test-drawing-tools-16d.cjs` |
| 受损数据拒绝、剪贴来源、跨格式与未落盘恢复 | `test-file-style-integrity-16d-ui.cjs`、`test-clipboard-source-16d-ui.cjs`、`test-save-recovery-16d-ui.cjs`、`test-cdxml-fidelity-16d-ui.cjs` |
| 发射谱、核磁氢、能级分布和多选结构编号 | `test-photo-units-16d-ui.cjs`、`test-nmr-hydrogen-16d-ui.cjs`、`test-dos-16d-ui.cjs`、`test-orbital-selection-16d-ui.cjs` |

通过 `node tools/manual-gestures.cjs <新目录>` 可从空白画布重录手册的稠合和拖动复制分步图。需要 Playwright、Chrome 和 sharp。共用图中只含画布笔画、手柄和序号，十种语言的说明各自保存在手册中。

通过 `test-pdf-glyphs-16d-ui.cjs` 检查回退字形在最终尺寸下的分辨率。通过 `test-stereo-candidates-16d-ui.cjs` 检查未指定构型时三维和轨道视图的能量、提示及导出条件。

跨代文件读写请另见[原生文档跨版本回读](LEGACY_ROUNDTRIP.md)。无头浏览器中的文件下载、模拟剪贴板、本机 Windows OLE 存储和商用软件实测需分别记录。向 Word 或 PowerPoint 双击回写、原生 ChemDraw 的粘贴和重保存、签名验证均需实际宿主或已签名样本。

### 候选 16C

从项目根目录运行下列 `tools/` 中的脚本。前端脚本均用 Node，`.cjs` 浏览器测试需 Playwright 和独立的无头 Chrome。将 `QA_DIR` 指向空目录。公开样本或本地组件缺失时，请查看脚本的跳过提示和输出计数。

- 文件、立体与恢复使用 `test-identity-16c.mjs`、`test-identity-16c-ui.cjs`、`test-source-3d-16c.mjs`、`test-source-3d-16c-ui.cjs` 和 `test-legacy-roundtrip.mjs`。指定 `OPENDRAW_TEST_3D` 后核对随组件分发的 SDF。历史回读参见[固定清单](LEGACY_ROUNDTRIP.md)。
- 命名与计量用 `test-chemistry-16c.mjs`、`test-zh-inverse-16c.mjs`。光谱导入、单位及保存用 `test-optical-units-16c.mjs`、`test-optical-units-16c-ui.cjs`。
- 按下文生成本地轨道测试数据，指定 `OPENDRAW_TEST_ORBITALS` 与 `OPENDRAW_TEST_XTB`。另建空目录 `OPENDRAW_TEST_POINT_OUTPUT`，在 Windows 上运行 `go test -count=1 -run '^TestQuantumPointPairs$' .`，对照起点单点、几何优化和终点单点。再运行 `test-quantum-16c.mjs`、`test-replay-16c.mjs`、`test-quantum-16c-ui.cjs` 和 `test-fragment-16c-ui.cjs`。核对变号、简并组、几何配准、归档、片段对应、导出和复绘。只做脚本测试不能代替实际计算。
- `test-calculation-legacy-ui.cjs` 可用 `OPENDRAW_TEST_QC_LEGACY_SAMPLE` 提供含“复测图稿”目录的固定样例集，用 `OPENDRAW_TEST_QC_16B` 提供受信任的 16B 源码根目录。仍需 `OPENDRAW_TEST_QC_PAIRS`。原 C14G 和 V1 读取器检查分别需要原有的 `OPENDRAW_TEST_QC_LEGACY` 和 `OPENDRAW_TEST_QC_V1`。
- `test-format-picker-16c.cjs`、`test-export-picker-16c.cjs` 检查各语言的选取、取消、禁用、定位和原生回退。实际设备上的辅助技术与混合缩放需另测。

### 界面与文字

- `node tools/test-interface-contrast.cjs` 检查浅深主题下的文字、提示、警告和反应式。键线取实际 SVG 描边。若 `OPENDRAW_TEST_ORBITALS` 指向含 `ndi.json` 的测试目录，还会检查轨道能量、格点和边界提示。设置 `OD_CONTRAST_PROOF` 为已有的空目录可保存对照图与采样值。阈值适用于这些样本，完整的无障碍评估仍需人工检查。
- `node tools/test-localized-workflows.cjs` 经界面切换十种语言，检查常用字段、系列计算的失败提示、德语快捷键和旧版 CDXML 的跨语言显示及表格导出。测试模拟后台失败、复制和文件写入，不改系统剪贴板。
- `node tools/test-workspace-ui.cjs` 和 `node tools/test-live-inspector-ui.cjs` 检查恢复默认、快捷键占用、对象切换、检查项定位和面板显示。配位键转换与撤销另见 `tools/test-arrow-workflow.cjs`。

### Windows 诊断助手

在 Windows 上运行 `go test -count=10 -run '^(TestIndependentReviewProbeParentExit|TestProbeRequiresJobAtCreation)$' .`，再加 `-tags desktop,production` 复测。两个测试仅使用测试程序自身。控制进程提前退出时，其诊断助手也应退出。传入不属于作业对象的句柄时，不应创建子进程。超时、取消以及无效报告另见 `TestRepair131ProbeProcessBoundary` 和 `TestRepair131ProbeContextCancel`。

### 同结构计算对照

按[成对输出回归](CALCULATION_IMPORT.md#原始作业成对核对)核对四份原始日志、正戊烷不同构象及异丁烯计时尾段。原始算例、合成变体和实际提交引擎的验证分别登记。用同一份副本分别改变转动熵附表的换算列、热化学表的电子能。前者只应停用 ΔG，后者还应停用 ΔE 并标明来源行。交换参照后再次检查界面、表格与重开结果。

用 `node tools/test-calculation-stereo.mjs` 检查正交双键、近舍入边界、平面退化、刚体变换与重排。向成对日志副本加入重复温压和冲突电子能，再单独改动主基组或电荷与多重度回显。界面和两种导出表都应给出冲突行号，不能计算差值。检查 XYZ 标题中的显式长度单位和含 Au 的化学名称。

### 绘图、交换和备份

- 运行 `node tools/test-cut-integrity.mjs` 和 `node tools/test-cut-integrity-ui.cjs`。会破坏数据关联的剪切须在写入剪贴板前停止。核对普通剪切粘贴、写入失败和异步更改选区后的原件与提示。
- 用 `TestRecoveryObservedCleanup` 检查其他窗口更新备份时保留新内容。用 `TestRecoveryLegacyPrimitives` 和 `node tools/test-recovery-r20.mjs` 核对只含图形的旧稿。
- 运行 `node tools/test-drawing-geometry.mjs`、`node tools/test-drawing-geometry-ui.cjs`、`node tools/test-guard-cap.mjs`。核对正负坐标边界、超限拖动、撤销后重做、锁定和固定数量边界。超限操作须保留原有内容与编辑约束，保存重开仍一致。
- 用临时目录中的合成草稿分别测试索引完整、缺失、破损和正文被等长替换。旧的恢复选择不能读取或标记另一份正文。未关联到原文件的旧稿须另行列出，不能把旧索引中的原路径或保存时间套给新正文。

- 运行 `node tools/test-drawing-budgets.mjs`、`node tools/test-drawing-budgets-ui.cjs`、`node tools/test-record-extraction.mjs` 和 `node tools/test-file-scope-ui.cjs`。检查超限编辑不改变已有内容和历史，旧记录可[独立提取](RECORD_EXTRACTION.md)。从“导入图稿”选择“打开文件”后切回原标签，检查保存、另存和导出仍可用，同时排除另一个已打开的路径。

- 在浏览器中将视口宽度设为 580 像素，打开右侧实时分子性质。从默认宽度向左拖动分隔线，面板应变宽。用方向键微调，按 Home 复位。缩放窗口后检查分隔线向辅助技术报告的当前值、最小值和最大值。
- 缩放到 240%，按 V，按住 Shift 拖动箭头端点到吸附位置附近。松手后不移动鼠标，撤销并重做，再拖同一落点。检查仅改变这一个端点，另一端和箭头数量保持不变。

- 从 (236, 310) 拖到 (586, 350)，松手后保持指针不动，撤销、重做，再从原落点拖动。改用高倍缩放重试，核对只有一根箭头且远端不动。缩至箭身仅数像素时，拖动中点应移动整根箭头。
- 以 `Y1,Fluorescence Anisotropy` 或 `# 仪器信号：荧光各向异性` 开头，下一行为 `Wavelength_nm,Y`。粘贴、单文件、批量导入均不得直接算作发射强度。明示发射模式和 RFU 或 a.u. 时应正常读取。
- 寿命拟合中 `Time (ps),IRF` 只能作为仪器响应使用。样品、相对量子产率的样品与参比、猝灭拟合均应拒绝明示的 IRF。另测 `# Quencher concentration [Q] (nM)` 及 `# 猝灭剂浓度 (nM):`，选 mM 时不得导出结果或写入档案。
- 在 `Wavelength_nm,Y` 前加 `# Y: Fluorescence Anisotropy`，检查发射分析无法输出峰值或写入色坐标。再以 `# 横轴：浓度（nM）`、`C,I` 和四行数据 `0,120`、`1,60`、`2,40`、`3,30` 检查猝灭分析。选 mM 须停止计算，选 nM 应导出 KSV 约 10⁹ M⁻¹。

- 在空白画布上按 A，拖出一根长箭头。按住 Shift 调整头端或尾端，松开后立即从鼠标所在点再次拖动。检查画布上始终只有一根箭头，另一端不动。再试只点不拖、Esc 和撤销后重试。
- 分别以默认、左侧和右侧工作区打开“实时分子性质”。检查侧栏与画布只有一条分隔线，标题栏和标签栏对齐。拖动分隔线，按左右方向键和 Home，再关闭实时面板。分别核对浅色、深色和窄窗口。

在源码根目录使用 Node.js 24。运行界面测试需要本机的 Chrome 和 Playwright，输入采用随附示例或合成图稿。运行下列分项，或用 `npm run test:ui` 依次运行界面回归。

```text
node tools/test-arrow-workflow.cjs
node tools/test-menu-layout.cjs
node tools/test-route-continuation.mjs
node tools/test-step-edit-ui.cjs
node tools/test-reaction-exchange.cjs
node tools/test-result-provenance.cjs
node tools/test-recovery-queue.cjs
```

- 箭头检查单击、短拖、两端调整、自由定角、撤销和配位键转换限制。用九种工具状态复查转换后的第一次拖动，包含取消擦除后从实时性质面板转换。用非分子选区检查旧值、复制和参照，保留真实配合物。
- 在 1366 × 768、1280 × 720 和 960 × 540 下逐种语言检查菜单、滚动、旧称检索、键盘导航和光物理入口。
- 用换行、往返、反向及同一物质多次出现的路线检查角色、用量和收率。CDXML、CDX 分别检查结构、文字和反应步骤。歧义输入不得自动分配为唯一反应。反应方向无法核实时，含完整参与者的 CDXML 和 CDX 导出应停止，局部结构、箭头条件和原始映射应保留。
- 变更档案关联后，确认旧计算不进入新结构的表格。保存、重开及撤销后都要保持来源。模拟备份失败时检查历史副本仍在，按 Esc 留在文档中。
- 系列工作台和化合物档案继续测试组图与表格，确认移除的补充信息入口不再出现。浏览器、Windows 内存对象和实际 Office 打开与保存应分别记录。

如有 1.0.44 构建 2201 的原始源码，下列命令会用两个版本的页面逐份打开和另存示例，核对再编辑时的原子、键、文字、分组和记录。含历史计算的额外合成样例必须由旧版拒绝，且原有标签页不变。输出目录必须尚未创建。

```text
node tools/interop/readers.cjs --previous ../original-2201 ../previous-reader-proof
```

### 命名及结构样例

以下测试可离线执行。复算英文结构的独立路径需要 OPSIN 2.10.0 CLI 和 Java。新旧版比较应使用未经修改的 1.0.44 规则 21 源码。

```text
npm run test:r22
npm run test:analysis
npm run test:files
npm run test:workflows
node tools/test-examples-r22.mjs
node tools/test-naming-r22.mjs --baseline ../original --opsin ../opsin-cli-2.10.0.jar
node tools/test-chebi-r22.mjs --baseline ../original
node tools/test-literature-r22.mjs
node tools/test-literature-next-r22.mjs
node tools/test-literature-third-r22.mjs
node tools/test-recapture-r22.mjs
node tools/test-borabenzo-r22.mjs
node tools/test-pyramidal-r22.mjs
node tools/test-numbered-r22.mjs
node tools/test-substituent-r22.mjs
node tools/test_rings_major.mjs
node tools/test-materials-r17.mjs
```

- [中文命名依据与验证](naming-144-r22.md)分列书中页码、固定输入、系列衍生物、原子置换、反查、拒绝例和留出组。原始规则 21 语料保留。审阅本版预期差异见 [revisions.mjs](../tools/rule22/revisions.mjs)。
- `test-display-precision.mjs` 覆盖采样间隔、局部光谱、接近零或一的边界、非零残差和标准误差。结合 `test-photo-ui.cjs`、`test-photo-layout.cjs`、`test-spin-ui.cjs` 核对读数、复制、导出和多语言布局。
- `test-exchange.mjs` 检查 CDXML、CDX、MOL、SDF、RXN 和 SMILES 的重新读入。将图稿交给其他编辑器前，须另测其解析、显示和再保存。Windows 的内存 OLE 测试、浏览器中的模拟嵌入和真实 Office 测试各有独立的检查项。

### 本机轨道计算

在 Windows 上放好[本机组件](orbitals.md)，在新的测试目录中运行以下 PowerShell 命令。按实际位置修改组件路径。界面检查需要 Playwright 和 Chrome。

```powershell
$env:OPENDRAW_TEST_3D = (Resolve-Path ..\OpenDraw-3D).Path
$env:OPENDRAW_TEST_XTB = (Resolve-Path ..\OpenDraw-xTB\stage\bin\xtb.exe).Path
$env:OPENDRAW_TEST_ORBITALS = (New-Item -ItemType Directory -Path (Join-Path $env:TEMP ('opendraw-orbitals-'+[guid]::NewGuid().ToString('N')))).FullName
$env:OPENDRAW_TEST_QC_LOCAL = $env:OPENDRAW_TEST_ORBITALS
go test -count=1 ./internal/quantum
go test -count=1 -run '^Test(Orbital|Computation|OptionalConformer)' -v .
npm run test:quantum
node tools/run-ui-tests.mjs orbital calculation
```

先跑不依赖组件的 Go 解析单测，再用随包的实际 xTB 与 RDKit 计算。测试目录需为空并可写。只在前一条命令成功后继续。缺组件、公开样本或历史源码时，部分检查明确跳过，不能当作相应验证已通过。

- `TestOrbitalGeometryReferences` 在联芳基、邻羟基酸、柔性链、两种离子、小环和乳酸两种手性结构上分别跑起始单点、几何优化、最终坐标单点。最终能量差须在 2×10⁻⁶ Eₕ 内，前线间隔差须在 0.003 eV 内。这个上限只用于同一引擎的数值回读。没有与实验或另一种电子结构方法比精度。
- `test-orbital-geometry.mjs` 对照起始与最终几何、手性、候选标记、TSV 和阴离子 CUBE。逐点直接计算波函数，核对 636 个带符号样点。另用 `test-orbital-science.mjs` 检查价电子和自旋密度积分、占据、相位、缓存与显示边界。
- `TestOrbitalFrameAndCache` 在固定原点旋转和平移水、二氧化碳和铵离子，核对偶极矢量、部分电荷和能量。分别计时首次获取私有引擎副本与反复获取已核验句柄。时长受文件缓存和负载影响。
- 界面回归用本机输出重放轨道选择、取消、导出、状态核对和批次。另从解压后的程序测试真实 WebView2。完整原件的获取、来源和预期分类见[计算日志](CALCULATION_IMPORT.md)与[外部场文件](QUANTUM_FIELDS_PUBLIC.md)。独立目录内的原始日志和波函数不随源码分发。

### 文件、协议、计量和命令图标

- `npm run test:compatibility` 检查图稿保护、解析预算和登记入口。多版对照需准备[可信历史源码](LEGACY_ROUNDTRIP.md)。`npm run test:science` 检查计量、同位素、泊松边界、InChI 和光谱。实物光谱单独指定目录，见[仪器数据验证](photophysics.md)。
- `npm run test:transport` 测试 stdio 会话、调用与批量、输出上限、取消和背压。`python -B tools/test-python-boundaries.py` 单独检查 Python 的读线程、异常响应和进程生命周期。解压后再传入便携版根目录和其中的 Node 路径。真实客户端测试另需对应的 SDK，见 [MCP 使用说明](MCP.md)。
- `node tools/run-ui-tests.mjs command-icons command-search workspaces file-scope host-policy parser-budgets science-ui` 检查实际命令、键位、菜单和宿主隔离。图标以 14、16、18、20、24 px 在 100%、125%、150%、175%、200% 下逐对栅格检查。两种主题都看常态、悬停、键盘焦点、选中和禁用状态。像素差只用于拦截过度相似的图形，仍须单独组织无文字试认和真实任务。

## 规则 21 及兼容性测试

在源码根目录使用 Node.js 24。`npm run test:r21` 运行原有的不依赖浏览器的测试。完整的命名对照还需解压上一版源码，并提供本地 OPSIN 2.10.0 命令行 JAR。把下列路径改为实际位置。

```text
node tools/test-naming-r21.mjs --baseline ../OpenDraw-1.0.43 --opsin ../opsin-cli-2.10.0.jar
node tools/test-examples-r21.mjs
node tools/test-cleanup-r21.mjs
node tools/test-analysis-r21.mjs
node tools/test-series-r21.mjs
node tools/test-spectra-r21.mjs
node tools/test-updates-r21.mjs
node tools/test-locales-r21.mjs
node tools/test-manual-r21.mjs
node tools/test-inchi.mjs
```

### 导入、编辑与界面语言

运行 `npm run test:templates`。核对 100 个内置模板、连接点和新增 L 型氨基酸的 InChIKey。用标准 InChI 反向读入并再次生成标识符，原子同位素、双键几何和手性中心须一致。遇到不一致应拒绝整批输入。

```text
node tools/run-ui-tests.mjs inchi-ui rxn-ui stereo-groups-ui first-language preferences-ui analysis-dock localized-workflows
```

- 以 V2000、V3000 的 RXN 测试打开、导入、粘贴和拖放，检查角色、编号、撤销及异常文件的原图保护。立体分组另做 V3000、CDXML、原生格式往返。只有 RXN 反应标记未保留时，通知应可展开详情，不应提供空的检查列表。
- 跨语言保存和重开图稿，核对立体分组的实际数量、CDXML 简化项和旧格式记录。十种语言两两对照，检查时保持原始图稿不变。
- 首次启动检查地区变体和手动设置的优先级。逐种语言核对首选项、过期名称、溶剂、计量表、取代基与 Word / PPT 编辑命令。浏览器模拟只覆盖界面，不能据此认定已完成真实 Office 双击验证。
- 浅色、深色和保留白色画布时，原生文档、SVG、PNG、TIFF、EMF 与 PDF 内容应一致。七个分析窗口检查浮动、右侧和底部停靠，检查定位、尺寸调整及原始视野、选区和反应用量。
- 打开 `esterification.chemdoc`，任一语言下依次输入 100、60、110、10 mg。应显示 1.665、1.302、1.248、0.5551 mmol、收率 95.9% 和 42.6%。悬停、复制和 TSV 保留更高精度。
- `test-manual-r21.mjs` 比较十种语言各节的标题层级、步骤、提示框、表格、命令示例和关键数值。完整的离线阅读和打印检查见下文。

### 编辑与导出

`npm run test:drawing` 包括 `test-caption-replace.mjs`，覆盖上下标、相邻样式、Unicode、字面量、自动名称保护和输出尺寸上限。用 `node tools/run-ui-tests.mjs workspace-ui formats-ui embedded_write_guards embedded_approval_paste` 验证以下操作。

- 在画布输入缩放比例，比较八个快捷键与菜单的结果，核对箭头条件、文字样式、预览分页、撤销和过期选区拦截。
- 指定宽度 7.62 cm，核对 PNG 和 TIFF 的像素和分辨率，PDF 的页面、变换矩阵与字体，SVG 的物理尺寸和坐标，EMF 的物理边框。检查原始图稿内容保持不变。
- 在模拟宿主中等到第一次自动同步，再取消擦除带 AND 或 OR 分组的图稿。另用一个带记录字段的对象，让化学引擎在同步后就绪。检查同一编辑序号的更新与自动同步逐字节相同，下一次编辑带有补齐的信息。未提交的字段变化应阻止更新和关闭。
- 比较显式和隐式氢绘制的 1-丁烯，再核对氘、氚取代、相邻双键及手性中心。用未定和已指定的构型，核对原生图稿、MOL V2000、V3000、本机库查询和系列预览。
- 用隔离的浏览器和模拟宿主验证旧名称来源信息的后台补齐。图稿、名称来源、选区或宿主改变后，先前的确认不能写回新内容。真实 Office 测试另行记录。

### 用量、条件、结构检查和反应导出

用 `node tools/run-ui-tests.mjs worksheet-ui conditions-ui live-inspector-ui preflight-ui rxn-ui reaction-ui` 验证以下操作。

- 打开 `reaction-worksheet.chemdoc`，核对实收 75 mg、理论产量 88.11 mg 和收率 85.1%。改变用量、关闭、重开、另存并撤销。未选“随图稿保存”时，临时输入只属于本标签。移动结构保留用量，改变原子身份后不能直接沿用。
- 核对无箭头时的用量、第一根箭头、共振箭头、已存范围与不同选区的替换和整图清除。先保存一对水，再只保存一对甲烷（1 mmol 和 0.4 mmol），表格及箭头条件均应显示 40.0%。导入时未保留的立体分组，即使标为已核对，也不能直接写入 RXN。
- 在反应条件中带入结果，检查随箭头移动、整项换行、普通文字样式、撤销和重开。改动用量不应自动重写旧条件。用 1 mmol 投料和 0.0002、0.9998 mmol 实收量分别检查 `<0.1%` 和 `>99.9%`。保存重开后改为 0.42 mmol，检查复核提示、重新带入和撤销。用 `test-conditions-ui.cjs` 核对实际操作，`test-workflow-integrity.mjs` 核对最低版本、兼容副本和嵌入数据。
- 固定性质参照，切换分子、修改结构、撤销和切换标签。测试计算返回次序，验证定位与分子完整性，检查过近原子、价态、键长、文字重叠和反应收支。
- 检查插图的物理尺寸、字号、线宽、灰度预览和定位。检查前后的图稿、导出文件应一致。
- 分别导出 RXN V2000 和 V3000，核对两侧及试剂、原子编号和立体标记。验证多步范围、部分结构和无法保留的属性会被拦截。可用独立的 RXN 读取工具复核 `reaction-worksheet.rxn`，反应物及产物各两个，每侧应有 1–7 的映射编号。

### 双语命名对照

[输入与期望](../tools/rule21/)按化学系列组合产生。测试经 RDKit 读入图稿，按桌面流程分组、生成快照并命名，逐字核对两种名称，打乱原子与键的次序后复测。用规范 SMILES 去重。生化样本按生化模式与上一版的同一模式对比。`--only lipids` 等选项只测一组。

| 组别 | 不同结构 | 1.0.43 无中文名 | 1.0.43 无中英文名 | 应拒绝 |
| --- | ---: | ---: | ---: | ---: |
| reagents 金属和主族试剂 | 1,113 | 1,113 | 1,113 | 17 |
| ureas 脲和胍 | 3,972 | 3,971 | 3,971 | 9 |
| chalcogens 硫、硒、碲 | 498 | 498 | 498 | 9 |
| rings 杂环 | 3,674 | 3,674 | 3,674 | 9 |
| materials 材料 | 662 | 660 | 660 | 5 |
| coordination 配位化合物 | 2,620 | 2,620 | 2,620 | 6 |
| inorganic 无机物和盐 | 377 | 376 | 364 | 7 |
| lipids 脂质 | 2,965 | 2,965 | 2,965 | 12 |
| biochemical 生化衍生物 | 1,162 | 1,162 | 1,162 | 8 |
| 合计 | 17,043 | 17,039 | 17,027 | 82 |

以上为固定测试集的结果，不能折算为任意结构命名的准确率。9,919 个英文名经 OPSIN 反解析后与输入结构相符，另有 3 个脂质对照公开 InChIKey。部分母体的编号和连接表本身由 OPSIN 生成，反解析检查用于发现结构、位次或拼写差异。中文名称按各组期望字符串检查。规则 17–20 中现已支持的旧拒绝样本改测明确的中英文名，保留原输入。

### 整理结构

用 `node tools/test-cleanup-r21.mjs` 检查 191 个结构和 3 个含铋补充样本的原始与变形坐标、100 个模板、记录声明、反应和示例页。比较整理前后的原子索引、同位素、电荷、成键、立体信息和渲染后可见的键线。再次整理应保持位置。另用 `node tools/test_template_atoms.mjs` 检查模板连接点。

用 `node tools/test-cleanup-r21.mjs --full` 复测规则 21 的 17,043 个输入。可分四次运行，依次加上 `--part=1/4` 至 `--part=4/4`。记录各组的遮挡、标签接触和过短键。对照[常用骨架图](structure-cleanup.md)检查投影、取代基朝向和交叉处留白。

### 大图与检查耗时

`node tools/test-large-drawing.cjs` 用示例图稿生成规则网格。在 256 个结构、3,328 个原子的图稿上，预热后分别报告 7 次构建绘制场景、检查结构、读取字号及线宽的耗时中位数。计时只用于同一机器和浏览器下的对比，不含窗口绘制、文件读取或首次加载。随后检查 4,992 个原子的选区、分子完整性及只读行为。超过 12,000 个原子时应明确提示部分检查未完成。

### 界面与手册

打包脚本在生成 ZIP 后重新读取包内 Markdown 与实际文件名。相对引用必须在包中存在，含嵌套路径及大小写。代码示例里的 SMILES 不作链接解析。

用 `node tools/test-portable-docs.mjs` 检查仓库中的文档入口。交付前还要在脚本名后追加实际解压、直接包含 `OpenDraw.exe` 的目录，分别核对离线说明中的相对链接、五张说明图、双语名称联动示例和四份配对日志的文件名与 SHA-256。可同时列出桌面、MCP 和本机计算三个目录。空参数检查不计为成品验证。

安装 Playwright、Chrome 和 Edge。以下测试使用本地界面和合成图稿。不要拿个人浏览器目录或真实 Office 文档替代测试输入。`npm run test:ui` 依次运行下面和后文的主要界面测试，失败的再运行一次，最后列出仍然失败的项目。只测一部分时在后面写名称的一段，例如 `node tools/run-ui-tests.mjs route objects`。

- `node tools/run-ui-tests.mjs atom-data build-ui cdx-details mdl-query rdfile svg-outline` 用真实窗口读写原子数据、兼容副本、ChemDraw 属性、查询结构、反应步骤及文字轮廓。轮廓测试在隔离浏览器中使用本机字体。
- `node tools/run-ui-tests.mjs salt_name_migration` 使用 1.0.25 原件和 1.0.26 存档，核对旧盐名、用户手写名称及取消输出。冷启动时将空闲加载与取消 CDXML 的结果逐字段比较。常规取消检查在 RDKit 完成身份缓存更新后取快照。

```text
node tools/test-documents-r21.cjs
node tools/test-notices-ui.cjs
node tools/test-portable-docs.mjs
node tools/test-name-status-ui.cjs
node tools/test-caption-links-ui.cjs
node tools/test-languages-ui.cjs
node tools/test-cleanup-ui.cjs
node tools/test-updates-ui.cjs
node tools/test-analysis-ui.cjs
node tools/test-live-inspector-ui.cjs
node tools/test-conditions-ui.cjs
node tools/test-worksheet-ui.cjs
node tools/test-preflight-ui.cjs
node tools/test-series-ui.cjs
node tools/test-reaction-ui.cjs
node tools/test-spectra-ui.cjs
node tools/test-frequency-ui.cjs
node tools/test-control-focus.cjs
node tools/test-command-search.cjs
node tools/test-naming-languages.cjs
node tools/test-property-filter.cjs
node tools/test-reaction-layout.cjs
node tools/test-spectrum-workflow.cjs
node tools/test-manual-ui.cjs
node tools/build-manual.mjs .test-output/OpenDraw-Manual.html
node tools/test-portable-manual.cjs .test-output/OpenDraw-Manual.html
node tools/print-manual.cjs .test-output/OpenDraw-Manual.html .test-output/manual-pdf
```

- 检查标签页拖动和快捷键、未保存标记、撤销、模态框中的提示及窄窗口布局。对照命名工作台、MCP 输出和图稿中的中英文名。
- 在性质对比中，分别在第一行返回前、部分行完成后停止。逐行确认缺失数、已处理数与空单元格一致。中断时禁用复制、导出和批量选择。保留筛选条件重新计算，再次停止时不能显示上一次的性质值。
- 分别选择零个、单个和多个峰，核对区间统计的峰数与核数。检查各语言中单复数的独立变化，并对照 TSV 与两类 SVG。另测切换语言、记录名和文件名，确保不会把用户输入当成翻译模板。
- 频率输入检查 1、1.25、1.5、2 倍设备像素比下的左右留白和字形位置。另测整谱、深度放大、窗口改宽、切换核种、对照溶剂和导出图表。核磁基础模型、溶剂筛选和留出集指标见[核磁说明](nmr.md)。
- 在十种语言下核对桌面与嵌入窗口的紧急关闭、覆盖已有文件和 WebView2 恢复提示。先验证 Windows 首选语言与地区变体，再切换界面语言。确认恢复菜单名称一致，覆盖提示只显示文件名。模拟重启失败和取消操作，嵌入编辑不可自动重启。
- 打印脚本使用 Windows 字体和 Chrome，输出目录中不能有同名文件。逐种语言检查 A4 上的两页分组目录与 120 个章节，每节一页，检查索引目标、图片摘要和内容边界。另读 PDF 核对目录实际落页和可搜索文字，并检查是否包含本机文件路径。
- 十种语言各 120 节，分别截取 115 张界面图，共用 11 张无界面文字的图示。简体版图片存放在 `frontend/dist/guide/figs/`，其余界面图按语言代码分目录。截图须使用相应的界面语言，保留示例文件名、化学式和中英文命名结果。
- 更新截图需额外安装 sharp 0.35.5 以写入无损 WebP。界面改动后用 `node tools/manual-figures.cjs --out=.test-output/figs` 从运行中的程序重新截取带编号的图，可加 `--lang=zh-CN,en` 或图名缩小范围。脚本开头列出它覆盖的图。对照旧图，确认编号落点后再替换手册中的文件。
- 检查每节的图号、图注编号和语言路径。软件内手册逐张解码，独立 HTML 在断网环境下逐张与源图比对 SHA-256。另测搜索、锚点、复制、切换语言时的阅读位置和不同宽度的侧栏。打印时复查目录、表格和操作标记。
- Windows 更新测试使用本地签名样本、模拟发布信息和临时目录。分别检查文件占用、版本与发行类型、摘要、签名、取消、异常回退和用户自建文件。真实升级须用已签名的旧版和正式新版另验，操作见[更新说明](updates.md)。

## 系列、档案、出图和大图回归

- 运行 `npm run test:workflows`，检查组成范围、母核固定、替换、骨架、步骤关联、批次、光谱、单一平衡、三维数据、历史记录和示例文件。用 `node tools/test-locales-r21.mjs` 与 `node tools/test-manual-r21.mjs` 核查多语言命令、图片、章节和练习数值。
- 运行 `node tools/run-ui-tests.mjs`。新增窗口测试包括图稿与兼容副本、工作表关联、导入配对、多格式 ZIP、图片回读、本机库、历史快照、档案、构象、滴定与键盘焦点。浏览器测试均使用合成内容。窗口测试中的 Office 写回采用测试替身，文件下载另有实测。需另行核对真实宿主。
- 运行 `node tools/test-workflow-integrity.mjs` 和 `node tools/run-ui-tests.mjs transfer-integrity notebook committed-state`。按住橡皮擦超过备份和 Office 同步间隔，再分别取消和提交，比较每次恢复件、计量表、写回数据和撤销结果。核对计量表的粘贴与撤销、保持构型的整体翻转、改变构型后计量与收率的失效、跨标签复制、局部条件文字、无效声明、已删除字段、关闭时的历史写入和不完整结构的拒绝路径。检查交换编号后图名与内容一致，故意改变同位素或用量，再确认过期数据会阻止批量出图。
- 在 Windows 运行 `go test -count=1 -run 'TestOLEPendingRevision|TestOLERevisionNotice|TestOLEApprovedWorkingPicture' .`。分别让上一步停在工作副本、宿主已保存和手动更新三种状态。通知撤销后，先暂缓新预览，确认宿主直接保存和保存关闭都不能提交旧内容。补齐当前图稿后重试，对比存储中的绘图和预览。另测跨会话通知、迟到通知、宿主订阅的图像、清空内容、保存失败与明确放弃。真实 Word 和 PowerPoint 测试还需在编辑器打开时保存，比较压缩包内嵌图稿、预览、文档显示用图与重开后实际渲染的页面。浏览器测试用真实定时器复现撤销后立即关窗、弹窗跨过同步间隔和手动写回回执迟到，核对恢复件的内容与清理时机。
- 运行 `node tools/test-uv-import.mjs` 和 `node tools/test-photophysics.mjs`。核对带修饰词的吸收谱、透过率、荧光寿命、量子产率、各向异性、激发谱和未知信号不能直接用于发射计算。另用相同的扫描方式和不同的纵轴单位复查 JASCO、JCAMP-DX，用完整的扫描方式核对 Hitachi 数据。以制表符分开列名和单位，分别给寿命和猝灭分析选择匹配及冲突单位，核对结果与提示。实际界面见 `test-photo-ui.cjs` 和 `test-uv-import-ui.cjs`。
- 用同一条吸收曲线分别测试升序、降序、带注释的波长单位、强度单位 Counts/s 和非波长横轴。勾选归一化，导出单条 TSV 与多曲线 ZIP，重新逐点读取。峰表中的摘要对应原始输入文件。用独立解压程序检查各条曲线及其批号、条件与文件名。
- 运行 `node tools/test-heavy-edit.cjs` 检查连续编辑与完整重绘结果。另用相同的浏览器配置和布局分别测量 100、500 和 1,000 个结构。区分首次加载、选择、命中、微移、重排和撤销，对比中位数和慢帧。不要把合成场景的用时当成所有机器的保证。
- `node tools/run-ui-tests.mjs mixed-document office-data ink-roundtrip` 覆盖带六类扩展数据的原稿、历史恢复、实际下载、兼容副本和 Office 附带内容。对 216 张本地生成的图片，比较连接关系并检查带标签、立体或交叉键的反例。不同浏览器的栅格结果可能有差异。
- 在 Windows 中运行 `go test -count=1 -run Recovery .`，检查并发恢复写入、丢失或损坏的索引、文件与索引不一致以及未索引的保护图稿。测试目录使用临时本机数据位置。
- 在新目录中用 `node tools/practice-data.mjs <目录>` 和 `node tools/practice-image.cjs <目录>` 重建练习资料。图片由本机 Chrome 和 OpenDraw 导出，依赖绘图环境。校验图形、键级与实际识别结果。不要用生成脚本覆盖已有的示例。
- [三维组件的回归](3d-runtime.md)另需对应的可选运行时。独立验证每个立体中心、E/Z、未指定构型、参数错误和不支持的体系。先记录选用的力场再比较本轮构象。
- 对冻结的同一份源码和 EXE 分开记录浏览器、Windows 内存 OLE、真实 Word 和 PowerPoint 的证据。用独立目录解压源码压缩包，从该目录重新构建并核对 EXE 的 SHA-256。测试不能永久更改系统关联。

## 路线、图形与 ChemDraw 互通

以下测试使用合成图稿和[有来源说明的 ChemDraw 样例](../tools/fixtures/chemdraw/README.md)。`npm run test:drawing` 依次运行前五项，不需要浏览器。

```text
node tools/test-route-layout.mjs
node tools/test-labels.mjs
node tools/test-names.mjs
node tools/test-naming-ring-cations.mjs
node tools/test-objects-file.mjs
node tools/test-route-ui.cjs
node tools/test-objects-ui.cjs
node tools/test-formats-ui.cjs
node tools/test-chemdraw-files.cjs
node tools/test-group-labels.cjs
node tools/test-names-ui.cjs
```

| 测试 | 内容 |
| --- | --- |
| `test-route-layout` | 识别各步归属，单栏、双栏、往返与保持行列四种排法，条件折行，分支、汇合和循环路线，首尾相接的反应 SMILES。逐项检查箭杆共线、编号同高、对象互不重叠、总宽不超出，以及重复整理后位置不变 |
| `test-route-ui` | 对话框预览、状态栏超宽提示、Ctrl+方向键续画、撤销 |
| `test-labels` | 缩写与分子式标签的读法，左向标签的写法，`n-1` 和 `1-3` 等下标，标签中的同位素，失去一根键的标签及补接，N–H 与键线不重叠 |
| `test-names`、`test-names-ui` | 用保存的 3,379 个 OPSIN 结果对照随程序附带的解析器。界面测试拦截网络请求，确认系统名不联网，关闭查询后不向 PubChem 发送名称 |
| `test-naming-ring-cations` | N 质子化氢化环的中英文名称，以及旧图稿中错误名称标为过期 |
| `test-objects-file`、`test-objects-ui` | 图形、颜色、组合与层次的保存和回读，图形不影响分子式、名称和 MOL，自定义缩写随图稿保存，光标按键 |
| `test-formats-ui` | PDF 的字体子集与可选文字、TIFF 的分辨率、CDX 与 CDXML 往返、剪贴板格式、打印版面 |
| `test-chemdraw-files` | 20 个由 ChemDraw 写出的文件，对照核对过的结构和提示，其中两个损坏的文件须拒绝 |
| `test-group-labels` | 链中连接多根键的标签（Gly、CH₂CH₂O、CF₂）保留文字和结构，经保存、CDXML、CDX、剪贴板、翻转和展开后不变。来回翻转、旋转后回到原位，只有会压在文字上的基团移开。标签旁的手性与顺反在各种操作和文件往返后不变，隐藏在标签内的按未指定读入。没有文字、内部坐标重叠、错位或缺失的标签。标签的上下标和分两行书写的标签 |

浏览器测试用模拟的桌面接口检查写入剪贴板的内容。与 ChemDraw 本身互相复制、打开，须在装有该软件的电脑上另行检查并记下版本。PDF 检查使用本机 Arial 或字宽相同的 Liberation Sans。

## 画布、反应排版与文件交换

先在源码根目录运行几何与数据测试，再运行本地浏览器测试。后者使用项目的前端、公开示例和隔离的浏览器配置。

```powershell
node tools/test-smart-guides.mjs
node tools/test-reaction-arrange.mjs
node tools/test-perspective.mjs
node tools/test-structure-grid.mjs
node tools/test-smart-guides-ui.cjs
node tools/test-reaction-arrange-ui.cjs
node tools/test-perspective-ui.cjs
node tools/test-structure-grid-ui.cjs
node tools/test-reaction-input.cjs
node tools/test-cdxml-input.cjs
node tools/test-desktop-editing.cjs
```

- 从一根键拖动完整结构，检查箭杆中心、加号、文字基线、边缘和等距提示。在拖动中切换 Alt 和 Shift，滚轮平移后按 Esc。单独拖动相连原子时检查合并目标。保存、重开及导出 SVG 后，画布辅助线不进入图稿。
- 用带有条件、编号、原子映射和缺失加号的图稿核对整理反应式。取消预览不改变图稿，重复应用相同参数不增加撤销记录。多步路线要检查未选对象、盐的记录分组和原子对应关系。换行后各行箭杆应分别共线，条件不压住相邻结构。
- 对照透视前后及重开的结构、楔键、立体标记、MOL/SDF 正视坐标与 SVG 画法。用两份阿司匹林检查环内双键及羰基，翻转、重开和 CDXML 往返后再次测量。
- `test-cdxml-input.cjs` 同时检查“不反应”箭头、反向箭头、同位素和带电原子。导入冲突标记时原图应保持不变。
- `test-reaction-input.cjs` 用氧元素差额相反的两步反应检查计量表和原子映射。只选一步时，另一行不能参与配平。另在 `test-reaction-arrange-ui.cjs` 检查弯箭头改回直箭头后的识别和混合选区。
- 双击两行反应的箭头，分别核对选区和加号。按 Ctrl+Shift+X 整理第二步，检查第一步位置和映射，再整步撤销。调整弯曲程度后用 Tab 和 Shift+Tab 在相邻控件间切换。
- 在 `rule-17.chemdoc` 的导出预览中切换选区和整图，核对结晶溶剂提示。按完整记录导出 SDF 并重开检查原字段。另在带映射的反应中检查导出提示。
- 浏览器、Windows 内存 OLE 和真实 Office 分别记录。实机用合成图稿在 Word 与 PowerPoint 中各执行粘贴、双击、编辑、更新文档、保存、关闭、重开与再次双击。窗口首次出现后直接按 Ctrl+A，核对选择和焦点。核对嵌入对象及预览后恢复测试前的关联。

## 图文手册和命名菜单

运行 `node tools/test-arrow-inspector.cjs`，在 240、296、400、560 px 宽度下检查箭头属性、上下条件、调转与撤销。窄侧栏还应检查电荷、键级、文字格式和多选排列。用长文件名和记录名打开“最近打开”和右键菜单，确认悬停可读全名、子菜单可见。打印手册时检查第 1 节的标注避开“＋”，第 16、34、39 节的模板名、图片格式和 UTF-8 不被拆开。

`test-inspector-chemistry.cjs` 在导出窗口中依次选择 V2000、自动和 V3000，比较按钮状态、提示与实际写出的结果。覆盖含配位键的铂配合物、多条记录中仅部分需要 V3000、超出计数或坐标范围及普通结构。切回其他格式后应恢复可用状态。另测首次创建记录和追加字段，字段名按 Enter 后立即输入批号，确认首字母完整保留。

在安装 Playwright 与 Chrome 的环境中运行 `node tools/test-manual.cjs`。测试加载随包图稿，右键执行两种命名，打开二级菜单与工作台，并检查手册的搜索、放大、关闭与图片解码。它还逐项比对普通窗口与嵌入窗口的菜单、绘图工具、模板和样式名称。名称覆盖检查不能代替操作验证。

`tools/test-manual.cjs` 还检查正文链接、搜索后跳转与返回、8 个记录字段名和 9 个 MCP 工具名的复制。测试以模拟接口验证复制内容与剪贴板不可用时的文本选择，不修改系统剪贴板。

修改手册后请生成独立 HTML，断网打开并检查打印预览。核对图中编号、点击位置、目录与正文跳转及分页。确认窄屏和打印时字段名、工具名可完整选取。十种语言打印成 A4 时每节占一页，加两页目录共 122 页。增加正文或表格后用 Chrome 打印各语言，检查页数。截图使用公开示例或合成数据，避免包含个人路径和最近打开的文件。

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

## 本地计算套件

量化回归把数值、交换文件和显示分开记录。运行 `node tools/test-surface-shading.mjs` 核对解析椭球、截断边界及仅含两个采样点的坐标轴。检查顶点方向和三角形索引，输入标量必须保持不变。使用 `test-orbital-geometry.mjs` 核对轨道振幅和几何，使用 `test-orbital-advanced-ui.cjs` 切换 α、β、候选构型、多数据集 CUBE、手动标注和坐标单位，再核对 PNG 图注与 TSV 的来源信息。实际轨道测试需要先生成对应的本机夹具。

准备好原始输出后，运行 `node tools/test-calculation-public.mjs` 和 `node tools/test-calculation-pairs.mjs`。保持原件只读，在内存中构造方法、参考态和电荷声明矛盾的副本。原始正戊烷构象可双向比较，矛盾副本保留原值并停止自动作差。取 s014 的轨道表复查，快捷对照 TSV 的 α、β 分别指向第 4090、4109 行。用 `node tools/test-polymer.mjs` 核对多个重复单元在极大对象编号下转换为旧版括号，普通副本和可编辑 Office 数据都要重新读入，核对下一可用编号与原稿。

使用[外部日志测试清单](CALCULATION_IMPORT.md)设置 `OPENDRAW_TEST_QC_CORPUS`。运行 `node tools/test-calculation-mass.mjs` 和 `node tools/test-calculation-archive-ui.cjs`。逐项核对同位素、热化学条件、旧记录限制与独立预览。保留标记的真实原件、从原件生成的变体和完全合成的数值对照分别计数，不能将同一份输出的副本当成独立样本。

先生成并验证本次签名的 MCP 版，另按 [3D 组件](3d-runtime.md)制备运行时，取得[轨道计算](orbitals.md)列出的 xTB 6.8.0 Windows OpenBLAS 原始 ZIP。将三份输入放在新目录中。以下命令从源码根目录运行。

```powershell
go run ./tools/package-lab -mcp .build/OpenDraw-2.0.0-mcp-windows-x64.zip -3d .build/OpenDraw-2.0.0-3D-windows-x64.zip -xtb .build/xtb-6.8.0-windows-x86_64-openblas.zip -out .build/OpenDraw-2.0.0-lab-windows-x64.zip
```

工具先核对公钥签名及 MCP 文件，按程序的清单算法校验 3D 目录，核对 xTB 官方压缩包及可执行文件摘要，只加入该计算程序与全部许可文件。保留 MCP 签名清单，原版更新上限不变。另核对完整套件 ZIP 的 SHA-256，解压后与三份输入逐文件比对。从解压目录打开示例做一次本机计算，并从同一目录启动 MCP 客户端检查调用及退出。

## Windows Go 与合成预览

以下全包命令供受控的开发或 CI 环境使用。它们会执行当前源码中新增的测试，并继承本机环境变量。复测候选包时应先按[原生测试范围](native-test-safety.md)核对测试清单、隔离目录和各类跳过项。旧脚本中指定的历史包路径和真实关联测试开关不可沿用。

```powershell
go test -count=1 ./...
go test -count=1 -tags desktop,production ./...
go test -count=1 -tags desktop,production github.com/wailsapp/wails/v2/internal/frontend/desktop/windows
go vet -tags desktop,production ./...
```

第三条命令单独覆盖本地 Wails 模块。测试模拟 WebView2 主进程退出时的消息顺序，检查后续焦点事件不会调用失效的控制器。主模块用替身验证取消、用户选择重试、启动失败和 Office 嵌入场景。两项都不会触发真实的浏览器崩溃。

运行 `node tools/test-recovery-windows.cjs`，在两个窗口操作恢复列表。检查同一窗口和另一窗口只能克隆活动备份，列表打开后原窗口恢复编辑，单项和批量删除都应保留新版本。还需检查关闭后的副本仍可恢复和删除。Windows 下 `go test -run 'Recovery(Change|Commit)' .` 验证同时间戳的不同写入、已更新的心跳、缺失索引和争用下的原子比较。另核对续写及保存清理前被还原的同名副本。宿主只在持有上次回执时更新，编号已用则另存。全部测试使用隔离缓存。

浏览器用 IndexedDB 将绘图和索引作为同一条记录提交，并保留旧 localStorage 副本的读取。数据库不可用时，每次修改或刷新活动状态时，将绘图和所属窗口、会话、修订信息一起写入一个新键，成功后再移除上一份。旧版的共享索引只读。上述双窗口用例将写入与旧列表删除、清理排入同一队列，核对另一窗口刷新与批量删除之后仍能识别正在编辑的绘图。另在没有 Web Locks 的环境同时发起数据库写入和删除，并核对空间不足时的原副本。运行 `node tools/test-mixed-document-ui.cjs` 复核混合图稿的存读及旧索引损坏场景。Windows 桌面程序沿用本机文件。

用 `go test -count=1 -run '^TestProfileRenderer' .` 验证同一 WebView2 数据目录内的多窗口设置。检查首个进程选择的模式、关闭顺序、目录隔离及环境变量指定的目录。再用临时配置分别从 Office 嵌入对象和桌面窗口先启动，确认两个窗口都可以操作，关闭后新会话能重新选择渲染方式。分别在 Word、PowerPoint 中双击测试副本，编辑结构、更新文档，验证宿主撤销与重做、保存并重开，再次双击确认结构仍然可编辑。

另在独立临时用户数据目录中验证 WebView2 进程意外退出后的实际操作。只对本次受控测试实例触发故障，保留其他浏览器和 Office 实例。桌面模式选择“重试”后，新窗口以软件渲染启动一次，不重放原来的文件参数。确认可以打开“关于”，关闭后正常启动不沿用回退设置，输入文件没有变化。嵌入编辑只能提示用户返回宿主，不能启动单独的编辑器。

另测带未保存修改的文件。在独立测试目录打开二甲基 NDI，生成中文名称，等备份写入。保留另一个活动窗口的备份作为对照。中断测试窗口的浏览器进程，选择“重试”，确认只有中断窗口的备份立即提示。点击“查看… → 恢复”，将这份副本与中断前的备份比较，核对连接表、文字及坐标。原件和另一个窗口的备份应保持不变。尚未写入备份的操作可能无法恢复。

可选的预览转换和缓存检查使用合成图稿。

```powershell
node tools/gen_preview_quality.mjs
$env:OPENDRAW_PREVIEW_SOURCE = (Resolve-Path 'testdata/ole/quality127.emf').Path
$env:OPENDRAW_PREVIEW_OUTPUT = Join-Path (Get-Location) '.test-output/preview-1'
go test -count=1 -run 'TestPreview(Conversion|Cache)Proof' .
```

Windows 内存对象测试默认读取 `testdata/ole/naming-workspace-payload-c14.json`。前端脚本变更后，从源码根目录运行以下命令，使用 64 位 Windows、Python 3.11 或更高版本、本机 Node、Playwright、Edge 和已准备好本地模块缓存的 Go 1.27.3。若 Playwright 不在 Node 的本地检索路径，先将 `PLAYWRIGHT_MODULE` 指向其本地安装目录。`$work` 是源码目录以外、尚不存在且父目录已存在的本机临时路径。

```powershell
python -I -B tools/capture-naming-proof.py --work $work --write-c14
if ($LASTEXITCODE -ne 0) { throw '采集、存储或页面回读失败' }
Get-Content -LiteralPath (Join-Path $work 'proof.json')
```

工具运行 `test_naming_native_payload.cjs capture`、生产标签的 `TestNamingFrontendPayloadInMemory` 和 `test_naming_native_payload.cjs reload`。核对 63 个原始用例的顺序、每个脚本的摘要、文档与预览字节、物理尺寸及名称状态。省略 `--write-c14` 时仅记录验证输出。指定后仅在三步都通过时替换专用 C14 样本，已有的不同 C14 样本先保留在本轮临时目录的 `previous-c14.json`。旧 `naming-workspace-payload.json` 和 `naming-major-payload.json` 始终保留。再用默认输入运行测试，确认检出目录能直接复验。

文件关联默认通过内存替身检查计划、快照、跨范围回滚与恢复读回。历史 HKCU 子键测试和直接调用关联设置的守卫测试仅供另行授权的可还原环境，默认跳过。真实 Word / PPT 诊断、系统关联和桌面操作须另行验证。不要把用户路径、窗口信息或截图提交到公开仓库。

Windows 的 TestDocumentRevisionProcesses 使用两个测试进程打开同一份临时文档，检查第二次保存会报告版本冲突。前端文件保留仓库原始字节，可在开启 core.autocrlf 的新检出目录中重复运行 TestNamingFrontendPayloadInMemory，核对实际 JS 与捕获记录。

规则 18 的化学回归入口为 `node tools/test-chemistry-audit-r18.mjs`，缩写连接原子的同位素、电子态和文件回读用 `node tools/test-abbreviation-anchors.mjs` 核对。编辑器回归使用 `node tools/test-audit-editor.cjs`，需要 Playwright 和本机 Chrome，使用合成结构检查名称过期、缩写展开、多指编辑撤销及保存回执到达前的撤销与关闭。

## 桌面互操作回读

先检查受保护文件与界面操作。以下命令只需合成案例和项目中的公开样例，浏览器回归使用隔离的本地页面。

```powershell
node tools/test-drawing-capabilities.mjs
node tools/test-edit-transfer.mjs
node tools/test-cdx-details-ui.cjs
node tools/test-command-icons.cjs
node tools/test-office-data-ui.cjs
```

用重编号的立体组、两次翻转的鱼钩箭头、切换样式后的离子连接及旋转的外部文字，核对图稿、剪切、撤销和 Office 可编辑副本。对带拓扑与任意键的 CDX、CDXML 分别做水平和垂直镜像，验证回读仍带查询，不能输出一个确定结构的标识符。再做 5% 和 2000% 缩放，确认文字位置和手动线宽在重开后保持。用含显式价态氢、重复字段与检查记录的原子向两个方向拖动合并，核对 V3000 和历史记录。合并冲突必须在修改原子前停止。

图标回归按实际点击验证线型，分别捕获普通、悬停、键盘焦点、菜单选中和禁用状态。另用只显示单色轮廓的图标对照页做真人试认。按缩放档位、主题与设备分别保存首次选择和用时，不用像素距离替代用户测试。

Office 回读失败与恢复步骤见[复合存储与宿主写回](ole-storage-safety.md)。Go 用例依照[原生测试范围](native-test-safety.md)选择。仅做内存或浏览器验证时，真实 Word 与 PowerPoint 一栏应保持未验收。

- 在真实 Word 或 PowerPoint 中粘贴一个合成可编辑对象，例如四个重原子的结构。另存文档，双击对象增添一个碳原子，点击“更新文档”并关闭嵌入编辑器。在宿主中保存并关闭文件，再重新打开。检查宿主显示的预览，然后再次双击，确认第五个原子和相连的化学键都在。用自动化验收时，分别覆盖编辑期间控制程序阻塞等待和持续读取 Word 状态的情形。编辑器退出后连续调用 Word 的 `Document.Save()` 与 `Document.Close(0)`，然后独立读取磁盘文件中的嵌入结构和 EMF 预览。
- 在 OpenDraw 中绘制无反应箭头、双电子弯箭和单电子鱼钩箭头，加入方向相反及向另一侧弯曲的样例。导出 CDXML，在目标化学绘图软件中重新打开。逐一核对交叉标记、曲线方向，以及双边和单边箭头头部。记录读取程序的名称和版本。

### Windows 保存与跨窗口恢复

`go test -run TestSavePendingName` 在临时目录保持一个待删除的文件，核对路径与可用的短文件名。仍需运行同名文件替换压力测试。`node tools/test-recovery-windows.cjs` 在独立的无头浏览器中分别使用 IndexedDB 与本地回退存储，等待启动检查完成，再交替验证先删除和先提醒。列表过期时，先核对刷新后的条目，再单独确认删除。测试还会检查各窗口中的备份正文和状态记录。
