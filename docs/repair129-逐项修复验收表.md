# 1.0.29 逐项修复验收表

记录时间UTC：2026-10-31T12:19:36.665507+00:00。使用合并报告唯一20编号：6项P1、13项P2、1项P3。本表固定记录已实际完成的代码和后台验证。**桌面验收进行中，最终结果见外部交付报告**；本轮已获得集中授权，旧审计桌面授权不沿用。新版EXE、Word/PPT、125%/150%及诊断中断清理的最终结论由具名新原生记录给出，不能由后台检查预填通过。

候选EXE：1.0.29／19850240字节，SHA-256 `14f9e8446fa8a5ddf8a61cb1843edb94f1f6e310245b9906dee8115f6374e3d7`，实际Go1.27.3。冻结3 `552c04e960f7f536c7a1a6f6f27c7cb881a866d490537c135da375cc5789b330`／932产品文件；45前端资产完整字节已静态核验进入EXE，这不是启动EXE的证据。源码ZIP独立重编须待主流程实际执行后附记录，不在这里预填。

| 编号 | 级别 | 根因与改动 | 已执行后台结果/层次 | 正常与边界控制 | 剩余实机 |
| --- | --- | --- | --- | --- | --- |
| SAVE-28-01 | P1 | 工具栏阻止失焦，序列化和dirty判断先于活动编辑提交。 **改动：**所有保存、换文档、导出复制入口先明确处理活动画布文字和侧栏字段；替换文档取消残留编辑器。 | 前端74内对应10项通过；freeze3另3项实际活动输入SVG/图片/Ctrl+J通过。 **层次：**真实隔离DOM/App；文件/剪贴板/Office桥接截获 | 保存后再新建；保存取消仍dirty；新建/打开询问取消不丢字；正常Ctrl+Enter。 | 最终129 EXE激活文字后直接点保存、新建、打开；核对实际磁盘JSON和询问行为 |
| FILE-28-01 | P1 | 保存只保护清dirty而不保护路径标题；读取前确认后无应用前复查。 **改动：**绑定doc/epoch/editSeq/version/请求代次；等待后复查；未完成拖动/history.pending阻止应用；保存回执只更新所属当前请求。 | 74内对应18项通过，另真实pointerdown未移动边界旧断言失败→修后满足。 **层次：**真实隔离DOM/App/history；受控延迟桥接 | 读期间移动/继续文字/开始拖动；读失败、正常读；保存期间后续编辑、后发另存和逆序回执故障注入。 | 最终EXE两份新文档的保存/读取等待交错辅助操作；确定性延迟仍以后台脚本为证 |
| CHEM-28-01 | P1 | 只看名称起始括号，错把核素描述符当整个取代基已分组。 **改动：**用配对括号完整作用域及倍数/复合基元数据决定整段分组，覆盖Si母体和silyl前缀。 | 新32个实际英文候选均精确反解原图，768双语重排零差；旧自动错名真实identity专项覆盖。 **层次：**离线真实SMILES→Doc→命名，离线OPSIN结构对应；不是PIN/中文完全证明 | 天然核素、13C在O侧的另一连接、Si-H/Si-OH/Si-NH2及24稠桥螺环邻例。 | 最终EXE导入报告图及相邻连接，生成/保存重开并核对13C位置与文字 |
| CHEM-28-04 | P1 | 硫酸酯醇部分未对数词开头基团分组，倍数与链长连写。 **改动：**按实际基团、倍数及邻接组名判歧义，保留完整十二基等置括号；选择通则推导写法，不指定报告候选为唯一标准。 | 1526专项中长链二酯/混合两组的独立中文预期通过，中文CCS规则整页复核见化学文档。 **层次：**离线命名与CCS印刷19/229通则推导；不是书中逐字例名 | 甲/乙/癸短链和C22单氢酯保持；双C12为硫酸二(十二基)酯，混合按英文字母排序分组。 | EXE生成长链二酯与短链控制；旧自动名加载、重生、撤销、SVG/图片/OLE输出守卫 |
| CHEM-28-05 | P1 | 只给非C或有标签源转属性，注释碳被删；冲突默认目标胜出。 **改动：**任何改键删源前决定元素/标签/iso/q/rad/hc兼容性；保非冲突信息，冲突明确拒绝并撤销拖动。 | 19场景覆盖属性/反向/相同值及冲突零改图；专项1526/1526；前端拒绝取消拖动分支已接。 **层次：**真实模型函数与隔离前端；非原生鼠标合并 | hc=0；13C↔N双向拒绝；不同属性互补可保；不同核素/电荷/自由基/H/元素/标签拒绝。 | EXE拖动有核素/电荷/自由基/固定H的碳并核对属性；冲突应提示且原图未部分改变，撤销/重做 |
| IMPORT-28-02 | P1 | 未找到扩展环号右括号得到-1后读取位置回到0。 **改动：**校验括号/环号/键位置和每次循环前进，设置有限输入资源上限；合法关闭后的环号仍可复用。 | 145专项中该ID42/42；同条件旧12项不满足；有界自建子进程看门狗区分超时与明确拒绝。 **层次：**真实解析/导入与有界子进程；非EXE卡死试验 | C1CC1、C%(1)CC%(1)、环号复用、单双键方向边界；未闭合括号/非法数字/未消费尾部拒绝。 | 仅对最终129 EXE输入坏串应迅速拒绝；合法扩展环号和复用仍导入；不在旧EXE故意触发卡住 |
| SAVE-28-02 | P2 | 同path.sstmp被另一请求覆盖后再rename，回执与自己的载荷不符。 **改动：**所有App实例共享规范目标FIFO；每事务同目录独立短随机临时文件，写/Sync/Close后替换，失败只清自己文件。 | 新Go专测14顶层/40含子中的同目标双App五轮、失败和独立目标、长文件名控制通过；前端发送队列另1项通过。 **层次：**Windows真实文件系统/实际App.SaveFile；非用户研究文件 | 顺序保存；不同目标不阻塞；无效base64/rename失败保旧文件；外来.sstmp不清理。 | EXE新文件连续保存辅助核对；确定性同路径竞争以独立测试目录中的Go句柄试验为证 |
| CLIP-28-01 | P2 | oleStatus等等待前只保选区ID，等待后读取当前另一个Doc。 **改动：**先固定doc/epoch/seq/version/selection，关联状态、启用询问/回调、旧名审批及输出前逐次复查。 | 74内对应7项通过；换文档/编辑/选区/继续输入/注册回调后0复制调用。 **层次：**真实隔离App；剪贴板/Office桥接截获 | 相同文档正常复制当前活动文字；实际backend Session/EditSeq编码独立验证。 | 最终EXE等待期间换文档后不得复制B；正常同文档Ctrl+J实际粘贴并核对数据 |
| EXPORT-28-01 | P2 | 按码点遍历后只写高UTF-16代理项，字符串长度与advance单位不一致。 **改动：**每码点完整写UTF-16单元，低代理项不重复advance；拆块不切代理对，补充平面汉字按一字em度量。 | 最终145中该ID49/49；同条件旧33项不满足；JSON/SVG/EMF单元/advance/块边界及普通BMP控制均验。 **层次：**真实模块JSON/SVG/EMF数据检查；Windows内存预览另E01，不代表Office字体显示 | 𫫇唑/噁唑、混合文字/样式/下标、代理对恰跨块边界；原540字形/220下标控制仍满足。 | 最终EXE画布及真实Word/PPT预览比较𫫇唑 / 噁唑；核对JSON、实际关联EMF、保存重开与字号 |
| CHEM-28-02 | P2 | C=N识别改role后，后续C=O识别再依赖被改的hydN分类。 **改动：**先冻结结构氮链事实，碳官能团识别14处用集合读事实，再按既有优先序选择。 | 1526专项中四组合+两普通控制、双语及16种子重排统一；最终824无重排差。 **层次：**离线实际应用输入/命名；不是全IUPAC优选名证明 | 酰/苯甲酰/羟乙酰/有指定构型侧链；普通酰肼及脒腙不受影响。 | EXE导入两种等价表达并生成双语、保存重开；核对指定侧链构型 |
| CHEM-28-03 | P2 | 置换表只到10、稠合碳词干到20却先插值；部分空前缀可丢数量。 **改动：**共享有限倍数检查、两类组件词干预检；未知明确拒绝；最终占位字检查仅兜底。 | 1526专项越界明确拒绝；9/10和18–20对照成名保留；固定VB574通过。 **层次：**离线命名/模型身份；非EXE操作 | 不同杂原子/不同环系；旧placeholder自动名精准失效；不把加数组下一项当完成扩展。 | 最终EXE越界短失败且不显示内部占位字；旧placeholder名加载过期，拒绝重生不静默替换 |
| IMPORT-28-01 | P2 | 原子/键计数和必需块未核；未知端点直接跳过，缺行误读下一行。 **改动：**严格行/计数/编号唯一性/端点/块/未声明额外行；损坏记录明确拒绝，不让宽松回退修成另一图；SDF保原位置逐条报告。 | 145专项对应54/54；旧同条件46不满足；原132回归一条data-only记录预期有依据修订后132/132，初失败保留。 **层次：**真实解析/Doc导入；非EXE文件对话框 | 合法乙烷/乙醇、V2/V3属性；单记录失败不改图；混SDF有效记录导入、坏记录带原序号原因。 | 最终EXE打开损坏单MOL应清楚失败且图不变；混SDF逐记录结果，正常V2000/V3000往返 |
| TEST-28-01 | P2 | 统一结果在languages.en.result，旧适配器读错层并把observed基线当候选。 **改动：**定义可接受schema；actual/expected/baseline明确区分；缺实际/未知/冲突形状失败，记录选中行数。 | 138中9/9；旧4不满足；当前实际错误候选必被提取并反解保图差，不只查预期。 **层次：**验收器自身及离线OPSIN，不是新分子或PIN验证 | 真实unified/direct/显式v1；正常拒绝、未运行模型门槛；缺失/未知/冲突字段不静默跳过。 | 核心不依赖Office；不补记其他实机通过 |
| TEST-28-02 | P2 | expect=refuse先于error检查，只要ok=false就计成功拒绝。 **改动：**旧新流程共用完整性/异常/中断合同，先判运行状态再判化学拒绝。 | 138中对应120/120，异常/timeout/cancelled/stopped/aborted/缺名缺reason单列。 **层次：**分类器/合同单元及错误输入测试 | 正常reason拒绝、正常名字仍正常；模型门槛不吞异常；不能把所有ok=false归成功。 | 核心不依赖Office；不补记其他实机通过 |
| DEP-28-01 | P2 | 旧EXE实际Go1.24.7；PubChem HTTPS可达crypto/tls受影响握手符号。 **改动：**下载官方便携Go1.27.3并核对SHA，在受支持稳定工具链重新构建；不改全局PATH/安装器。 | 官方归档SHA f26081f...验证；候选EXE Go1.27.3元信息和45完整前端资产静态核验；普通/desktop各64/114和vet完成。 **层次：**官方安全资料、实际工具链/构建及测试；静态EXE不是运行EXE | 同源普通/desktop独立构建条件；本机HTTPS测试服务器许可限制初失败保留、同断言放行后通过；不宣称完整漏洞扫描。 | 核心不依赖Office；不补记其他实机通过 |
| OLE-28-01 | P2 | 原文<=32MiB但JSON转义/封装后超过读流32MiB。 **改动：**按实际封装大小统一32MiB流合同，写入前校验；EMF流同一上限，超限改存储前失败。 | 新Windows内存存储小/6MiB ASCII/envelope恰上限真正往返；转义膨胀、原文32MiB、一字节超限拒绝且原存储不改。 **层次：**Windows内存COM/IStorage；不是真实Office大对象试验 | 正常小分子与空图；边界accepted必须readable；8组E01当前129JSON/预览/frame保留。 | 最终EXE普通对象完整往返；接近上限的大对象若未实测继续标未执行，不以8小例代替 |
| OLE-28-02 | P2 | IsDirty忽略edited；直接Save仅写旧committed状态。 **改动：**Dirty包括working；直接Save提交已批准working，显式更新嵌套Save保持固定commit；NoScribble/Copy/SaveAs/失败/关闭统一。 | 专测direct Save及Completed、later working、copy不清原stg、SaveAs、HandsOff、NoScribble、失败可重试、Close保存失败保持和NOSAVE放弃。 **层次：**Windows进程内COM/IStorage，失败桩身份明确；不是Word/PPT真实宿主 | 原清洁S_FALSE；重入Close暂忙；只有明确NOSAVE放弃；受旧名审批守卫的working才能接收。 | 普通双击新版后编辑、宿主保存/关闭、取消、放弃、重新打开；分别核实际结构和文字预览 |
| OLE-28-03 | P2 | 先setWorking再排队，commit时才读共享wdoc。 **改动：**对象Session+非负JS安全EditSeq；接收复制字节并在转换后复查；明确update闭包固定snapshot；迟到旧sync拒绝，较新working保pending。 | 新10个实际App.EmbedUpdate交错均存APPROVED；旧sync拒绝、较新sync待后保存；metadata缺/错/同序号异载荷拒绝，原26及OLE27的56保护保留。 **层次：**真实Windows内存写回+实际前端守卫，宿主/队列为测试控制 | 同序号同原始载荷幂等重试；源字节后改不影响快照；错会话/关闭/重入Close不写；较新pending不丢。 | 最终EXE普通双击编辑→明确更新→保存重开；真实迟到sync竞态若未捕获不得补称已实机复现 |
| UI-28-01 | P2 | 文字Esc与Ctrl+Enter同样提交，改字后删除gen。 **改动：**Esc取消并保留原text/gen，新文本取消未提交插入；Enter继续换行，Ctrl+Enter/明确完成才提交。 | 74内该ID4项及相关交错/撤销控制通过；合法合成gen的UI取消测试与实际旧引擎迁移分开。 **层次：**真实DOM/editor/history，非原生键盘操作 | 未改Esc、原子标签Esc、普通文字、多行Enter、CtrlEnter提交后撤销恢复绑定。 | 最终EXE自动名改字/清空Esc原样保绑定，Enter换行、CtrlEnter提交、撤销/重做及新文字Esc |
| TEST-28-03 | P3 | 全局酚→醇以及去轴描述符把不同信息当等价。 **改动：**删除无语义保证归一化，保有依据有限规则；缺模型/依据单列unconfirmed，不放宽期望。 | 138中对应9/9，旧3不满足；47旧自测T39由variant改unconfirmed后47/47，原46/47保留。 **层次：**验收器自身字符串/模型边界控制，不是产品实际错名 | 甲酚/甲醇、N/H及轴描述符不同不等价；单核简单括号与数词分组正确控制仍验；两冻结集不机械扣分。 | 核心不依赖Office；不补记其他实机通过 |

## 逐项代码、旧失败与复现命令

### SAVE-28-01 活动文字保存漏存

**代码：**`frontend/dist/js/main.js:commitInput/writeDoc/confirmDiscard`；`frontend/dist/js/editor.js:finishEditing`。

**旧证据：**审计最终128真实EXE保存AUDIT_NEW仍写AUDIT_OLD；同源前端保存/新建各3次复现。

**证据引用：**FRONT74、FRONT3、FRONT-SUM。**结论：**已完成代码修复并有对应后台验证；不据此宣称实机全面通过。

```text
node tools/repair129/test-frontend-transactions.cjs --source <源码根目录> --out <全新JSON>（需要本地Playwright/Edge；所有文件和Office桥接截获）
```

### FILE-28-01 文件等待结果错绑或覆盖新编辑

**代码：**`frontend/dist/js/main.js:documentState/documentCurrent/documentReadCurrent/writeDoc/openRecent`。

**旧证据：**旧前端A保存→打开B迟到回执改A路径3/3；读取待返回期间移动A再被B覆盖3/3。

**证据引用：**FRONT74、FRONT-SUM。**结论：**已完成代码修复并有对应后台验证；不据此宣称实机全面通过。

```text
node tools/repair129/test-frontend-transactions.cjs --source <源码根目录> --out <全新JSON>（需要本地Playwright/Edge；所有文件和Office桥接截获）
```

### CHEM-28-01 同位素硅基括号作用域

**代码：**`frontend/dist/js/naming.js:wholeEnclosed/partName`。

**旧证据：**[13CH3][SiH2]OC旧英文methoxy(¹³C)methylsilane反解成另一连接；32图旧实际名30个图差。

**证据引用：**CHEM1526、CHEM-OLD、ISO32、ISO-OLD、IDENTITY52。**结论：**已完成代码修复并有对应后台验证；不据此宣称实机全面通过。

```text
node tools/repair129/test-chem.mjs --out <全新JSON>
node tools/repair129/test-isotope-opsin.mjs --out <全新前缀> --java <java.exe> --jar <OPSIN2.9.jar>
node tools/repair129/test-chem-identity.mjs --out <全新JSON>
```

### CHEM-28-04 硫酸酯中文数词粘连

**代码：**`frontend/dist/js/naming.js:nameSulfurMajor的sulfate分支/esterZh`。

**旧证据：**双C12为硫酸二十二酯、双C11为硫酸二十一酯，混合长链也歧义。

**证据引用：**CHEM1526、CHEM-OLD、IDENTITY52。**结论：**已完成代码修复并有对应后台验证；不据此宣称实机全面通过。

```text
node tools/repair129/test-chem.mjs --out <全新JSON>
node tools/repair129/test-chem-identity.mjs --out <全新JSON>
```

### CHEM-28-05 原子合并丢化学属性

**代码：**`frontend/dist/js/model.js:Doc.mergeAtom`；`frontend/dist/js/editor.js:moveAtom合并返回值分支`。

**旧证据：**13C、q+1、rad1、固定H源合入普通C均丢；冲突未拒。

**证据引用：**CHEM1526、CHEM-OLD、FRONT-SUM。**结论：**已完成代码修复并有对应后台验证；不据此宣称实机全面通过。

```text
node tools/repair129/test-chem.mjs --out <全新JSON>
node tools/repair129/test-frontend-transactions.cjs --source <源码根目录> --out <全新JSON>（需要本地Playwright/Edge；所有文件和Office桥接截获）
```

### IMPORT-28-02 SMILES扩展环号不返回

**代码：**`frontend/dist/js/smiles.js:parseSmiles`；`frontend/dist/js/io.js:smilesToMol/parseChemText`。

**旧证据：**C%(1、C%(、C%(99在原parser及真实导入子进程超时；不冒称原生界面已卡死。

**证据引用：**IMPORT145、IMPORT-OLD。**结论：**已完成代码修复并有对应后台验证；不据此宣称实机全面通过。

```text
node tools/repair129/test-import-export.mjs --source=<源码根目录> --out=<全新目录>
```

### SAVE-28-02 并发保存共享临时文件

**代码：**`app.go:SaveFile`；`save_atomic.go:reserveSaveTurn/writeSaveTransaction`。

**旧证据：**旧Windows真实句柄等待五轮A成功实存SECOND、B缺临时文件。

**证据引用：**BACKEND、GO-FINAL、FRONT74。**结论：**已完成代码修复并有对应后台验证；不据此宣称实机全面通过。

```text
go test -json -count=1 -timeout 4m -run ^TestRepair129 .（使用已核Go1.27.3及离线模块缓存）
```

### CLIP-28-01 Ctrl+J等待复制了后文档

**代码：**`frontend/dist/js/main.js:outputState/outputCurrent/copyOle`。

**旧证据：**旧前端A=C等待→打开B=O且ID复用，复制载荷为O，3/3。

**证据引用：**FRONT74、FRONT3、FRONT-SUM。**结论：**已完成代码修复并有对应后台验证；不据此宣称实机全面通过。

```text
node tools/repair129/test-frontend-transactions.cjs --source <源码根目录> --out <全新JSON>（需要本地Playwright/Edge；所有文件和Office桥接截获）
```

### EXPORT-28-01 EMF补充平面字符截断

**代码：**`frontend/dist/js/emf.js:text编码/emitText`；`frontend/dist/js/textmetrics.js:补充平面CJK度量`。

**旧证据：**128 EXE画布有𫫇唑而Word/PPT预览缺首字；原EMF仅D86E 5511，JSON完整。

**证据引用：**IMPORT145、IMPORT-OLD、FIXED。**结论：**已完成代码修复并有对应后台验证；不据此宣称实机全面通过。

```text
node tools/repair129/test-import-export.mjs --source=<源码根目录> --out=<全新目录>
```

### CHEM-28-02 N–N命名依原子顺序变

**代码：**`frontend/dist/js/naming.js:perceive的不可变hydN事实`。

**旧证据：**四组同规范图两种SMILES分别换母体/官能团；未据此证明两个名必有一个连错。

**证据引用：**CHEM1526、CHEM-OLD、M0-FINAL。**结论：**已完成代码修复并有对应后台验证；不据此宣称实机全面通过。

```text
node tools/repair129/test-chem.mjs --out <全新JSON>
node tools/naming-major-acceptance/run-dev.mjs <全新JSON>；node tools/test_naming.mjs；node tools/test_vb.mjs；node tools/naming-major-acceptance/test-pbsi.mjs <全新JSON>
```

### CHEM-28-03 环系数词/词干越界成功含undefined

**代码：**`frontend/dist/js/naming-rings.js:ringMultiplicity`；`frontend/dist/js/naming-fusion.js:carbonStem/monoOcc`；`frontend/dist/js/naming.js:completeName`。

**旧证据：**11/12/15个O或N及21/22元稠环组件成功名含undefined。

**证据引用：**CHEM1526、CHEM-OLD、IDENTITY52、M0-FINAL。**结论：**已完成代码修复并有对应后台验证；不据此宣称实机全面通过。

```text
node tools/repair129/test-chem.mjs --out <全新JSON>
node tools/repair129/test-chem-identity.mjs --out <全新JSON>
node tools/naming-major-acceptance/run-dev.mjs <全新JSON>；node tools/test_naming.mjs；node tools/test_vb.mjs；node tools/naming-major-acceptance/test-pbsi.mjs <全新JSON>
```

### IMPORT-28-01 损坏MOL静默变成另一结构

**代码：**`frontend/dist/js/molfile.js:parseMolfile/parseMolfileV3000/invalidMol`；`frontend/dist/js/io.js:逐SDF记录及严格integrity错误不降级`。

**旧证据：**V2/V3缺键或端点99成功成两个无键C；缺原子行误建标签0的C；无提示。

**证据引用：**IMPORT145、IMPORT-OLD、REVIEWED。**结论：**已完成代码修复并有对应后台验证；不据此宣称实机全面通过。

```text
node tools/repair129/test-import-export.mjs --source=<源码根目录> --out=<全新目录>
```

### TEST-28-01 OPSIN漏提实际候选

**代码：**`tools/naming-major-acceptance/opsin-input.mjs:selectOpsinEntries`；`tools/naming-major-acceptance/opsin-offline.mjs`。

**旧证据：**将实际结果故意改ethane，旧工具只反解期望ethanimidamide仍exit0；不代表产品输出ethane。

**证据引用：**TOOLS138、TOOLS-OLD。**结论：**已完成代码修复并有对应后台验证；不据此宣称实机全面通过。

```text
node tools/repair129/test-acceptance-tools.mjs --source=<源码根目录> --out=<全新目录>（离线OPSIN案例另需本地Java/JAR）
```

### TEST-28-02 异常取消缺结果误算正确拒绝

**代码：**`tools/naming-major-acceptance/result-contract.mjs:executionState`；`tools/naming-acceptance/classify.mjs:makeClassifier`；`tools/naming-acceptance/run.mjs`。

**旧证据：**旧10个双语控制8类异常/取消/缺失误算；本轮相同扩展120检查旧54不满足。

**证据引用：**TOOLS138、TOOLS-OLD、REVIEWED。**结论：**已完成代码修复并有对应后台验证；不据此宣称实机全面通过。

```text
node tools/repair129/test-acceptance-tools.mjs --source=<源码根目录> --out=<全新目录>（离线OPSIN案例另需本地Java/JAR）
```

### DEP-28-01 使用受已知TLS漏洞影响的旧Go

**代码：**`构建工具链及新版EXE元信息`；`docs/repair129-backend.md及本表官方依据`。

**旧证据：**官方GO-2026-4340列go1.24.12之前/1.25.6之前受影响，旧1.24.7命中；没有实际泄露或利用证据。

**证据引用：**TOOLCHAIN、BINARY、GO-FINAL。**结论：**已完成代码修复并有对应后台验证；不据此宣称实机全面通过。

```text
go test -json -count=1 -timeout 4m ./...；另独立运行 -tags desktop；go vet ./...
```

### OLE-28-01 OLE封装写入与读回上限不一

**代码：**`ole_common.go:decodeDrawing/makeEnvelope/readEnvelope`；`ole_com_windows.go:writeObjectStorage/readObjectStorage`。

**旧证据：**6MiB小于号原文被接受、包装约37.7MB后读不回；原文恰32MiB也失败。

**证据引用：**BACKEND、GO-FINAL、FRONT-SUM。**结论：**已完成代码修复并有对应后台验证；不据此宣称实机全面通过。

```text
go test -json -count=1 -timeout 4m -run ^TestRepair129 .（使用已核Go1.27.3及离线模块缓存）
```

### OLE-28-02 IsDirty与后续Save合同脱节

**代码：**`ole_server_windows.go:dirty/commit/rollback`；`ole_server_windows.go:IPersistStorage Save/SaveCompleted/HandsOffStorage/IOleObject Close`。

**旧证据：**原COM10次dirty=true但IsDirty=S_FALSE；后续Save旧状态由源码确认，未声称真实Office已据此丢失。

**证据引用：**BACKEND、GO-FINAL、FRONT-SUM。**结论：**已完成代码修复并有对应后台验证；不据此宣称实机全面通过。

```text
go test -json -count=1 -timeout 4m -run ^TestRepair129 .（使用已核Go1.27.3及离线模块缓存）
node tools/repair129/test-frontend-transactions.cjs --source <源码根目录> --out <全新JSON>（需要本地Playwright/Edge；所有文件和Office桥接截获）
```

### OLE-28-03 共享working替换明确获准载荷

**代码：**`ole_server_windows.go:acceptWorking/commitSnapshot/writeBackSnapshot/oleUpdateRevision`；`ole_embed_windows.go及App EmbedSync/Update`；`frontend/dist/js/main.js、backend.js:Session/EditSeq`。

**旧证据：**旧受控队列五次明确APPROVED实存DELAYED_OLD_SYNC，无交错五控制正常。

**证据引用：**BACKEND、GO-FINAL、FRONT-SUM。**结论：**已完成代码修复并有对应后台验证；不据此宣称实机全面通过。

```text
go test -json -count=1 -timeout 4m -run ^TestRepair129 .（使用已核Go1.27.3及离线模块缓存）
node tools/repair129/test-frontend-transactions.cjs --source <源码根目录> --out <全新JSON>（需要本地Playwright/Edge；所有文件和Office桥接截获）
```

### UI-28-01 Esc提交且解除自动名绑定

**代码：**`frontend/dist/js/editor.js:文字keydown/finishEditing`。

**旧证据：**旧DOM三次改自动名按Esc保改字且gen被删，结构再变不再失效；清空Esc也独立复现。

**证据引用：**FRONT74、FRONT-SUM、IDENTITY52。**结论：**已完成代码修复并有对应后台验证；不据此宣称实机全面通过。

```text
node tools/repair129/test-frontend-transactions.cjs --source <源码根目录> --out <全新JSON>（需要本地Playwright/Edge；所有文件和Office桥接截获）
node tools/repair129/test-chem-identity.mjs --out <全新JSON>
```

### TEST-28-03 过宽中文变体合并不同含义

**代码：**`tools/naming-acceptance/classify.mjs:ZH_RULES/轴描述符处理`。

**旧证据：**期望甲酚/实际甲醇被旧分类器判variant；未据轴门槛声称产品丢了可表达构型。

**证据引用：**TOOLS138、TOOLS-OLD、REVIEWED。**结论：**已完成代码修复并有对应后台验证；不据此宣称实机全面通过。

```text
node tools/repair129/test-acceptance-tools.mjs --source=<源码根目录> --out=<全新目录>（离线OPSIN案例另需本地Java/JAR）
```

## 原始证据索引与口径

路径相对于本轮`work/repair129`证据根目录；交付证据包按最终清单映射，文件SHA便于精确定位。统计中的“检查”不能相加为分子数或20项实机通过数。74项完整前端绑定freeze2；freeze3补3项及全新8组E01，不改记原身份。普通/desktop Go是两种构建条件，各64顶层/114含子/2包，不重复相加；首次本机HTTPS连接受限日志和后续同断言放行日志保留。

- **FRONT74**：`frontend-evidence/final-frozen74.json`，SHA-256 `03012b96a80d0fdb8e6d4fb8b8a6f09471f77d66dccc7fe5cd0a868c04db5e17`。真实隔离前端、截获桥接，74/74；绑定freeze2，不能改记freeze3
- **FRONT3**：`frontend-evidence/final-freeze3-activity-output.json`，SHA-256 `815c4babf222b0597ecca241028a4ec0d6795362b602a84676d2d1f63ea04636`。freeze3补跑活动输入SVG/图片/Ctrl+J三项3/3
- **FRONT-SUM**：`frontend-evidence/frontend-final-summary-complete.json`，SHA-256 `f65645115030b0cecf84e5d59d3ca933979eeb93213eab930302a9b58a56bf15`。最终分层汇总；包含旧目标24不满足/9控制、26原保护及56 OLE-27-01
- **IMPORT145**：`import-export-evidence/freeze3-final/results.json`，SHA-256 `aa476d75c2e08bae3a255f2ff1bd014753b7a6f08911fb15a1ac544585cf567a`。最终145/145；IMPORT01为54、IMPORT02为42、EXPORT01为49
- **IMPORT-OLD**：`import-export-evidence/baseline128-matching-final/results.json`，SHA-256 `4436a75a44664f79d6b01996bee99991f67d128cc9b08daacad73be195363690`。同145条件旧版91不满足；不是旧版产品通过91项
- **TOOLS138**：`acceptance-evidence/freeze2-final/results.json`，SHA-256 `75b3c38b30eef20602dbb180f8a1aa92f026765232f1413c81b897a77f2ba22d`。TEST01为9、TEST02为120、TEST03为9，共138/138；工具源码后续未改变
- **TOOLS-OLD**：`acceptance-evidence/baseline128/results.json`，SHA-256 `5aeffcdabbb38b8bf55412a1a0ffa24d844b34e3e1c46e272da62679e33baccf`。同138条件旧版61不满足；故意错误输出是夹具，不是产品曾输出该答案
- **CHEM1526**：`chem-evidence/after-rule8-annotated-C-boundary.json`，SHA-256 `670ead9cf910e41576bd859f341b76917457b7495f14d416402e4da1eb3f248f`。1526/1526，19个合并场景；42成名输入条目/36规范图
- **CHEM-OLD**：`chem-evidence/before-rule8-test-hashed.json`，SHA-256 `19ca66e1de59220991e42fdd134f0f7ee7bedd09aabbac97abb317b45b1a9aa8`。同1526条件旧版224不满足；最初1522/220也保留
- **ISO32**：`chem-evidence/isotope-opsin-rule8.json`，SHA-256 `a54c5204c7ef1eb448768c9693abcad11da469c3130fb5242962310c25d3c6b1`。32个实际英文候选OPSIN精确对应，768重排零差；不是PIN或中文证明
- **ISO-OLD**：`chem-evidence/isotope-opsin-before.json`，SHA-256 `387cb574801c2060164b237ac154656e41199b197b4d6e16c755876a61b36552`。同32图旧实际名称30个图不同、2精确对应
- **IDENTITY52**：`chem-evidence/identity-migration.json`，SHA-256 `f53cce010e671a708a2f3e33ee3af4da7136de4f50c74aab070481cd4e35e2a9`。6个真实旧引擎序列化文件，52当前identity/History/ready检查；非旧EXE生成
- **BACKEND**：`backend-evidence/backend-repair129-results.json`，SHA-256 `45f3ad0d0d8661d76c252e90c4ed4f347573b53ea5abbc20cc1bfe560899f648`。旧5个顶层PASS只表示复现缺陷；新14顶层/40含子pass、0fail/skip，Go1.27.3
- **GO-FINAL**：`backend-evidence/full-Go-freeze3-summary.json`，SHA-256 `a9ceb7f333ce36658add29340207b839afba01ae628d31f4c9c7403dd65c8cf6`。最终普通及desktop各64顶层/114含子、2包pass；非相加128/228个独立测试，vet exit0
- **M0-FINAL**：`chem-evidence/final-freeze3/summary.json`，SHA-256 `96a6f6f32ee19fc41bafeb91463baba3db43bbb83a4be8f9ef1e76e3a67f1807`。冻结3、932产品前后不变；824条/822图，固定1630/574/3145零失败，complete=false
- **REFERENCE**：`source/OpenDraw/tools/repair129/reference-repair-original-fields.json`，SHA-256 `f0c411bbf9d301507213096b71657aa5732968060b0803cba492d9985359a0e9`。仅恢复已有CCS引用字段/旧pending时态，化学预期/备选/角色/输入不改
- **FIXED**：`fixed-regressions/results.json`，SHA-256 `0bb90f1f7727f66de17041f92426f5e92e1446019545039d25893d43dc3bef6d`。此前固定回归原结果，保留V3000和T39初次失败及盐351两项失败
- **REVIEWED**：`reviewed-regressions/results.json`，SHA-256 `8cbf85043a894d83d0d06bd0acca3499caea7afcb596439c72feb634c83e206a`。两处有依据合同修订后132/132与47/47；旧盐351相同两失败保留
- **TOOLCHAIN**：`toolchain/verified-toolchain.json`，SHA-256 `5e5fc6cf0a2749879c8fb3f7d06ffe4d6b6b36f893aad72ec3274b53c206744e`。官方归档SHA匹配、实际Go1.27.3便携编译器；未改全局环境
- **BINARY**：`binary-source-binding.json`，SHA-256 `b74b0c90167c39020779bee95a28713d527a33b05ad164a0233a8a7c2b432c56`。候选EXE静态指纹、Go元信息及45前端资产完整字节核验；不是执行EXE

## 仍保留的限制与资料纠正

- 正式5项中文、原13池3项P双语及另3项B中文、增强关系/丰度模型等不扩范围。
- 824条/822图，不是全部900通过；分类器自测不等于引擎结构扰动。
- 盐351检查仍2个labelled-bicarbonate旧新相同失败，独立规范未决；不认证任一方或放宽期望。
- 芳香136结构265读取式正确但21canonical差异仍在，不宣称结构往返全部正确。
- Office常规双击实际启动路径、最终显示与持久数据、DPI与诊断清理的桌面验收进行中，最终结果见外部交付报告。

- 16个共享CCS引用字段恢复、17条当前pending时态纠正，121已有引用不扣，未认证全部553中文。
- 分类器反例字符串自测与实际语义保持重排/真实结构扰动分开。
- AND/OR仍是模型限制，只增加逐次输出确认；已核对不恢复分组，不新增不完整模型。
- PubChem尾部解码点段小范围校验；无任意主机/实际越界利用证据。

SDF data-only坏记录应按原序号报告、T39不携轴信息改为unconfirmed，两条测试合同修订见`tools/repair129/changed-test-expectations.json`；首次失败保留，未迁就实际输出更改命名预期。

E01最终后台链路已实际完成：8结构/16名，capture `033f2fa68782a5f3012814cb3509e1568e985845892adc7f80be187038829f68` → Windows内存存储 `483c6a00a14ad8e7186879a041676f2656c29f31a085fb838bb611acbea662e2` → 实际前端reload `63ea019fdc5377fa287229138fb78763b7ade0fe80562ef3f4b48f0b130c1107`，stale0、8个Dual和frame保持。无EXE、系统剪贴板或Office操作，不能代替普通双击链路。

官方安全资料只支持旧工具链受影响和新受支持工具链升级，不声称已经发生泄露或做了完整漏洞扫描。中文规则推导、PDF章节/印刷页及非PIN边界见`repair129-chemical-fixes.md`，不把候选名当书中唯一逐字例名。

[Go漏洞原文](https://pkg.go.dev/vuln/GO-2026-4340) · [官方下载](https://go.dev/dl/) · [Go安全](https://go.dev/doc/security/) · [Save](https://learn.microsoft.com/en-us/windows/win32/api/objidl/nf-objidl-ipersiststorage-save) · [SaveCompleted](https://learn.microsoft.com/en-us/windows/win32/api/objidl/nf-objidl-ipersiststorage-savecompleted) · [IsDirty](https://learn.microsoft.com/en-us/windows/win32/api/objidl/nf-objidl-ipersiststorage-isdirty) · [Close](https://learn.microsoft.com/en-us/windows/win32/api/oleidl/nf-oleidl-ioleobject-close)

导入、Unicode、验收工具及工具链的简明实现和复验合同见[专项说明](repair129-import-export-acceptance-toolchain.md)。
