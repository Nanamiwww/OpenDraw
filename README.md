# OpenDraw

简体中文 · [English](README.en.md)　|　[1.0.42 · Windows x64](https://github.com/Nanamiwww/OpenDraw/releases/tag/v1.0.42) · [MIT 许可证](LICENSE)

OpenDraw 是 Windows 化学结构编辑器。画出结构后，可以离线生成中英文名称，查看分子式和精确质量，或把结构粘贴到 Word 和 PowerPoint 中继续编辑。

| 我要做什么 | 下载 1.0.42 |
| --- | --- |
| 绘图、命名、编辑 Office 对象 | [桌面版 · Windows x64](https://github.com/Nanamiwww/OpenDraw/releases/download/v1.0.42/OpenDraw-1.0.42-windows-x64.zip) |
| 在桌面功能之外，用 MCP 客户端调用命名和分析 | [桌面 + MCP · Windows x64](https://github.com/Nanamiwww/OpenDraw/releases/download/v1.0.42/OpenDraw-1.0.42-mcp-windows-x64.zip) |

完整解压一个包，运行其中的 `OpenDraw.exe`。需要 Windows 10/11 x64 和 Microsoft Edge WebView2。[发布说明、冻结源码与 SHA-256](https://github.com/Nanamiwww/OpenDraw/releases/tag/v1.0.42)

![OpenDraw 1.0.42 打开规则 19 的公开示例](docs/images/opendraw-rule19.png)

## 第一次命名

1. 从“文件 → 打开”选取随包的 `rule-19.chemdoc`。
2. 用选择工具框选左上角的整个结构，在“结构”菜单生成中文或英文名称。该结构的两个名称分别为**苯基氯化镁**和 **phenylmagnesium chloride**。
3. 尝试左下角的六氰合铁(II)酸钾时，将四个钾离子和中心配离子一同选中。对右下角的核苷酸，可在同一菜单查看生化专用名。

[命名速查表](docs/naming-guide.md) · [规则 19 的结构与边界](docs/naming-142.md) · [完整命名技术说明](docs/naming-scope.md)

## 在 Word 或 PowerPoint 里继续编辑

在 OpenDraw 中启用当前版本的双击编辑关联，选中结构并按 `Ctrl+J`。在 Word 或 PowerPoint 中粘贴，双击对象进入编辑，完成后点“更新文档”，最后保存宿主文档。移动程序目录后需重新启用关联。遇到问题可从“帮助 → Word / PPT 诊断…”查看本机设置。

![公开示例在 Word 中嵌入、编辑并更新](docs/images/word-edit.gif)

## 文件与数据

原生 `.chemdoc` 可保留可编辑对象、记录和名称。程序也支持 MOL、单条或多条 SDF 的桌面导入，以及 SVG、EMF、PNG、CDXML 导出。绘图和命名在本地完成。主动发起 PubChem 查询时，查询内容会发送给 PubChem。

[快速入门](QUICKSTART.md) · [科研标注与导出](docs/figure-text.md) · [MCP 接入与示例](docs/MCP.md) · [构建](docs/BUILD.md) · [测试](docs/TESTING.md) · [版本记录](CHANGELOG.md) · [第三方许可](THIRD_PARTY_LICENSES.txt)

遇到软件故障可提交[错误报告](https://github.com/Nanamiwww/OpenDraw/issues/new?template=bug.yml)。报告命名问题时，请附可公开的最小 SMILES 或结构示例、实际名称和期望名称。[命名问题表单](https://github.com/Nanamiwww/OpenDraw/issues/new?template=naming.yml)
