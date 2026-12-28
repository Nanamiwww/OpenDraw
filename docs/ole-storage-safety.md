# Windows OLE 嵌入对象的保存与关闭

本文适用于 OpenDraw 2.0.0 的 Windows OLE 服务端。浏览器确认的绘图快照、写入复合文档的内容和宿主最后接受的版本是三个独立的检查点。

## 宿主存储

OpenDraw 在 `IPersistStorage::Save` 内只更新以下三个流。

| 流 | 限制 | 作用 |
| --- | ---: | --- |
| `\x01CompObj` | 1 MiB | 首字符是代码点 1。格式与用户类型在私有内存存储中生成 |
| `OpenDraw` | 32 MiB | 包含完整 JSON 信封的绘图 |
| `OpenDraw.emf` | 32 MiB | 与绘图配对的可选预览。空绘图不持久化界面占位图 |

[Microsoft 的 Save 契约](https://learn.microsoft.com/en-us/windows/win32/api/objidl/nf-objidl-ipersiststorage-save)将写 CLSID 和提交事务交给调用方。宿主可以使用 `OleSave`。若直接调用 `Save` 写一个新存储，由调用方初始化类。OpenDraw 不对宿主调用全局 `Commit`、`Revert` 或 `SetClass`，也不替换其他应用的流和宿主展示缓存。剪贴板创建的是可整体丢弃的新私有存储，有独立的初始化路径。

1. 固定本次批准的快照。预读原来三个流的完整字节，区分不存在、零长度和读取错误。超限、无读取权限或无法确认原值时，停止替换。
2. 关闭流句柄后，使用 [RenameElement](https://learn.microsoft.com/en-us/windows/win32/api/objidl/nf-objidl-istorage-renameelement) 把存在的原流移到同一存储内的随机名称。新流以禁止覆盖同名项的方式创建。正常回滚通过改名还原旧数据。
3. 逐块回读新流，比较每个字节和长度，并检查应当不存在的预览确实不存在。只有通过验证，才依次删除备份并确认原暂存名已不可打开。清理错误会记录在 OLE 日志中，日志不写入绘图内容。
4. 任一步失败时，逆序恢复三个流。已删掉的早期备份可由事先保留的原始字节恢复。每个流还原后都要验证，单项失败不会阻止其他项恢复。若存储持续拒绝访问，保留工作快照，标记恢复状态未确认，拒绝把本次写入当作成功。恢复失败后，进程内至多保留 24 条随机名称、长度和摘要记录。不会按前缀扫描或批量删除。只在内容仍匹配时清理，含数据的旧恢复流要等新版本通过验证后才可移除。
5. 一次有效 `Save` 后进入 NoScribble。只有收到合适的 [SaveCompleted](https://learn.microsoft.com/en-us/windows/win32/api/objidl/nf-objidl-ipersiststorage-savecompleted) 才能结束该状态。另存后交回的存储、不同接口所代表的当前存储和事务式存储，要再核对目标正文与预览。保存副本后传入空指针不会让原存储变为已保存。HandsOff 后必须交回非空存储。较晚到达的编辑仍是待保存状态。

## 写回和关闭

通过 [IOleClientSite::SaveObject](https://learn.microsoft.com/en-us/windows/win32/api/oleidl/nf-oleidl-ioleclientsite-saveobject) 请求宿主接收修改。手动更新、窗口保存关闭和宿主要求保存关闭，均要求站点仍连接、结果为 `S_OK`，且当前快照已由活动存储确认。新的修改不能仅凭 `S_OK` 或 `S_FALSE` 关闭。已确认的同一快照再次得到 `S_OK` 时可以不重复写盘。

- 若宿主未写入，恢复先前的已提交快照，把未写入的编辑留在窗口。写回期间收到的更新版本继续保留。
- 若宿主已完成持久化、随后拒绝最终交接，保留实际写入的版本，继续要求最终确认。
- 若宿主只调用了 `Save`，保留等待中的回执，直到宿主正确完成 `SaveCompleted`。重入的保存、切换存储和关闭不得跳过这一限制。取消保存不等同于用户明确选择放弃修改。

### 只保存副本后的预览

第一次把新绘图交给宿主前，保留活动版本的正文、预览和物理尺寸。写副本 B 后收到 `SaveCompleted(NULL)` 时，副本保留新绘图，活动版本 A 的确认状态保持不变。若此后放弃修改，先恢复 A，再发出普通数据通知和 `ADVF_DATAONSTOP` 通知。通知中重入读取图像和尺寸时，两者应来自同一版本。多次写副本不会推进活动版本。宿主完成原位保存或明确切换到另存目标后，以新确认的版本为准。

直接模式下，如果写回原存储后尚未收到回执就关闭，原存储可能已包含新版本。只有只读回查正文和预览均匹配时，关闭通知才采用这个版本。此处不补发保存回执，也不清除待保存标记。事务模式、已交出存储或只写入副本时，不从待确认内容推断活动版本。

## 适用边界

直接模式的多流替换无法提供断电、进程被终止、宿主并发改写或存储持续失效时的跨流原子性。宿主应处理失败返回，保留用户恢复数据，必要时改用其他可写目标。自定义存储必须支持读取、创建和删除所需流，替换已有流还需支持改名。事务式宿主自行决定最终提交或撤销。服务端不能证明宿主文件已经落盘。

在 Windows 直接模式的内存复合文档中，[删除流](https://learn.microsoft.com/en-us/windows/win32/api/objidl/nf-objidl-istorage-destroyelement)后，测试标记可能仍在空闲区。通过 [IStorage::Stat](https://learn.microsoft.com/en-us/windows/win32/api/objidl/nf-objidl-istorage-stat) 识别为直接模式时，对本次替换产生、单流不超过 1 MiB 的旧备份尝试原位写零并回读。若提供方不支持，记录原因并继续验证逻辑删除。事务模式、模式未知、大流和既有的故障恢复副本不执行该额外覆盖。此措施不能保证物理介质、历史版本、宿主缓存或其他副本中的数据被安全擦除。

## 开发回归

在 Windows 源码根目录、已核验的 Go 工具链和本地依赖缓存下运行。下例把日志和临时数据放到新的隔离目录，只对当前 PowerShell 进程及其子进程设置环境变量。

```powershell
$out = Join-Path ([System.IO.Path]::GetTempPath()) ("od-ole-" + [guid]::NewGuid())
New-Item -ItemType Directory -Path $out | Out-Null
$env:TEMP = $env:TMP = $out
$env:APPDATA = Join-Path $out 'roaming'
$env:LOCALAPPDATA = Join-Path $out 'local'
$env:GOOS = 'windows'
$env:CGO_ENABLED = '0'
$env:GOPROXY = 'off'
$env:GOTOOLCHAIN = 'local'
$tests = '^TestOLE(Storage(Transaction|Recovery|Reentry|Preview|Receipt|Privacy|Transacted|CleanupPolicy)|HandoffReceipt|CopyPresentation)$'
foreach ($arch in @('amd64', '386')) {
    $env:GOARCH = $arch
    go test -mod=readonly -buildvcs=false -count=1 -run $tests -v .
    if ($LASTEXITCODE) { throw "OLE test failed on $arch" }
    go test -mod=readonly -buildvcs=false -count=1 -tags desktop,production -run $tests -v .
    if ($LASTEXITCODE) { throw "Production-tag OLE test failed on $arch" }
}
```

`ole_storage_transaction_windows_test.go` 使用 Windows 实际 HGLOBAL 和 IStorage，故障由测试专用的 COM 包装层注入。覆盖同存储、空目标、已有内容的另存目标、空流与缺失预览、短写、返回字节数虚报、延迟报错、清理与回滚失败、重入、回执错配、事务提交与撤销。另有小型流和普通扇区的合成标记对照。

`ole_copy_windows_test.go` 使用内存存储和 Windows 数据通知接口。25 组情形核对活动存储、副本、两类通知中的图像和尺寸，覆盖连续保存、保存失败、缺少回执、放弃、交接、空图和关闭时重入读取。

仍需在授权的独立环境中验证 32 位和 64 位 Word、PowerPoint 的插入、编辑、保存、另存、仅保存副本后放弃、取消、反复开关、原生内容和预览缓存的一致性，以及文档只读、容量不足和断开连接后的恢复。内存用例没有启动真实 Office，没有变更注册表或操作系统剪贴板。
