# Windows 发布与渠道核对

[候选发布说明](releases/v2.0.0.md)　[Windows 构建](BUILD.md)　[交付核对](distribution-verification.md)　[官网构建](WEBSITE.md)

## 公开预发布

本次 [2.0.0 预览版](https://github.com/Nanamiwww/OpenDraw/releases/tag/v2.0.0-rc.16g3) 使用独立标签，保留 1.0.43 正式更新渠道。公开附件为桌面便携版、MCP 版、[Lab 组装工具](../tools/lab-setup/README.md)、测试安装程序、应用源码和公共校验表。原始计算合包留作本地核对，组装工具的源码随工具 ZIP 提供。公开清单固定在 [preview-assets.json](../tools/site/preview-assets.json)，发布后核对实际下载文件，再用 `prerelease` 模式构建官网。以下步骤针对后续正式发布。

## 发布前

1. 固定源码与构建环境，复测改动及既有工作流。检查中英文 README、无标号导览、问题表单和示例。保留各次候选的独立记录。源码归档仅含已审查文件，排除缓存、私钥、机器配置、输出目录和内部报告。
2. Windows 工作流在推送、拉取请求或指定版本标签时构建桌面 ZIP、安装程序及测试证据。标签任务准备内部发布稿，产物保留在 Actions。它没有写入 Releases 的权限。对照实际源码包重建，比较签名前的 EXE。
3. 对所有将分发的库、运行时、模型、数据、说明和嵌入的安装程序组件核对许可及来源。完成二进制签名与更新清单签名后再打包。先用已签名桌面 ZIP 制作安装程序，最后单独签署安装程序。安装版保留独立的卸载归属，手动安装新版本，便携版的更新清单仅用于校验输入 ZIP。复核时间戳和发布者，记录签名后的 SHA-256。
4. 准备桌面安装程序、桌面 ZIP、MCP ZIP、Lab ZIP 和冻结源码 ZIP。发布清单中的五个文件各占一行，格式为小写 SHA-256、两个空格、原文件名。清单文件名为 `SHA256SUMS.txt`。独立复核清单和归档后，在单独的 Windows 测试用户或虚拟机中验证安装、文件关联、升级、占用、卸载和数据保留。
5. 发布前核对真实 Word、PowerPoint 和 ChemDraw 交换情况。记录测试软件版本和剩余限制。Web 前端、进程内 OLE 和真实宿主的结果分开记录。

## 发布说明与网站

使用[发布说明](releases/v2.0.0.md)准备 [GitHub Release 草稿](https://docs.github.com/en/repositories/releasing-projects-on-github/managing-releases-in-a-repository)。正式稿列明签名状态、适用的迁移方式与已知限制。只附五个复核文件及校验表。GitHub 自动生成的源码压缩包对应标签检出，冻结源码 ZIP 用于复现指定的字节清单。记录中明确区分两者。

发布需维护者独立批准。上线后用另一目录重新下载全部附件，核对实际文件摘要、标签和发布元数据。桌面与 MCP 更新渠道按[正式渠道检查](distribution-verification.md)验证。通过后运行 `node tools/site/build.mjs .build/live release` 以及 `node tools/site/downloads.mjs .build/next-readme`，复核输出的两份 README，确认公开下载流程后更新首页与官网。

## 其他分发渠道

- [SignPath Foundation](https://signpath.org/terms) 的资格、身份、审批和可信构建要求由维护者核对。项目提供签名工作流入口。正式批准、凭据和签名回执由维护者管理。
- [WinGet](https://learn.microsoft.com/en-us/windows/package-manager/package/manifest) 需要稳定下载地址、审核过的安装元数据和真实安装验证。当前安装程序只提供交互安装，`/S /CHECK` 是独立自检。请勿把自检参数当作静默安装选项。
- [Scoop](https://github.com/ScoopInstaller/Scoop/wiki/App-Manifests) 可优先评估桌面便携 ZIP。提交前需核对版本解压目录、快捷方式、升级后 Office 路径，以及更新器和包管理器各自的职责。

本流程不改变仓库权限，不请求证书，不使用真实账户执行安装，也不自动提交外部分发渠道。
