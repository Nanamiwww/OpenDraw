# 安全与隐私 / Security and privacy

## 报告安全问题

请先在 [GitHub Security](https://github.com/Nanamiwww/OpenDraw/security) 查找 **Report a vulnerability**。如果仓库未启用私密报告，可在 [Issues](https://github.com/Nanamiwww/OpenDraw/issues) 仅请求私下联系。收到私密渠道后再发送细节。请勿在公开问题、截图或附件中披露可被利用的步骤或敏感资料。

私下提供版本、构建号、系统版本、影响范围和可公开的最小合成示例。请先去除姓名、单位、绝对路径、访问令牌、原始日志、崩溃转储和未公开研究数据。不要提交真实受试者、患者或实验室文档。

优先处理最新稳定版和当前候选版中可复现的问题。旧版问题请附受影响版本。普通功能异常、名称争议和功能建议可使用[问题表单](https://github.com/Nanamiwww/OpenDraw/issues/new/choose)。

## 下载和本机数据

从[正式发布页](https://github.com/Nanamiwww/OpenDraw/releases/latest)获取软件。核对文件名、SHA-256 及发布说明中的签名状态。来源异常、摘要不符或签名无效时请停止运行。私钥、带身份信息的签名证书和个人配置不属于项目源码。

在本机处理的图稿仍可能包含敏感信息。分享图稿、Office 对象或带结构数据的图像前，检查元数据、原子属性和实验记录。PubChem 查询、版本检查及外部 AI 客户端有各自的联网行为，详见[更新说明](docs/updates.md)和 [MCP 指南](docs/MCP.md)。

## Report privately

Look for **Report a vulnerability** on the [Security tab](https://github.com/Nanamiwww/OpenDraw/security). If private reporting is unavailable, ask for a private contact in [Issues](https://github.com/Nanamiwww/OpenDraw/issues) without posting details. Share the affected version, build, OS, impact and a minimal synthetic reproduction in private. Remove personal data, paths, credentials, unpublished structures, raw logs and dumps.

We prioritize reproducible findings in the latest stable build and the current candidate. [Public issue forms](https://github.com/Nanamiwww/OpenDraw/issues/new/choose) are for ordinary bugs, naming questions and feature requests.

Get binaries from [Releases](https://github.com/Nanamiwww/OpenDraw/releases/latest). Check provenance, SHA-256 and the stated signing status. Stop if a digest or signature fails. Check embedded structures and metadata before sharing. PubChem, update checks and connected clients can make network requests.
