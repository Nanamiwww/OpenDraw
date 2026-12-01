![OpenDraw — 把结构，画清楚。](docs/images/opendraw-banner.png)

# OpenDraw

**面向 Windows 的化学结构编辑器。** 绘制具体结构，生成中英文名称，导出图片或放进 Word / PowerPoint 继续编辑。

[下载 Windows x64 版][releases] · [本地 MCP 接入](docs/MCP.md) · [1.0.41 命名示例](docs/naming-141-r17.md) · [命名范围](docs/naming-scope.md) · [源码构建](docs/BUILD.md)

## 从绘图到文档

- **绘制与整理**：原子、键、环、模板，框选与套索，多文档标签页。旋转或翻转多幅结构时，自动名称跟随对应结构并保持水平。
- **结构命名**：选中结构即可离线生成中文或英文名称。除有机小分子外，已实现的规则还覆盖部分配离子、盐和显式声明的溶剂合物。
- **化学信息**：分子式、质量、同位素、SMILES、InChI、HRMS 计算与元素分析。
- **导入导出**：MOL、SDF、SMILES、原生 `.chemdoc`；导出 SVG、EMF、PNG、CDXML。
- **Word / PowerPoint**：复制为可编辑对象，双击后继续修改；软件内附带诊断入口。

![OpenDraw 1.0.39 的结构命名与化学信息界面](docs/images/opendraw-interface.png)

*上图由 1.0.39 实际前端在隔离浏览器中生成，使用随包公开示例结构；不是原生 Office 验收截图。顶部横幅为品牌宣传图。*

## 下载与使用

1. 打开 [最新正式发布页][releases]，下载附件中以 `-windows-x64.zip` 结尾的 Windows 包。
2. 解压后运行 `OpenDraw.exe`。系统需 Windows 10/11 x64 和 Microsoft Edge WebView2。
3. 直接绘图，或打开结构文件。可用随包 `structure-and-naming.chemdoc` 体验结构与名称。

生成名称：选中结构后，从软件的“结构”菜单选择相应的中英文命名选项。

MCP 版还可从客户端调用本地双语命名、结构分析和绘图文档生成。在完整解压目录运行 `.\runtime\node.exe .\mcp\config.mjs` 可获得本机配置。[MCP 接入与调用示例](docs/MCP.md)

在 Word 或 PowerPoint 中使用可编辑结构时，先在 OpenDraw 启用当前版本的双击编辑关联，再用“复制为可编辑对象”（`Ctrl+J`）将结构粘贴到文档。双击结构进行修改，点击“更新文档”后，回到 Word 或 PowerPoint 保存宿主文档。移动 OpenDraw 程序目录后需重新启用关联，可从“帮助 → Word / PPT 诊断…”检查本机设置。

CDXML 导出的无反应箭头、双电子弯箭和单电子鱼钩箭头已用 InDraw 8.2.3 回读。文件保留原始贝塞尔曲线，并为 InDraw 提供经过同一起点、中点和终点的椭圆弧。无反应叉号采用 CDXML 的 `arrow` 对象，仅识别旧式 `graphic` 对象的软件可能不显示它。

校验时，将文件的 SHA-256 与同版 `SHA256SUMS.txt` 中对应文件名的值比较。要自行构建，选用同版以 `-source.zip` 结尾的冻结源码包。

## 命名与化学范围

支持的结构类别、输入要求和已知限制见 [命名范围与实施说明](docs/naming-scope.md)。程序给出已实现规则下的一般系统名称。正式使用前请核对结构、互变异构、立体信息和名称。

性质与 HRMS 展示的是计算结果；软件不替代实验确认。

在两个窗口编辑同一份 `.chemdoc` 时，若另一窗口已经保存，当前窗口会保留编辑并提示冲突。保存写入期间若撤销到另一份画布内容，当前标签页会保留相应的恢复副本。写入尚未结束时点击关闭，程序会提示等待，文档仍可继续编辑。选「另存为」可保存自己的版本，再重新打开原文件比较。

导入支持的 MOL/SDF 缩写组时，多连接点结构会保留展开的原子和键。相对立体构型可用原生文档或 MOL/SDF 保存。若普通 SMILES 无法完整表达所选结构，程序会提示原因。导出一条记录中的部分原子时，片段会去掉母体名称、已跟踪的身份字段，以及可识别的结构标签，如 `SMILES_CANONICAL` 和 `Structure ID`。批次号和其他自定义注释会保留。含未定义 R 基时，质量和元素分析要等组成确定后才显示。

## 当前版本

**OpenDraw 1.0.41 使用命名规则 18。** 此次修正了 `PtBu3` 和 `NiPr2` 的组成、膦配体的电荷、醚或硫醚与硼烷配位时的隐式氢数，并改进了联吡啶、菲啰啉和硫代苝二酰亚胺在等价单双键画法下的命名。给有明确连接原子的缩写指定同位素、自由基或氢数后，收缩态和展开态使用同一连接原子的属性。编辑手性中心导致构型改变时，已有自动名称会提示重新生成。[规则 17 新增的六类结构及其输入边界](docs/naming-141-r17.md)

命名范围也区分了同位素标记的位置。短桥上的杂原子带有显式同位素标记时，程序提示原因。部分碳酸氢根含 ¹³C、其余为天然丰度的碳酸氢钙可生成英文名称，中文名称会提示当前限制。

桌面版从“打开”、系统拖放和启动参数获得文件读取授权。旧记录若提示重新选择文件，可从“打开”再选一次。MCP 服务默认通过本地标准输入输出处理单条结构，并在连续调用间复用化学引擎。[MCP 接入说明](docs/MCP.md)

1.0.40 的合成试剂、材料、显式溶剂合物和相对构型示例仍可查阅。[1.0.40 命名说明](docs/naming-140.md)

## 数据与网络

绘图、原生命名和大部分计算在本地执行。用户主动使用 PubChem 查询时，会向 PubChem 发送相应查询。

反馈问题时，请使用可公开的最小示例，避免附上私人研究文件、系统诊断原始日志或敏感路径。公开源码不含原研究文档提取图；说明见 [公开源码范围](docs/PUBLIC-SOURCE.md)。

## 开发

- [构建说明](docs/BUILD.md)：Go 1.27.3，Windows x64；前端和所需资源已包含。
- [测试说明](docs/TESTING.md)：命名、格式、界面及 Windows 测试入口。
- [图标说明](build/icon/README.md)：矢量原稿与可复现资源生成。

`third_party/wails/v2` 包含本项目所需补丁，应与仓库一起构建。普通 Go 构建不需要 npm。

### 仓库结构

| 位置 | 内容 |
| --- | --- |
| 根目录的 Go 文件、`internal/` | Windows 后端、文件与 Office 功能及其测试 |
| `frontend/dist/` | 实际界面、绘图、命名代码及 RDKit 资源，构建必需 |
| `third_party/`、`go.mod`、`go.sum` | 含补丁的依赖与版本锁定 |
| `tools/`、`testdata/` | 回归测试、输入样本与基准数据 |
| `build/`、`ole_samples/`、`rsrc_windows_amd64.syso` | 图标、Office 示例与编译所需资源 |
| `docs/`、`examples/` | 文档、宣传图和公开示例 |

[文档导航](docs/README.md) · [测试目录](tools/README.md) · [历史材料](docs/HISTORY.md)

旧版构建说明和重复的验收快照通过历史索引查阅；有效测试及其原始期望继续保留。源码整理不改变程序版本和 Release 下载包。


## License

OpenDraw 自有代码采用 [MIT](LICENSE)，署名 **OpenDraw contributors**。RDKit、Wails、Go 依赖与其他随附资源遵循各自许可证，见 [第三方许可](THIRD_PARTY_LICENSES.txt)。

## English

The Windows MCP edition includes a portable Node.js runtime. Its local stdio server exposes bilingual naming, structure analysis and creation of editable OpenDraw documents from inline SMILES, MOL or single-record SDF. Run `runtime\node.exe mcp\config.mjs` from the extracted directory to print a client configuration. [MCP setup](docs/MCP.md)

OpenDraw is a Windows chemical structure editor with offline Chinese and English naming, chemical information, multi-document editing, and editable Word / PowerPoint objects. On the [latest release page][releases], download the asset ending in `-windows-x64.zip`, extract it, and run `OpenDraw.exe`. Version 1.0.41 uses naming rule 18. It corrects phosphine charges and borane adduct formulas, recognizes additional equivalent drawings of ligands and thionated perylene diimides, and marks existing names for regeneration after a stereochemical change. [Examples introduced with rule 17](docs/naming-141-r17.md)

[releases]: https://github.com/Nanamiwww/OpenDraw/releases/latest
