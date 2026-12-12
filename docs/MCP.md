# 用 MCP 调用 OpenDraw 1.0.43

MCP 客户端可以提交一条结构记录，取得双语名称、计算结果或可继续编辑的绘图文档。批量命名可一次提交最多 16 条记录。计算使用桌面版命名规则 20 和随包的 RDKit。客户端通过标准输入输出（stdio）启动服务，桌面绘图窗口可保持关闭。同一服务最多同时运行两个化学任务。取消、超时或退出时会回收相应资源。

## 接入客户端

完整解压 `OpenDraw-1.0.43-mcp-windows-x64.zip`，在解压目录打开 PowerShell。运行以下命令，把显示的配置复制到使用 `mcpServers` JSON 配置的客户端。路径会随解压位置生成。命令只向终端打印文本。配置含本机路径，请勿直接粘贴到公开的问题报告中。

```powershell
.\runtime\node.exe .\mcp\config.mjs
```

使用 Codex CLI 时，可在同一个目录运行以下命令注册。移动整个目录后，需要更新客户端中的两条路径。[Codex MCP 配置](https://developers.openai.com/codex/mcp/)

```powershell
codex mcp add opendraw -- (Resolve-Path .\runtime\node.exe).Path (Resolve-Path .\mcp\server.mjs).Path
```

在客户端请求“用 OpenDraw 命名 SMILES 为 CCO 的结构，并给出分子式”，预期得到乙醇、ethanol 和 C2H6O。Windows 包自带运行时；在源码根目录也可用受支持的 Node.js LTS（22.12 或更新版本）执行 `node mcp/server.mjs`。

## 四个工具

| 工具 | 输入 | 结果 |
| --- | --- | --- |
| `opendraw_name_structure` | `format`、`structure`，可选 `mode` | 中英文名称、规则号，以及相应语言的命名边界。默认 `systematic` 为系统命名，`biochemical` 用于糖、氨基酸、短肽、核苷及核苷酸专用名。 |
| `opendraw_name_batch` | `records` 数组，每项使用单条命名参数 | 按原顺序返回 `rows`，每行有从 1 开始的 `index`、`mode`、`ok` 和相应结果或原因。 |
| `opendraw_analyze_structure` | `format`、`structure` | 所画原子的分子式、净电荷、平均摩尔质量、单同位素质量，以及可可靠表示该结构的 SMILES、InChI、InChIKey。 |
| `opendraw_create_document` | `format`、`structure` | 返回原生 JSON 对象 `document`。将该对象单独保存为 UTF-8 编码的 `.chemdoc`，即可用 OpenDraw 打开编辑。 |

以下是获取二甘肽双语专用名的工具参数。

```json
{"format":"smiles","structure":"NCC(=O)NCC(=O)O","mode":"biochemical"}
```

`format` 可取 `smiles`、`mol` 或 `sdf`。`structure` 传结构原文。SMILES 使用单行结构串，MOL 包含完整连接表，SDF 每次提交一条以 `$$$$` 结尾的完整记录。同一条盐记录可含主体、反离子和晶格溶剂。需表达已知配位构型、共晶或结晶比例时，使用含相应字段的 SDF。超出命名规则或导入信息需要核对时，查看结果中的原因和提示。

## 批量命名

以下示例在一个请求中分别使用系统命名和生化专用名。第三行缺少形成盐酸盐所需的碱性位点，可以用来检查单行失败时的行为。

```json
{
  "records": [
    {"format":"smiles","structure":"Cl[Mg]c1ccccc1"},
    {"format":"smiles","structure":"NCC(=O)NCC(=O)O","mode":"biochemical"},
    {"format":"smiles","structure":"C.Cl"}
  ]
}
```

在 `structuredContent` 中，`total` 为 3，`succeeded` 为 2，`failed` 为 1。前两行的 `names.zh` 分别为“苯基氯化镁”和“甘氨酰甘氨酸”，第三行有 `ok: false` 和 `error`。至少一种语言命名成功即计入 `succeeded`，取用结果前请分别检查 `names.zh`、`names.en`、`reasons` 和 `warnings`。

每批限 1 至 16 条，各条 `structure` 长度合计不超过 131,072 个 UTF-16 代码单元。单条结构无法解析或无法命名时，其他行仍可返回。参数格式错误、批次超限、取消或服务超时会影响整个请求。

## 数据流

每条输入限 256 个原子和 512 条键，普通 SMILES 最长 4,096 个字符，MOL/SDF 最长 131,072 个字符。命名另受桌面规则自身的结构限制。质量对应所画原子的总组成，净电荷单列。单同位素质量按中性原子质量求和；计算离子的质荷比时还需考虑电荷和电子质量。

服务在本机内存中处理客户端提供的内容，结果返回同一客户端。它不监听网络端口，不读取当前画布、剪贴板或用户指定的磁盘路径，也不自动保存文件。生成的原生文档可保留输入 SDF 的自定义字段。若客户端使用云端模型，结构、字段和工具结果如何发给模型或保存，取决于该客户端的设置。

服务支持 MCP 2026-07-28 逐请求协商，以及 2025-11-25 和 2025-06-18 的初始化握手。[MCP 协议版本](https://modelcontextprotocol.io/specification/versioning)
