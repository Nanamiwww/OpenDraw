![OpenDraw — 把结构，画清楚。](docs/images/opendraw-banner.png)

# OpenDraw

**面向 Windows 的化学结构编辑器。** 绘制具体结构，生成中英文名称，导出图片或放进 Word / PowerPoint 继续编辑。

[下载 Windows 版](https://github.com/Nanamiwww/OpenDraw/releases/latest) · [查看 1.0.39](https://github.com/Nanamiwww/OpenDraw/releases/tag/v1.0.39) · [命名范围](docs/naming-scope.md) · [源码构建](docs/BUILD.md)

## 从绘图到文档

- **绘制与整理**：原子、键、环、模板，框选与套索，旋转翻转，多文档标签页。
- **结构命名**：根据选中的具体结构生成英文或中文名称，在已实现的有机小分子范围内工作，不依赖数据库命中。
- **化学信息**：分子式、质量、同位素、SMILES、InChI、HRMS 计算与元素分析。
- **导入导出**：MOL、SDF、SMILES、原生 `.chemdoc`；导出 SVG、EMF、PNG、CDXML。
- **Word / PowerPoint**：复制为可编辑对象，双击后继续修改；软件内附带诊断入口。

![OpenDraw 1.0.39 的结构命名与化学信息界面](docs/images/opendraw-interface.png)

*上图由 1.0.39 实际前端在隔离浏览器中生成，使用随包公开示例结构；不是原生 Office 验收截图。顶部横幅为品牌宣传图。*

## 下载与使用

1. 在 [Releases](https://github.com/Nanamiwww/OpenDraw/releases/latest) 下载 **OpenDraw-1.0.39-windows-x64.zip**。
2. 解压后运行 `OpenDraw.exe`。系统需 Windows 10/11 x64 和 Microsoft Edge WebView2。
3. 直接绘图，或打开结构文件。可用随包 `structure-and-naming.chemdoc` 体验结构与名称。

生成名称：选中结构后，从软件的“结构”菜单选择相应的中英文命名选项。

在 Word 或 PowerPoint 中使用可编辑结构时，先在 OpenDraw 启用当前版本的双击编辑关联，再用“复制为可编辑对象”（`Ctrl+J`）将结构粘贴到文档。双击结构进行修改，点击“更新文档”后，回到 Word 或 PowerPoint 保存宿主文档。移动 OpenDraw 程序目录后需重新启用关联，可从“帮助 → Word / PPT 诊断…”检查本机设置。

CDXML 导出的无反应箭头、双电子弯箭和单电子鱼钩箭头已用 InDraw 8.2.3 回读。文件保留原始贝塞尔曲线，并为 InDraw 提供经过同一起点、中点和终点的椭圆弧。无反应叉号采用 CDXML 的 `arrow` 对象，仅识别旧式 `graphic` 对象的软件可能不显示它。

普通使用请选择 Windows 下载包；GitHub 的“Source code”下载项是源码，需要自行构建。每次发布附带 `SHA256SUMS.txt` 供核对。

## 命名与化学范围

命名覆盖已实现的有机小分子规则，支持范围、例外与依据见 [命名范围与实施说明](docs/naming-scope.md)。本项目仍在持续完善，正式使用前请核对结构、互变异构、立体信息和名称；不承诺完整的 IUPAC / PIN 覆盖或与商业命名引擎等价。

性质与 HRMS 展示的是计算结果；软件不替代实验确认。

在两个窗口编辑同一份 `.chemdoc` 时，若另一窗口已经保存，当前窗口会保留编辑并提示冲突。选「另存为」可保存自己的版本，再重新打开原文件比较。

导入支持的 MOL/SDF 缩写组时，多连接点结构会保留展开的原子和键。相对立体构型可用原生文档或 MOL/SDF 保存。若普通 SMILES 无法完整表达所选结构，程序会提示原因。导出一条记录中的部分原子时，片段会去掉母体名称、已跟踪的身份字段，以及可识别的结构标签，如 `SMILES_CANONICAL` 和 `Structure ID`。批次号和其他自定义注释会保留。含未定义 R 基时，质量和元素分析要等组成确定后才显示。

## 当前版本

当前源码为 **1.0.40**，化学命名规则修订 **15**。新增合成试剂、材料母体、中文复合取代基、显式溶剂合物及部分相对构型的命名。[本版覆盖范围和输入示例](docs/naming-140.md)

- 多结构旋转、翻转后，自动名称保持水平并跟随对应结构排布，空间不足时增加间距，整步可撤销。
- 更新应用图标，提供 16–1024 px PNG、SVG 原稿和多尺寸 ICO。
- 自有代码以 MIT 公开；第三方组件保留原许可证。

发布说明见 [v1.0.39](https://github.com/Nanamiwww/OpenDraw/releases/tag/v1.0.39)。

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

OpenDraw is a Windows chemical structure editor with bilingual structure naming, chemical information, multi-document editing, and editable Word / PowerPoint objects. Naming is limited to implemented rules; consult the documented scope and verify chemical results before formal use. Download the Windows package from [Releases](https://github.com/Nanamiwww/OpenDraw/releases/latest), or build from source under the MIT license (third-party licenses apply separately).
