# 测试

测试结果只覆盖对应输入，不代表全部化学命名正确或所有 Office 环境均兼容。以下命令在源码根目录执行，输出放在被 `.gitignore` 排除的 `.test-output` 下；重复运行需选择新的输出目录。

## Node 化学与排版

运行 `node tools/test-gallery.mjs` 核对[命名案例库](../examples/naming/README.md)的六组 24 例。每组四个结构，材料、同位素标记、试剂和配位化合物采用系统命名，核苷酸和短肽采用生化专用名。[首页三例](../examples/naming/showcase.chemdoc)均采用系统命名，单独核对。

`node tools/test-caption-layout.mjs` 核对同位素和离子排版、字符样式、旋转、箭头标注和模板的立体信息边界。`node tools/test_scientific_text_exports.mjs` 分别读取 SVG、EMF 与 CDXML 的文字属性。`node tools/test-caption-editor.cjs` 需要 Playwright 和 Chrome，用实际键盘检查选区、重复字符、撤销和重做。

规则 19 四个专项可分别运行 `node tools/test-covalent-reagents-r19.mjs`、`node tools/test-materials-r19.mjs`、`node tools/test-coordination-rule19.mjs`、`node tools/test-nucleosides-r19.mjs`。各专项同时覆盖正例和接近适用边界的结构。MCP 的双语结果用 `node tools/test-mcp-chemistry.mjs` 核对。[示例与适用边界](naming-142.md)

本地 MCP 的独立入口有两组回归，可分别执行 `node tools/test-mcp-chemistry.mjs` 和 `node tools/test-mcp-stdio.mjs`。后者启动真实子进程。发布时另用解压后的 `runtime/node.exe`、`mcp/server.mjs` 和实际 MCP 客户端，分别验证发现、调用和退出。测试数据使用合成结构。

[1.0.41 命名规则 17](naming-141-r17.md) 涵盖六个方向的 42 项提案。以下五个专项可从源码根目录运行。材料专项可另传一个本地 OPSIN 2.10 JAR 路径，检查适用英文名的结构反解析。[材料核对方法](materials-r17.md#核对方法)

```text
node tools/test-materials-r17.mjs
node tools/test-electron-coordination-17.mjs
node tools/test-biochemical-r17.mjs
node tools/test-solvent-electrolyte-revision17.mjs
node tools/test-record-declarations-revision17.mjs
```

Node.js 24；普通命名测试不需要安装额外 npm 包：

```text
node tools/test_naming.mjs
node tools/test_masses.mjs
node --test tools/test_export_integrity.mjs tools/test_relative_stereo_edits.mjs
node tools/test_molfile_v3000.mjs
node tools/test_template_atoms.mjs
node tools/test_aromatic_nh.mjs
node tools/test_naming_materials.mjs
node tools/test_naming_functional141.mjs
node tools/test-radicals-solvates-141.mjs
node tools/test_biochemical_names.mjs
node tools/test-coordination-141.mjs
node tools/test-naming-cumulenes.mjs
node tools/naming-major-acceptance/test-zh-compound-prefixes.mjs
node tools/naming-major-acceptance/test-halometalates.mjs
node tools/test_solvate_relative.mjs
node tools/repair129/test-reference-metadata.mjs
```

真实前端测试需要 Playwright 1.62.1 和 Windows 上已安装的 Edge。`npm install --ignore-scripts` 安装开发依赖；`package.json` 的 `private` 只用于避免误发到 npm，不限制 GitHub 上的 MIT 源码使用。

```text
node tools/test_startup_file.cjs
node tools/test_save_revision.cjs
node tools/repair139/test-layout.cjs . .test-output/layout-1
node tools/repair137/test-tabs.cjs . .test-output/tabs-1
node tools/test_naming_native_payload.cjs capture .test-output/payload-1
```

测试从普通 `playwright` 包解析依赖；已有的 `PLAYWRIGHT_MODULE` / `OPENDRAW_PLAYWRIGHT_PATH` 参数仍可使用。部分历史脚本需要额外指定参数，先读其开头或目录说明。所有后台浏览器测试须与原生 EXE、真实 Office 分开记结果。

## Windows Go 与合成预览

```powershell
go test -count=1 ./...
go test -count=1 -tags desktop,production ./...
go vet -tags desktop,production ./...
```

可选预览转换/缓存证明使用真正由代码生成的合成图，不使用研究PPT图：

```powershell
node tools/gen_preview_quality.mjs
$env:OPENDRAW_PREVIEW_SOURCE = (Resolve-Path 'testdata/ole/quality127.emf').Path
$env:OPENDRAW_PREVIEW_OUTPUT = Join-Path (Get-Location) '.test-output/preview-1'
go test -count=1 -run 'TestPreview(Conversion|Cache)Proof' .
```

Go内存对象载荷测试校验当前前端模块哈希。修改前端后，必须通过实际页面重新capture，不能只改旧JSON里的版本号/哈希来让测试通过。可用 `OPENDRAW_NAMING_PAYLOAD_INPUT` 指向capture结果，`OPENDRAW_NAMING_PAYLOAD_OUTPUT` 指向新的Go返回JSON；之后用载荷脚本的reload模式验证回读。

Go文件关联单元测试使用专用临时测试子键并清理，不应指向真实Classes键。真实Word/PPT诊断、系统关联切换和桌面操作不是以上后台测试的替代品；应使用独立测试文档，且不要把产生的用户路径、窗口信息或截图提交到公开仓库。

Windows 的 TestDocumentRevisionProcesses 使用两个测试进程打开同一份临时文档，检查第二次保存会报告版本冲突。前端文件保留仓库原始字节，可在开启 core.autocrlf 的新检出目录中重复运行 TestNamingFrontendPayloadInMemory，核对实际 JS 与捕获记录。

规则 18 的化学回归入口为 `node tools/test-chemistry-audit-r18.mjs`，缩写连接原子的同位素、电子态和文件回读用 `node tools/test-abbreviation-anchors.mjs` 核对。编辑器回归使用 `node tools/test-audit-editor.cjs`，需要 Playwright 和本机 Chrome，使用合成结构检查名称过期、缩写展开、多指编辑撤销及保存回执到达前的撤销与关闭。

## 桌面互操作回读

- 在真实 Word 或 PowerPoint 中粘贴一个合成可编辑对象，例如四个重原子的结构。另存文档，双击对象增添一个碳原子，点击“更新文档”并关闭嵌入编辑器。在宿主中保存并关闭文件，再重新打开。检查宿主显示的预览，然后再次双击，确认第五个原子和相连的化学键都在。用自动化验收时，分别覆盖编辑期间控制程序阻塞等待和持续读取 Word 状态的情形。编辑器退出后连续调用 Word 的 `Document.Save()` 与 `Document.Close(0)`，然后独立读取磁盘文件中的嵌入结构和 EMF 预览。
- 在 OpenDraw 中绘制无反应箭头、双电子弯箭和单电子鱼钩箭头，加入方向相反及向另一侧弯曲的样例。导出 CDXML，在目标化学绘图软件中重新打开。逐一核对交叉标记、曲线方向，以及双边和单边箭头头部。记录读取程序的名称和版本。
