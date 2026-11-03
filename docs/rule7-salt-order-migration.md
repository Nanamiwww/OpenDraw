# 精确失效：1.0.27 的英文盐组分排序

开发复核发现一个已由旧引擎给名的规范差异：`N,N,N-trimethylmethanaminium sodium bromide chloride`。旧排序把 N 位次一起交给 `localeCompare`；按去除位次后的组分字母顺序，应为 `sodium N,N,N-trimethylmethanaminium bromide chloride`。这是英文组分排列修正，不能写成连接关系被改变。

新失效判据同时要求：自动名称仍绑定当前同一原子图；`gen.ver===6`、`gen.eng==='OpenDraw 1.0.27'` 且为英文；实际盐含至少两种不同阳离子；全图、键级、形式电荷、氢、核素均先通过现行检查；只把组分排序切回旧 locale 顺序所复算的旧名与文本完全相等；当前正确排序所得整名确实不同。判据不是单一 SMILES 字典，也不把整个旧版本作废。

中文名、单一种阳离子、正确旧顺序、无关引擎/版本、不同文本及普通手写文字不会因本条英文排序判据失效。另一个独立的中文数字连接号判据见`rule7-chinese-salt-separator.md`。手动编辑后已清除自动来源的文字仍是普通文字。结构已变化时沿用结构失效，优先于本条规则失效。RDKit 未加载时，对真正候选保持 pending，导出和可编辑对象路径等待核验，不能先输出。

`tools/fixtures/actual127-mixed-cation-order.chemdoc` 由未修改 1.0.27 前端的真实 `App.generateNames` 生成并保存，不是事后给新名伪造旧标签。包含一个错误旧英文顺序、四个相邻正确旧自动名，以及一个相同拼法的手写文本。fixture SHA-256：`092147c7e6de7a38f224e933c72bf49a15abee3efc030ac66c015fec70325c79`。生成时旧 naming.js SHA-256：`77bb14f9e2b861fdfa7e55e6db95af1afcc5d982730639897f9f0c9338dde900`。

实跑离线 helper 家族/负控制及重排90项、离子身份回归2816项，均零失败；当前真实隐藏前端21/21、脚本错误0。包括 SVG/PNG/EMF/CDXML、复制/剪切、可编辑对象输出警告、取消和明确选择、重新生成、撤销/重做、保存重开、用户手改、来源字段负控制、原子/键/文字乱序以及冷启动待核验的 SVG/复制/可编辑对象路径。没有操作真实桌面、系统剪贴板或 Office，浏览器前端的 OLE 后端被截获，不能称作 Word/PPT 实测。

```
node tools/test_salt_order_identity.mjs order-helper.json
node tools/test_salt_order_migration.cjs --out order-migration-evidence
```

英文依据 IUPAC 2013 [P-77](https://iupac.qmul.ac.uk/BlueBook/P7.html) 的组分顺序和 [P-14.5](https://iupac.qmul.ac.uk/BlueBook/P1.html) 的字母排序原则。规则版本/产品号由发布冻结统一更新；迁移范围仅上列来源及已确认差异。
