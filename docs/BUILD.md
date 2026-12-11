# 构建 OpenDraw 1.0.42

正式目标是 Windows x64。使用 Go 1.27.3（`go.mod` 声明该工具链）；前端已在 `frontend/dist`，普通构建不需要 npm。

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

首次获取 Go 模块需要网络；预先准备准确模块缓存后可离线构建。源码包不附带 Go、Node、JRE、OPSIN 或个人依赖缓存。Go 的默认依赖校验应保留；本地发布复验的离线环境另记于构建回执。

`third_party/wails/v2` 是 `go.mod` 的本地替换，包含所需补丁，不能直接删掉或换成未修改的上游版本。`rsrc_windows_amd64.syso` 是所需的预生成图标与版本资源。若更改资源，可在 `tools/mkres` 中运行 `go run . -root ../.. -version 1.0.42.0`；普通复验不需要重新生成。

发布时从最终源码ZIP解压后的新目录构建，使用新的编译缓存，核对源码清单、工具链及EXE哈希。源码ZIP、Git检出和换行自动转换可能不是同一组字节，重编一致结论只能用于实际核对过的输入。

图标修改流程见 [图标说明](../build/icon/README.md)。只换图标仍须重建 `rsrc_windows_amd64.syso`；仅替换PNG不会改变已编译EXE内的窗口和文件图标。

## Windows 便携包

仅绘图、命名、Office 编辑所需的桌面包可直接从同一生产 EXE 打包。

```powershell
.\tools\package-mcp-windows.ps1 -DesktopOnly -Executable .\.build\OpenDraw.exe -OutputZip .\.build\OpenDraw-1.0.42-windows-x64.zip
```

### 带 MCP 的完整包

保持上述生产构建的 EXE，在源码根目录运行以下命令。第一步下载已固定版本的官方 Node Windows x64 ZIP，校验后只提取运行时与许可证。已取得同一官方 ZIP 时，可给第一步增加 `-Archive` 参数离线构建。第二步验证运行时文件，归档 MCP 程序、桌面 EXE、同版化学引擎、运行时、文档、示例和许可。两个输出位置应为新路径。

```powershell
.\tools\prepare-mcp-runtime.ps1 -Destination .\.build\runtime
.\tools\package-mcp-windows.ps1 -Executable .\.build\OpenDraw.exe -RuntimeDirectory .\.build\runtime -OutputZip .\.build\OpenDraw-1.0.42-mcp-windows-x64.zip
```
