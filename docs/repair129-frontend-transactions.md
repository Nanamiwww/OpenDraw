# 1.0.29 前端保存、文件和复制事务修复

修复副本来自唯一1.0.28交付源码包；原包、原审计及历史结果保留。以下是实际产品模块的隔离前端验证，文件/Office/剪贴板桥接被截获，没有运行新版EXE或操作真实Office。实机项目须由交付总报告另记，不能由这里的通过数推定。

| 合并编号 | 已确认根因 | 修改 | 验证 |
| --- | --- | --- | --- |
| SAVE-28-01 | 顶栏阻止失焦，保存、新建及打开只看到旧模型，活动文字未提交 | 在保存/另存/副本、新建/打开/导入、导出/复制的入口先同步提交活动画布文字和侧栏字段，再序列化或判断未保存状态；替换文档取消残留编辑器 | 活动输入直接点保存、保存后新建、打开/新建取消、另存和副本、SVG/图片/Ctrl+J对应载荷均检查实际文字；保存取消保留最新内容和dirty |
| FILE-28-01 | 保存回执的路径/标题没有归属保护；读取前确认后不复查，期间新编辑被覆盖 | 固定doc对象、docEpoch、editSeq、version和读取请求代次；在读取、询问、保存及恢复之后复查；旧保存回执不能重命名新文档或覆盖后发另存的路径；期间新编辑仍dirty。恢复队列也捕获所属doc/session/载荷 | A保存待回执→打开B→完成A→再次保存B；读取期间移动或输入文字；新建保存询问后再编辑；回执逆序故障注入；正常打开/导入及失败控制 |
| CLIP-28-01 | Ctrl+J在oleStatus等待前仅保存ID，等待后从另一个文档取数据 | 等待前固定doc/epoch/editSeq/version/selection；关联状态、启用询问、注册回调、旧名核对和输出前逐次检查；变化则不发出载荷 | 状态等待期间换文档、编辑、变选区、继续输入；询问/注册待返回时换文档，均0个复制调用；同文档正常控制仍复制最新活动文字 |
| UI-28-01 | Esc与Ctrl+Enter均调用finishEditing(true)，手工改字后删gen | Esc取消已有文字的输入，原text/gen不变；新文字撤销尚未提交的插入；Enter继续换行，Ctrl+Enter或明确完成提交 | 自动名改字/清空后Esc、Enter换行、Ctrl+Enter提交、撤销恢复绑定、新文本Esc及普通文字控制 |

实现位置：`frontend/dist/js/main.js`的`documentState/documentCurrent/documentReadCurrent/outputCurrent`、`queueFileSave/confirmDiscard/writeDoc/openRecent/copyOle`；`editor.js`的`finishEditing`和文字keydown。

独立边界复核又证实FILE-28-01的同族情形：读取等待时，真实浏览器pointerdown已开始但还没有移动，editSeq/version均未改变，旧检查仍会加载B并留下旧手势。`pointer-before-guard.json`以目标断言实际失败。现在读取/输出检查也要求无未完成拖动和history.pending，正常替换文档取消旧拖动；同一真实pointerdown条件通过。此项不另计新问题。

前端保存Promise队列在入队前捕获完整请求，按发起顺序向后端发送，失败不会阻塞后续项。它补充后端独立的同目标FIFO与随机临时文件；不能用前端排队代替SAVE-28-02的后端竞争修复。测试中“逆序回执”明确只绕过发送队列进行故障注入，以单独验证回执归属保护。

## OLE协议和原保护

`startEmbedded`保存后端提供的对象Session；所有实际`EmbedSync/EmbedUpdate`请求带原Session与EditSeq。刷新状态发现错/缺Session时保留当前绘图、转为未保存副本，不拿新token给旧图续授权；迟到状态回执不刷新替换后的会话。显式更新、自动同步、关闭仍走原过期名称确认及同步最终检查。

真实`backend.js`编码被独立截获验证Session/EditSeq/Doc/EMF。这里验证的是运输和前端合同；OLE-28-01/02/03的实际Windows内存IStorage、IsDirty/Save/SaveCompleted与并发提交由Go测试记录，不能以本段替代。

原OLE-27-01最终冻结3回归56/56，原嵌入名称/时序保护26/26。使用真实App.paste/history等产品代码，宿主和系统剪贴板截获。测试桩现提供有效Session。首次26项运行错误地给了工具不识别的`--out`，当时只有工具stdout；随后用真正支持的`EMBED_TEST_OUTPUT`重跑并保存JSON，未伪称首次已有文件。

## AND/OR已知限制的最小输出提醒

没有添加增强立体模型，也不宣称AND/OR往返已修好。导入“已核对”不恢复分组：结构导出MOL/SDF/SMILES/CDXML、结构文本复制和Ctrl+J在仍有来源检查标记及相关楔键时，逐次显示简短确认；取消不输出，继续只批准当前doc/选择/版本，不改变图或checked。普通楔键不弹此对话框。补测包含checked/unchecked的18条取消入口、普通控制、继续后再次询问和询问期间编辑取消输出。没有恢复“构型未定”计数或中文未核定的常驻说明。

## 运行结果与历史纠正

`tools/repair129/test-frontend-transactions.cjs`实际74/74通过，0准备错误、0超时、0页面异常、全部40个产品JS前后哈希相同；该完整运行绑定产品freeze2。其后freeze3的其他产品模块变动及对应专项、8组E01重新采集另有记录，不能把旧74运行悄悄改记到新指纹。活动文字SVG/图片/Ctrl+J三条在freeze3另跑3/3通过，40JS前后0漂移。

旧128相同目标断言有效覆盖33条：24条失败，9条正常控制；不是“旧版产品通过24项”。原完整结果中一次浏览器准备超时单独保留，随后只补跑该Esc空编辑个案，真正复现删除原文字。初期另一次浏览器启动失败、一次未完成测试进程中断均未计产品通过。

Esc/撤销绑定控制使用格式合法的合成gen元数据，核对取消是否逐字段保留绑定；不把它当成独立规范命名。后述旧128迁移6项另用实际旧引擎生成的文件。

一次SVG测试最初错误地在原始XML中搜索带下标语法的连续`VISIBLE_CURRENT`字符串；已保留失败，改用SVG解析后的textContent和普通文字`LATESTCONTENT`独立核对，避免把合法tspan分段当作漏字。没有放宽命名判定或修改化学预期。

额外6项使用实际旧128引擎生成并保留gen绑定的Si核素/硫酸数词错名文件，强制RDKit加载失败，再调用实际SVG导出/图片复制/Ctrl+J，均0输出。未mock迁移helper。异步剪切的换文档、改图、变选区三控制不删当前内容，正常控制仍删除原选择。

复现命令：

```text
node tools/repair129/test-frontend-transactions.cjs --source <源码根目录> --out <全新结果JSON>
PLAYWRIGHT_MODULE=<本地playwright包> OPENDRAW_TEST_ROOT=<源码/frontend/dist> node tools/test_embedded_approval_paste.cjs --out <全新目录>
PLAYWRIGHT_MODULE=<本地playwright包> OPENDRAW_TEST_ROOT=<源码/frontend/dist> EMBED_TEST_OUTPUT=<全新目录> node tools/test_embedded_write_guards.cjs
```

Windows环境变量请按所用终端设置；上述后两行表示变量及命令关系。工具不包含Playwright/浏览器缓存。最终原始JSON、命令环境说明、源指纹和E01实际COM后重载记录由交付证据包提供。
