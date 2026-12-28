# 测试与开发工具

## 1.0.44 快速入口

- `npm run test:r22` 运行中文命名、中文反查、构型、离子、旧名称、天然产物及 [ChEBI 回归](rule22/README.md)。`node tools/test-examples-r22.mjs` 对比双语表格、图稿和 MCP。用于对照的旧输入保留原文，当前预期改动列在 [revisions.mjs](rule22/revisions.mjs)。
- `npm run test:analysis` 检查显示精度、拟合、光谱、轨道文件与自旋模拟，以及固定骨架、回读、重复单元、组合和多步投料。[完整测试](../docs/TESTING.md)另含 Windows 实际计算。
- `npm run test:r21` 串行运行词条、手册、更新、化学分析、谱图、系列比较、示例和双语命名测试。离线时可直接按 [测试说明](../docs/TESTING.md) 用 Node.js 执行相同脚本。
- [rule21](rule21/) 包含九类结构的规则组合、边界样例和参考名称。`python tools/rule21/build-parents.py <OPSIN-2.10.0.jar>` 将 `parents.txt` 转为带位次的母体图。重建后比较差异，再检查衍生物和重排结果。
- [谱图测试](test-spectra-r21.mjs) 可直接加载随程序提供的参数。训练数据、按连接关系划分的留出集和溶剂筛选方法见[核磁说明](../docs/nmr.md)。
- `npm run test:drawing` 检查多步路线排版、标签读法、名称解析和图形对象。对应的界面测试和 ChemDraw 样例见[测试说明](../docs/TESTING.md#路线图形与-chemdraw-互通)。
- [手册截图工具](manual-figures.cjs) 从运行中的程序截取十种语言的界面图并加编号。[CDX 编号表](gen-cdx-tables.mjs) 和 [OPSIN 浏览器版本](opsin/README.md) 只在升级对应资料时重新生成。
- [手册生成器](build-manual.mjs) 从十份正文和共享插图生成单个离线 HTML 文件。发布时使用 [Windows 打包器](package-mcp-windows.ps1)，签名与个人密钥的处理见[构建说明](../docs/BUILD.md)。

## 工具索引

从源码根目录运行。常用命令与环境要求见 [测试说明](../docs/TESTING.md)，构建见 [构建说明](../docs/BUILD.md)。测试输出使用新的 `.test-output/` 子目录，不提交输出、缓存或本机诊断记录。

| 路径 | 用途 |
| --- | --- |
| [材料与中间体](test-materials-r17.mjs)、[电子态与配合物](test-electron-coordination-17.mjs)、[糖与肽](test-biochemical-r17.mjs)、[溶剂与电解质](test-solvent-electrolyte-revision17.mjs)、[显式记录字段](test-record-declarations-revision17.mjs) | [1.0.41 命名规则修订 17](../docs/naming-141-r17.md) 的精确双语名、结构回读与边界 |
| `test_naming*.mjs`、`test_ion_major_information.mjs` | 命名及输入信息保护回归 |
| [合成中间体与含硫材料](test_naming_functional141.mjs)、[自由基与溶剂合物](test-radicals-solvates-141.mjs) | 对照取代位置、电子态和组成，核对双语结果 |
| [累积双键](test-naming-cumulenes.mjs)、[溶剂合物与相对构型](test_solvate_relative.mjs)、[中文复合取代基](naming-major-acceptance/test-zh-compound-prefixes.mjs)、[同卤配离子](naming-major-acceptance/test-halometalates.mjs) | 1.0.40 命名专项回归 |
| `test_masses.mjs`、`test_molfile_v3000.mjs` | 质量计算与结构格式 |
| `test_template_atoms.mjs`、`test_aromatic_nh.mjs` | 模板操作与芳香 N–H 输入 |
| `repair129`–`repair139` | 对应缺陷的专项回归、样本及独立期望；目录名表示来源，不表示失效 |
| [naming-acceptance](naming-acceptance/) | 早期固定集、比较器和已存档解析结果 |
| [naming-major-acceptance](naming-major-acceptance/README.md) | 分层案例、规范预期、故意错误答案、来源和评估工具 |
| `fixtures/`、各专项内的 `fixtures*/` | 回归输入，不能当作测试输出删除 |
| `page-tests/`、`test_naming_native_payload.cjs` | 前端流程和原生载荷采集/回读 |
| `office-check/` | Windows / Office 诊断辅助；按脚本说明使用测试文档 |
| [mkres](mkres/) | Windows 图标与版本资源生成 |

`repair*` 中的测试以及首次评估快照均保留原内容，避免丢失既有缺陷的保护和答案来源。部分历史比较脚本需要外部旧版本或 OPSIN；先看其参数说明，不能把未运行的步骤算作通过。

旧版报告和当时的验收结果见 [历史材料](../docs/HISTORY.md)。
