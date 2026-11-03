# OpenDraw 1.0.29 构建与交付源码复验

本轮为1.0.28合并审计修复，命名规则8，不增加命名类别。候选EXE已由Go1.27.3 Windows/amd64构建：19,850,240字节，SHA-256 `14f9e8446fa8a5ddf8a61cb1843edb94f1f6e310245b9906dee8115f6374e3d7`。产品冻结3清单SHA-256 `552c04e960f7f536c7a1a6f6f27c7cb881a866d490537c135da375cc5789b330`，932个产品输入。逐项修复与验证层级见[验收表](repair129-逐项修复验收表.md)及同名JSON。

本文说明实际构建参数和后续源码包复验方法，不把尚未执行的ZIP解压重编预填为成功。最终结论须读取交付外部的实际重编结果、文件哈希及原始日志。打包时生成的`NOT_EXECUTED`表示该份归档核对当时没有执行重编，不应覆盖历史记录改成成功。

## 工具链及安全来源

2026-10-31核对[Go官方发布页](https://go.dev/dl/)：稳定版为Go1.27.3，Windows amd64便携ZIP的SHA-256为`f26081f438319757f8a1b46d7d0b2c5ec7583d4038e485e0aa725cfde7885fff`。本任务实际`go.exe` SHA-256为`83b7ba66215e696414fa49462d0db2da4f4cf15c7bebd42f0b189fa04866999d`；版本输出`go version go1.27.3 windows/amd64`。来源和下载哈希见工作证据`toolchain/verified-toolchain.json`。

原Go1.24.7受[GO-2026-4340](https://pkg.go.dev/vuln/GO-2026-4340)影响；官方列出的历史修复点为1.24.12、1.25.6。本轮选择当前支持分支，不回退到已经退出支持的旧分支。[发布支持政策](https://go.dev/doc/devel/release#policy)和[安全说明](https://go.dev/doc/security/)说明安全维护覆盖最近两个主要版本。没有构造攻击或声称发生泄露，也不将工具链更新称为全库无漏洞证明。

## 应用构建

工程根目录即包含`go.mod/main.go/frontend/dist`的`OpenDraw`目录。在该目录使用经过核对的Go1.27.3：

```text
go build -buildvcs=false -tags desktop,production -trimpath -ldflags "-H windowsgui -s -w" -o <全新EXE路径> .
```

进程环境必须明确设置为：

```text
GOTOOLCHAIN=local
GOPROXY=off
GOSUMDB=off
GOMAXPROCS=2
CGO_ENABLED=0
GOOS=windows
GOARCH=amd64
GOAMD64=v1
GOFLAGS=
GOWORK=off
GOENV=off
GOEXPERIMENT=
GOROOT=<实际Go1.27.3工具链目录>
GOPATH=<本任务Go工作目录>
GOMODCACHE=<已有模块缓存>
GOCACHE=<本次新建缓存目录>
GOTMPDIR=<本次新建临时目录>
```

构建前记录`go version`及有效`go env`，确认`GOMOD`是当前解压工程的`go.mod`，不允许外部`go.work`、overlay、modfile、toolexec或用户Go环境替换交付源码。正式参数直接使用Go构建，不要求Wails CLI、npm或node_modules；`frontend/dist`是直接进入EXE的完整界面/绘图/命名源码资源，`main.go`使用`go:embed`嵌入它。候选的静态嵌入字节核对见`binary-source-binding.json`；它不等同于实际EXE或Office操作。

本次使用预存Go模块缓存。工具链和模块缓存不放入源码ZIP；新电脑需要事先取得`go.mod/go.sum`指定依赖，不能声称空白电脑仅凭ZIP即可完全离线编译。Wails v2.12.0的现有修改源在`third_party/wails/v2`，随源和许可一起保留。

## 资源与排除项

实际构建使用随源提供的`rsrc_windows_amd64.syso`，本轮资源记录为SHA-256 `419d241c1550b6327bf61a29168e7432cd51a2aedd9fc71ece84a8790426d8ae`。图标和`tools/mkres`生成源完整保留；本轮资源曾用`go run . -root ../.. -version 1.0.29.0`生成，交付源码ZIP重编使用已经提供的资源，不把“重新生成资源也相同”当作已验证结论。

Wails原有`third_party/wails/v2/internal/webview2runtime/MicrosoftEdgeWebview2Setup.exe`为强制`go:embed`资源，SHA-256 `7ebc4ce80143ef89cea86a61ea151502868db6caaa678b8b43660a66ace11c3a`。打包只按固定白名单保留它，不执行安装器；许可见`THIRD_PARTY_LICENSES.txt`及原Wails许可。现有RDKit JS/WASM也是离线运行必需资源。

源码ZIP不含OpenDraw成品EXE、编译/浏览器/节点缓存、Java/OPSIN二进制、规范PDF/全文/书页或研究Office文件。OPSIN仅用于可选的英文结构对应检查，不是应用构建依赖，也不证明PIN或中文规范。

## 从最终源码ZIP独立复验

在任务根目录保留原交付、审计和规范文件；等最终源码/文档全部封版以后，才生成新inventory和新ZIP。辅助工具均在交付外部构建复验材料中：

1. `source_packaging.py inventory`逐项记录完整源码、许可、资源及受保护原文件，检查规则8/1.0.29和冻结3指纹。
2. `package`独占创建全新`OpenDraw-1.0.29-src.zip`，逐成员核对精确集合、大小和SHA；危险路径、重名、链接和来源漂移均拒绝。
3. `rebuild_from_zip.ps1`实际解压到全新短路径`work/r129-build-final`，使用全新`work/repair129/rebuild-clean-cache`；已有目录、结果或日志均拒绝，不覆盖历史文件。
4. 固定上述Go环境和编译器SHA，确认有效`GOMOD`来自解压工程，编译后比较新EXE与参考EXE的SHA-256，再逐文件核对解压源码及受保护文件未变。

当前准备的参考EXE、输出ZIP、工具链及短路径已经明确；只有第3、4步实际执行且比较一致，才可说明本次指定环境下从交付源码包重编一致。不要把旧1.0.28的重编记录移用于1.0.29，也不要把构建成功当作实际Word/PPT或系统缩放通过。
