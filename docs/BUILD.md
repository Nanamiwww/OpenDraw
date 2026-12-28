# 构建 OpenDraw 2.0.0

正式目标是 Windows x64。使用 Go 1.27.3（`go.mod` 声明该工具链）。前端已在 `frontend/dist`，普通构建不需要 npm。

复现发布包时，从同版源码 ZIP 解压到空目录，或使用带本版 `.gitattributes` 的全新检出目录。Go 编译输入和嵌入的 Wails 资源对换行符敏感。旧目录中已经转换的文件可能仍为 CRLF。核对时请使用相同的工具链、架构、构建参数和独立的 `GOCACHE`，并以 `Get-FileHash -Algorithm SHA256` 比较两个 EXE。

在源码根目录运行 PowerShell：

```powershell
go mod download
New-Item -ItemType Directory -Force .build | Out-Null
$env:CGO_ENABLED = '0'
$env:GOOS = 'windows'
$env:GOARCH = 'amd64'
$env:GOAMD64 = 'v1'
go build -buildvcs=false -tags desktop,production -trimpath -ldflags '-H windowsgui -s -w' -o .build/OpenDraw.exe .
```

首次获取 Go 模块需要网络。预先准备准确模块缓存后可离线构建。源码包不附带 Go、Node、JRE 或个人依赖缓存。Go 的默认依赖校验应保留。本地发布复验的离线环境另记于构建回执。

`third_party/wails/v2` 是 `go.mod` 的本地替换，包含所需补丁，不能直接删掉或换成未修改的上游版本。使用[补丁清单和复验步骤](../third_party/wails/README.md)核对原始模块、重放本地修改并逐文件比对。`rsrc_windows_amd64.syso` 是所需的预生成图标与版本资源。若更改资源，可在 `tools/mkres` 中运行 `go run . -root ../.. -version 2.0.0.2301`。普通复验不需要重新生成。

Windows 版本使用本地 Wails 的 WebView2 异常退出处理。主进程退出后先停止使用控制器，退出消息循环，再由应用处理恢复。参见微软的 [WebView2 线程模型](https://learn.microsoft.com/en-us/microsoft-edge/webview2/concepts/threading-model)和[进程事件说明](https://learn.microsoft.com/en-us/microsoft-edge/webview2/concepts/process-related-events)。修改此处时请同时运行[主模块和 Wails 模块的测试](TESTING.md)。

用户选择“重试”后，桌面进程只向新进程传递一次性的软件渲染选项和中断窗口的临时编号，不传文件名、路径或内容。相同窗口的备份可立即提示。清理和删除仍按原有活动时间保护其他进程的备份。恢复打开一份独立副本。

Word 或 PowerPoint 先启动嵌入编辑器时，OpenDraw 默认采用软件渲染。若桌面窗口已打开，同一用户数据目录下的新窗口沿用首个窗口的渲染设置。最后一个窗口退出后设置释放。窗口间通过 Windows 会话内的临时事件协调，事件名只使用目录摘要。参见 [WebView2 环境选项](https://learn.microsoft.com/en-us/microsoft-edge/webview2/reference/win32/webview2-idl)与 [CreateEventW](https://learn.microsoft.com/en-us/windows/win32/api/synchapi/nf-synchapi-createeventw)。

如需手动使用软件渲染，先保存并关闭所有 OpenDraw 窗口，再在程序目录执行 `./OpenDraw.exe --software-rendering`。可以在选项后指定文件。此操作不改变系统图形设置，也不会重用异常退出的窗口编号。

如果 WebView2 反复退出，先保存其他文档。反馈问题时可附上系统版本、WebView2 版本和重现步骤。请勿公开含本地路径、文档或内存内容的原始转储。

本地 Wails 还负责首次显示窗口后的 WebView2 键盘焦点。焦点请求发回窗口线程，执行前检查窗口可见性和前台状态。改动后运行 `go test -count=1 -tags desktop,production github.com/wailsapp/wails/v2/internal/frontend/desktop/windows`，再用临时测试文档分别确认从 Word 和 PowerPoint 激活时的第一个快捷键。

`frontend/dist/lib` 中的预编译库和数据表由普通构建直接使用。分别保留 RDKit.js 内置的 InChI 版本与独立 inchi-js 的来源记录。

| 位置 | 来源 | 更新方法 |
| --- | --- | --- |
| `RDKit_minimal.js`、`RDKit_minimal.wasm` | npm 包 [`@rdkit/rdkit` 2026.9.3](https://www.npmjs.com/package/@rdkit/rdkit/v/2026.9.3) 的 `dist` | 替换两个文件，运行命名、谱图和手册以外的全部 Node 测试，再核对 `tools/fixtures/chemdraw/expected.json` |
| `opsin/` | OPSIN 2.10.0，由 TeaVM 编译成 JavaScript | 需要 JDK 11 和 Maven，步骤见 [tools/opsin](../tools/opsin/README.md) |
| `inchi/inchi-js.min.js` | [inchi-js 0.2.0](https://www.npmjs.com/package/inchi-js/v/0.2.0)，含 InChI 1.07.5 | 复核包装层、上游版本和许可，并在同一结构集上检查两条标识符路径 |
| `cie1931/` | [CIE 1931 数表及元数据](https://doi.org/10.25039/CIE.DS.xvudnb9b) | 将原表与元数据一起核对，复测色品坐标及导出说明 |

`frontend/dist/js/cdx-tables.js` 由 `node tools/gen-cdx-tables.mjs <目录>` 从 Revvity 公开的 ChemDraw 文件库生成。第三方许可集中在 `THIRD_PARTY_LICENSES.txt`，修改后须同步复制为 `frontend/dist/licenses.txt`。

图标修改流程见 [图标说明](../build/icon/README.md)。只换图标仍须重建 `rsrc_windows_amd64.syso`。仅替换 PNG 不会改变已编译 EXE 内的窗口和文件图标。

## 可选三维组件

主程序直接嵌入 `internal/conformer/engine.py`。正常构建无需 Python。单独重建 Windows x64 计算组件时，使用[三维组件的档案和验证步骤](3d-runtime.md)，核对所有输入摘要、完整文件列表和目录摘要。组件通过测试后，保留顶层 `OpenDraw-3D` 文件夹单独压缩。不要向该目录写入源码、日志、示例或字节码。构象查看功能可以在没有组件时单独验证。

## 本机轨道组件

生成输入模板、读取外部结果和绘制轨道的代码包含在主程序中。计算本地单点或优化需要 [xTB 的指定发行包](orbitals.md)，从二维图稿生成坐标还需[构象组件](3d-runtime.md)。将组件目录和便携版应用放在同一层，保留原软件许可。用于自动更新的文件清单只涵盖对应的便携版文件。单独核验组件摘要。

## Windows 便携包

打包脚本从 `frontend/dist/guide` 生成单文件 `OpenDraw-Manual.html`。桌面包需要在构建机的 PATH 提供 Node.js，MCP 包使用指定目录的运行时。阅读手册无需安装 Node.js。单独生成手册可运行 `node tools/build-manual.mjs OpenDraw-Manual.html`，在 Chrome 中使用 A4 纸、默认缩放、关闭页眉页脚并启用背景图形即可打印。

仅绘图、命名、Office 编辑所需的桌面包可直接从同一生产 EXE 打包。

```powershell
.\tools\package-mcp-windows.ps1 -DesktopOnly -Executable .\.build\OpenDraw.exe -OutputZip .\.build\OpenDraw-2.0.0-windows-x64.zip
```

### 带 MCP 的完整包

保持上述生产构建的 EXE，在源码根目录运行以下命令。第一步下载已固定版本的官方 Node Windows x64 ZIP，校验后只提取运行时与许可证。已取得同一官方 ZIP 时，可给第一步增加 `-Archive` 参数离线构建。第二步验证运行时文件，归档 MCP 程序、桌面 EXE、同版化学引擎、运行时、文档、示例和许可。两个输出位置应为新路径。

```powershell
.\tools\prepare-mcp-runtime.ps1 -Destination .\.build\runtime
.\tools\package-mcp-windows.ps1 -Executable .\.build\OpenDraw.exe -RuntimeDirectory .\.build\runtime -OutputZip .\.build\OpenDraw-2.0.0-mcp-windows-x64.zip
```

### 本地计算套件

使用通过签名清单校验的 MCP 包、与本版匹配的三维组件以及指定的 xTB 发行包。下方输入名是本地文件示例，MCP 归档必须保留发布文件名。组件版本、许可、树摘要和可复现构建要求见[交付核对](distribution-verification.md)。

```powershell
go run ./tools/package-lab -mcp .\.build\OpenDraw-2.0.0-mcp-windows-x64.zip -3d .\.build\OpenDraw-3D.zip -xtb .\.build\xtb.zip -out .\.build\OpenDraw-2.0.0-lab-windows-x64.zip
```

### 桌面安装程序

在 Windows x64 上使用 PowerShell 7、Go 1.27.3 及 [NSIS 3.13 的原始 ZIP](https://nsis.sourceforge.io/Download)。签名发布时要先签署编辑器并生成同版更新清单，再由正式桌面 ZIP 构建安装程序。`-DesktopSHA256` 从独立核对过的桌面归档清单读取。构建脚本另行核对 NSIS ZIP 摘要。若桌面 ZIP 带有 `OpenDraw.update.json`，安装引擎会核验签名与文件清单。安装目录不写入便携版的原位更新清单，升级使用新版本安装程序。输出必须是新的暂存目录，分发文件只取最后生成的安装程序。

```powershell
$desktop = '.\.build\OpenDraw-2.0.0-windows-x64.zip'
$approved = Read-Host '已核对的桌面 ZIP SHA-256'
.\tools\windows-setup\build.ps1 -DesktopZip $desktop -DesktopSHA256 $approved -NSISZip .\.build\nsis-3.13.zip -OutputDirectory .\.build\setup
go test -count=1 ./tools/windows-setup
$check = Start-Process -FilePath .\.build\setup\OpenDraw-2.0.0-windows-x64-setup.exe -ArgumentList '/S','/CHECK' -WindowStyle Hidden -PassThru -Wait
if ($check.ExitCode -ne 0) { throw "Self-check failed with $($check.ExitCode)" }
```

`/S /CHECK` 使用临时文件和内存中的注册记录，校验原始 ZIP 与每个文件，演练解包、重复安装拦截、卸载和用户文件保留。Go 测试另用私有注册表文件检查真实的 Windows 读写接口。请在独立测试账户或虚拟机中另外测试实际安装、快捷方式、默认应用、Office 切换和卸载。NSIS 自解包程序采用 zlib 压缩，保留上游来源与授权记录。各语言文案见[安装语言文件](../tools/windows-setup/languages.nsh)。

## GitHub 上的构建与代码签名

按[交付前的本地核对](distribution-verification.md)复核组件来源与许可、归档和解压目录、Windows 发布者、内置资源与更新签名。候选包检查和正式渠道检查分别记录。

`.github/workflows/windows.yml` 在推送到 `main`、提交拉取请求或推送 `v2.0.0` 标签时运行。Windows 任务核对模块、运行 Go 测试、编译桌面程序，验证桌面 ZIP 和安装程序后上传内部候选。界面任务用 Chrome 检查网页和编辑器。化学与排版测试在 `chemistry.yml` 中运行。参见[发布步骤](RELEASE.md)和[官网说明](WEBSITE.md)。

Windows 对未签名的程序会提示“未知发布者”。开源项目可向 [SignPath Foundation](https://signpath.org/) 申请免费的代码签名证书，由 SignPath 保管私钥，按申请的规则审批每次签名。仓库没有配置 SignPath 时，签名任务自动跳过。启用步骤如下。

1. 申请通过后，在 SignPath 建立项目，连接 GitHub.com 可信构建系统。构件配置使用下面的内容。

   ```xml
   <artifact-configuration xmlns="http://signpath.io/artifact-configuration/v1">
     <zip-file>
       <pe-file path="OpenDraw.exe">
         <authenticode-sign/>
       </pe-file>
     </zip-file>
   </artifact-configuration>
   ```

2. 在 GitHub 仓库的“Settings → Environments”新建 `signing`，加入机密 `SIGNPATH_API_TOKEN`，并指定审批人。在“Secrets and variables → Actions → Variables”加入 `SIGNPATH_ORGANIZATION_ID`、`SIGNPATH_PROJECT_SLUG`、`SIGNPATH_POLICY_SLUG` 和 `SIGNPATH_ARTIFACT_SLUG`。
3. 在“Actions → Windows → Run workflow”选择 `main` 分支并勾选签名。完成后下载 `OpenDraw-signed`。
4. 在本机用签名后的 `OpenDraw.exe` 运行上面的打包脚本，并传入更新签名的两个参数。更新清单记录的是签名后文件的摘要，顺序不能颠倒。

签名会改变 EXE 的摘要。复现构建时比较签名前的文件，摘要写在运行记录的摘要页。更新清单的私钥只保存在维护者的电脑上，不放入 GitHub。

## 更新签名和数据文件

普通本地便携包不需要私钥。自动安装仅适用于带有效签名清单的完整包。发布构建的参数、签名和校验方法见[软件更新](updates.md)。三种便携包共用同一份 EXE，均附带模型参数、数据库许可和十种语言的单文件 HTML 手册。

预测参数已经包含在源码中。构建主程序和运行核磁预测均不需要 Python 或训练数据库。重新拟合和验证的方法见[核磁共振预测](nmr.md)。
