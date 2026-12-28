# 用 MCP 调用 OpenDraw 2.0.0

MCP 客户端可以由结构生成中英文名，也可以在本机从名称还原结构，计算分子性质或创建绘图文档。批量命名可一次提交最多 16 条记录。计算使用桌面版命名规则 22 和随包的 RDKit。界面语言不改变 MCP 输入字段和中英文命名结果。还可以批量计算离子、同位素峰、描述符、水相性质和预测核磁位移，分析光谱与反应，或从 [Python](#python) 直接调用。客户端通过标准输入输出（stdio）启动服务，桌面绘图窗口可保持关闭。同一服务最多同时运行两个化学任务。取消、超时或退出时会回收相应资源。

## 接入客户端

完整解压 `OpenDraw-2.0.0-mcp-windows-x64.zip`，在解压目录打开 PowerShell。运行以下命令，把显示的配置复制到使用 `mcpServers` JSON 配置的客户端。路径会随解压位置生成。命令只向终端打印文本。配置含本机路径，请勿直接粘贴到公开的问题报告中。

```powershell
.\runtime\node.exe .\mcp\config.mjs
```

使用 Codex CLI 时，可在同一个目录运行以下命令注册。移动整个目录后，需要更新客户端中的两条路径。[Codex MCP 配置](https://developers.openai.com/codex/mcp/)

```powershell
codex mcp add opendraw -- (Resolve-Path .\runtime\node.exe).Path (Resolve-Path .\mcp\server.mjs).Path
```

在客户端请求“用 OpenDraw 命名 SMILES 为 CCO 的结构，并给出分子式”，预期得到乙醇、ethanol 和 C2H6O。Windows 包自带运行时；在源码根目录也可用受支持的 Node.js LTS（22.12 或更新版本）执行 `node mcp/server.mjs`。

## 九个工具

| 工具 | 输入 | 结果 |
| --- | --- | --- |
| `opendraw_name_structure` | `format`、`structure`，可选 `mode` | 中英文名称、规则号，以及相应语言的命名边界。默认 `systematic` 为系统命名，`biochemical` 用于糖、氨基酸、短肽、脂质、核苷及核苷酸专用名。 |
| `opendraw_structure_from_name` | `name`，单个中文或英文名称，最多 512 个 UTF-16 代码单元，可选 `output` | 通常返回 `mol`、分子式、质量和可表达的结构标识。立体分组使用 V3000。保留 η⁵、配位构型或结晶水等记录字段时，返回 `sdf`，`mol` 为空。 |
| `opendraw_name_batch` | `records` 数组，每项使用单条命名参数 | 按原顺序返回 `rows`，每行有从 1 开始的 `index`、`mode`、`ok` 和相应结果或原因。 |
| `opendraw_analyze_structure` | `format`、`structure` | 所画原子的分子式、净电荷、平均摩尔质量、单同位素质量，以及可可靠表示该结构的 SMILES、InChI、InChIKey。 |
| `opendraw_create_document` | `format`、`structure`，可选 `output` | 默认返回可检查的 `document`。生成原生文件请指定 `output: "chemdoc"`，把 `chemdoc` 字符串原样保存为 UTF-8 文本。 |
| `opendraw_structures_from_names` | `names` 字符串数组，可选 `output` | 按顺序返回中英文名称对应的结构，各条可独立失败。 |
| `opendraw_analyze_batch` | `records` 数组、可选 `tasks`、`solvent`、`resolvingPower`、`isotopeIon` | 按任务分列的结果、缺失项及原因。 |
| `opendraw_spectra_batch` | `records` 数组，每项含 `emission` | 发射积分、峰与重心、CIE 1931 色度、可选吸收带及 Stokes 位移。 |
| `opendraw_reactions_batch` | `records` 数组，每项含 `format`、`reaction` | 每步的角色、配平检查、已标记原子间的变化和 V3000 RXN 文本。 |

### 保存原生文件

`opendraw_create_document` 的默认模式 `output: "document"` 保留 `document.atoms` 等字段，适合程序读取。若返回 `documentHeader`，只保存内部 `document` 会遗漏版本保护。写盘请直接请求 `output: "chemdoc"`。同一选项也适用于单条和批量名称转结构，在成功结果中读取 `chemdoc`。它已经是完整的 JSON 文本，无需再次进行 JSON 编码。

```json
{"format":"smiles","structure":"CCO","output":"chemdoc"}
```

文件模式与桌面保存共用原生序列化和受保护文档的回读校验。普通乙醇保留 `StructureStudio` 格式。聚合物重复单元、平面或螺旋手性等特性会按需使用 `OpenDraw.Document` 容器。保留容器及其中的最低读取版本。旧服务如不支持文件模式，应更新服务或回到桌面保存。

### 名称转结构

带立体分组的查找结果会省略普通 SMILES、InChI 与 InChIKey。以 `L-alanyl-DL-threonine` 为例，读取 V3000 集合中的 `STERAC1` 可找到苏氨酸残基上的两个中心。`STEABS` 列出构型固定的丙氨酸中心。向结构分析工具提交这类结构时，请直接传入 MOL 或 SDF。单行 SMILES 输入不接受标题或 CX 扩展字段。

同一条结果可以包含多个立体分组。例如，`双(DL-苏氨酸根)镁一水合物` 的 `sdf` 含两组 `STERAC`，每组有同一阴离子的两个手性中心。读取 `OPENDRAW_SOLVATE` 可得到 `water 1`。分组号在文件往返时可以重排，请按分组类型和成员原子核对。

`(RS)-1-phenylethyl cis-2-methylcyclohexanecarboxylate` 的 `mol` 同时含 `STERAC` 和 `STEREL`。前者只标出苯乙基上的一个中心，后者标出环上的两个中心。只复制不带分组的楔形键会丢失这些信息。

`rel-(R)-1-phenylethyl (S)-2-hydroxypropanoate` 的两个中心同属 `STEREL1`，改用 `rac-` 时同属 `STERAC1`。只在醇端写 `(R*)`、酸端写 `(S)` 时，`STEREL1` 仅有醇端的一个成员。解析时按原子编号读取每组成员，保留组外指定的构型。

分数水合物的 `OPENDRAW_SOLVATE` 按一份主体记录水量。以 `双(DL-苏氨酸根)镁半水合物` 为例，字段值为 `water 1/2`，结构内有两份盐、一份水、四组 `STERAC`。改用 `magnesium DL-threoninate sesquihydrate` 可得到 `water 3/2` 和三份水。保留整条 SDF 记录可避免丢失比例。

向 `opendraw_structure_from_name` 传入以下参数，可得到带构型的乳酸结构。名称须包含必要的位次和构型。此工具离线解析，不查询 CAS 号或在线数据库。

```json
{"name":"(S)-2-羟基丙酸"}
```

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

在 `structuredContent` 中，`total` 为 3，`succeeded` 为 2，`failed` 为 1。前两行的 `names.zh` 分别为“氯化苯基镁”和“甘氨酰甘氨酸”，英文为 `phenylmagnesium chloride` 和 `glycylglycine`。第三行有 `ok: false` 和 `error`。至少一种语言命名成功即计入 `succeeded`，取用结果前请分别检查 `names.zh`、`names.en`、`reasons` 和 `warnings`。

每批限 1 至 16 条，各条 `structure` 长度合计不超过 131,072 个 UTF-16 代码单元。单条结构无法解析或无法命名时，其他行仍可返回。参数格式错误、批次超限、取消或服务超时会影响整个请求。

### 名称中的构型与溶剂

`structures_from_names` 可读取 `Leu-D-Glu-L-aThr-D-Val-Leu`、`cyclo-(Ala-Gly-)` 和 `ambo-Ala-Leu`。最后一例中只有丙氨酸残基标为混合构型。对含混合或相对分组的结果，使用 V3000 的 `STERAC`、`STEREL` 集合，不返回会丢失分组的普通 SMILES、InChI 和 InChIKey。

盐中各份离子单独分组。含溶剂计量的结果请读取 `sdf`。例如 `rel-(2R)-2-[(1R)-1-phenylethoxy]propanoic acid ethanol solvate (2/1)` 的 `OPENDRAW_SOLVATE` 为 `ethanol 1/2`。参见[肽、盐与立体分组](naming-144-r22.md#肽序列与环肽)。

## 批量分析

向 `opendraw_analyze_batch` 发送一个任务列表。省略 `tasks` 时计算 `names`、`properties`、`hrms`。

```json
{
  "records": [
    {"format":"smiles","structure":"CC(=O)O"},
    {"format":"smiles","structure":"C[C@H](O)CO"}
  ],
  "tasks":["names","properties","hrms","isotopes","descriptors","aqueous","nmr","svg"],
  "solvent":"CDCl3",
  "resolvingPower":60000
}
```

取 `rows[i].results` 下与任务名相同的字段。至少一个任务返回结果时 `ok` 为真。仅部分任务成功时 `partial` 为真，`errors` 说明其余任务为何缺失。整行读入失败时查看 `error`。检查命名的语言和警告用 `results.names.names.zh`、`results.names.names.en` 及 `results.names.reasons`。一个任务内仍可有空字段，例如不适用的 InChI 和缺少参考环境的核磁位移。

- `hrms` 给出理论离子 m/z。`isotopes` 默认对已带电组成按原电荷取值，中性分子取 [M + H]⁺。按指定分辨率合并，列出相对基峰不低于 0.1% 的峰。分辨率范围为 1,000–5,000,000。
- `isotopeIon` 只影响 `isotopes`。省略或传 `"default"` 保持原选择。对中性组成传 `"[M-H]-"` 可请求脱质子谱。优先扣除未标记 H，再考虑显式 ¹H。若只有 D、T、无氢或已带净电荷，`errors.isotopes` 会说明原因，其他可用任务仍照常返回。Python 用 `app.analyze_batch(["[1H]OC(=O)C(F)(F)F"], tasks=["hrms", "isotopes"], isotope_ion="[M-H]-")`。
- `descriptors` 给出 RDKit 的 cLogP、TPSA（Å²）、氢键供受体数等。`aqueous` 的酸、共轭酸 pKₐ 和 log S 为 AQ1 估计值，附标称 90% 区间。只列出[适用范围内](aqueous.md)的项目。
- `nmr` 使用[二维环境模型](nmr.md)。¹H 和 ¹³C 都支持 `CDCl3` 和 `DMSO-d6`，省略溶剂时返回通用预测。位移和区间半宽均为 ppm，`atoms` 以从 1 开始的结构原子号标记归属，`n` 为核数。`generic` 标记未做特定溶剂校正的位点。请保留返回值中的数据来源和许可。
- `svg` 提供带可编辑文字的二维结构图。出图成功只说明图形可绘制。查看行级 `svgStatus.declaration`，其值 `none`、`present`、`invalid`、`indeterminate` 分别表示无相关声明、有声明、声明格式无效和未定占位。`svgStatus.composition` 为 `computed`、`unavailable` 或 `not_requested`，分别表示已计算组成、组成计算失败和未请求依赖组成的任务。声明格式检查无法证明声明符合实际样品。包含重复单元或特定记录声明的结构应优先保留原生文档或 SDF。

以下分别为光谱、反应工具的输入。光谱按“波长（nm）、信号”连续排列，单调递增或递减均可。发射输入为每单位波长的相对辐射功率（`energy`）或光子数（`photon`），可给定常量 `baseline`。单条曲线至多 20,000 点，单批合计至多 40,000 点。峰不唯一或无法完整确定半峰宽时相应字段为空。重心、峰位、半峰宽和 Stokes 波长差以 nm 表示，波数差以 cm⁻¹ 表示。检查负值、采样间距和截断标记后再使用色度。见[光物理](photophysics.md)。

`emission.negativeDetails` 为空表示本次积分未遇到负值。有负值时保留有符号面积，重心和色坐标为空。`count` 和 `total` 表示负值节点数与积分节点总数，`minimum` 和 `minimumAt` 是最低强度与所在波长，`first` 和 `last` 是首次和末次出现负值的波长，单位为 nm。负值导致积分失败时，诊断随该行的 `negativeDetails` 返回。

```json
{"records":[{"emission":[490,0,500,1,510,0],"absorption":[390,0,400,1,410,0],"unit":"energy"}]}
```

```json
{"records":[{"format":"rsmi","reaction":"[CH3:2][OH:3]>O>[CH2:2]=[O:3]"}]}
```

`rsmi` 每条一行，允许多个连续步骤。`rxn` 每条一个完整 RXN。反应物与产物的系数均按 1 检查，试剂不参与差额计算。`residual` 正数为反应物侧多出的计数。仅按输入映射核对键级、成断键、氢数与形式电荷。稀疏映射只有已配对的原子可比较。无可比映射时 `mapping` 为空，不能据此判定没有变化。

每步的 `mappingStatus` 标明分析结果。`compared` 表示已比较，`unmapped` 表示输入无标注，`no_match` 表示两端无配对编号，`over_limit` 表示某侧超过 84 个可映射节点，`unsupported` 表示不能建立适用的映射图。普通显式氢随重原子折合，带同位素标记的氢（包括 ¹H）单独计数。整条反应无法完整回读时，行级 `ok` 为假，`mappingStatus` 为 `parse_error`，并附 `error`。输入原文仍应自行保留。

## Python

MCP 包已含 `python/opendraw.py`。使用本机 Python 3.10 或更新版本的标准库，无需安装依赖。解压后运行 `python -B python/example.py`。也可将自己的脚本放在 `python` 目录，或在自己的项目中把该目录加入模块搜索路径。

```python
from opendraw import OpenDraw

with OpenDraw() as app:
    structures = app.structures_from_names(["乙醇", "benzoic acid"])
    for row in app.analyze_batch(["CCO", "CC(=O)O"], tasks=["properties", "hrms"]):
        if row["ok"] and not row["partial"]:
            result = row["results"]
            print(result["properties"]["formula"], round(result["hrms"][0]["mz"], 4))
```

单条入口有 `name`、`analyze`、`create_document`、`document_text` 和 `structure_from_name`。用 `app.call` 可按工具名和原始参数取完整结果。每个实例启动一个独立进程，同一实例的调用依次执行，退出 `with` 后关闭。

检查文档字段可使用 `app.create_document("CCO")["document"]`。写盘时用 `document_text` 生成完整的原生文件，保留必要的版本保护。名称入口也支持 `app.structure_from_name("poly(styrene)", output="chemdoc")["chemdoc"]`。下例由调用方新建文件，目标已存在时停止。路径只在调用方使用。

```python
from opendraw import OpenDraw

with OpenDraw() as app:
    text = app.document_text("CCO")
with open("sample.chemdoc", "x", encoding="utf-8", newline="") as file:
    file.write(text)
```

批量入口直接返回行列表。`name_batch`、`spectra_batch` 默认每次至多 16 行，`structures_from_names`、`analyze_batch` 为 8 行，`reactions_batch` 为 4 行。`batch_size` 可选 1 至 16。结构字符串默认作 SMILES，反应字符串默认作反应 SMILES。传字典可指定其他格式。

SDK 按条数、UTF-16 长度或光谱数值数量及实际请求字节数拆批。每条光谱由 2 至 20,000 对有限数值组成，可选 `absorption=None` 等同省略。批量名称每条最多 512 个 UTF-16 代码单元，部分扩展字符各占两个单元。默认遇到本地无效记录时抛出 `OpenDrawInputError`，它同时属于 `ValueError` 和 `OpenDrawBatchError`。可传入 `on_invalid="row"`，让这些记录以 `ok=False`、`code="invalid_record"` 留在原位置，其余记录继续计算。

某个请求整体失败时捕获 `OpenDrawBatchError`。`completed` 保留此前已返回的全部行，`index` 是未完成部分从 1 开始的首行号。服务端返回的单行化学错误仍在行列表中。检查 `ok`、`partial` 及 `errors` 后再使用结果。示例中的 `records` 为可切片的原始列表。

```python
from opendraw import OpenDraw, OpenDrawBatchError

records = ["CCO", "CC", "O"]
with OpenDraw() as app:
    try:
        rows = app.name_batch(records, batch_size=2, on_invalid="row")
    except OpenDrawBatchError as exc:
        rows = exc.completed
        remaining = records[exc.index - 1:]
        print(exc.code, len(rows), len(remaining))
```

默认每次请求允许 22 秒，包括写入、刷新与收取回复。`OpenDrawError.code` 区分 `write_timeout`、`read_timeout`、`response_too_large`、`truncated`、`queue_full`、`bad_id` 和 `disconnected` 等情况。超时或协议错乱将关闭该实例。请求已写完而用户中断或等待超时时，客户端会尝试先取消当前工具调用。再次使用时请新建实例。可重复调用 `close()`，也可从另一线程关闭。

当服务返回 `result_too_large` 时，减小 `batch_size` 或减少 `tasks`，从 `exc.index` 指向的记录重试。SDK 只能预估请求大小，无法从输入长度确定响应大小。若收到 `response_too_large`，说明对端发来了超过上限的帧，请先核对服务版本并重新建立连接。

SDK 接受提供这些工具和 2025-11-25 握手的 OpenDraw 2.0.x 正式版。优先采用 `OpenDraw(node=...)` 显式指定的可执行文件，其次使用随包 Windows 运行时。源码模式还可从 PATH 查找 Node。离线子进程不继承 `NODE_*`、`OPENSSL_CONF`、`OPENSSL_MODULES` 和 `SSLKEYLOGFILE`。启动失败只提示可识别的错误类别，不转发原始诊断文本。

## 数据流

普通单结构记录限 256 个原子和 512 条键，普通 SMILES 最长 4,096 个 UTF-16 代码单元，MOL/SDF 最长 131,072 个 UTF-16 代码单元。命名另受桌面规则自身的结构限制。质量对应所画原子的总组成，净电荷单列。单同位素质量按中性原子质量求和；计算离子的质荷比时还需考虑电荷和电子质量。

服务在本机内存中处理客户端提供的内容，结果返回同一客户端。它不监听网络端口，不读取当前画布、剪贴板或用户指定的磁盘路径，也不自动保存文件。生成的原生文档可保留输入 SDF 的自定义字段。若客户端使用云端模型，结构、字段和工具结果如何发给模型或保存，取决于该客户端的设置。

服务支持 MCP 2026-07-28 逐请求协商，以及 2025-11-25 和 2025-06-18 的初始化握手。带新协议元数据的请求逐个校验，旧握手仍须单独完成 `initialize` 和 `notifications/initialized`。[MCP 协议版本](https://modelcontextprotocol.io/specification/versioning)

收发每条完整 UTF-8 JSON 消息的上限为 2 MiB（2,097,152 字节），包括请求 ID、元数据和结果的文本及结构化表示。行尾的 LF 或 CRLF 另计。文件结束前缺少换行的末帧会报错，不会执行。请使用短 ID，长到连最小错误都无法回传的 ID 会按无效 ID 处理。响应超限时服务返回同一 ID 的小型错误（工具错误码 `result_too_large`，空间极少时为 JSON-RPC `-32001`），不截断文件。可减小批次或减少任务后重试。慢读时服务暂停派发，排空后恢复。最多两个工作线程、八个未完成任务，任务的 15 秒期限包含排队时间。
