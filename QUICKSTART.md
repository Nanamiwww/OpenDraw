# OpenDraw 1.0.42 快速入门

1. 将整个 ZIP 解压到准备长期使用的目录。进入解压出的子目录，运行 `OpenDraw.exe`。桌面版和 MCP 版都可直接绘图。
2. 打开同目录的 `rule-19.chemdoc`，框选左上角结构，在“结构”菜单生成中文名称“苯基氯化镁”。英文命令会生成 *phenylmagnesium chloride*。
3. 打开 `structure-and-naming.chemdoc` 试用基本绘图。保留可编辑版本时保存为 `.chemdoc`，插入静态图片时使用“导出”选择 SVG、PNG 或 EMF。
4. 在 Word / PPT 中使用时，先在 OpenDraw 启用当前版本的双击编辑关联。选中结构，按 `Ctrl+J` 并粘贴到 Office，双击即可编辑。点击“更新文档”后保存宿主文档。

可在“帮助 → Word / PPT 诊断…”检查关联。更换解压目录或升级程序后请重新启用关联。

MCP 版附有 `runtime` 和 `mcp` 两个目录。在解压的子目录打开 PowerShell，运行 `.\runtime\node.exe .\mcp\config.mjs` 获取客户端配置。移动目录后须更新配置路径。

## 试用仓库中的可编辑示例

- 打开[首页三例](examples/naming/showcase.chemdoc)，每次选中一个完整结构，用系统命名分别生成中文和英文名称。
- 从[中英文命名案例库](examples/naming/README.md)下载分组文件。六组共 24 例，材料、同位素标记、试剂和配位化合物用系统命名，核苷酸和短肽用生化专用名。
- 在[科研排版示例](examples/figure-text.chemdoc)中移动箭头和条件标注，或打开[阿司匹林示例](examples/aspirin.chemdoc)，选中结构，在“化学信息”中查看分子式和元素分析。

[命名速查](docs/naming-guide.md) · [科研标注](docs/figure-text.md) · [下载及校验文件](https://github.com/Nanamiwww/OpenDraw/releases/tag/v1.0.42)
