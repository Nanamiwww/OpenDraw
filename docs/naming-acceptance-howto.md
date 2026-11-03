# 命名验收复现入口（1.0.28；下文保留1.0.27历史步骤）

1.0.28使用规则7与tools/naming-major-acceptance的逐语言独立预期、角色、错误答案和分母合同，后台/保留集结果以本版最终交付证据为准。本页后续命令、通过数和环境归属1.0.27或其明标旧版，不能当成本轮大扩展统计。新中文预览见`中文名称预览实现与验证.md`，真实集中操作见[1.0.28-原生Windows与Office集中验收.md](https://github.com/Nanamiwww/OpenDraw/blob/237f06768d78450559a8586b26a71f7659c1e52f/docs/1.0.28-%E5%8E%9F%E7%94%9FWindows%E4%B8%8EOffice%E9%9B%86%E4%B8%AD%E9%AA%8C%E6%94%B6.md)；未实际运行的Office/缩放项不标通过。

以下保留1.0.27当时的冻结集合与专项离线复现步骤。[docs/naming-acceptance-report.md](https://github.com/Nanamiwww/OpenDraw/blob/237f06768d78450559a8586b26a71f7659c1e52f/docs/naming-acceptance-report.md)、范围文档第0节的1.0.25统计，以及下文明确标出的1.0.26统计也均为历史记录；1.0.27当时的实际结果、构建与未执行项以该版交付报告和证据为准。1.0.27的名称规则修订为6，不能读作当前1.0.28规则号。

所有命令都在源码根目录（解压后的 OpenDraw 文件夹）中运行。引擎与冻结集可离线跨平台运行；页面脚本需本机可用的 Playwright/浏览器，Windows 构建和 OLE/Office 检查另有平台要求。英文名的 OPSIN 解析结果已经存档在 tools/naming-acceptance/opsin-*.json，复现时不再调用 OPSIN，不上传结构。

## 0. 环境

1.0.26 交付曾实际使用以下环境；1.0.27 的实际工具版本与重编哈希以本轮交付记录为准：

- Node.js v24.18.0：命名引擎、验收集、单元测试。
- Playwright 1.62.1 与本机 Edge：本轮隔离页面测试。Python 旧页面脚本不是本轮逐个原样执行的依据。
- go1.24.7 windows/amd64：本轮实际构建 Windows EXE。

离线引擎与冻结集可在 Windows、macOS、Linux 运行；真实 Office 检查需要 Windows 和相应 Office 环境，不能据此跨平台声明通过。

## 1. 单元测试（约 1 分钟）

```
node tools/test_naming.mjs                         # 期望名称：1625 项全部通过
node tools/test_vb.mjs                             # 桥环、螺环：574 项全部通过
node tools/test_masses.mjs                         # 35 项全部通过
node tools/test_molfile_v3000.mjs                  # 132 项全部通过
node tools/test_template_atoms.mjs
node tools/test_aromatic_nh.mjs
node tools/naming-acceptance/classifier-test.mjs   # 验收器的错误答案测试：47 项
```

classifier-test 用故意写错的答案检查验收器本身。错误类型包括：

- 必要位次丢失；
- 位置异构体；
- 立体翻转；
- 同位素丢失或错位；
- 互变异构与 N–H 位置；
- 盐的比例；
- 电荷移位；
- “允许变体”掩盖结构冲突。

这些错误答案都不能被判为成功。

## 2. 验收运行（每个几秒）

```
node tools/naming-acceptance/run.mjs all     fixed.json                          # 固定集 1210
node tools/naming-acceptance/run.mjs dev     dev.json   --set=set-ext-v1.json    # 扩展集开发 980
node tools/naming-acceptance/run.mjs holdout hold.json  --set=set-ext-v1.json    # 扩展集保留 299
```

每次运行打印按语言的计数和按层的计数，并写出逐条结果（JSON）。以下是 1.0.26 历史结果，不冒充本轮重验：

| 验收集 | 英文 成功 / 拒绝（含应拒绝）/ 未确认 / 错名 | 中文 成功 / 拒绝（含应拒绝）/ 未确认 / 错名 |
|---|---|---|
| 固定集（另有不适用 5） | 1148 / 43 / 14 / 0 | 1138 / 54 / 13 / 0 |
| 扩展集开发 | 765 / 158 / 57 / 0 | 648 / 178 / 154 / 0 |
| 扩展集保留 | 238 / 37 / 24 / 0 | 197 / 43 / 59 / 0 |

1.0.26 分类器收紧后，PB0156 的中文“氯(二环己基)硼烷”与期望“氯二环己基硼烷”由 variant 改为 unconfirmed。名称未变，不因此算产品错名，也不为维持统计而放宽变体规则。固定集数字不变，扩展集合计中文成功 845、拒绝 221、未确认 213。上述错名 0 是此集合在当前验收规则下的计数，不是全部命名正确的证明。

保留集说明：

- 保留集的逐条结果已写在 docs/naming-acceptance-holdout.md。
- 读过这些条目之后，它们就不能再作为后续版本的盲测；后续版本应另建保留集。

## 3. 与 1.0.24 逐条对照

1. 把 1.0.24 的源码（OpenDraw-1.0.24-src.zip）解压到另一个文件夹，例如 ../base124。
2. 把本版验收工具与数据复制过去。这样两版只有引擎不同，验收集、判定、OPSIN 存档和分类器都相同：

   ```
   cp tools/naming-acceptance/{classify.mjs,run.mjs,order.mjs,judgements.json,opsin-expected.json,opsin-engine.json,set-v1.json,set-ext-v1.json} ../base124/OpenDraw/tools/naming-acceptance/
   ```

3. 在 1.0.24 的文件夹里做同样的三次运行：

   ```
   cd ../base124/OpenDraw
   node tools/naming-acceptance/run.mjs all     ../../fixed-124.json
   node tools/naming-acceptance/run.mjs dev     ../../dev-124.json  --set=set-ext-v1.json
   node tools/naming-acceptance/run.mjs holdout ../../hold-124.json --set=set-ext-v1.json
   ```

   1.0.24 应得到：
   - 固定集：英文成功 1031，中文成功 1017；
   - 扩展集开发：英文 156，中文 133；
   - 扩展集保留：英文 42，中文 36；
   - 错名都是 0。

## 4. 生成报告

```
node tools/naming-acceptance/report.mjs \
  --fixed=fixed.json --fixed-base=fixed-124.json \
  --dev=dev.json --dev-base=dev-124.json \
  --hold=hold.json --hold-base=hold-124.json \
  --mixed=phosphoramidate,refuse-coordination,refuse-polymer,phenalene,naphthalimide,steroid-estrane,amine-oxide,nitrone \
  --hold-detail=holdout-details.md > report.md
```

报告的内容：

- 逐条变化（例如“拒绝→成功”）、退步数、名称写法的改变；
- 按层的表、新增类别覆盖率、按原因的拒绝计数；
- 耗时；
- 固定集与开发集的逐条清单：拒绝、未确认、变体及其依据。

`--mixed` 列出同时出现在开发集和保留集的 8 个家族标签，用来算“严格保留集”。`--post-freeze=…` 可以写上保留集运行之后的改动说明，本版用了这个选项，内容见报告。

## 5. 其他检查

```
node tools/naming-acceptance/order.mjs                         # 固定集每个结构打乱原子顺序 8 次：0 个不同
node tools/naming-acceptance/order.mjs --set=set-ext-v1.json   # 扩展集：0 个不同
node tools/naming-acceptance/opsin-check.mjs --counts          # 期望名与 OPSIN 存档：1218 / 1 / 13 / 9（同一结构 / 另一结构 / 不能解析 / 未查）
node tools/naming-acceptance/opsin-check.mjs --set=set-ext-v1.json --split=dev --counts       # 1501 / 39 / 135 / 2
node tools/naming-acceptance/opsin-check.mjs --set=set-ext-v1.json --split=holdout --counts   # 473 / 15 / 22 / 1
node tools/naming-acceptance/bench.mjs                         # 大结构的命名耗时
```

不加 `--counts` 时，opsin-check 逐条列出期望名与 OPSIN 结果不一致的条目。

## 6. 浏览器页面测试（可选）

见 tools/page-tests/README.txt：

1. 在 frontend/dist 下运行 `python -m http.server 8765 --bind 127.0.0.1`。
2. 运行 `python tools/page-tests/t_ui125.py`，应为 19 / 19 通过。
3. 运行 `python tools/page-tests/t_time125.py`，输出整个界面操作的耗时。

## 7. 编译与可重复构建（可选）

```
cd tools/mkres && go run . -root ../.. && cd ../..
GOFLAGS=-mod=readonly CGO_ENABLED=0 GOOS=windows GOARCH=amd64 \
  go build -buildvcs=false -tags desktop,production -trimpath -ldflags "-H windowsgui -s -w" -o build/bin/OpenDraw.exe .
```

依赖与构建结果：

- 第一次编译时，Go 会按 go.mod / go.sum 下载列出的依赖，并逐一校验。
- Wails 用的是源码包内 third_party/wails/v2 的修改版。
- 本轮使用 go1.24.7 windows/amd64、CGO_ENABLED=0、-buildvcs=false、-trimpath 和上述链接参数；实际解压交付源码重编后的哈希比较见本轮构建复核记录。其他工具链或参数的结果未经验证。


## 8. 1.0.26 修复的持续回归

```
node tools/test_ion_identity.mjs
node tools/test_name_rule_migration.cjs --out <迁移证据目录>
node tools/test_modal_toasts.cjs
```

浏览器专项需要 Playwright 与 Edge；可用 PLAYWRIGHT_MODULE 指向本机 Playwright 模块目录，EDGE_EXE 指向 Edge。模态专项用 MODAL_TEST_OUTPUT 指定证据目录。迁移专项包含审计真实旧夹具、冷启动和 Ready 前输出、字段清空与焦点控制。所有页面专项均为隔离测试，不代替 Windows EXE、Office 或系统缩放实测。

## 9. 1.0.27 专项复现

先为本次运行选择一个新的证据目录，避免覆盖旧结果。在 PowerShell 中可先设置 `PLAYWRIGHT_MODULE` / `EDGE_EXE`，再运行：

```
node tools/test_salt_multipliers.mjs <新的倍率证据.json>
node tools/test_salt_name_migration.cjs --out <新的盐迁移证据目录>
node tools/test_name_rule_migration.cjs --out <新的旧中文名回归目录>
# 用 EMBED_TEST_OUTPUT 指定新目录后运行：
node tools/test_embedded_write_guards.cjs
# 用 MODAL_TEST_OUTPUT 指定新目录后运行：
node tools/test_modal_toasts.cjs
```

酸式倍率专项从真实应用分组输入命名，包含审计 15 个样本、邻近正确/拒绝控制、8 次原子/键顺序变换，以及独立于引擎的错答案分类控制。旧 `calcium dihydrogen carbonate` 与 `calcium dihydrogen sulfate` 在已归档解析结果支持结构冲突时应判错；不能解析的旧磷酸盐答案保留未确认，不能据此计成功。正确 `bis(...)` 名为正控，不能放宽分类器来提高通过率。

盐迁移专项在本轮隔离前端实跑 31/31：审计真实 1.0.25 文件的 32 个旧自动名只失效 4 个，失败重生后持续过期；输出询问/取消/省略/明确包含、撤销重做、保存重开、手工文字、结构与原子顺序、冷启动及加载失败均有控制。原有中文分组迁移专项本轮另跑 37/37。真实旧盐夹具来源及 SHA-256 在 `tools/fixtures/actual125-native-salt-provenance.txt`；1.0.26 酸式盐夹具是未修改的旧前端生成，来源与哈希见 `actual126-acid-salt-provenance.json`，不能称为 EXE 生成证据。

嵌入专项拦截后台写回，并对启用/停用/诊断/一般对话框注入受控失败；检查等待化学引擎、加载失败、手动更新/关闭/自动同步、取消与重新生成、异步文档/选区/模态守卫、标题/详情/按钮颜色对比。它没有调用真实 Office、系统剪贴板或控制真实桌面。普通提示、字段清空、拖动、命名停止、撤销、换文档和异步剪切继续按原有回归检查。

真实 EXE / Office 的操作按 `tools/office-check/手动检查.txt` 第 98–106 条单独记录，以交付的最终实测报告区分已运行与未运行项。EMF/EMF+ 后台矢量记录与渲染检查只能证明该路径，不自动证明 PowerPoint 实际屏显、PDF/打印、125% / 150% 系统缩放或保存重开的结果。质量回归 `test_masses.mjs` 是 **35 项**，不能沿用旧报告误写的 37。

1.0.27历史冻结结果：命名 1625/1625、桥/螺环 574/574、质量 35/35、MOL/V3000 132/132、分类器 47/47；离子身份 2816 检查和倍率 351 检查均无失败。该版最终嵌入守卫 26/26、模态/提示 17/17、异步剪切/粘贴 15/15，均为隔离前端。固定集 1210 与扩展集 1279 的该版名称输出相对记录的 1.0.26 无变化；汇总分类分别见 [release-1.0.27.txt](https://github.com/Nanamiwww/OpenDraw/blob/237f06768d78450559a8586b26a71f7659c1e52f/docs/release-1.0.27.txt)。这些冻结集合没有覆盖当时酸式倍率错误，不能据此证明没有其他命名问题，更不能作为1.0.28新增规则的通过数。
