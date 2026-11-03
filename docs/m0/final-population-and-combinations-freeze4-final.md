# 正式900索引与有限组合验收状态

正式900已经落实为702开发案例与原封存198案例的可核索引；这不是900通过，也不是18类全部支持。原198首次已暴露，保留其原始角色、答案和首次字面对照；修复后运行只属已暴露开发复验。

本次产品冻结SHA-256：`ff0a949a69a01a5e61b2293b1355b84600ed1437613999656e0633c8a8a0d998`，规则7，OpenDraw 1.0.28；逐文件核对931个产品文件无变化。干净1.0.27基线重新实际运行，当前开发源运行前后无变化、无程序异常。

702正式开发：英文558正名、132范围边界正常拒绝、12模型门槛；中文553正名、132边界正常拒绝、5未实现、12模型门槛。未确认有名输出为英文0、中文0；未实现目标未据拒绝算通过。依据真实127拒绝基线，正式英文新增420、中文421。1524个正式错误答案无放行，11136次正式原子/键/组分顺序重排无差异。

额外coverage=122严格不进900，也不计新盲成功；原始运行器的coverage相对旧版增量仅是后验开发观察，不与正式增量相加。原13个PBSi图独立运行：英文10正名/3未实现，中文7正名/6未实现；含1个真实127已有双语control，单列增量9/6不加入正式新增。208次重排无差异、0异常，未完成目标没有改成范围外拒绝。模型门槛12例的保护实际执行，但不会算关系持久化或rel/rac/ANDOR/轴立体命名已完成。

下表数值顺序为“正名/未实现/有名但未核/模型门槛”，正常范围边界拒绝另列。

|包|正式预算(开发+原保留)|EN开发|ZH开发|正常边界EN/ZH|额外coverage|
|---|---:|---:|---:|---:|---:|
|F01 脒、亚氨酸酯及有限C=N–N衍生物|55 (43+12)|34/0/0/0|34/0/0/0|9/9|5|
|F02 硫代羰基、碳酸/氰酸衍生物及中文缺口|60 (47+13)|38/0/0/0|38/0/0/0|9/9|2|
|F03 N–N链与O取代/酰基连接组合|45 (35+10)|28/0/0/0|28/0/0/0|7/7|0|
|F04 硫含氧/氮官能团与盐的组合|55 (43+12)|34/0/0/0|34/0/0/0|9/9|28|
|F05 含磷含氧酸阴离子、多中心与有限P–O–P|65 (51+14)|41/0/0/0|41/0/0/0|10/10|18|
|F06 磷的N/S/X置换及有限P–P连接|55 (43+12)|34/0/0/0|34/0/0/0|9/9|5|
|F07 含氧四配位硼负离子及双硼组合|45 (35+10)|28/0/0/0|26/2/0/0|7/7|8|
|F08 四价硅的Si–S与硅醇盐|35 (27+8)|21/0/0/0|21/0/0/0|6/6|0|
|I01 官能团限定的N/O/S有机离子|55 (43+12)|34/0/0/0|34/0/0/0|9/9|29|
|I02 混合盐、中文计量及明确关系的加合物|45 (35+10)|28/0/0/6|27/1/0/6|1/1|6|
|I03 已有无机离子图的核素保留|50 (39+11)|31/0/0/0|31/0/0/0|8/8|0|
|R01 中性P/B/Si不饱和杂环|40 (31+9)|25/0/0/0|25/0/0/0|6/6|0|
|R02 环内高价S/P与氧代状态|45 (35+10)|28/0/0/0|28/0/0/0|7/7|4|
|R03 单碳螺点连接已有稠环或桥环块|60 (47+13)|37/0/0/0|37/0/0/0|10/10|4|
|R04 有限短碳桥的桥连稠环|50 (39+11)|31/0/0/0|31/0/0/0|8/8|3|
|R05 不同稠环母体竞争与带指示氢的环集合后缀|35 (27+8)|21/0/0/0|21/0/0/0|6/6|2|
|X01 官能团内核素位次与主基团选择|60 (47+13)|37/0/0/0|35/2/0/0|10/10|7|
|X02 复杂N位次、母体位次与多个立体单元|45 (35+10)|28/0/0/6|28/0/0/6|1/1|1|

逐包实际入口与剩余边界如下；冻结旧方案的allowed/excluded原文保存在同名JSON，未事后缩范围来迁就通过率。

- **F01**：有限1–2个无环C=N核心，单支脒腙；主基和前缀分别保氨基/氨亚基，首次独立集发现的前缀错误已作已暴露修复。不是任意N=C/N=N网络。
- **F02**：区分C(=O)S/C(=S)O/C(=S)S，有限碳酸、氰酸及卤/酰胺组合；已有英文正确仍逐语言保control。不是无限硫链/累积双键。
- **F03**：有限N–N与O取代/羟基/酰基组合，实际内外N归属必须完整；长多氮链与未建母体不据少量正例开放。
- **F04**：环外有限S(II/IV/VI)；S–N主氨基已切N-parent general路线，O–S一般路线不称PIN；两条中文硫酰二胺目标另经CCS 6.6.2.1/6.5.8.2独立核定并实现N-parent一般名，英文保留amide路线，不扩大为任意S–N网络。
- **F05**：1–3P实际OH/O−/OR/PH槽；P3单酯O³/O⁵、P2对称全酯中心核素、实际碳根的远端P前缀偏酯已开；非对称C桥包含恢复的127已有控制。P2氧桥同端两酯、混OH/O−及指定P构型三酯的精确位次仍有规范缺口，不按总O/OR猜。PH1择向和mixedIII/V分别保独立依据及有限边界。 另有8个原13中的PBSi图单列，已核与未完成按同名JSON逐语言状态区分。
- **F06**：有限N/S/X功能替换、P–P单键、O酰基，逐个P保持PH与酸H及每个N取代；P=N/P=C/高配位不普遍开放，酸H/硫代/负离子组合有限。
- **F07**：B0/O−与B−四σ分开；有限B–B/B–O–B、不同功能母体与全酯/阴离子的完整boranyl路线。原13中B5英文闭合、无OH两图中文闭合，另三条酸/阴离子中文因母体词根与整盐依据未闭仍拒绝；两条既有新B−盐中文亦未完成。CCS无硼专章，不夸称全类核定。 当前正式未完成：M0-F07-hydroxyboranuide/zh(unimplemented)、M0-F07-methoxyboranuide/zh(unimplemented)。 另有5个原13中的PBSi图单列，已核与未完成按同名JSON逐语言状态区分。
- **F08**：有限Si–S、至多2个Si及1–2个端O−，组合已有Si–O/N/Si；Si=X、高配位、网络及3端O−仍未开。
- **I01**：有限明确正/负中心与共振图；核心N核素后补另属coverage，尚未映射的信息保持拒绝，不迁移质子以合并异构物。
- **I02**：有限2种阳/2种阴离子和计量；重复偏酯中文整盐1例未完成，多阴离子中文规范尚有未核；水/溶剂关系仅保护门槛，不当水合物能力。 当前正式未完成：I02-repeated-partial-phosphate-pending/zh(unimplemented)、I02-model-NaCl-water1/en(model-gated)、I02-model-NaCl-water1/zh(model-gated)、I02-model-NaNO3-water2/en(model-gated)、I02-model-NaNO3-water2/zh(model-gated)、I02-model-MeNH3Cl-water/en(model-gated)、I02-model-MeNH3Cl-water/zh(model-gated)、I02-model-K-acetate-ethanol/en(model-gated)、I02-model-K-acetate-ethanol/zh(model-gated)、I02-model-TMACl-methanol/en(model-gated)、I02-model-TMACl-methanol/zh(model-gated)、I02-model-Ca-acetate-water/en(model-gated)、I02-model-Ca-acetate-water/zh(model-gated)。
- **I03**：只对完整匹配的已知无机离子图生成核素名，分子式只是候选索引；OO异连接、不同H位置及不同核素不能合并。
- **R01**：有限普通3–7元P/B/Si单环及所列不饱和入口，已有普通杂环保控制；不是所有杂环元素价态组合。
- **R02**：有限单环高价S/P终端氧化物，实际氧数/价态严格区分；环氧化物作复杂基团的某些跨P酸组合仍拒绝。
- **R03**：限定多个螺连接/既有复杂母体拼合，原子ownership防共享中心被复制；不能据命名几条图推任意多螺。
- **R04**：限定桥连稠环/多环拼合，整体母体与桥/共享原子归属校验；原稠环/桥环控制保留，不承诺任意多环网络。
- **R05**：有限稠环母体优先级、指示氢/氢化前缀与后缀组合；保留已有母体和必要位次，不从总式选环名。
- **X01**：有限核素在已有官能团/片段上的归属；两个酸单18O中文位次待核且拒绝，不能据English词位次/反解推中文。 当前正式未完成：X01-acid-hydroxy-O18/zh(unimplemented)、X01-acid-carbonyl-O18/zh(unimplemented)。
- **X02**：碳/P等已有绝对立体与局部位次组合；AND/OR、rel/rac、轴事实的6导入门槛保护已测但模型/命名未完成。 当前正式未完成：X02-model-AND-diol/en(model-gated)、X02-model-AND-diol/zh(model-gated)、X02-model-OR-diol/en(model-gated)、X02-model-OR-diol/zh(model-gated)、X02-model-rac-bromobutane/en(model-gated)、X02-model-rac-bromobutane/zh(model-gated)、X02-model-rel-ring/en(model-gated)、X02-model-rel-ring/zh(model-gated)、X02-model-axis-biaryl/en(model-gated)、X02-model-axis-biaryl/zh(model-gated)、X02-model-relative-P-C/en(model-gated)、X02-model-relative-P-C/zh(model-gated)。

原198首次原始分数：英文{"correct":84,"wrong":73,"correct-refusal":27,"unexpected-name":5,"unimplemented":5,"model-gated":4}；中文{"correct":57,"wrong":85,"correct-refusal":27,"unexpected-name":5,"unimplemented":14,"unconfirmed":6,"model-gated":4}。这些是原精确字符串判定结果，不等于同数产品错名；不同一般名、参考答案错误、角色误标、未实现和未核应由独立裁定逐项区分。后验替代答案不能覆盖首次分数。

源码内数据位置：

- `docs/m0/formal900-population-freeze4-final.json`：900实体索引、源/快照哈希、原角色/名称、当前暴露状态旁注。
- `tools/naming-major-acceptance/evaluated-populations/dev702-freeze4-final.json`：当前702开发正式快照。
- `tools/naming-major-acceptance/evaluated-populations/holdout198-original-sealed2.json`：与原封存SHA完全相同的历史198快照；它不再是未暴露保留集。
- `tools/naming-major-acceptance/evaluated-populations/exposure-after-first.json`：当前暴露状态，历史原字段不得误读为仍未运行。
- `docs/m0/combination-matrix-freeze4-final.json`：机器可读18包入口、逐语言结果、未完成ID和首次原始分数。

这份清单只复核离线前端/应用输入路径；真实Windows EXE、Office和缩放验收由独立实机证据报告，不在此打勾。英文结构反解不证明PIN或中文规范。
