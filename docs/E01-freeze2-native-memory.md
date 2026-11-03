# 第二次冻结：实际前端与Windows内存存储闭环

本次针对产品1.0.28/规则7的第二次冻结重新采集，未复用第一次冻结的载荷。931个产品文件在运行前后逐个核对SHA256，均与冻结清单相同。冻结清单SHA256为`5ac802b9f391c0684a3ef63ac1a37112e11b2d5e69311ed69826279f5ef9ced2`。

从真实`App.generateNames`和`App.embedPayload`取得四组实际中英名称及EMF/JSON：酯氧O18、P/C双中心指定构型、复合N/N′上标位次、无机13CN盐。载荷记录全部40个前端JS模块的SHA256，覆盖拆分的离子、P/B/Si及环规则。复制到源码自包含夹具`testdata/ole/naming-major-payload.json`后逐字节核对，夹具SHA256为`0ca4b3119482aa429d4f4d7bc87ff9c8488dfd66213fee616b64ccf6902c41b2`。

完整Windows Go测试实际运行`go test ./... -json -count=1`，其中`TestNamingFrontendPayloadInMemory`把这四组真实载荷送入产品预览转换、内存IStorage和工作副本提交，再读回新JSON。四例均为EMF+Dual；JSON与存储预览逐字节一致，物理框保持。随后在新的隐藏前端经真实`App.startEmbedded`重载同一Go结果，四例八个自动名称完整保留、无过期名、页面错误0，保存对象与规范化原文档一致。

Go完整套件48个顶层测试通过，含子测试68项通过、两个包通过，stderr为空。`TestPreviewConversionProof`、`TestPreviewCacheProof`因为本次未指定其本地实际PPT证明参数而跳过，未计为通过。此前测试自身的COM线程绑定问题已改成在每个`t.Run`的实际调用线程中初始化和释放COM；第一次冻结的失败、修正及20次重复记录保留，不能抹掉后只展示通过。

复跑入口：

```
node tools/test_naming_native_payload.cjs capture <新的采集目录>
```

核对并授权更新测试夹具后，设置`OPENDRAW_NAMING_PAYLOAD_OUTPUT`为新的输出JSON路径，运行：

```
go test ./... -json -count=1
node tools/test_naming_native_payload.cjs reload <新的重载目录> <Go输出JSON>
```

此证明是隔离的真实前端加Windows原生内存存储/缓存链路。没有操作真实EXE窗口、Word/PPT、注册或系统剪贴板；不能替代Office插入、双击编辑、宿主写回及Windows缩放的集中实测。四个预览转换成功也不代表任意字体和布局均可转换。真实桌面验证另列。
