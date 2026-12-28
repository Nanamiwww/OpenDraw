# 交付前的本地核对

本页适用于 OpenDraw 2.0.0 Build 2301 的 Windows x64 候选包和桌面、MCP 两种正式更新包。工具只读本地文件，不下载、不解压、不签名、不安装，也不启动被检查的程序。使用已有的匹配源码、原名 ZIP 和已经解压到独立空目录的副本。将报告写在被核对目录外，保留第一份源码、二进制、签名回执和归档。

## 组件与来源

[组件清单](../tools/check-delivery/components.tsv) 可用 UTF-8 制表符格式打开。每行列出标识、适用范围、版本或已知版本边界、来源、修改、分发形式、许可位置、声明条款、人工复核项和核验文本。清单中 `base` 适用于全部版本，`mcp` 适用于 MCP 和实验包，`lab` 只适用于带计算组件的实验包。一个组件可能有多个上游条款，同一依赖也可能在多个位置分发，不宜直接把条目数当成不同项目数。

- 软件主许可在 [LICENSE](../LICENSE)。[第三方声明](../THIRD_PARTY_LICENSES.txt) 与前端 `licenses.txt` 必须逐字节一致。工具按当前 `go.mod`、替换关系及 `go.sum` 动态补充 Go 模块，报告实际来源、版本、校验值和随附声明片段摘要。Go 的本地 Wails 替换要另做[原始模块重放](../third_party/wails/README.md)。在匹配的可信模块缓存中另运行 `go mod verify`。
- [nmrshiftdb2 原始许可](../frontend/dist/nmr/DATABASE-LICENSE.txt) 与预测参数一起核对。保留版本快照、训练变更和数据来源。请许可复核人逐项核定第 4 节涉及的软件许可、衍生数据库、产出成果及提供方式。NMRexp 的溶剂和耦合参数另有来源。残余溶剂参考峰的文献引注本身不能证明确切的再分发范围。
- [CIE 数表](https://doi.org/10.25039/CIE.DS.xvudnb9b) 与元数据按文件核对。另核对色品轨迹、导出图形的署名与共享范围。[ChEBI](https://www.ebi.ac.uk/chebi/) 选取、规范化和译名须保留对应标识及修改说明。AQ1 的输入数据、论文和拟合模型分别复核，参见[模型说明](aqueous.md)。
- [RDKit 的 Python wheel](https://pypi.org/project/rdkit/2026.9.3/) 打包层声明在 `rdkit-2026.9.3.dist-info/licenses/LICENSE.md`，核心库声明在 `rdkit/license.txt`。两份均要保留。NumPy、Pillow 和 CPython 的所有附带文件都在[三维组件](3d-runtime.md)整树摘要内。是否在当前工作流中调用某个库，不能代替分发清单核对。
- [xTB 6.8.0](https://github.com/grimme-lab/xtb/releases/tag/v6.8.0) 保留独立程序和整个 `stage/share/licenses`。按实际程序及其依赖核对版本、链接、许可、构建方法、对应源码和提供安排。未单列版本的依赖须补齐来源证据。Windows 版还需单独核对 libquadmath、Fortran 运行库和 OpenBLAS。逐项核查实际链接的对象、相应版本的许可和例外条款、源码及重新链接材料。未确认前暂停对外分发该组件。不要仅凭发行页链接、单独进程或目录中存在许可文本判定已满足义务。
- 工作流检查覆盖本仓库当前的 `uses` 写法和 40 位提交标识。人工核查提交所有者、代码及权限，并保存固定版本的来源记录。源码中记录的上游摘要只说明期望输入。正式验收时仍需取得原始包，核验发布方证据与实物摘要，两者分别留档。

候选 16D、16E 和 16F 的组件清单区分发行包、同提交的[主分支构建](https://github.com/grimme-lab/xtb/actions/runs/42047628745/job/127323789968)与[标签构建](https://github.com/grimme-lab/xtb/actions/runs/42064397661/job/127383006938)记录。xTB 官方 ZIP 的程序和 29 份随附许可逐项与实验包核对，另据对应源码校对许可文本。libquadmath 的 COPYING.LIB 加在 OpenDraw 自身的第三方许可末尾，校验工具核对全文摘要。构建日志可以说明来源版本，单靠一份许可文本不能识别最终静态库的精确版本。正式分发前还需核对可供获取的匹配源码、构建及重新链接材料。

对每种实际交付组合，由指定复核人按组件标识记录版本与范围、依据和证据摘要、所需补充材料、结论、复核日期。待核权利、缺失的必要材料或未决豁免应阻止相关组合对外分发。工具不出具法律结论或发布授权。

## 核对源码和候选包

在可信源码根目录运行。先准备本地工具链和依赖缓存。PowerShell 中的环境变量仅对当前进程及其子进程生效。下文的路径变量指向事先取得的本地材料。校验值均为 64 位小写十六进制 SHA-256。

```powershell
$env:GOTOOLCHAIN = 'local'
$env:GOPROXY = 'off'
$env:GOENV = 'off'
go test -count=1 ./tools/check-delivery
go vet ./tools/check-delivery
go run ./tools/check-delivery -edition source
```

候选包检查使用 `-edition desktop`、`-edition mcp` 或 `-edition lab`。例如，`$tree` 是直接包含 OpenDraw.exe 的文件夹，`$expected` 取自独立核准的归档摘要。

```powershell
go run ./tools/check-delivery -root $source -edition lab -archive $zip -tree $tree -sha256 $expected
if ($LASTEXITCODE -ne 0) { throw '候选包核验失败' }
```

命令输出 JSON。使用 UTF-8 保存，并检查程序退出码。只做早期比较时可以不传 `-sha256`，这样没有独立的整包摘要对照。请使用受控本地目录，禁止在检查期间替换文件、挂载卷或并行打包。目录链接和网络路径不在验收范围内。

| 结果字段 | 可验证范围 |
| --- | --- |
| `Source.SelectedFiles`、`Source.ExpectedInputs` | 固定材料的实测文件摘要，以及构建脚本中声明的依赖输入。归档取证另行保存完整源码清单。 |
| `Source.FrontendFiles`、`Source.FrontendSHA256` | `frontend/dist` 全量文件数与有序摘要。核对成品时按 Go 1.27.3 Windows x64 的嵌入结构从只读 `.rdata` 取实际数据，按名称、长度、全部字节的 SHA-256 比对。更换工具链须先复核该结构。 |
| `Delivery.Files`、`Delivery.FilesSHA256` | 逐文件核对 ZIP 与解压副本，拒绝缺件、额外文件、重复名、异常路径和内容变化。另将许可、NMR 参数、MCP、SDK 和随附前端模块与指定源码比对。 |
| `Delivery.ComponentsSHA256` | 独立核对 Node 目录、完整 3D 目录及 xTB 程序和许可目录。树摘要由按名称排序的 `文件SHA256  相对路径` 逐行构成，UTF-8、两个空格、斜杠路径、每行末尾为 LF。 |
| `Delivery.Signatures` | 检查主程序、Node、python.exe、python314.dll 和 xtb.exe 中实际分发的文件。列出 Windows 选择的签名、发布者、叶证书摘要和时间戳信息。使用 [Windows 信任验证](https://learn.microsoft.com/en-us/windows/win32/api/wintrust/ns-wintrust-wintrust_data) 的本地缓存，未执行在线吊销检查。 |
| `Delivery.UpdateManifest` | 存在更新清单时，总是用本程序的公开验证密钥核对 Ed25519 签名和完整文件清单。候选包可以缺少清单，但不能带无效清单。 |

`candidate-only` 允许未签名的实验主程序，只用于内部比对。实验包不是自动更新载荷。实验包如含 `verified-mcp`，该清单只覆盖其中的 MCP 核心文件，两个外部计算组件仍要独立核对。未签名第三方程序须另核上游发行档、完整性及适用豁免。源码比对与二进制元数据检查也不能取代对主程序的独立重建。

## 正式渠道的技术门槛

1. 先完成源码、原始依赖、许可与独立构建复验，保留签名前二进制的摘要。获批签名后，单独核对 Windows 发布者和可信时间戳，再以最终字节制作分版更新清单及归档。发布者证书摘要应来自独立核准的证书记录，不能从待核程序照抄。
2. 按[更新说明](updates.md)保留最终 ZIP 和校验清单的摘要。对正式渠道下载副本复核时另准备官方发布元数据 JSON 的可信快照和原名 `SHA256SUMS.txt`。工具读取本地快照，检查仓库地址、标签、草稿和预发布标记、目标资产地址、文件长度、摘要及唯一性。它不能证明快照来自可信渠道。
3. 分别为桌面和 MCP 版执行下方检查。`$cert` 为获批发布者叶证书 DER 编码的 SHA-256。`$expected` 为签名完成后独立冻结的最终 ZIP 摘要。任何重新打包、签名、证书轮换或源码修正都需要重新核验相应证据。
4. `stable-technical-checks` 只表示列出的离线技术核对通过。还需在正式环境核实信任链与在线吊销状态、签名回执、真实安装和恢复、组件许可、独立复审及发布授权。缺少任何必要证据时保留阻断状态。

```powershell
go run ./tools/check-delivery -stable -root $source -edition desktop -archive $zip -tree $tree -sha256 $expected -publisher $cert -release $metadata -sums $checksums
if ($LASTEXITCODE -ne 0) { throw '正式交付核验失败' }
```

桌面更新包上限为 144 MiB，MCP 更新包上限为 176 MiB。两者解压后的文件总量仍限 320 MiB，单个文件限 160 MiB。旧更新器可能仅接受 144 MiB 以内的 MCP 包。含计算组件的实验包即使有完整文件摘要也不能按桌面或 MCP 更新包提交。同版本不同构建之间的更新不能通过修改标签或文件名模拟。
