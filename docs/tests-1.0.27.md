# 1.0.27 新增测试与源码包依赖

以下命令在解压后的 `OpenDraw` 源码根目录运行。测试用的模型文件、EMF、RDKit JS/WASM 和验收分类器都在源码包内；运行不需要原工作目录、原审计压缩包或完整研究 PPT。真实 Office 验收记录另行交付。

## 运行环境

- 离线命名测试需要 Node.js 18 或更新版本。本轮实际使用 Node.js 24.18.0。
- 页面集成测试还需要本机已有的 Playwright Node 包和可执行浏览器。本轮使用 Playwright 1.62.1 与 Windows Edge。这两项外部运行环境不随源码包复制。用 `PLAYWRIGHT_MODULE` 指定 Playwright 包目录，或让 Node 正常解析已安装的 `playwright`；用 `EDGE_EXE` 指定浏览器完整路径。不需要调用外部名称数据库。
- Go 测试需要 Windows、Go 1.22 或更新版本以及系统 GDI+/OLE。本轮实际使用 go1.24.7 windows/amd64。`go.mod`、`go.sum` 和本地修改的 Wails 在源码内，其他 Go 模块需已有模块缓存，或事先按 `go.sum` 下载；模块缓存不随源码交付。测试时可以设置 `GOPROXY=off` 与 `GOSUMDB=off` 确认使用本机缓存。
- EXE 构建与 Wails 应用运行的环境要求见 `README.md`。Go 工具链、Playwright、浏览器、Office 均是外部环境依赖。页面测试不调用真实 Office、系统剪贴板或注册表，也不代表真实 Windows 显示缩放实测。

## 离线盐结构与计数

```powershell
New-Item -ItemType Directory -Force .\test-output | Out-Null
node tools/test_ion_identity.mjs test-output/ion-identity.json
node tools/test_salt_multipliers.mjs test-output/salt-multipliers.json
node tools/naming-acceptance/classifier-test.mjs
```

本轮已记录结果分别为 2816 检查、351 检查、47 检查，失败均为 0。盐倍率脚本自身包含审计 15 样本、相邻正确/拒绝及顺序重排、旧错名识别与分类器控制。分类器的三个英文坏答案解析只使用脚本内存档的结构字符串；没有在线 OPSIN 请求。磷酸盐旧答案的解析失败只计为未确认，未当成已证实的错结构。

`test_salt_multipliers.mjs` 可用 `OPENDRAW_NAMING_JS` 指向外部旧引擎作诊断对照。默认使用包内当前引擎；源码包不包括各历史引擎的副本。对照模式的预期失败不能计为本版回归失败，也不能当成本版通过。

## 旧自动名称迁移与嵌入写回守卫

以下示例要求已能在本机解析 `playwright`。如需指定其他安装位置，先设置 `$env:PLAYWRIGHT_MODULE='实际的 Playwright 包目录'`。非默认 Edge 安装位置使用 `$env:EDGE_EXE='实际浏览器完整路径'`。

```powershell
node tools/test_name_rule_migration.cjs --out test-output/legacy-grouping
node tools/test_salt_name_migration.cjs --out test-output/legacy-salts
$env:EMBED_TEST_OUTPUT=(Join-Path (Get-Location) 'test-output/embedded')
node tools/test_embedded_write_guards.cjs
```

本轮已记录结果分别为 37/37、31/31、26/26，页面错误均为 0。测试在隐藏浏览器中读取当前前端，后端保存、剪贴板与 Office 调用均被拦截。

包内必需 fixture：

- `tools/fixtures/actual124-trialkyl.chemdoc` 及来源说明：真实旧 1.0.24 自动名称文件，用于数字分组迁移与嵌入守卫。
- `tools/fixtures/actual125-native-salt-names.chemdoc` 及来源说明：原审计中的真实 Windows 1.0.25 保存文件，4 个已知坏盐名及 28 个相邻旧正确名。
- `tools/fixtures/actual126-calcium-hydrogen-carbonate.chemdoc`、`actual126-calcium-hydrogen-sulfate.chemdoc`、`actual126-calcium-dihydrogen-phosphate.chemdoc`、`actual126-sodium-hydrogen-carbonate.chemdoc`，来源及哈希见 `actual126-acid-salt-provenance.json`：由未修改的 1.0.26 前端实际生成，不能称为原生 EXE 文件。

来源文件里记录的旧交付路径仅用于追溯，测试不会访问该路径。`OPENDRAW_TEST_ROOT` 是嵌入守卫脚本可选的前端路径覆盖；默认使用包内 `frontend/dist`。`--baseline` 模式仅供对照适当旧前端，不是当前源码的通过模式。

## Windows 预览测试：默认与可选证据项

```powershell
$env:CGO_ENABLED='0'
go test -count=1 -json . ./internal/clip > test-output/go-default.jsonl
```

默认运行包括矢量/物理框/GDI 回退不变、幂等、工作副本，以及不支持输入完整回退等检查。两个证明项 `TestPreviewConversionProof`、`TestPreviewCacheProof` **默认跳过**；缺少可选配置不能写成这两项通过。本轮全配置日志有 53 个测试终态（44 顶层、9 子测试），它不是默认命令自动得到的“53 项全部通过”承诺。

包内普通预览样本为 `testdata/ole/real.emf`、`blank.emf`、`quality127.emf` 和 `ole_samples/sample-pyridine.emf`。`quality127.emf` 可由 `node tools/gen_preview_quality.mjs` 重新生成。公开包不含私人研究样本。可选预览转换/缓存测试使用 `quality127.emf` 合成图，其来源见 `tools/gen_preview_quality.mjs`。

需要复验两个可选项时，先设置包内输入及新的输出目录，再按顺序运行同一测试进程：

```powershell
$env:OPENDRAW_PREVIEW_SOURCE=(Resolve-Path 'testdata/ole/quality127.emf').Path
$env:OPENDRAW_PREVIEW_OUTPUT=(Join-Path (Get-Location) 'test-output/preview')
go test -count=1 -json -run '^TestPreview(Conversion|Cache)Proof$' . > test-output/go-preview-proof.jsonl
```

`ConversionProof` 先生成 `emfplus-dual.emf`，随后 `CacheProof` 从该输出读取，执行内存中的 Windows OLE 缓存保存/加载。不要只运行 CacheProof 而缺少前一步输出。若要复验本轮 53 条测试终态，在以上两个变量保留时运行 `go test -count=1 -json . ./internal/clip`。每次结果应按 JSON 的 `Action` 与 `Test` 统计，包级 pass 不再累加成测试数。

这些 Go 项不打开真实 Office、不注册程序、不操作系统剪贴板。不要把 `OpenDraw.exe --ole-selftest` 或 `--office-diag` 并入后台测试命令；这类 EXE/Office 操作应另按用户授权执行。

## 源码打包

完整源码应保留前端 `dist` 的所有资源、Go 源码与模块锁定、`rsrc_windows_amd64.syso`、构建资源、`third_party`、`ole_samples`、`testdata`、`tools` 和 `docs`。不要只打包本轮改动文件。源码包可以排除生成的 `build/bin/`；正式 EXE 作为独立交付物。

本次自包含核对的完整逐文件列表和 SHA-256 随交付证据保存；打包后仍需核对 ZIP 条目与该列表，再从交付源码重编。此说明不声称未实际执行的重编已通过。
