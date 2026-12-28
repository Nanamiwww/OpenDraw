# 参与开发 / Contributing

感谢你使用公开、可复现的化学案例帮助改进 OpenDraw。

1. 查看[已有问题](https://github.com/Nanamiwww/OpenDraw/issues)，选择[故障、命名或功能建议表单](https://github.com/Nanamiwww/OpenDraw/issues/new/choose)。安全问题按[私密报告流程](SECURITY.md)处理。
2. 以当前主分支为基础建立独立分支。提交标题可用 `fix`、`feat`、`docs` 或 `test` 标明类型。一次提交聚焦一个问题，保留已有测试输入、许可和来源。请勿附带本机配置、私钥、研究文档、真实桌面截图或编译缓存。
3. 用随包示例或合成数据写一个能暴露问题的测试。改动化学规则时同时覆盖适用和拒绝案例，说明参考资料、位次、价态、电荷和构型。改动图形时检查保存、重开、撤销和导出。翻译改动需核对实际语言界面。
4. 参照[构建指南](docs/BUILD.md)与[测试指南](docs/TESTING.md)运行相关检查。Office 和文件关联测试请使用隔离账户或虚拟机。说明未验证的宿主与平台。
5. 网站改动参照[网站构建说明](docs/WEBSITE.md)。发布与签名由维护者在独立审查后处理。

## Development

Start a focused branch from main. Use public or synthetic examples and preserve source, license and test provenance. Please add a regression test, describe the expected result and report what you ran. For chemistry changes include an unsupported case and references. For drawing changes verify undo, save, reopen and export. For UI changes check localization in the actual interface.

See the [build guide](docs/BUILD.md), [test guide](docs/TESTING.md) and [website guide](docs/WEBSITE.md). Keep Office and registration checks in an isolated account or VM. Identify untested hosts. Exclude personal paths, private data, caches, keys, dumps and local settings. Follow the [code of conduct](CODE_OF_CONDUCT.md) and [security policy](SECURITY.md).
