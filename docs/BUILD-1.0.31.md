# OpenDraw 1.0.31 构建与源码包独立复验

前端实际进入程序的是 frontend/dist，Go 的嵌入声明会把该目录带入最终 EXE。不要用另一份开发目录或未重新构建的 EXE 代替本版交付。命名引擎元信息为 OpenDraw 1.0.31，规则修订 10。

## 工具与构建输入

本轮固定使用独立便携 Go 1.27.3 windows/amd64；编译器 go.exe 的 SHA-256 为 83b7ba66215e696414fa49462d0db2da4f4cf15c7bebd42f0b189fa04866999d。没有改系统 PATH 或安装全局 Go。该工具链及依赖缓存不进入源码 ZIP。

本轮构建工具身份与实际命令见外部构建回执；固定使用此工具链以复验二进制，不从版本字符串推导安全结论。

源码含 go.mod/go.sum、本地 third_party/wails/v2、完整 frontend/dist 和已生成的 rsrc_windows_amd64.syso。独立重编使用随源 syso，不声称重编步骤重新生成资源，也不声称没有预备依赖缓存的空白机器可以直接离线构建。WebView2 安装资源是 Wails 已有资源，按精确哈希白名单保留；打包或重编不会执行它。

## 固定构建环境

必须从最终源码 ZIP 解压出的全新 OpenDraw 目录构建，并使用全新的 GOCACHE 和 GOTMPDIR。明确指定 GOROOT、GOPATH、GOMODCACHE，确认有效 GOMOD 是新解压目录内的 go.mod。

```text
GOOS=windows
GOARCH=amd64
GOAMD64=v1
CGO_ENABLED=0
GOTOOLCHAIN=local
GOPROXY=off
GOSUMDB=off
GOWORK=off
GOENV=off
GOFLAGS=-mod=readonly
GOEXPERIMENT=
GOMAXPROCS=2
```

在这个环境内运行实际命令：

```text
<已核验的go.exe> build -buildvcs=false -tags desktop,production -trimpath -ldflags "-H windowsgui -s -w" -o <新的重编EXE路径> .
```

重编前后读取 go version、go env 和 go version -m；保存原始输出。不得让自动工具链下载、用户 GOFLAGS、外部 go.work 或另一目录的主模块悄悄改变构建。

## 包装与独立重编合同

本轮外部证据提供build-release.py、run.py、完整源码清单与实际构建回执。使用本轮独立目录，旧源码与审计目录保持不变。构建前检查清单；最终冻结SHA、文件数和参考EXE哈希取自本次实际产物，不沿用旧EXE数值。

1. 完成源码、测试与文档后，生成全源码清单并构建。冻结对应源码与EXE后再由独立子智能体审核；若修正后源码改变，重新构建和复核。
2. 将清单中每个源码文件写入新的 OpenDraw-1.0.31-src.zip。拒绝既有同名目标、路径越界、reparse/symlink、绝对路径、父目录段、重复成员及不允许的工具/书籍文件。核对每项成员的字节数、CRC 和 SHA-256。
3. 从这个最终 ZIP 解压到另一个全新短路径目录，以全新编译缓存重编。重编助手核验编译器身份、有效 GOMOD、固定环境和所有受保护文件；失败只留下本次新日志与回执，不覆盖原交付。
4. 比较重编 EXE 与交付 EXE 的字节数、SHA-256，并做直接字节比较。再次核对解压树与完整 inventory、原源码树及受保护旧文件。只有实际成功执行并相同，才成立本轮“从交付源码独立重编一致”的结论。

源码文档在 ZIP 打包前冻结，因此不在此预填未来重编成功。实际最终执行状态、路径、命令、哈希、构建日志和字节比较，以交付目录中的实际构建回执为准；准备阶段 NOT_EXECUTED 是当时历史，既不能冒充通过，也不否定后来实际运行的独立记录。

资源可在tools/mkres内运行`go run . -root ../.. -version 1.0.31.0`生成。前端测试载荷须通过tools/test_naming_native_payload.cjs的capture从本版实际页面采集，不能只修改旧载荷版本或哈希；Windows后端往返后再用reload核验。外部回执分别记录这几层，不能替代真实Office。

原历史版本、审计证据及规范原文件保留。本公开副本不包含研究原始图、规范PDF/书页、私人注册表或窗口清单及工具缓存；原版本的本地交付记录不能作为公开副本的脱敏证明，详见PUBLIC-SOURCE.md。本轮不扩大化学命名类别。前端测试、Windows 内存 COM 和真实 Word/PPT 的验证层级分别报告，构建一致本身不证明 Office 行为正确。
