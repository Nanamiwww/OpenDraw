# OpenDraw 功能导览

[返回首页](../README.md)　[English](tour.en.md)

跟着示例试用 **OpenDraw 2.0.0** 的绘图、中文命名与科研分析功能。[选择安装方式](INSTALL.md)　[旧版图稿兼容性](updates.md#构建与文档兼容性)

**编辑长图的局部。** 按 **Ctrl+0** 查看全图，按 **Ctrl+3** 在目标区域拖出放大框。松手后可继续用原工具绘图，按 **Ctrl+4** 返回上一视图。缩放范围为 5%–1600%。

**把两个环拼成螺环。** 按 `6`，在两个空白位置各点一次。按 `V`，依次单击第一个环的碳、按住 Shift 单击第二个环的碳。在右侧选“拼接结构…” → “共用原子”，核对预览和分子式 C₁₁H₂₀，再应用。[图示与其他接法](../frontend/dist/guide/manual.md#guide-119)

**从一根键画起。** 按 **Z**，从空白处拖动，按住鼠标输入 `12` 后松开，即可画出十二碳链。按 **V** 切换到选择工具，单击一根键，用 **Ctrl+R** 将整个分子转到指定方向。画系列反应时，可选中多支箭头一起填写溶剂、温度和时间，保留各步收率。[绘图与排版](drawing.md)

按 **A** 拖出反应箭头，松开即可调整端点。配位键是化学键，参与结构计算。如果误画了两个孤立碳原子之间的配位键，可在检查后选择“改为反应箭头”。[查看箭头与条件](../frontend/dist/guide/manual.md#guide-17)

从“分析 → 反应分析”核对跨行路线和分步用量。选择“分析 → 光物理分析…”可直达光物理页，也可从“化合物档案”切换到该页。结构重新关联后，原计算仅供核对。

## 从结构到中文名，再从名称找回结构

打开[染料与稠杂环](../examples/rule-22.chemdoc)，按 **Ctrl+K**。选第一行，对照罗丹明 B 两性离子的正电荷和羧酸根。点“位次与基团”，将指针移到基团上，查看它在图中的位置。第二行是部分硫代的苝二酰亚胺，另两行是卟啉和含两个桥头氮的稠杂环。

![命名工作台显示罗丹明 B 两性离子的结构、分子式和中英文名称](images/naming-workbench-r22.png)

打开[二溴二辛基芴](../examples/name-links.chemdoc)，用选择工具指向“二辛基”，或双击名称选中“9,9-二辛基”。两条侧链会同时高亮。指向结构中的 Br 可反查中英文名称。

在[含硼稠环对照图](../examples/nbn-series.chemdoc)中，左右两种分子共用同一母核。指向右图名称中的“四甲基”，同时查看 7、10 位的两个硼酸酯基团。

复制其中一个名称，按 **Ctrl+Shift+N** 粘贴，核对结构预览后插入。也可以输入 `2-(乙酰氧基)苯甲酸`，找回阿司匹林。中文名在本机解析。

中文命名参照中国化学会《有机化合物命名原则 2017》。[查阅书中页码、实例和规则边界](naming-144-r22.md)。还可试用[配合物与材料](../examples/rule-21.chemdoc)，或在[核苷、短肽与脂质](../examples/rule-21-biochemical.chemdoc)中切换到“生化专用名”。[查看八组结果](naming-144.md)

## 复杂结构的中文命名

![含硼螺环、三联吡啶铁配合物和腺苷三磷酸游离酸的结构与中文系统名](images/showcase-zh.svg)

**[浏览中英文命名案例](../examples/naming/README.md)**　[图中三个结构](../examples/naming/showcase.chemdoc)　[命名范围速查](naming-guide.md)

打开上面的图稿，框选一个完整结构，选择“结构 → 更多命名方式 → 生成中文名称”。选中图稿最右侧的腺苷三磷酸，再从“结构”菜单查看生化专用名，即可把图中的系统名与 **腺苷-5′-(三磷酸四氢酯)** 对照起来。

案例库还收录了一对硅手性异构体、⁷⁷Se 标记杂环、通过不同原子配位的钌配合物，以及含二硫键的短肽。每组都附可编辑结构和双语结果。核对名称时，请保留楔键、形式电荷、配位方向和反离子。[规则 19 的适用范围](naming-142.md)　[历史规则说明](naming-scope.md)

## 下载与使用

请在独立测试账户中试用 [2.0.0 预览版](https://github.com/Nanamiwww/OpenDraw/releases/tag/v2.0.0-rc.16g3)，只使用图稿副本。解压便携版到新目录，打开 `OpenDraw.exe`。未签名的安装程序仅限隔离测试。需要 Windows 10 / 11 x64 和 Microsoft Edge WebView2。

- 绘图、命名和光谱分析可用桌面版。连接 AI 客户端可选附带便携 Node.js 的 MCP 版。
- 从二维结构计算分子轨道，请下载[计算版组装工具](https://github.com/Nanamiwww/OpenDraw/releases/download/v2.0.0-rc.16g3/OpenDraw-2.0.0-lab-setup-windows-x64.zip)。解压后运行，确认下载组件，完成后打开新目录中的 OpenDraw。[使用步骤](../tools/lab-setup/README.md)

选中一个分子，按 **Ctrl+Shift+K** 整理结构。[查看 16 种常用骨架和复杂分子的整理效果](structure-cleanup.md)。按 **Ctrl+Shift+L** 搜索已打开的图稿。

首次启动时跟随系统支持的语言，未匹配时使用英语。通过“视图 → 界面语言 / Language…”选择简体中文、繁体中文、英语、日语、韩语、德语、法语、西班牙语、葡萄牙语或俄语。手册正文和界面截图随语言切换，化合物名称保留中文和英文。随包的 `OpenDraw-Manual.html` 可以离线阅读和打印。每种语言按 12 个主题编排，共 120 节，涵盖结构绘制、反应路线、系列组图、谱图和计算。

按 **Ctrl+,** 打开“首选项”，可管理界面语言、原子快捷键、缩写、默认应用和 Word / PPT 双击编辑。默认使用浅色。开启深色模式后可单独保留白色画布，复制、打印和导出沿用图稿原色。

在“帮助 → 软件更新…”中手动检查版本或开启提醒。安装版请用新版安装程序升级。只有带有效签名更新清单的便携版才能选择退出后自动安装。[更新与隐私](updates.md)

打开随包的 `rule-19.chemdoc`，选中左上角的结构，分别生成中文和英文名称，结果为**氯化苯基镁**和 *phenylmagnesium chloride*。选择左下角的配合物盐时，记得一起选中四个钾离子。

再打开[染料与稠杂环图稿](../examples/rule-22.chemdoc)，比较罗丹明 B、苝二酰亚胺衍生物、卟啉和稠杂环。

![打开 rule-22.chemdoc 后的四个结构，依次为罗丹明 B、苝二酰亚胺衍生物、卟啉和稠杂环](images/editor-dyes.png)

[快速入门](../QUICKSTART.md)　[2.0.0 图文使用手册](../frontend/dist/guide/manual.md)　[可编辑示例](../examples/README.md)　[文档目录](README.md)

按 **Ctrl+Shift+P** 输入命令名或快捷键。选中结构后按 **Ctrl+2** 放大选区，按 **Ctrl+0** 查看整图。单击状态栏中的百分比可输入精确倍率。

打开[带条件和收率的反应图](../examples/figure-text.chemdoc)，按 **Ctrl+H** 预览并替换图中的文字。选中箭头即可限定到与它关联的条件。按 **Ctrl+E** 选择单栏、双栏或自定义宽度，检查缩放后的字号与线宽。画布上的图稿保持原尺寸。

## 在本机计算 HOMO 和 LUMO

打开 [N,N′-二甲基萘二酰亚胺](../examples/dimethyl-ndi.chemdoc)，选“分析 → 分子轨道”，保留气相，点“计算”。拖动任一轨道图可同步调整两个视角。可切换能级、调整等值面，导出图像和数据。

![同一构象的 HOMO 和 LUMO 等值面](images/orbitals-ndi.png)

图中构象的 GFN2-xTB 单点计算得到 HOMO −11.49 eV、LUMO −9.59 eV、轨道能隙 1.90 eV。它们随构象、方法和介质而变。光学带隙需另行测量或计算。[计算方法、安装和限制](orbitals.md)

单点能固定原子位置，几何优化允许原子移动。两者都显示计算结束时的轨道。若优化输出含可靠的起点信息，摘要还会列出能隙变化。可查看能级分布、片段电荷、键长与键级，或沿键查看轨道剖面。[另存 ODMO](orbitals.md#保存与恢复可复绘轨道) 后，可在另一台电脑上核对并重绘已有轨道。

也可比较不同构象或介质。气相开壳层可选自旋极化单点，分别查看 α、β 轨道。打开 CUBE 或 Molden 文件时可独立检查等值面。导入 Gaussian 或 ORCA 输出前请阅读[电子态、作业段和归档条件](CALCULATION_IMPORT.md)。与旧构建交换图稿时保留原件，先核对[历史读取器的支持范围](LEGACY_ROUNDTRIP.md)。

## 分析发射光谱、色坐标与寿命

打开[模拟档案](../examples/synthetic-record.chemdoc)，选择“分析 → 光物理分析…”，在“发射与色坐标”中单击“示例”。出现“示例数据”后，可并排查看光谱和 CIE 1931 色度图，也可单独放大其中一张。示例每 2 nm 采一个点，峰位为 526 nm，半峰宽为 86.9 nm，光谱重心为 530.7 nm。

也可导入[同一组模拟数据（TSV）](../examples/emission-cie.tsv)复算。强度类型选“能量”，基线设为 0，保留 380–780 nm 全波段。CIE 1931 色坐标为 (0.267, 0.552)。

![发射光谱、CIE 1931 色度图和主要参数](images/emission-cie.png)

色品轨迹由 [CIE 2019 数据归一化得到，采用 CC BY-SA 4.0 许可](data-credits.md)。

同一窗口还可拟合寿命、计算相对量子产率和分析 Stern–Volmer 猝灭。表格按采样间隔和误差显示读数，可导出 TSV 复算。[光物理分析](photophysics.md)　[数值显示与导出](precision.md)

## 预测核磁共振与同位素峰簇

打开 [spectra.chemdoc](../examples/spectra.chemdoc)，选“分析 → 核磁共振预测…”。在 ¹H 或 ¹³C 谱上叠加 CDCl₃ 与 DMSO-d₆ 的预测位移，指向任一条谱线查看对应原子。可按 δ 降序复制主谱的预测位移、放大局部、测量频差，或把结构、当前视野和峰表导出为 SVG 报告。

![乙酸乙酯在 DMSO-d₆ 和 CDCl₃ 中的预测氢谱与位点表](images/nmr-overlay.png)

预测采用 [nmrshiftdb2 与 NMRexp 数据](data-credits.md)。

在 ¹H 谱设置中可选择一阶裂分，或对小型自旋系统进行模拟。[跟随乙酸乙酯示例操作](../frontend/dist/guide/manual.md#guide-84)。还可切换到 ¹⁹F、³¹P，或查看 HSQC、HMBC 和 COSY 候选关联。选第二个分子邻二溴苯，打开“同位素质谱预测”，观察两个溴原子产生的特征峰簇。[模型、适用范围和验证结果](nmr.md)

## 比较系列化合物与核对反应

点击分析窗口右上角的图标，可将结果停靠在画布右侧或底部。拖动分隔线分配空间，在画布上平移、缩放和核对结构。再次点同一图标恢复浮动。

要边画边看数值，选“分析 → 实时分子性质”。固定一份参照后，用箭头切换分子并比较性质。选“结构 → 结构检查”可定位价态、重叠或反应收支问题。

| 打开示例 | 可以尝试 |
| --- | --- |
| [六个苯甲酸衍生物](../examples/series.chemdoc) | 按 Ctrl+Shift+F 检索 `[F,Cl,Br,I]`。比较性质、公共骨架与 R 基，查看相似度矩阵和分簇。 |
| [乙酸与乙醇的反应](../examples/esterification.chemdoc) | 配平反应、计算限量试剂和收率。在原子映射中指定乙醇氧的去向，检查断键与成键，复制反应 SMILES。 |

每步可保存一张计量表。向旧版本传递图稿时用“文件 → 保存兼容副本…”。窗口会列出将省略的数据。发给 1.0.43 时，可选择固定透视和条件文字，原稿的视角与文字联动仍可编辑。[文档兼容性](updates.md)

## 从一组结构到实验记录

- 用[双位点吡啶](../examples/pyridine-r.chemdoc)练习组合枚举。对称性去重后，16 种组合得到 15 个结构。可按性质或 SMARTS 筛选、导出 SDF。
- 在[两步反应](../examples/stepwise.chemdoc)中设定末步产物为 6 mmol，按计划收率倒推前一步的需求量。两步收率分别为 80% 和 75%，总收率为 60%。
- 从标尺拖出参考线，按 **Alt** 临时跳过吸附。按 **Ctrl+E** 导出，使用[回读比较](interchange.md)核对结构、立体化学、原子数据和反应映射。
- 打开[聚合物练习](../examples/repeat-unit.chemdoc)，定义重复单元或展开为可编辑的线性链。[聚合物重复单元](../frontend/dist/guide/manual.md#guide-79)

- 打开 [R 基母核](../examples/series-sites.chemdoc)，选“结构 → 系列与聚合物设计 → 按 R 基表生成结构…”，从表格生成衍生物，核对取代位置、结构差异及编号。
- 用[已关联计量表的反应](../examples/linked-yield.chemdoc)核对 75 mg 改为 70 mg 后的收率。收率文字可从表格更新，手动值保留到你确认修改。
- 用[模拟档案](../examples/synthetic-record.chemdoc)查看 HRMS、核磁、光物理和光谱。普通结构之间不再自动合计，需要核对盐或溶剂化物时可按比例试算。
- 用“文件 → 出图区域与批量导出…”为不同选区设置宽度、格式和文件名，导出带清单的 ZIP。
- [操作说明和数据边界](workflows.md)包括本机化合物库、图片导入、滴定拟合、历史记录和 Office 复制。打开已有三维坐标无需安装组件。生成构象可另配[本地三维组件](3d-runtime.md)。

[逐步练习与分析方法](analysis.md)　[填好用量的示例图稿](../examples/reaction-worksheet.chemdoc)　[配套 RXN](../examples/reaction-worksheet.rxn)

## 绘制反应路线

选中结构后按 **Ctrl+→** 添加箭头和下一步结构，修改副本即可画出产物。按 **Ctrl+Shift+X** 预览排版。相邻两步有大小、朝向一致且能唯一匹配的环时，可选“对齐相同环系”。排版只移动结构，保留键长和构型。[画碳链、稠环和等距副本](drawing.md)

打开[酯化反应](../examples/esterification.chemdoc)，按 **V**，拖动产物的一根键。对准箭杆时出现虚线，间距相等时出现成对的短线。按住 **Alt** 可暂停吸附。双击箭杆选中整步，按 **Ctrl+Shift+X** 打开“整理反应式”，预览间距、箭长和加号位置。

![产物与箭杆对齐，加号两侧等距](images/align-reaction.webp)

打开[布洛芬的六步路线](../examples/route.chemdoc)，按 **Ctrl+Shift+X**。路线按双栏宽度自动分成三行，箭杆、编号和条件各自对齐。可改为单栏、自定义宽度或往返排列，过长的条件会自动折行。

![六步反应路线由一行排成三行](images/route-layout.png)

在同一个文本框里加粗化合物编号、给收率着色，把试剂和条件附在箭头上下。图中甲醇的 ¹³C 标记保留在产物的甲氧基上，85% 为排版示例。

![苯甲酸与碳十三标记甲醇的反应图稿](images/figure-text.png)

[打开反应图稿](../examples/figure-text.chemdoc)　[上下标与文字排版](figure-text.md)　[对齐、路线、结构透视和网格排版](drawing.md)

用“结构 → 反应绘制 → 反应条件…”一次填写箭头两侧的条件。按 Ctrl+E，展开“插图检查”，对照投稿要求核对文字大小、线宽和标注重叠。勾选“灰度预览”可检查黑白可读性，原图和导出文件保留原色。

## 画机理、聚合物和配合物

100 个内置模板涵盖 20 种常见蛋白质氨基酸。搜索 RhB 可分别插入罗丹明 B 的内酯、阳离子或两性离子。在“结构”菜单中可以收起和展开缩写。选中楔键起点，在“更多原子属性”中查看或调整绝对、外消旋（AND）和相对（OR）构型。[构型分组与文件交换](drawing.md#构型分组)

打开[图形示例](../examples/objects.chemdoc)，查看重复单元与过渡态括号、氢键、多中心键、轨道和环填色。选中结构后用“对象 → 加括号”一步加上 [ ]n。也可以给原子和键着色，把几个对象组合起来一起移动。

![重复单元、过渡态、氢键、多中心键、轨道和环填色](images/drawing-objects.svg)

## 在 Word 或 PowerPoint 里继续编辑

1. 在“文件 → 首选项… → Word / PPT 双击编辑…”启用当前版本的关联。选中结构，按 `Ctrl+J`，粘贴到 Word 或 PowerPoint。
2. 双击对象，在 OpenDraw 中修改结构，点击“更新文档”，再保存 Word 文档或 PowerPoint 演示文稿。

<details>
<summary>查看操作示意　将苯改为苯酚并更新 Word 文档</summary>

![在 Word 中双击苯环，在 OpenDraw 里改成苯酚，再更新文档](images/word-edit.gif)

</details>

用 `Ctrl+C` 粘贴到 Office 时显示为静态图片。剪贴板仍可带有选区内的结构和普通记录字段。只分享图片时，可导出未嵌入结构的 PNG。移动程序目录后，请重新启用关联。遇到问题可查看“帮助 → Word / PPT 诊断…”。

## 核对分子式与质谱计算值

选中[阿司匹林示例](../examples/aspirin.chemdoc)，在右侧“化学信息”页签中可查看精确质量、元素组成和常见离子的理论 *m/z*。例如，中性分子的精确质量显示为 180.0423 Da，复制值为 180.042259 Da，[M + H]⁺ 的计算 *m/z* 为 181.0495。

![阿司匹林的结构、元素组成和高分辨质谱计算值](images/editor-aspirin.png)

## 用 Python 或 MCP 批量分析

在 MCP 包解压后的程序目录打开 PowerShell，运行 `.\runtime\node.exe .\mcp\config.mjs`，把输出加入客户端的 `mcpServers` 配置。用 `opendraw_name_structure` 传入 `{"format":"smiles","structure":"CCO"}`，即可得到乙醇和 *ethanol*。也可用 Python 3.10+ 运行 `python -B python/example.py`，批量命名、计算性质与核磁位移、核对反应或分析光谱。[客户端配置和工具示例](MCP.md)

用 `opendraw_structure_from_name` 从中文或英文名获取结构。使用 `opendraw_name_batch`，一次可提交 1 至 16 条记录，每条可单独选择系统命名或生化专用名。

绘图、命名和计算在本地完成。按 **Ctrl+Shift+N** 可在本机解析中英文名。仅在启用联网查询时，软件才会向 PubChem 发送未识别的英文名或 CAS 号。使用外部 MCP 客户端前，请确认其数据处理方式。

## 文件格式

| 用途 | 格式 |
| --- | --- |
| 保存结构、标注和记录，留待继续编辑 | OpenDraw 原生 `.chemdoc` |
| 从其他软件导入结构 | MOL、SDF、SMILES、标准 InChI（Ctrl+I）、中英文名称 |
| 交换反应文件 | 读写单步 V2000 / V3000 `.rxn` 或[多步 RDfile](interchange.md#单步与多步反应)。文字和用量另存 `.chemdoc` |
| 交换带原子映射的反应 | [反应 SMILES](../examples/esterification.rsmi)，在“分析 → 反应分析 → 反应原子映射…”查看原始映射 |
| 导出矢量图或位图，或打印 | PDF、SVG、EMF、PNG、TIFF |
| 与 ChemDraw 等软件交换图稿 | 打开或导出 [CDXML](../examples/aspirin.cdxml) 和二进制 CDX，或直接复制粘贴。复核标注、缩写和键型 |

## 引用与反馈

请引用实际使用的版本，保留输入结构，并记录命名规则和命名方式。OpenDraw 2.0.0 使用规则 22。[引用元数据](../CITATION.cff)

[报告命名问题](https://github.com/Nanamiwww/OpenDraw/issues/new?template=naming.yml)　[报告软件故障](https://github.com/Nanamiwww/OpenDraw/issues/new?template=bug.yml)　[构建](BUILD.md)　[测试](TESTING.md)　[版本记录](../CHANGELOG.md)　[软件与数据许可](../THIRD_PARTY_LICENSES.txt)
