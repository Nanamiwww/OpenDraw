# 1.0.28构建与源码复验

本版候选应用由Go1.24.7、Windows amd64构建，规则修订7。当前产品冻结4清单SHA-256为`ff0a949a69a01a5e61b2293b1355b84600ed1437613999656e0633c8a8a0d998`；其931个产品输入由交付清单逐项核对。最终交付EXE的独立记录为19,047,424字节、SHA-256 `52a90a67f5ded2f1b5954c1d68c4d796490b846a980b158c8f82a0df1fe4d288`。先前冻结1/2/3及其EXE保留为历史候选，不覆盖或混作本次最终二进制。

在工程根目录执行：

```text
go build -buildvcs=false -tags desktop,production -trimpath -ldflags "-H windowsgui -s -w" -o <新输出路径> .
```

所记录环境为`GOTOOLCHAIN=local`、`GOPROXY=off`、`GOSUMDB=off`、`GOMAXPROCS=2`、`CGO_ENABLED=0`、`GOOS=windows`、`GOARCH=amd64`、`GOAMD64=v1`，并清空`GOFLAGS/GOEXPERIMENT`、设置`GOWORK=off/GOENV=off`，`GOROOT`指向所用Go1.24.7工具链。GOPATH、GOMODCACHE、GOCACHE与GOTMPDIR明确设在任务内，不能继承外部overlay、modfile或go.work。构建前应记录`go version`及关键`go env`，确认GOMOD就是解压工程的go.mod。

本次实际依赖已预存Go模块缓存；模块缓存和工具链不属于项目源码ZIP。新电脑需先取得go.mod/go.sum指定的依赖，不能声称仅凭ZIP即可在空白电脑完全离线编译。Wails v2.12.0替换源在`third_party/wails/v2`中；此应用构建不要求另装Wails CLI、npm或node_modules。

源码保留`rsrc_windows_amd64.syso`作为实际构建输入，其图标、`tools/mkres`生成源和许可也全部保留；本次比较不声称重新生成资源文件等价。`third_party/wails/v2/internal/webview2runtime/MicrosoftEdgeWebview2Setup.exe`是Wails已有强制go:embed的第三方运行库安装资源，SHA-256 `7ebc4ce80143ef89cea86a61ea151502868db6caaa678b8b43660a66ace11c3a`，本次构建与打包不会执行它。其许可记录见`THIRD_PARTY_LICENSES.txt`及Wails原有文件。

源码包不包含OpenDraw成品EXE、Go缓存、node_modules、私有命名书籍或研究PPT。RDKit JS/WASM是离线应用和命名测试的必需现有资源，附原有许可。Java/OPSIN仅为可选英文反解辅助，不是应用构建依赖，也不能证明PIN或中文规范。

可重复构建结论必须取自最终ZIP的实际解压重编记录：逐成员核对大小/哈希，解压到全新目录，使用上述编译器/参数重编，比较EXE SHA-256，再核对全部解压源码未被构建改变。该结论与日志放在最终交付的外部验证记录中；此源码说明本身不将未执行步骤预填为成功。

命名开发复验见`tools/naming-major-acceptance/README.md`；当前正式900是702开发与原首次封存198的来源索引，并非900正确或18类全部支持。已有原始快照和后验修复记录均保留，最后结果见`docs/m0/final-m0-freeze4-summary.md/json`。
