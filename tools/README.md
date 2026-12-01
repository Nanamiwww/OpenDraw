# 测试与开发工具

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
