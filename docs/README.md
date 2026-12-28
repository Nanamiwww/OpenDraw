# 文档导航

## 使用与开发

### 从示例开始

- [下载与使用](../README.md#下载与使用)　[安装与迁移](INSTALL.md)　[中文导览](tour.md)　[English tour](tour.en.md)
- 在“帮助 → 图文使用手册…”按当前界面语言阅读，或在随包的 `OpenDraw-Manual.html` 中选择语言。每种语言有 12 个主题、120 节和对应的界面截图。
- [简体中文](../frontend/dist/guide/manual.md)　[繁體中文](../frontend/dist/guide/zh-TW.md)　[English](../frontend/dist/guide/en.md)　[日本語](../frontend/dist/guide/ja.md)　[한국어](../frontend/dist/guide/ko.md)　[Deutsch](../frontend/dist/guide/de.md)　[Français](../frontend/dist/guide/fr.md)　[Español](../frontend/dist/guide/es.md)　[Português](../frontend/dist/guide/pt.md)　[Русский](../frontend/dist/guide/ru.md)
- [中英文命名案例库](../examples/naming/README.md)收录六组 24 个可编辑结构，前四组用系统命名，核苷酸和短肽用生化专用名。
- [可编辑示例](../examples/README.md)包括功能导览的三例系统命名、科研排版和阿司匹林分析。
- [在 Word 或 PowerPoint 里继续编辑](../README.md#在-word-或-powerpoint-里继续编辑)介绍如何粘贴结构和更新文档。

### 绘图、文件与恢复

- [绘图与交换图稿](drawing.md)演示拖动吸附、整理反应式和多步路线、图形与括号、结构透视、网格排版、ChemDraw 文件交换和打印。
- [整理结构](structure-cleanup.md)展示常用骨架、螺环和配合物的画法。
- [文件互通与回读](interchange.md)列出 ChemDraw、MOL / SDF、原子数据、查询模板、RXN 和多步 RDfile 的操作与适用范围。
- [旧图稿记录字段的只读提取](RECORD_EXTRACTION.md)适用于旧版写出后超限的原生文档，可保留重名字段与原顺序。
- [软件更新](updates.md)说明三种更新方式、备份、隐私和签名验证。

### 化学与实验数据

- [从系列设计到实验档案和出图](workflows.md)介绍练习材料、存储范围和模型限制。[三维组件](3d-runtime.md)说明离线安装和校验方法。
- [规则 22 的中文依据与四个示例](naming-144-r22.md)按《有机化合物命名原则 2017》列出适用条款和实例。配合[中英文命名速查](naming-guide.md)从结构生成名称或从中文名还原结构。
- [命名范围](naming-scope.md)：已实现规则、限制及历史变化。
- [检索、骨架、聚类、反应与同位素质谱](analysis.md)包含可跟做的分析练习。
- [分子轨道](orbitals.md)介绍单点能、几何优化、自旋极化、片段电荷、几何与键级、轨道剖面和 ODMO 复绘。另见[外部结果与计算档案](CALCULATION_IMPORT.md)和[公开场文件验证](QUANTUM_FIELDS_PUBLIC.md)。
- [光物理分析](photophysics.md)介绍发射光谱、CIE 1931 色坐标、寿命、量子产率和猝灭。[数值显示与导出](precision.md)说明读数与复算的区别。
- [核磁共振预测](nmr.md)介绍位移、溶剂、关联、峰表和模型误差。

### 集成与开发

- [从 MCP 客户端调用 OpenDraw](MCP.md)介绍本地工具、输入格式和接入步骤。
- [构建](BUILD.md)　[官网与手册](WEBSITE.md)　[项目方向](ROADMAP.md)　[安全报告](../SECURITY.md)
- [测试](TESTING.md)：日常回归及 Windows 专项的运行方式。
- [测试目录](../tools/README.md)：脚本、样本、基准数据分别放在哪里。
- [公开源码说明](PUBLIC-SOURCE.md)：公开材料范围与第三方许可说明。
- [图标资源](../build/icon/README.md)：原稿与生成入口。
- [界面用词](ui-terms.md)列出记录、计量、命名和科学符号的写法。

## 早期命名规则与示例

- [规则 21　从结构生成中文名和英文名](naming-144.md)对照八种复杂结构及画法。
- [1.0.43 规则 20 与命名工作台](naming-143.md)介绍批量对照、导出、配位与材料、核苷酸及肽的八个示例。
- [1.0.42 规则 19 命名说明](naming-142.md)附四类新结构的画法、名称与输入边界。
- [1.0.41 规则 17 命名与输入](naming-141-r17.md)列出六个方向 42 项的例子及适用边界。上一修订的基线见[规则 16 命名说明](naming-141.md)。
- [1.0.40 命名范围与输入示例](naming-140.md)：合成试剂、材料母体、溶剂合物、同卤配离子和部分相对构型。

## 规则与兼容性依据

同目录的化学规则、文件格式合同及各次修复说明继续保留，用于解释代码和测试的由来。日期、版本和当时的计数保持各自归属，不作为当前版本新做的验证。

`m0/` 中保留冻结 4 的最终总体、组合矩阵、复验结果和规则依据。首次评估的输入、原始预期与暴露记录位于 `tools/naming-major-acceptance/evaluated-populations/`；已暴露数据不能作为新的盲测集。

## 历史记录

[历史材料索引](HISTORY.md) 提供已移出当前工作树的逐文件固定链接，包括旧版构建说明、验收记录和重复的中间冻结快照。需要离线核对历史时，可检出链接中的提交；不需要把历史报告复制回当前源码。
