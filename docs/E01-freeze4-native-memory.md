# E01 后续冻结：八例真实前端至Windows原生内存存储

本次已针对新的产品冻结清单重新实跑。OpenDraw1.0.28、命名规则7，清单`product-freeze-rule7-4.json` SHA-256 `ff0a949a69a01a5e61b2293b1355b84600ed1437613999656e0633c8a8a0d998`。采集前后核对全部931个产品文件，均为0差异。冻结3的五例验证及其原证据保留，不改写、不用于代替本次新源码验证。

原五例保留：酯单键O位¹⁸O、P/C两个指定中心、复合N/N′上标、¹³C氰根盐、F04中文λ⁶氮烷母体。追加三例的双语预期在产品探测之前独立冻结，保存于`testdata/ole/naming-major-extra-independent-gold.json`：

| 结构 | 英文预期 | 中文预期 |
| --- | --- | --- |
| P3中央单甲酯 | O³-methyl tetrahydrogen triphosphate | 三磷酸四氢-O³-甲酯 |
| 单个显式³¹P全四甲酯 | tetramethyl (1-³¹P)diphosphate | (1-³¹P)二磷酸四甲酯 |
| 两P、实际PH1的混合图 | methyl [(dimethoxyphosphoryl)oxy]phosphinate | [(二甲氧基膦酰基)氧基]次膦酸甲酯 |

P3甲酯连接中央P3，实际OH分布2/0/2，四个酸H都保留在末端；依据IUPAC2013 P67.2及CCS2017印229–230、428–429。³¹P例依P82.5.2在原母体对称消除后给标记P位次1，依P82.2及CCS印441–442把核素前缀放在二磷酸部分之前；不能因³¹P是天然主要核素而删去已指定标签。

PH1图按P15.1、P42.3–42.4、P67.1.2.4.2及中文印147–148的次膦酸母体构造：以实际带PH1的P为H2P(O)(OH)母体，仅替一个骨架H为完整O–P片段，再甲酯化独一OH。保留下一个P–H，最终PH1/OH0；不能将P–H移到氧。远端P的oxo1、OMe2和桥氧全部保留。这里仅主张经过独立核对的一般系统名，非该书逐例或PIN。官方P67.3.1页中公式与phosphonate普通取代操作冲突的旧原名不作为可接受别名。

三份独立冻结原始记录的SHA写入测试数据，且采集结果记录该测试数据自身SHA。测试预期没有从本次产品生成结果倒写。本次是公开开发后的闭环复验，不是新盲测或新增正式900样本。

本次使用新证据目录，重新实际调用App.generateNames中英文两次、App.embedPayload，采集八个结构的16条自动名称，均与专项独立预期精确一致；页面错误0。采集记录全部40个本地JS模块SHA，原生存储报告与回载报告的40项相同。复制这次真实采集文件到测试夹具后，实际执行Windows Go原生内存IStorage保存/回读及工作副本commit，八例均转换为EMF+Dual，JSON与存储预览字节一致、物理图框保留。之后以本次Go实际回读数据调用App.startEmbedded回载，16条自动名称均未过期，文档规范化内容一致、页面错误0。没有复用冻结3采集文件。

实际执行命令（任务根目录）：

```powershell
& 'work/major128/e01-evidence/run-frozen-native.ps1' `
  -FreezeManifest 'work/major128/product-freeze-rule7-4.json' `
  -RunDirectory 'work/major128/e01-evidence/freeze4'
```

便携Go1.24.7及既有本地模块缓存，GOPROXY/GOSUMDB关闭。全Go结果为48个顶层测试通过，含子测试72项通过，2包通过，stderr0字节。另2项跳过，不计通过：TestPreviewConversionProof未选local actual-PPT fixture，TestPreviewCacheProof未选local output。原始跳过输出保留在汇总与完整JSONL日志。

本次证据`e01-evidence/freeze4/summary.json` SHA-256 `106282a7d466c8cff7f219efefa37ae2c129c37b854ccc94c7feea61d1b313af`。交付测试夹具`testdata/ole/naming-major-payload.json`与本次真实采集文件SHA一致：`637151e8bf7ea8e4419b11c2a40e0e4e9ce2c72ee9f7099e495f6f23526e622a`。独立追加预期文件SHA为`83f70b34f3e72db248603fb77a3849fc90b760a8e18ea1b491b2e36575b8393d`。其余日志、回读数据、测试脚本和前后产品清单核对记录的SHA均在summary中。

实跑范围仅为隐藏本地浏览器真实前端和Windows原生内存存储，没有启动任何EXE或操作真实桌面、Office、注册及系统剪贴板。不能替代普通关联、Office插入/双击/保存重开或Windows缩放。八例Dual成功仅证明本次记录的转换、存储和图框检查，不是对任意字形、字体、布局的量化视觉保证。EXE构建及真实Office证据另行记录。
