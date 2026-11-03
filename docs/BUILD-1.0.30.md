# OpenDraw 1.0.30 构建

本轮沿用本机已核对的Go1.27.3 Windows/amd64工具链及现有模块缓存。工具链不进入源码ZIP；全新电脑须先取得go.mod/go.sum锁定的依赖。Wails修改源、许可及必要WebView安装资源沿用源码内版本。本说明不声称该工具链永远是最新版本。

资源在tools/mkres目录运行：

```text
go run . -root ../.. -version 1.0.30.0
```

应用在工程根目录构建：

```text
go build -buildvcs=false -tags desktop,production -trimpath -ldflags "-H windowsgui -s -w" -o <全新EXE路径> .
```

明确设置GOROOT、GOMODCACHE、全新GOCACHE/GOTMPDIR；GOTOOLCHAIN=local、GOPROXY=off、GOSUMDB=off、GOWORK=off、GOENV=off、GOEXPERIMENT空、GOFLAGS=-mod=readonly、CGO_ENABLED=0、GOOS=windows、GOARCH=amd64、GOAMD64=v1、GOMAXPROCS=2。不使用外部overlay或modfile。前端直接由main.go的go:embed进入EXE。

冻结完整源码后生成ZIP；每个成员核验相对路径、大小和SHA-256。从该最终ZIP解压到全新目录，使用新缓存独立重编，再比较EXE哈希。最终哈希与实际复验结果记录在交付目录的构建核对JSON，不在本文件预填成功。

`testdata/ole/naming-major-payload.json`必须由本版真实前端重新采集；不能只改旧记录的版本号/源码哈希。使用tools/test_naming_native_payload.cjs的capture，然后运行Windows Go测试，再用reload核对回传。仅表示内存存储合同，不代表Office鼠标双击。

不打包编译缓存、浏览器缓存、研究文件、中文规范PDF、书页、Java或OPSIN二进制。OPSIN只作测试工具，不是运行或编译依赖。
