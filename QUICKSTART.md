# OpenDraw 1.0.43 快速入门

点 **帮助 → 图文使用手册…**，或在浏览器打开随包的 `OpenDraw-Manual.html`。第 1 节按绘图、整理化合物和连接 AI 客户端列出阅读路径。点正文链接可跨节跳转，用“返回”回到原来的搜索结果和阅读位置。第 33、39 节可复制字段名和工具名。查快捷键可按 F1。

双击一根键选中整个分子，在选框内的空白处右键单击，直接选择 **生成中文名称** 或 **生成英文名称**。离子名称、生化专用名和命名工作台在 **更多命名** 中。

将整个 ZIP 解压到固定目录，在子目录中运行 `OpenDraw.exe`。桌面版和 MCP 版都可直接绘图。运行环境为 Windows 10/11 x64 和 Microsoft Edge WebView2。

首次启动时，画布底部可能出现“默认应用…”和“双击编辑…”提示。可直接绘图或关闭提示。以后可从“文件”菜单设置这两项。

## 先核对一个名称

1. 打开与程序同目录的 `rule-19.chemdoc`，框选左上角的完整结构。
2. 按 **Ctrl+K**。在“选中结构”和“系统命名”下，应看到**苯基氯化镁**和 *phenylmagnesium chloride*。
3. 在名称右侧选择“插入”，即可将这一名称放到画布。按 Ctrl+Z 撤销。保留可编辑版本时，请将示例另存为新的 `.chemdoc` 文档。

## 同时查看多个结构

打开 `rule-20.chemdoc`，按 Ctrl+K，选择“整个画布”。按名称或分子式筛选，选中一行核对结构，再复制表格或导出 TSV。底部的“插入中文名”和“插入英文名”会处理筛选出的可用名称，包括其他页的结果。

打开 `rule-20-biochemical.chemdoc`，切换为“生化专用名”，核对修饰核苷、环核苷酸、环三肽和保护氨基酸。遇到“有提示”或“未完整命名”时，请阅读右侧说明。保留真实的形式电荷、立体键和反离子。[八个示例及适用边界](docs/naming-143.md)

## 作图和导出

- 打开 `structure-and-naming.chemdoc` 练习绘制，或用 `aspirin.chemdoc` 查看“化学信息”中的分子式和元素分析。
- 打开 `figure-text.chemdoc`，双击文字设置局部样式，拖动箭头查看条件标注。静态图稿可导出为 SVG、PNG 或 EMF。
- 在“文件 → Word / PPT 双击编辑…”启用当前版本的关联。选中结构，按 Ctrl+J 并粘贴到 Office。双击对象进入编辑，选择“更新文档”，再保存 Word 或 PowerPoint 文件。更换目录或版本后请重新启用关联。检查设置可用“帮助 → Word / PPT 诊断…”。

## 意外退出后

如果提示 WebView2 意外退出，选择“重试”可重新启动 OpenDraw。打开“文件 → 恢复未保存的绘图”，按时间检查备份。最近的修改可能尚未备份。

从 Word 或 PowerPoint 打开的对象，请回到原文档核对上次更新的结构。若反复退出，可先保存其他工作，再检查 WebView2 运行库和屏幕叠加工具的兼容性。

## MCP 版

在包含 `runtime` 和 `mcp` 的解压目录打开 PowerShell，运行 `.\runtime\node.exe .\mcp\config.mjs` 获取本机配置。单条命名使用 `opendraw_name_structure`，批量命名使用 `opendraw_name_batch`，每次最多 16 条记录。移动目录后须更新配置路径。完整示例见 MCP 包中的 `docs/MCP.md`。

[命名速查](docs/naming-guide.md) · [科研标注](docs/figure-text.md) · [在线中英文命名案例库](https://github.com/Nanamiwww/OpenDraw/tree/main/examples/naming) · [正式版本与校验文件](https://github.com/Nanamiwww/OpenDraw/releases)
