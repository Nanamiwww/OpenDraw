# 1.0.29 保存事务与 OLE 持久化修复

本轮依据合并报告唯一编号实施 SAVE-28-02、OLE-28-01、OLE-28-02、OLE-28-03，另外小范围加固 PubChem 尾部点段。以下为 Windows 文件系统、Windows 内存 COM/IStorage 与代码验证；没有据此宣称真实 Word/PPT 双击、保存重开、DPI 或诊断中断已通过。

## 旧版证据和根因

以原 1.0.28 源码包独立解压的基线运行原审计 Go overlays：五个顶层测试退出 0，其中的 PASS 表示**旧缺陷被复现**，不是产品验收。并发保存五轮中 A/B 共用 `.sstmp`；十轮内存 OLE 中 IsDirty 忽略 edited，五轮交错的明确更新被 DELAYED_OLD_SYNC 替换；6 MiB `<` 转义后及原文恰 32 MiB 均可写但读回超限。顺序保存、小文档、6 MiB 普通字母及无交错分别作对照。原脚本和原结果保留。

| 编号 | 根因 | 修复 | 新版断言 |
| --- | --- | --- | --- |
| SAVE-28-02 | 同路径请求共用固定临时文件，等待 rename 的事务可以拿到别人的内容 | `SaveFile` 解析目标后、解码和写入前为规范绝对目标预订 FIFO；队列进程内所有 App 实例共用，不同目标独立。每事务在同目录随机创建短名称临时文件，写入、Sync、Close 完成后才替换；失败仅清自己文件 | 五轮两 App 同目标、Windows 非共享删除读句柄制造真实 rename 等待。B 排队时 A 的临时内容仍为 FIRST；两请求均成功，最终为后提交的 SECOND；无自有临时泄漏，不动预存外来 `.sstmp`。另测失败保原文件、不同目标可保存、无效 base64 和长目标名 |
| OLE-28-01 | 输入上限按 doc 原文，读回上限按整个 JSON envelope | 保留 32 MiB 存储流合同，`decodeDrawing`/`makeEnvelope` 依据实际转义封装大小拒绝；直接 `writeObjectStorage` 也先检查，改存储前失败；读回同界限 | 小文档、6 MiB ASCII 和 envelope 恰 32 MiB 真正写入/读回语义一致；6 MiB `<`、原文恰 32 MiB及 envelope 多一字节提前拒绝。直接超限写不改变原存储 |
| OLE-28-02 | IsDirty 只看 unsaved；随后 Save 又只写旧 commit | IsDirty 检查 edited/unsaved。直接宿主 Save 提交已经通过前端名称守卫的工作快照；明确更新内部的嵌套 Save 保持其固定提交。SaveCompleted 只清对应成功存储，复制保存不能清原存储；NoScribble/HandsOff 状态明确处理。请求保存的关闭失败保持对象和修改，不视为允许放弃 | 直接 Save 真正写 working，完成前/完成后脏状态、Save A Copy、Save As、完成期间新编辑；失败 Save 回滚且可重试；NoScribble 重入与 HandsOff/null 恢复；SaveIfDirty 失败不关闭，NOSAVE 才放弃且不写 pending |
| OLE-28-03 | 更新先写共享 wdoc，再排队，实际提交临时读取更新后的共享值 | 实际 App 桥接强制对象 Session 与 EditSeq；迟到序号、错误会话及同序号不同原始载荷拒绝。同序号同载荷可幂等重试。明确更新在排队前取得不可变 doc/emf 快照，队列提交该值；后到较新有效工作快照保留 dirty，不能替换这次获准提交 | 五轮旧 sync 和五轮较新 sync 交错；实际 App.EmbedUpdate、真实提交、Save/SaveCompleted、内存 IStorage 保存读回都执行。每次明确更新均存 APPROVED，旧 sync 拒绝；较新有效 sync 仍 pending，可后续宿主 Save 保存 |

成功回执表示该事务自己的载荷已经提交。后续排队的新事务合法替换目标，不是“旧保存回执错内容”；不能继续使用原缺陷探针“最终文件不等于 FIRST”的断言作为新版验收。前端另有发送队列和文档/请求回执保护，后端不能仅依赖按钮禁用或前端队列。

FIFO 以目标解析、确认后进入后端事务队列的次序定义，范围是本进程中规范目标路径及所有 App 实例。它不宣称协调任意第三方进程或不同路径硬链接的写入。正常保存权限判定与原路径授权没有扩大。

## OLE 许可与状态合同

- `EmbedInfo.Session` 是对象实例随机 token；实际 `EmbedPayload` 要求 `Session` 和存在的、非负且不超过 JavaScript 安全整数的 `EditSeq`。缺字段不能当序号零。同序号幂等比较原始 doc/EMF 哈希，接收后复制字节，调用者不能修改已接受快照。
- `EmbedSync` 仍经过前端旧名核对；过期名自动同步被挡住。手动更新/关闭仍走 OLE-27-01 的精确许可集合和等待后复查。后端自动宿主 Save 只会提交已经接收的获准工作快照，不在 Go 中重新猜名或绕过前端许可。
- 明确 update 与自动 sync 分开：旧 sync 不能回退 source frontier，较新 sync 可以保留为 working。正在进行的 SaveObject 必须看到该次明确 update 的 committed snapshot，不能再把较新 working 偷换进去。
- 成功 Save 进入 NoScribble，SaveCompleted 前不允许下一次写回覆盖其账本；收到 HandsOffStorage 后必须以非空新存储恢复。失败的 Save 或失败保存关闭不清修改，也不会被误报为成功保存。
- SaveObject 内发生的重入 Close（包括 NOSAVE）返回暂忙重试，不切断正在提交的对象；同时送达的较新有效 working 保留待保存。相应试验在真实 writeBack→测试 client site→实际 Save/SaveCompleted 调用内触发，获准存储仍为 APPROVED。
- 内部无 metadata 的旧 `oleSync`/`oleUpdate` 包装仅供可信内置测试/CLI 测试宿主；实际页面调用的是强制 metadata 的 `App.EmbedSync`/`App.EmbedUpdate`。不会为兼容隔离测试的旧 stub 降低实际桥接要求。

## 新版实测结果与复现

Go 1.27.3，Windows/amd64，当前专门验收 14 个顶层、含子测试共 40 个 pass，0 fail、0 skip；源 Go 文件前后哈希无漂移、stderr 空。没有把五个旧复现 PASS 加进新版 pass 数。

最终产品冻结3以后，使用本版实际前端重新采集的8组载荷（输入SHA-256 `033f2fa68782a5f3012814cb3509e1568e985845892adc7f80be187038829f68`）分别执行普通和 desktop 条件全套 Go：**每组64个顶层、含子114项通过，2包通过，0失败、0跳过**。这是同一套测试的两种构建条件，不能加成128个独立顶层测试。Windows vet 退出0。八组真实IStorage回读均保JSON/预览字节和frame，Dual 8/8；两组回读报告字节相同，SHA-256 `483c6a00a14ad8e7186879a041676f2656c29f31a085fb838bb611acbea662e2`。

第一次默认执行环境中，两组分别只有本机HTTPS测试 `TestFetchRedirectRefused` 连接自身临时端口被禁止而失败；未发生重定向请求跟随。两份原始失败日志保留，之后同代码同测试在允许连接本机测试端口的执行条件下完整重跑得到上述通过结果，没有删测试或放宽断言。本次也显式选择旧审计真实经典EMF作为两个可选内存proof的输入，均实际执行，未把跳过改写成通过。

测试在项目根目录：

```text
go test -json -count=1 -timeout 4m -run '^TestRepair129' .
```

使用本轮指定的 Go 1.27.3，设置 GOTOOLCHAIN=local、GOPROXY=off、GOSUMDB=off、GOWORK=off、GOENV=off、GOFLAGS/GOEXPERIMENT 为空、CGO_ENABLED=0、GOOS=windows、GOARCH=amd64、GOAMD64=v1、GOMAXPROCS=2。GOMODCACHE 指向已准备的离线模块缓存；GOCACHE、GOTMPDIR、LOCALAPPDATA、TEMP/TMP 指向新的独立测试目录。记录实际命令、编译器版本、stdout/stderr 与源哈希，不仅摘录 PASS。

测试代码为 `repair129_backend_windows_test.go`。真实成功路径使用 Windows 内存 IStorage；容器 SaveObject 由进程内测试 client site 实现，队列仅控制交错顺序。失败控制有明确拒绝保存的 client site 与拒绝 SetClass 的 IStorage stand-in，不能冒称它们是 Word/PPT 实测。全套命令分别为 `go test -json -count=1 -timeout 4m ./...` 与 `go test -json -count=1 -timeout 4m -tags desktop ./...`；可选proof用 `OPENDRAW_PREVIEW_SOURCE` 指向随源码实际经典EMF、`OPENDRAW_PREVIEW_OUTPUT` 指向独立新目录。前端 `startEmbedded` 再加载的结果另由实际前端记录，不以这八组内存往返自动推定。

## 代码定位

入口为 `app.go:326`、`save_atomic.go:22/53`、`ole_common.go:301/335/356`、`ole_com_windows.go:419`。OLE 的 `acceptWorking`、`commitSnapshot`、`writeBackSnapshot`、IPersistStorage vtable 及 `oleSyncRevision`/`oleUpdateRevision` 在 `ole_server_windows.go`。前端 Session/EditSeq 由 `main.js` 和 `backend.js` 发出。行号是文档撰写时定位；函数名和实际源码为准。

## 直接依据

2026-10-31 实读 Microsoft 原文：

- [IPersistStorage::IsDirty](https://learn.microsoft.com/en-us/windows/win32/api/objidl/nf-objidl-ipersiststorage-isdirty)：相对当前存储判断修改，影响宿主是否需要保存。
- [IPersistStorage::Save](https://learn.microsoft.com/en-us/windows/win32/api/objidl/nf-objidl-ipersiststorage-save)：保存后进入 NoScribble，后续存储写入须等完成通知。
- [IPersistStorage::SaveCompleted](https://learn.microsoft.com/en-us/windows/win32/api/objidl/nf-objidl-ipersiststorage-savecompleted)：恢复普通状态；HandsOff 恢复需要非空新存储。
- [IOleObject::Close](https://learn.microsoft.com/en-us/windows/win32/api/oleidl/nf-oleidl-ioleobject-close)：根据保存选项请求容器保存及通知关闭。

PubChem 附带加固仅拒绝已 URL 解码路径中的完整 `.`/`..` 段，包括尾段及 `%2e` 形式；正常点号词段仍允许。没有进行请求攻击实验，也不据此前缺口宣称任意主机访问或已经越界读取。
