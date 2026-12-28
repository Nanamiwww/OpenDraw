# 安装与升级

[简体中文](#选择版本)　[English](#installation)　[下载页](https://github.com/Nanamiwww/OpenDraw/releases/tag/v2.0.0-rc.16g3)

## 选择版本

OpenDraw 2.0.0 面向 Windows 10 / 11 x64，需要 Microsoft Edge WebView2。预览版尚未签名，安装程序仅限隔离环境测试。不同副本可能共用本机设置和历史，请使用独立测试账户和图稿副本。

| 用途 | 选择 | 启动 |
| --- | --- | --- |
| 测试安装、快捷方式与卸载 | 测试安装程序 | 仅在隔离环境中验证当前用户安装 |
| 绘图、命名和光谱分析 | 桌面便携包 | 整包解压后打开 `OpenDraw.exe` |
| 同时从 AI 客户端调用工具 | MCP 便携包 | 桌面程序和便携 Node.js 在同一套目录中，按 [MCP 指南](MCP.md)配置 |
| 从二维结构计算轨道 | [计算版组装工具](../tools/lab-setup/README.md) | 经确认后下载并核对 MCP、三维构象和 xTB 组件，完成后打开新目录中的程序 |

桌面便携版和 MCP 版解压即可使用。计算版需先确认下载六份原件，组装完成后再运行。各版本请分别放在新目录中，保留子目录和文件名。

## 先核对文件

从项目发布页取得文件和同版 `SHA256SUMS.txt`。在下载目录打开 PowerShell，把下方文件名换成实际下载的文件名。

```powershell
$file = 'OpenDraw-2.0.0-windows-x64-setup.exe'
$hash = (Get-FileHash -LiteralPath $file -Algorithm SHA256).Hash.ToLowerInvariant()
$rows = @(Get-Content -LiteralPath .\SHA256SUMS.txt | Where-Object {
    $_ -match ('^[0-9a-fA-F]{64}\s+\*?' + [regex]::Escape($file) + '$')
})
if ($rows.Count -ne 1 -or $rows[0].Substring(0,64) -ne $hash) { throw 'Check the file and its source.' }
$hash
if ($file.EndsWith('.exe')) {
    Get-AuthenticodeSignature -LiteralPath $file | Format-List Status,SignerCertificate
}
```

校验安装程序时，上面的命令还会显示签名状态和证书。便携包先比对 ZIP 摘要，再检查解压后的 `OpenDraw.exe` 签名。SHA-256 用于逐字节核对文件，发布者身份须另查代码签名。未签名的测试包会显示未知发布者。遇到 [SmartScreen](https://learn.microsoft.com/en-us/windows/security/operating-system-security/virus-and-threat-protection/microsoft-defender-smartscreen/) 警告时请暂停，核对下载来源、签名状态与校验值。不要为安装而关闭系统保护。

## 安装与文件关联

1. 保存图稿并关闭 OpenDraw。用普通用户身份运行桌面安装程序。安装目录为 `%LOCALAPPDATA%\Programs\OpenDraw\2.0.0.2301`。已有同名目录、快捷方式或冲突的注册项时，安装程序会停止。
2. 开始菜单快捷方式默认选中。桌面快捷方式和把 OpenDraw 加入 `.chemdoc` 的“打开方式”可按需选择。默认应用由 Windows 设置管理。安装程序不接管 Office 双击编辑。
3. 需要可编辑的 Office 对象时，在“文件 → 首选项… → Word / PPT 双击编辑…”中启用当前副本。选中结构，按 **Ctrl+J**，粘贴到 Word 或 PowerPoint。在 Office 双击对象，编辑后选“更新文档”，最后保存宿主文档。参见[图解](../frontend/dist/guide/manual.md#guide-37)。
4. 共享或重定向用户文件夹不可用、含目录链接时，可取消相应快捷方式，或使用便携包。安装程序仅处理普通本地目录。

## 升级、回退与卸载

- 从 1.0.43 升级前先备份图稿和本机资料，手动安装或解压新版。不同副本可能共用本机数据。用图稿副本检查常用功能，按需重设 Office、默认应用和 MCP 路径。与早期版本交换图稿时可用[保存兼容副本](LEGACY_ROUNDTRIP.md)。
- 安装版使用安装程序手动升级，每个版本独立安装。保留安装目录中的原程序和卸载工具，请勿把便携版的更新清单复制到安装目录。带有效更新清单的便携版参见[更新规则](updates.md)。本地计算套件的三维和 xTB 组件需要单独核对。
- 卸载前关闭 OpenDraw、嵌入编辑窗口和关联服务。如果 Office 仍指向这一份程序，请先在首选项中停用双击编辑或切换到保留的副本。如果此前在应用内另行配置过打开方式，请在 Windows 设置里切换相关默认应用。再用“设置 → 应用”中的 OpenDraw 项卸载。
- 卸载程序保留新增文件和被编辑的示例，仅移除本次安装创建且归属未变的注册信息。若主程序、卸载工具或安装记录已被替换，卸载会停止。保留原目录，先核实对应版本与备份，勿覆盖其他副本。需重新安装同一构建时先保管并移出目录中留下的个人文件。

## Installation

OpenDraw 2.0.0 requires Windows 10 or 11 x64 and Microsoft Edge WebView2. Check [Releases](https://github.com/Nanamiwww/OpenDraw/releases/tag/v2.0.0-rc.16g3) for the publicly available version. Compare each download with the SHA-256 entry for that file. Check the publisher and signature of the installer or extracted executable. If a security warning appears, stop and verify the source. Keep Windows protection enabled.

Choose **Desktop ZIP** for drawing. Use the **test installer** only to evaluate per-user integration. **Desktop + MCP** includes the portable Node.js runtime. [Lab Setup](../tools/lab-setup/README.md#instructions) assembles a portable folder from the MCP edition and upstream 3D and xTB components. This preview is unsigned. Use a separate test account and copies of drawings. Test the installer only in an isolated environment. Use a fresh folder for each ZIP. Run the installer as a regular user. It offers shortcuts and an optional Open with entry for `.chemdoc`. It preserves the current default app.

Back up your work before upgrading. Install manually from 1.0.43. Upgrade the installed edition using a new installer. Keep portable update manifests out of the installation folder. Different copies may share local data. In **File → Preferences**, enable double-click editing for the copy you intend to keep. Press **Ctrl+J** to copy a selected structure and paste it into Word or PowerPoint. [Edit an embedded structure](../frontend/dist/guide/en.md#guide-37)

Before uninstalling, close OpenDraw and switch or disable Office integration for this copy. Remove it in Windows Settings. Added files and edited examples are kept. The uninstaller stops if its program or ownership records have been replaced. Keep backups and use separate folders for each build.
