<p align="right"><b>简体中文</b>　<a href="README.en.md">English</a></p>

![OpenDraw　画出结构，生成中文名称](docs/images/cover-zh.png)

**OpenDraw 是开源的 Windows 化学结构编辑器。** 从螺环材料、配合物到核苷酸和短肽，在本机生成中英文名称，逐项核对名称与结构。图稿可以放入 Word 和 PowerPoint 继续编辑。

[图文手册](frontend/dist/guide/manual.md)　[24 个命名案例](examples/naming/README.md)　[功能导览](docs/tour.md)　[更新记录](CHANGELOG.md)

## 下载与使用

<!-- public-downloads -->
**当前正式版 1.0.43**　[桌面版 ZIP](https://github.com/Nanamiwww/OpenDraw/releases/download/v1.0.43/OpenDraw-1.0.43-windows-x64.zip)　[桌面版 + MCP ZIP](https://github.com/Nanamiwww/OpenDraw/releases/download/v1.0.43/OpenDraw-1.0.43-mcp-windows-x64.zip)　[发布说明与校验值](https://github.com/Nanamiwww/OpenDraw/releases/tag/v1.0.43)

下文预览 **2.0.0（构建 2301）**。表中为新版本的选择，公开下载以[正式发布页](https://github.com/Nanamiwww/OpenDraw/releases/latest)为准。
<!-- /public-downloads -->

| 你的工作 | 选择 |
| --- | --- |
| 画结构与反应路线，生成名称，分析谱图 | **桌面版**，可选安装程序或便携 ZIP |
| 从 AI 客户端或 Python 调用本机工具 | **MCP 版**，含桌面版和便携 Node.js |
| 从二维结构计算 HOMO、LUMO 并查看等值面 | **本地计算套件**，含 MCP 版、三维构象和 xTB 组件 |

需要 Windows 10 / 11 x64 和 Microsoft Edge WebView2。便携版请完整解压到新目录，再运行 `OpenDraw.exe`。

[安装与升级](docs/INSTALL.md)　[校验与安全](SECURITY.md)

## 一眼看清名称指的是哪一部分

打开[含硼螺环图稿](examples/naming/showcase.chemdoc)，按 **Ctrl+K** 打开命名工作台。将指针移到“苯基”“2,7-”或螺环母体上，同时核对图中的原子和英文名称。

<p align="center"><img width="450" src="docs/images/spiro-locants.gif" alt="工作台依次标出螺环母体、苯基、2 和 7 位以及两个硼酸酯取代基"></p>

按 **Ctrl+Shift+N**，输入 `2-(乙酰氧基)苯甲酸`，预览结构后插入画布。中文命名参照中国化学会《有机化合物命名原则 2017》。正向命名与名称反查的覆盖范围不同。

[命名支持范围](docs/naming-guide.md)　[规则 22 与书中实例](docs/naming-144-r22.md)　[配合物与螺环](examples/rule-21.chemdoc)　[核苷、短肽与脂质](examples/rule-21-biochemical.chemdoc)

## 绘图与科研分析

![OpenDraw 编辑器中带有同位素标记、反应条件和收率的酯化反应](docs/images/editor-reaction.png)

| 任务 | 从这里开始 |
| --- | --- |
| 绘制和排版 | [吸附对齐与多步反应](docs/drawing.md)　[整理结构](docs/structure-cleanup.md)　[示例图稿](examples/figure-text.chemdoc) |
| 预测与对照 | [核磁位移与溶剂叠谱](docs/nmr.md)　[发射光谱与色坐标](docs/photophysics.md) |
| 本机计算 | [分子轨道和 CUBE 导出](docs/orbitals.md)　[导入计算结果](docs/CALCULATION_IMPORT.md) |
| 批量处理 | [Python 和 MCP](docs/MCP.md)　[系列结构与本机档案](docs/workflows.md) |

<details>
<summary>查看本机计算示例</summary>

![NDI 衍生物的 HOMO 和 LUMO](docs/images/orbitals-ndi.png)

[示例结构](examples/dimethyl-ndi.chemdoc)采用气相 GFN2-xTB 单点计算。图中 1.90 eV 为轨道能级差，不能直接当作光学带隙。

</details>

## 在 Word 或 PowerPoint 里继续编辑

启用当前版本的双击编辑关联。选中结构按 **Ctrl+J**，粘贴到 Office。双击编辑，点“更新文档”，再保存 Word 或 PowerPoint 文件。[图解步骤](frontend/dist/guide/manual.md#guide-37)　[文件交换说明](docs/interchange.md)

## 常见问题

<details>
<summary>界面和手册支持哪些语言？</summary>

在“视图 → 界面语言”选择简体中文、繁體中文、English、日本語、한국어、Deutsch、Français、Español、Português 或 Русский。每种语言的[图文手册](docs/README.md)有 120 节，随包的 `OpenDraw-Manual.html` 支持离线搜索。化合物名称支持中文和英文。

</details>

<details>
<summary>图稿和查询会发送到哪里？</summary>

绘图、中文命名和随包的预测在本机完成。可选的 PubChem 查询会发送未识别的英文名称或 CAS 号。检查更新会访问 GitHub，默认手动检查。外部 AI 客户端按自身配置处理数据。[更新与隐私](docs/updates.md)

</details>

<details>
<summary>如何从旧版本迁移？</summary>

先备份。1.0.43 用户需手动安装新版。换目录后请重新检查 Office 双击编辑、文件关联和 MCP 路径。与旧版本交换图稿前，使用“文件 → 保存兼容副本”并在目标版本重开核对。[兼容性说明](docs/LEGACY_ROUNDTRIP.md)

</details>

## 开发、引用与反馈

[从源码构建](docs/BUILD.md)　[运行测试](docs/TESTING.md)　[网站](docs/WEBSITE.md)　[参与开发](CONTRIBUTING.md)　[项目方向](docs/ROADMAP.md)

[报告命名问题](https://github.com/Nanamiwww/OpenDraw/issues/new?template=naming.yml)　[报告软件故障](https://github.com/Nanamiwww/OpenDraw/issues/new?template=bug.yml)　[建议功能](https://github.com/Nanamiwww/OpenDraw/issues/new?template=feature_request.yml)

请引用实际使用的[软件版本](CITATION.cff)，计算结果请同时报告方法和输入条件。项目采用 [MIT 许可](LICENSE)，第三方组件与数据遵循[各自许可](THIRD_PARTY_LICENSES.txt)。

<details>
<summary>复制 2.0.0 的 BibTeX 引用</summary>

```bibtex
@software{opendraw200,
  author = {{OpenDraw contributors}},
  title = {{OpenDraw}},
  version = {2.0.0},
  note = {Build 2301},
  url = {https://github.com/Nanamiwww/OpenDraw}
}
```

</details>
