# 公开源码范围

2.0.0 的[发布清单](RELEASE.md)包括 Windows 安装程序、三种便携包、冻结源码包和同版 SHA-256 校验文件。下载时请核对版本号与文件名。[GitHub Releases](https://github.com/Nanamiwww/OpenDraw/releases/latest)

源码包包含程序、构建依赖、测试脚本和公开示例。Windows 预览回归使用合成图形，可运行 `node tools/gen_preview_quality.mjs` 重新生成。命名测试保留结构输入、预期名称和适用范围，参考书以书目和条款标注。

OpenDraw 自有代码采用 MIT 许可证。第三方组件及核磁模型数据保留各自的许可证与署名。原始训练数据和更新签名私钥不随包分发。[模型参数和来源](nmr.md)　[第三方许可](../THIRD_PARTY_LICENSES.txt)

构建说明和测试说明列出了复现步骤。历史记录按当时版本查阅。当前附件的校验值见同版 `SHA256SUMS.txt`。[构建说明](BUILD.md)　[测试说明](TESTING.md)　[历史索引](HISTORY.md)
