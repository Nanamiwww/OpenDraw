# OLE-27-01：最终写回的同步确认凭据

这是集中大版本工作副本中的局部修复记录，不是整个版本的交付完成声明。

## 根因与修复

审计的真实 `App.paste()` 先等待被拦截的 `backend.paste`。旧版在 `await confirmEmbeddedNames()` 返回后直接取当前绘图生成 JSON/EMF；粘贴可以在这个续接间隙插入已知旧错名，绕过先前的空集合检查。关闭队列还会重新取“最新绘图”，把后来内容当成已经批准。

`confirmEmbeddedNames` 现在返回只读的内存凭据，绑定文档对象、内容版本、编辑序号、选区、嵌入会话对象及宿主标识、模态对象，以及已明确获准的过期名称集合。集合逐项记录文字 id、过期原因、完整文字和生成来源；不是只记数量或 id。普通手写文字不进入过期集合，手动编辑后的普通文字沿用现有行为；文件模型/持久化字段没有改变。

`embeddedWriteApproved` 是同步函数，同时检查当前状态、尚未完成的旧规则核对以及精确的获准集合：

- 手动更新、自动同步在生成 payload 前及生成后/调用后端前同步检查，中间不再插入另一层异步布尔检查。
- 保存关闭在最终锁定编辑前、锁定后同步检查；锁定引起字段提交或拖动取消时也不能自动扩大批准内容。
- 排队关闭在进入队列后、payload 后/发送前、发送返回后及最终关闭调用前再次同步检查。迟到内容会取消本次关闭并保留窗口；不再循环取新内容并默认批准。
- 自动同步仍不允许过期名称；手动更新/关闭只有明确选择包含旧名才可写入那个精确集合。取消、重新生成、加载失败及文档/版本/选区/会话/模态改变均不构成批准。

修改限定为 `frontend/dist/js/main.js` 和新增专项测试。没有修改命名规则、旧名迁移判据、化学模型或 Go 预览路径。

## 本轮后台证据

1. 修改前在独立工作副本运行原审计 `confirmed-paste-race-5.cjs`：20 个探针完成，其中 10 次确认原错误、10 次邻近正确控制，页面错误 0。这里的 pass 表示成功复现观察，不是旧产品通过。
2. 新 `tools/test_embedded_approval_paste.cjs`：56/56，页面错误 0。覆盖原五次重复的两种错误时序及邻近控制、update/sync/close 的真实粘贴完成时序、普通文字、显式包含/取消、询问中第二份旧名、排队关闭的真实粘贴。额外负向注入单独标记：凭据状态/旧名来源变化、payload 中变化、锁定中变化与队列中变化；这些注入不冒充日常产品入口。
3. 同一新测试的 `--audit-only` 在未改 1.0.27 前端运行：10 pass、10 fail，正好检出原两种错误调度的十次故障。它是预期失败的旧源码负控制，不是候选的失败统计。
4. 原有 `tools/test_embedded_write_guards.cjs`：26/26，页面错误 0，保留冷启动、加载失败、取消、早期与 ready 后文档/选区/模态改变、普通文字和错误提示颜色等回归。

原始证据保存在任务工作区 `work/major128/ole27-evidence`：原审计脚本、修改前结果、`fixed/approval-paste-results.json`、最终重跑 `fixed-final/approval-paste-results.json`、`negative-control/approval-paste-results.json`、`legacy-guards/embedded-write-results.json`、日志和截图。最终重跑仍为 56/56，运行前后 main.js SHA-256 相同，记录在结果及 `fix-proof.json`。首次受限环境的隐藏浏览器启动失败也保留在 `baseline-launch-failure.*`；允许后台进程后同一原脚本才完成复现，未把启动失败计成产品通过。

所有运行使用独立隐藏 Edge、本机 HTTP，阻断外部网络；系统剪贴板、Office 后端写回/关闭均被拦截。没有操作真实桌面、Office、关联或注册表；没有声称真实 Office 写回或显示验证通过。

## 复现

在源码根目录运行，使用新的证据目录避免覆盖既有结果。需本地 Playwright 和 Edge；可用 `PLAYWRIGHT_MODULE`、`EDGE_EXE` 指向已安装位置。

```
node tools/test_embedded_approval_paste.cjs --out <新证据目录>
# 仅原审计的20个时序断言：
node tools/test_embedded_approval_paste.cjs --audit-only --out <另一新目录>
node tools/test_embedded_write_guards.cjs
```

旧源码负控制可用 `OPENDRAW_TEST_ROOT` 指向未修改 1.0.27 的 `frontend/dist`，运行 `--audit-only`；预期退出码 1 且恰好十个错误时序失败，不能放宽断言使旧源码也通过。测试始终使用包内真实旧夹具 `tools/fixtures/actual124-trialkyl.chemdoc`。

集中后台集成后还应重跑本专项及受影响页面回归；真实 EXE/Office 只在用户批准的集中桌面时段另验。
