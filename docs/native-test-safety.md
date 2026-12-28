# Windows 原生测试的隔离范围

这些用例用于开发和冻结前验证。请在已确认来源的源码、工具链和本地依赖上运行。按名字筛选不能隔离不可信的 Go 包，包初始化代码在测试开始前就会执行。

## 常规验证

在源码根目录准备 Windows 版 Go 1.27.3、本地依赖缓存和隔离目录。将进程的 `TEMP`、`TMP`、`APPDATA` 和 `LOCALAPPDATA` 指向本次临时工作区。不要从以前的环境继承指向实际用户文档、旧版发行包或诊断报告的测试变量。在普通终端内可以只跑以下精选用例。

```powershell
$env:GOENV = 'off'
$env:GOTOOLCHAIN = 'local'
$env:GOWORK = 'off'
$env:GOPROXY = 'off'
$env:GOOS = 'windows'
$env:GOARCH = 'amd64'
$env:CGO_ENABLED = '0'
go test -buildvcs=false -mod=readonly -count=1 -tags desktop,production -run '^Test(FileAssociationTransactionMemory|FileAssociationTransactionFailureModes|FileAssociationPlan135|ConfirmedFileDefault135)$' .
go test -buildvcs=false -mod=readonly -count=1 -tags desktop,production -run '^Test(FetchRedirectRefused|Audit131UnclaimedShutdownPreservesOtherRunMode|Diag131StartReturnsBeforeCleanupLockAndRunScopedStop)$' .
go test -buildvcs=false -mod=readonly -count=1 -tags desktop,production -run '^Test(ImportConfirmation(PeerSave|Scope|Existing|Concurrency)|OLECopyPresentation)$' .
```

导入确认用例使用临时绘图，分别检验选择、插入、放弃、确认打开、激活已有标签和同路径文件替换。另在支持临时硬链接的 NTFS 环境运行 `TestImportConfirmationLinks`。配有本地 Playwright 和浏览器时，可用 `node .\tools\test-file-scope-ui.cjs` 检验实际页面的确认框、标签切换、保存排队和历史记录。页面测试使用模拟宿主接口，文件授权与写入由 Go 用例另验。OLE 关闭与保存副本的独立检查见[存储安全说明](ole-storage-safety.md)。

使用随开发验证记录提供的 `safe-native-tests.py` 可列出逐项适用范围。工具与源码目录分开保存。下例中的 `$runner` 指向该脚本，`$source` 为独立解压的源码，`$work` 是源码和实验包外的新目录，父目录应存在。使用 64 位 Windows 上的 Python 3.11 或更高版本，设置单个本地 `GOROOT` 和 `GOPATH`，准备好经过核对的离线 Go 模块。脚本默认在本次工作区建立新的编译缓存，也可用 `--cache` 指定另一个受控的现有 Go 缓存目录。

```powershell
python -I -B $runner --root $source --list
if ($LASTEXITCODE -ne 0) { throw '请先复核测试清单的变化' }
python -I -B $runner --root $source --run --work $work --arch both --tags both --lab $lab
if ($LASTEXITCODE -ne 0) { throw '请检查工作目录中的测试日志和未覆盖项' }
Get-Content -LiteralPath (Join-Path $work 'summary.json')
```

- `--list` 静态列举主模块和本地 Wails 的测试文件、行号、用例和分类，不执行 Go。变更、新增或缺少已登记测试文件时停止自动执行，须先复核差异和初始化逻辑。
- `--run` 只给 Go 传入逐包、整名匹配的测试表达式，清除继承的测试开关并独立建立目录。任何运行结果中，`omitted` 是未执行项，`observedSkips` 是 Go 报告的跳过项。单项失败、缺少预期结果、未预料的跳过或执行中 Go 输入变化均不应签收。测试程序可能读取系统字体、文件权限或进程元数据，只关闭自己创建的合成进程。
- 未指定 `--lab` 时省略计算与签名实物检查。指定后对 `$lab` 内程序只读核对签名，运行计算前复制并核对固定版本的 xTB 和整个三维组件。每个组合使用新的轨道输出目录。386 用于检查架构兼容性，主程序版本资源、64 位结构布局、命名实物和本地计算的验收以 amd64 为准。
- 默认运行 `TestInstallAndBackup/desktop` 和 `TestInstallAndBackup/mcp-isolated`。二者都检查升级、用户文件保留、旧版备份、清理和重放拒绝。后者仅替换临时运行时的占用查询，并校验所查路径和调用次数。`TestTransactionRuntimeOccupancy` 另验占用和释放。替身不能证明系统会识别真实占用。
- 需要核实 Windows Restart Manager 时，另用新目录运行 `--only manager --restart-manager`。此选项仅对该组进程设置 `OPENDRAW_TEST_RESTART_MANAGER=CHECK_TEMPORARY_RUNTIME_ONLY`，增加原有 `TestInstallAndBackup/mcp` 分支。手工运行历史 `TestPackageTransaction/mcp` 除原始包参数外也需要这一设置。查询针对临时安装目录的运行时，不请求停止或重启进程。在受限环境中可能无法启动查询。
- 有些沙箱拒绝在测试临时目录创建硬链接。若已确认这一限制，可用 `--separate-ntfs` 将五项单列，随后在获准的测试环境用相同源码和标签在新目录运行 `--only ntfs`。检查逐项结果和文件系统支持情况。分开列出不代表这些用例已通过。
- 旧版程序与实际签名归档属于单独的历史兼容性验证。没有指定材料时，不能把这两类用例或仅供子进程调用的函数计入独立通过数。`--defer-naming` 只供前端开发时暂缓当前采集，最终复验应使用已更新的默认样本，详见[测试说明](TESTING.md)。

独立记录中的 `check-native-logs.py` 只读取现有结果。将它和 `safe-native-tests.py` 放在同一目录，使用下面的命令复核原始 Go 事件、未执行项和产物摘要。下例要求普通和生产标签、两种架构、实验包、当前命名样本及默认不调用 Restart Manager。若把 NTFS 或命名用例拆出运行，在 `$work` 后依次追加这些工作目录。每个目录必须使用同一版运行器和 Go 输入。重复执行的同一组不要合并计数。

```powershell
python -I -B (Join-Path (Split-Path $runner) 'check-native-logs.py') --root $source $work
if ($LASTEXITCODE -ne 0) { throw '测试清单、原始执行记录或输出未通过核对' }
```

## 原有实机用例和默认替代检查

历史上，全包 `go test ./...` 会在 HKCU 建立临时测试子键。以下两个入口现在分别需要专有环境变量等于字面量 `I_ACCEPT_ISOLATED_VM_ONLY`。仅可在另获授权、可还原、没有用户资料的 Windows 测试环境单项运行。安全清单不会设置或继承这两个开关，也不会通过表达式选择它们。

| 入口 | 专用变量 | 原操作范围 |
| --- | --- | --- |
| `TestFileAssociationRegistration135` | `OPENDRAW_SYSTEM_REGISTRY_TEST` | 在 HKCU 下建立测试根，执行真实键值读写和清理。测试根与真实 Classes 树分开，仍会更改注册表。 |
| `TestFileAssociationsEmbeddedGuard135` | `OPENDRAW_SYSTEM_ASSOCIATION_GUARD_TEST` | 调用应用的关联与系统设置入口，预期被嵌入模式拦截。若守卫失效，可能写入真实关联或打开系统设置。 |

默认内存用例复用产品的逐值快照和跨范围事务，检查原有默认项、带空格路径、同名旧命令、二进制旧值、含 NUL 的新值、跨范围回滚和新增值移除。另注入读取失败、创建失败、写后报错、恢复失败及恢复读回不一致。替身不会核实 Windows 的访问控制、注册表视图、真实 COM 激活、系统设置页面或 Shell 通知。模拟剪贴板用例只把格式标识与进程内存句柄交给测试驱动。诊断准备测试在实际执行边界注入失败回调，子进程用例使用测试程序自身。跳转测试只允许本机 TLS 服务地址。

另可在源码根目录用同目录的 `prepare-guard-overlay.py` 生成一次性 Go 测试替身，`$guard` 必须是源码外的新目录。测试编译时把注册、状态查询和打开系统设置的四个底层函数替换为触达即失败的函数。原来的 `App` 入口和嵌入模式检查保持不变。核对两种架构的输出均有 `--- PASS: TestReadonlyAssociationGuards`，不要将这项额外测试计入原始测试函数总数。此替身仅供所列测试命令使用。

```powershell
python -I -B (Join-Path (Split-Path $runner) 'prepare-guard-overlay.py') --work $guard
if ($LASTEXITCODE -ne 0) { throw '无法准备关联测试替身' }
go test -buildvcs=false -mod=readonly "-overlay=$guard\overlay.json" -count=1 -tags desktop,production -run '^TestReadonlyAssociationGuards$' -v .
```

涉及真实 Office、系统关联、系统剪贴板与公开更新渠道的结果应与上述开发检查分开记录。
