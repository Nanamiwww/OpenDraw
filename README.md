# OpenDraw

简体中文 · [English](README.en.md)

[![OpenDraw 1.0.43](https://img.shields.io/badge/Windows_x64-1.0.43-145bc4)](https://github.com/Nanamiwww/OpenDraw/releases/tag/v1.0.43)
[![MIT](https://img.shields.io/badge/license-MIT-157765)](LICENSE)
[![Downloads](https://img.shields.io/github/downloads/Nanamiwww/OpenDraw/total?color=365f93)](https://github.com/Nanamiwww/OpenDraw/releases)
[![Chemistry](https://github.com/Nanamiwww/OpenDraw/actions/workflows/chemistry.yml/badge.svg?branch=main)](https://github.com/Nanamiwww/OpenDraw/actions/workflows/chemistry.yml)

**画出结构，离线生成中文名称。** OpenDraw 是开源的 Windows 化学结构编辑器。你可以给螺环材料、配合物、核苷酸和短肽等结构命名，对照英文结果，再把可编辑的结构放进 Word 或 PowerPoint。

**[下载桌面版](https://github.com/Nanamiwww/OpenDraw/releases/download/v1.0.43/OpenDraw-1.0.43-windows-x64.zip)**　·　**[下载桌面版 + MCP](https://github.com/Nanamiwww/OpenDraw/releases/download/v1.0.43/OpenDraw-1.0.43-mcp-windows-x64.zip)**　·　[发布说明与 SHA-256](https://github.com/Nanamiwww/OpenDraw/releases/tag/v1.0.43)

**1.0.43 · 命名规则 20**　按 **Ctrl+K** 打开命名工作台，批量核对中英文名称。两个版本都附带八个新示例和可搜索的离线手册。 [下载图文手册（PDF）](https://github.com/Nanamiwww/OpenDraw/releases/download/v1.0.43/OpenDraw-1.0.43-Manual.pdf)

## 一次核对多种结构的中文名和英文名

打开[配位与材料示例](examples/rule-20.chemdoc)，按 **Ctrl+K**。左侧对照中英文名称，右侧核对配位方向、分子式和单同位素质量。筛选出需要的结果，可插入画布或导出为 TSV。

![命名工作台中的二氯合铂配合物、含硒稠环、二膦酸酯和二硫代氨基甲酸酯](docs/images/naming-workbench-r20.png)

再打开[核苷与肽示例](examples/rule-20-biochemical.chemdoc)，切换到“生化专用名”。以 **2′-脱氧-2′-氟-5-碘-5′-O-甲基胞苷** 为例，可核对碱基的 5 位和糖的 5′ 位。[查看八个双语结果和规则 20 的适用边界](docs/naming-143.md)

## 复杂结构的中文命名

![从上到下为螺环材料、三联吡啶铁配合物和腺苷三磷酸游离酸的结构与中文系统名](docs/images/chinese-naming.png)

**[浏览 24 个中英文命名案例](examples/naming/README.md)**　·　[下载图中三个结构](https://github.com/Nanamiwww/OpenDraw/raw/refs/heads/main/examples/naming/showcase.chemdoc)　·　[命名范围速查](docs/naming-guide.md)

打开上面的图稿，框选一个完整结构，选择“结构 → 生成中文名称”。选中图稿最右侧的腺苷三磷酸，再从“结构”菜单查看生化专用名，即可把图中的系统名与 **腺苷-5′-(三磷酸四氢酯)** 对照起来。

案例库还收录了一对硅手性异构体、⁷⁷Se 标记杂环、通过不同原子配位的钌配合物，以及含二硫键的短肽。每组都附可编辑结构和双语结果。核对名称时，请保留楔键、形式电荷、配位方向和反离子。[规则 19 的适用范围](docs/naming-142.md) · [完整规则说明](docs/naming-scope.md)

## 下载与使用

两个包都包含桌面编辑器。需要从 MCP 客户端调用命名或分析时，选择附带便携 Node.js 的 MCP 包。完整解压到固定目录，运行 `OpenDraw.exe`。需要 Windows 10/11 x64 和 Microsoft Edge WebView2。

打开随包的 `rule-19.chemdoc`，选中左上角的结构，分别生成中文和英文名称，结果为**苯基氯化镁**和 *phenylmagnesium chloride*。选择左下角的配合物盐时，记得一起选中四个钾离子。

![随包的四个规则 19 示例](docs/images/opendraw-rule19.png)

[快速入门](QUICKSTART.md) · [1.0.43 图文使用手册](frontend/dist/guide/manual.md) · [可编辑示例](examples/README.md) · [文档目录](docs/README.md)

## 绘制反应路线

在同一个文本框里加粗化合物编号、给产率着色，把试剂和条件附在箭头上下。图中甲醇的 ¹³C 标记保留在产物的甲氧基上，85% 为排版示例。

![苯甲酸与碳十三标记甲醇的反应图稿](docs/images/figure-text.png)

[下载反应图稿](https://github.com/Nanamiwww/OpenDraw/raw/refs/heads/main/examples/figure-text.chemdoc) · [上下标、行距、折行与导出](docs/figure-text.md)

## 在 Word 或 PowerPoint 里继续编辑

1. 在“文件 → Word / PPT 双击编辑…”启用当前版本的关联。选中结构，按 `Ctrl+J`，粘贴到 Word 或 PowerPoint。
2. 双击对象，在 OpenDraw 中修改结构，点击“更新文档”，再保存 Word 文档或 PowerPoint 演示文稿。

![在 Word 中双击苯环，在 OpenDraw 里改成苯酚，再更新文档](docs/images/word-edit.gif)

只需静态图片时用 `Ctrl+C`。移动程序目录或升级后，请重新启用关联。遇到问题可查看“帮助 → Word / PPT 诊断…”。

## 核对分子式与质谱计算值

选中[阿司匹林示例](https://github.com/Nanamiwww/OpenDraw/raw/refs/heads/main/examples/aspirin.chemdoc)，在右侧“化学信息”页签中可查看精确质量、元素组成和常见离子的理论 *m/z*。例如，中性分子的精确质量为 180.0423，[M + H]⁺ 的计算 *m/z* 为 181.0495。

![阿司匹林的结构、元素组成和高分辨质谱计算值](docs/images/analysis.png)

## 用 MCP 调用命名与分析

在 MCP 包解压后的程序目录打开 PowerShell，运行 `.\runtime\node.exe .\mcp\config.mjs`，把输出加入客户端的 `mcpServers` 配置。用 `opendraw_name_structure` 传入 `{"format":"smiles","structure":"CCO"}`，即可得到乙醇和 *ethanol*。[客户端配置和工具示例](docs/MCP.md)

1.0.43 新增 `opendraw_name_batch`，一次可提交 1 至 16 条记录，每条可单独选择系统命名或生化专用名。

绘图、命名和计算在本地完成。主动查询 PubChem 时会向其发送查询内容。使用外部 MCP 客户端前，请确认其数据处理方式。

## 文件格式

| 用途 | 格式 |
| --- | --- |
| 保存结构、标注和记录，留待继续编辑 | OpenDraw 原生 `.chemdoc` |
| 从其他软件导入结构 | MOL、单条或多条记录的 SDF |
| 导出矢量图或位图 | SVG、EMF、PNG |
| 向其他化学绘图软件传递图稿 | CDXML 导出，导入后请复核标注和键型 |

## 引用与反馈

请引用实际使用的版本，保留输入结构，并记录命名规则和命名方式。[OpenDraw 1.0.43](https://github.com/Nanamiwww/OpenDraw/releases/tag/v1.0.43) 使用规则 20。[引用元数据](CITATION.cff)

[报告命名问题](https://github.com/Nanamiwww/OpenDraw/issues/new?template=naming.yml) · [报告软件故障](https://github.com/Nanamiwww/OpenDraw/issues/new?template=bug.yml) · [构建](docs/BUILD.md) · [测试](docs/TESTING.md) · [版本记录](CHANGELOG.md) · [第三方许可](THIRD_PARTY_LICENSES.txt)

## 相关科研工具

[墨读 Markdown](https://github.com/Nanamiwww/modu-markdown) 可在 Windows 上离线读写科研笔记。将 OpenDraw 导出的 PNG 插入笔记，再与反应式、参考文献和实验数据一起阅读。
