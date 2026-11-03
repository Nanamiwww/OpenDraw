# E01 冻结3：真实前端至Windows原生内存存储

产品OpenDraw1.0.28、命名规则7。冻结清单`product-freeze-rule7-3.json` SHA-256 `faeb24ff835ad6f7b13a5fb3c07ede95ce1c018bc5d4f0d745df260b6e9184b2`。本次重新采集和全Go测试前后，931个产品文件均核对0差异。冻结1、冻结2及其旧四例证据保留，不据新结果改写旧证据归属。

原有四例完整保留：酯单键O位¹⁸O、P/C两个指定中心、复合N/N′上标、¹³C氰根盐。追加第五例`CN(C)S(=O)(=O)NC`，独立预期为：

- `N,N,N′-trimethylsulfuric diamide`
- `二甲基[(甲基氨基)二氧亚基-λ⁶-硫烷基]氮烷`

追加例预期先从`normative-gap-review/review-and-independent-gold.json`及开发`f04-oracles.json`、`f04-cn-nparent-independent.json`读取，再写入检查脚本；没有根据本次产品输出生成预期。中文依据CCS2017印251第6.6.2.1及印242氮母体构名示例，结合所引λ价态、基团和排序规则组合。英文沿IUPAC2013 P-67.1.2.6.1 sulfuric diamide路径，未把中文氮烷反译为英文别名。该例是已公开开发复验，不是新增盲测；只主张一般系统名，非原文逐例或PIN。

五例均实际调用App.generateNames中英文两次及App.embedPayload，所有40个本地JS模块哈希写入采集文件。生成10名，页面错误0。把本次真实采集文件复制到测试夹具后，Windows Go使用原生内存IStorage实际保存/读取、工作副本commit；五例均为EMF+Dual，JSON及存储预览字节一致、图框保留。之后使用这次Go回读数据，实际调用App.startEmbedded重新加载五例，10名nameStale均为null，文档规范化内容一致、页面错误0。

执行命令（任务根目录）：

```powershell
& 'work/major128/e01-evidence/run-frozen-native.ps1' `
  -FreezeManifest 'work/major128/product-freeze-rule7-3.json' `
  -RunDirectory 'work/major128/e01-evidence/freeze3'
```

脚本依次执行真实前端capture、已授权测试夹具更新、离线`go test ./... -json -count=1`、实际startEmbedded reload及前后全部产品哈希核对。便携Go1.24.7、既有本地模块缓存，GOPROXY/SUMDB关闭。浏览器为隐藏Edge，仅允许本地测试服务。

全Go结果：48个顶层测试通过，含子测试69项通过，2包通过。TestPreviewConversionProof、TestPreviewCacheProof因未选本地proof输入/输出参数跳过，明确不计通过。stderr0字节。

最终证据`e01-evidence/freeze3/summary.json` SHA-256 `0fc2a66ee468c1d95ecd79ee319cdb68ceaa68d9c513f90bd7be7d35f38fc29e`。当前`testdata/ole/naming-major-payload.json`与实际采集文件SHA一致：`d20238d903567c9dab192e3b31c679e9f2bbdd9f4fd02cc50ad6fd6a3380d5f9`。各JSON/日志及测试文件哈希在summary中。

本证明仅为隔离真实前端加Windows原生内存存储/缓存链路，没有操作真实EXE、Word/PPT、注册或系统剪贴板。它不替代Office GUI插入、双击、宿主写回、保存重开或Windows显示缩放。五例成功也不证明任意字体、布局或结构均能平滑转换。真实桌面证据及普通关联失败分别记录。
