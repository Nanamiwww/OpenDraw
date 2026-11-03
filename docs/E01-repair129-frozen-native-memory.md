# 1.0.29 最终冻结3：实际前端与Windows内存OLE往返

本项已经执行，不是交付说明中的计划。它没有运行新版EXE或真实Word/PPT，也没有写系统剪贴板、修改关联或操作桌面。

产品冻结3清单SHA-256：`552c04e960f7f536c7a1a6f6f27c7cb881a866d490537c135da375cc5789b330`。独立读回复核932个产品文件与该清单一致。最终完整前端事务74项绑定freeze2；到freeze3的JS差异仅`molfile.js`、`smiles.js`、`textmetrics.js`、`ui.js`，本次负责的`main.js/editor.js/backend.js`未变。freeze3另实际补跑活动输入SVG/图片/Ctrl+J三项，3/3、0准备错误/超时/页面异常/模块漂移；不把旧74项改记到新指纹。

采集器`tools/test_naming_native_payload.cjs`在隐藏本地Edge内调用实际`App.generateNames`和`App.embedPayload`。使用前版已经独立冻结的8组规范答案：18O酯、C/P指定构型、复合N位次、13C氰盐、F04中文N-parent、P3中端单酯、明确31P二磷酸酯及实际P–H1。全部中英文名称精确匹配原gold，16条自动名均为规则8、引擎OpenDraw 1.0.29；没有迁就当前输出改预期。

实际`backend.js`的Session/EditSeq/Doc/EMF编码另以16个截获请求逐字段核对。捕获运输不等于宿主授权；重载使用显式合成非空Session，真正后端对象token和seq授权/拒绝由Windows Go接口测试独立验证。

| 阶段 | 原始结果SHA-256 | 实际结果 |
| --- | --- | --- |
| 前端capture，同时作为当前`testdata/ole/naming-major-payload.json` | `033f2fa68782a5f3012814cb3509e1568e985845892adc7f80be187038829f68` | 8结构、16名称、40个JS前后哈希不变，0页面错误 |
| Go实际Windows内存IStorage封装、提交、读回 | `483c6a00a14ad8e7186879a041676f2656c29f31a085fb838bb611acbea662e2` | 8条JSON逐字节相同，8条存储预览精确读回，8个EMF+Dual、8个物理frame保持、0转换错误 |
| 实际`App.startEmbedded`重载返回的JSON | `63ea019fdc5377fa287229138fb78763b7ade0fe80562ef3f4b48f0b130c1107` | 8结构、16名称、规范化文档不变、名称绑定保持、过期0、页面错误0 |

三个阶段的40个前端JS指纹相同；采集和重载均检查了完整集合，而非只取若干文件。旧128的原fixture（SHA`637151e8bf7ea8e4419b11c2a40e0e4e9ce2c72ee9f7099e495f6f23526e622a`）保留在工作证据，freeze2中间capture也保留，未覆盖历史结果。Go完整普通/desktop运行及其初次网络受限日志由后端报告另列，不将重复构建条件相加为独立测试数。

证据路径位于交付证据的`frontend-evidence/e01-capture129-freeze3`、`backend-evidence/freeze3-full-network`、`frontend-evidence/e01-reload129-freeze3`。汇总为`frontend-evidence/frontend-final-summary-complete.json`，其中明确记录真实Windows内存与隔离前端层级。其结论不能补推普通Office双击、Windows125%/150%缩放或任意字体兼容。
