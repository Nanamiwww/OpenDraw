# OpenDraw Lab Setup

[简体中文](#使用方法)　[English](#instructions)　[OpenDraw 2.0.0](https://github.com/Nanamiwww/OpenDraw/releases/tag/v2.0.0-rc.16g3)

## 使用方法

**2.0.0 公开预览 · 构建 2301**　Windows 10 / 11 x64，需要 Microsoft Edge WebView2。组装工具和 OpenDraw 暂未签名。请在独立测试账户中使用图稿副本，不要关闭系统保护。

1. 从发布页下载 `OpenDraw-2.0.0-lab-setup-windows-x64.zip`。用 PowerShell 的 `Get-FileHash` 核对 ZIP 与同页 `SHA256SUMS.txt`。解压到新的短路径，预留 1 GB 可用空间。
2. 打开 `OpenDraw-Lab-Setup.exe`。输入 **Y** 并回车后，工具从 GitHub、python.org 和 PyPI 下载下方六份原件，合计约 258 MiB。各组件适用原发布方的使用条款。工具在本机逐一核对 SHA-256、解压并检查 2,393 个文件。无需管理员权限或全局 Python。
3. 成功后手动打开同目录下的 `OpenDraw-2.0.0-lab\OpenDraw.exe`。打开随附的 `dimethyl-ndi.chemdoc`，在“分析 → 分子轨道”中选择气相单点能并计算。首次组装完成后可以离线计算。

目标文件夹已存在时，工具会停止。换一个空目录重试即可。网络受限时，把下表六份原件按原名放进组装工具旁的 `Lab-inputs` 文件夹，在该目录的上一级运行 `.\OpenDraw-Lab-Setup.exe --offline`。离线模式不联网。遇到摘要不符，请先核对来源和文件版本。

## Instructions

**OpenDraw 2.0.0 preview, build 2301.** Requires Windows 10 or 11 x64 and Microsoft Edge WebView2. The setup utility and OpenDraw are unsigned. Use a separate test account and copies of drawings. Keep system protection enabled.

Verify the setup ZIP against the release checksums and extract it to a new folder with at least 1 GB free. Run `OpenDraw-Lab-Setup.exe`. Enter **Y** to download the six original archives below from GitHub, python.org and PyPI (about 258 MiB). Each component retains its upstream terms. The tool checks all six digests and 2,393 output files. It does not run the downloaded programs.

Open `OpenDraw-2.0.0-lab\OpenDraw.exe` yourself. Try **Analysis → Molecular orbitals** on `dimethyl-ndi.chemdoc` with a gas-phase single point. Computation works offline. For an offline setup, place all six archives with their original names in `Lab-inputs` beside the utility and run `.\OpenDraw-Lab-Setup.exe --offline` from the utility folder. Use a fresh folder if the destination exists.

## 文件来源 / Original downloads

[OpenDraw MCP](https://github.com/Nanamiwww/OpenDraw/releases/download/v2.0.0-rc.16g3/OpenDraw-2.0.0-mcp-windows-x64.zip) · [CPython 3.14.11](https://www.python.org/ftp/python/3.14.11/python-3.14.11-embed-amd64.zip) · [RDKit 2026.9.3](https://files.pythonhosted.org/packages/91/07/f8c2282e2fb5e6925e1fce7ac9dfa75b8a1050289989ab8f7032a8b3ca72/rdkit-2026.9.3-cp314-cp314-win_amd64.whl) · [NumPy 2.5.5](https://files.pythonhosted.org/packages/74/e2/494516771374b43060c1b778b371cba53d576abd3aee1275eecd73896e3b/numpy-2.5.5-cp314-cp314-win_amd64.whl) · [Pillow 13.0.0](https://files.pythonhosted.org/packages/50/e2/7ad17747517e4c813dca78257d6bb593466f8231baf1384bc98d92745edb/pillow-13.0.0-cp314-cp314-win_amd64.whl) · [xTB 6.8.0](https://github.com/grimme-lab/xtb/releases/download/v6.8.0/xtb-6.8.0-windows-x86_64-openblas.zip)

[SHA-256 / Source](main.go) · [Tests](main_test.go) · [Component notices](https://github.com/Nanamiwww/OpenDraw/blob/main/THIRD_PARTY_LICENSES.txt) · [Go license](https://go.dev/LICENSE)

Rebuild with Go 1.27.3 on Windows x64 (PowerShell).

```powershell
$env:CGO_ENABLED = '0'
$env:GOAMD64 = 'v1'
go test -trimpath -buildvcs=false main.go main_test.go
go build -trimpath -buildvcs=false -ldflags '-s -w' -o verify.exe main.go
Get-FileHash .\verify.exe
```
