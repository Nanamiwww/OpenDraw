# 命名验收报告（OpenDraw 1.0.25）

生成：2026-10-30。引擎 OpenDraw 1.0.25，对照 OpenDraw 1.0.24（同一验收集、同一判定文件、同一 OPSIN 存档，用 1.0.24 的源码逐条重跑）。判定 tools/naming-acceptance/judgements.json，OPSIN 反解析存档 opsin-expected.json / opsin-engine.json，分类器 classify.mjs（负例测试 classifier-test.mjs）。

计数口径：

- 成功 = 与期望名一致，或另一种有规则依据的正确写法（“变体”，下文逐条写明依据）。英文名另要求 OPSIN 把引擎给出的名称解析回原结构（不能解析的计为未确认）；引擎名与期望名不同时，OPSIN 解析为同一结构也不自动算成功，须有写明依据的变体规则或逐条判定。
- 拒绝 = 不给名称并说明原因。“应拒绝”（括号内）是验收集里本就要求拒绝的样本（如配位化合物、聚合物），单独列出。
- 未确认 = 给了与期望不同、尚未判定的名称；英文名 OPSIN 不能解析的也计为未确认；中文期望名缺失的计为未确认。
- 错名 = 判定为错误的名称、OPSIN 解析为另一结构的英文名、应拒绝而给了名称。变体规则不能覆盖结构冲突：OPSIN 解析为另一结构的一律计为错名。
- 不适用 = 期望名表达了输入无法携带的信息（如 SMILES 不能表达的 rel 分组）。

## 一、固定集 set-v1（1210 个结构，逐条与 1.0.24 对照）

四名独立编写者按 IUPAC 2013 与 CCS 2017 写出期望名、合并去重后冻结的原有验收集（1.0.24 起使用）。本版不修改条目。

| 语言 | 1.0.24 | 1.0.25 | 逐条变化（1.0.24 → 1.0.25） |
|---|---|---|---|
| 英文 | 成功 1031，拒绝 134，应拒绝 32，未确认 8，错名 0，不适用 5 | 成功 1148，拒绝 11，应拒绝 32，未确认 14，错名 0，不适用 5 | 拒绝→成功 117，拒绝→未确认 6 |
| 中文 | 成功 1017，拒绝 155，应拒绝 32，未确认 1，错名 0，不适用 5 | 成功 1138，拒绝 22，应拒绝 32，未确认 13，错名 0，不适用 5 | 拒绝→成功 121，拒绝→未确认 12 |

- 英文退步（1.0.24 成功、1.0.25 不成功）：0；两版都成功但名称写法改变：1
  - C0295：2,2′-bi-1,3-thiazole → 2,2′-bi(1,3-thiazole)
- 中文退步（1.0.24 成功、1.0.25 不成功）：0；两版都成功但名称写法改变：2
  - C0295：2,2′-联-1,3-噻唑 → 2,2′-联(1,3-噻唑)
  - B0191：4-(羟基氨亚基)环己-2,5-二烯-1-酮 → 4-(羟氨亚基)环己-2,5-二烯-1-酮

| 层 | 类别 | 数 | 英文 成功 / 拒绝（+应拒绝）/ 未确认 / 错名 | 中文 成功 / 拒绝（+应拒绝）/ 未确认 / 错名 | 1.0.24 成功（英 / 中） |
|---|---|---|---|---|---|
| 1 | 链（烷、烯、炔与常见基团） | 127 | 127 / 0 / 0 / 0 | 127 / 0 / 0 / 0 | 127 / 123 |
| 2 | 碳环与苯环 | 95 | 95 / 0 / 0 / 0 | 94 / 1 / 0 / 0 | 95 / 93 |
| 3 | 常见单环杂环 | 117 | 117 / 0 / 0 / 0 | 117 / 0 / 0 / 0 | 117 / 117 |
| 4 | 其他单杂环（Hantzsch–Widman） | 65 | 65 / 0 / 0 / 0 | 63 / 2 / 0 / 0 | 65 / 63 |
| 5 | 部分氢化、加成氢、内酯 / 内酰胺 | 84 | 84 / 0 / 0 / 0 | 84 / 0 / 0 / 0 | 84 / 84 |
| 6 | 多个环、环与链 | 101 | 101 / 0 / 0 / 0 | 100 / 0 / 1 / 0 | 101 / 94 |
| 7 | 环集合（联环） | 42 | 42 / 0 / 0 / 0 | 42 / 0 / 0 / 0 | 37 / 37 |
| 8 | 稠环 | 114 | 114 / 0 / 0 / 0 | 114 / 0 / 0 / 0 | 109 / 109 |
| 9 | 桥环、螺环 | 76 | 74 / 0 / 2 / 0 | 76 / 0 / 0 / 0 | 72 / 74 |
| 10 | 大环 | 22 | 22 / 0 / 0 / 0 | 22 / 0 / 0 / 0 | 22 / 22 |
| 11 | 更多官能团（酰卤、酸酐、亚胺、肟、脲、胍等） | 104 | 98 / 4 / 2 / 0 | 96 / 7 / 1 / 0 | 76 / 74 |
| 12 | 含硫官能团 | 62 | 57 / 4 / 1 / 0 | 53 / 9 / 0 / 0 | 55 / 50 |
| 13 | 磷、硼、硅 | 43 | 42 / 1 / 0 / 0 | 41 / 1 / 1 / 0 | 0 / 0 |
| 14 | 立体 | 52 | 41 / 0 / 6 / 0（不适用 5） | 47 / 0 / 0 / 0（不适用 5） | 41 / 47 |
| 15 | 同位素、离子、两性离子、盐 | 45 | 40 / 2 / 3 / 0 | 33 / 2 / 10 / 0 | 1 / 1 |
| 16 | 天然产物与药物骨架 | 29 | 29 / 0 / 0 / 0 | 29 / 0 / 0 / 0 | 29 / 29 |
| 17 | 范围外（应拒绝） | 32 | 0 / 0（+32） / 0 / 0 | 0 / 0（+32） / 0 / 0 | 0 / 0 |
| 合计 |  | 1210 | 1148 / 11（+32） / 14 / 0（不适用 5） | 1138 / 22（+32） / 13 / 0（不适用 5） | 1031 / 1017 |

## 二、扩展集 set-ext-v1（1279 个结构：开发 980，保留 299）

本版新编的分层扩展集，覆盖层 21–39（磷 / 硼 / 硅、同位素、离子与盐、复杂环系、N–N / N–O / O–O / S–S 与复杂酯、立体、以及这些类别的组合）。五名编写者（PB 磷硼硅、IS 同位素与离子盐、RC 复杂环系、HL 杂原子连接与酯、SX 立体与组合）在不看、不运行本程序引擎的情况下写出 SMILES、英文期望名（IUPAC 2013 条文编号）、允许的英文变体及各自依据、中文期望名及依据类别；期望英文名经 OPSIN 反解析核对结构。条目按“骨架家族”哈希划分为开发集与保留集：开发与修正只用开发集；保留集在引擎冻结后运行，开发者与命名模块不读保留集条目，OPSIN 核对保留集引擎名时只回报计数。

### 开发集（980）

| 语言 | 1.0.24 | 1.0.25 | 逐条变化（1.0.24 → 1.0.25） |
|---|---|---|---|
| 英文 | 成功 156，拒绝 796，应拒绝 15，未确认 13，错名 0 | 成功 765，拒绝 143，应拒绝 15，未确认 57，错名 0 | 拒绝→成功 607，拒绝→未确认 46，未确认→成功 2 |
| 中文 | 成功 133，拒绝 821，应拒绝 15，未确认 11，错名 0 | 成功 649，拒绝 163，应拒绝 15，未确认 153，错名 0 | 拒绝→成功 515，拒绝→未确认 143，未确认→成功 1 |

- 英文退步（1.0.24 成功、1.0.25 不成功）：0；两版都成功但名称写法改变：0
- 中文退步（1.0.24 成功、1.0.25 不成功）：0；两版都成功但名称写法改变：0

| 层 | 类别 | 数 | 英文 成功 / 拒绝（+应拒绝）/ 未确认 / 错名 | 中文 成功 / 拒绝（+应拒绝）/ 未确认 / 错名 | 1.0.24 成功（英 / 中） |
|---|---|---|---|---|---|
| 21 | 磷（膦、氧化膦、膦酸 / 次膦酸 / 磷酸及酯） | 75 | 46 / 26（+2） / 1 / 0 | 38 / 26（+2） / 9 / 0 | 0 / 0 |
| 22 | 硼（硼酸、硼酸酯、硼烷、含硼环） | 62 | 53 / 7（+1） / 1 / 0 | 51 / 7（+1） / 3 / 0 | 0 / 0 |
| 23 | 硅（硅烷、硅醇、硅醚、硅氮、含硅环） | 68 | 56 / 8（+2） / 2 / 0 | 44 / 8（+2） / 14 / 0 | 0 / 0 |
| 24 | 同位素（²H、¹³C、¹⁵N、¹⁸O 等，多位点，与立体组合） | 62 | 57 / 1 / 4 / 0 | 58 / 1 / 3 / 0 | 0 / 0 |
| 25 | 有机正离子、负离子 | 51 | 33 / 15（+2） / 1 / 0 | 30 / 15（+2） / 4 / 0 | 0 / 0 |
| 26 | 两性离子 | 20 | 16 / 2 / 2 / 0 | 16 / 2 / 2 / 0 | 0 / 0 |
| 27 | 盐（显式记录） | 60 | 45 / 12（+2） / 1 / 0 | 37 / 12（+2） / 9 / 0 | 0 / 0 |
| 28 | 邻位稠合（非模板） | 68 | 65 / 0 / 3 / 0 | 59 / 2 / 7 / 0 | 12 / 12 |
| 29 | 邻位与迫位稠合 | 34 | 32 / 1（+1） / 0 / 0 | 24 / 1（+1） / 8 / 0 | 0 / 0 |
| 30 | 甾体与萜类骨架 | 19 | 19 / 0 / 0 / 0 | 18 / 0 / 1 / 0 | 6 / 6 |
| 31 | 桥环（von Baeyer、桥连稠环） | 34 | 22 / 11 / 1 / 0 | 19 / 11 / 4 / 0 | 0 / 0 |
| 32 | 多螺环与螺稠环 | 27 | 4 / 23 / 0 / 0 | 4 / 23 / 0 / 0 | 0 / 0 |
| 33 | 三个及以上的环集合 | 34 | 32 / 0（+1） / 1 / 0 | 32 / 0（+1） / 1 / 0 | 0 / 0 |
| 34 | N–N、N–O（肼、腙、偶氮、肟、N-氧化物等） | 58 | 46 / 1（+2） / 9 / 0 | 41 / 5（+2） / 10 / 0 | 3 / 4 |
| 35 | O–O、S–S（过氧化物、过氧酸、二硫化物、多硫烷） | 40 | 30 / 1（+1） / 8 / 0 | 26 / 4（+1） / 9 / 0 | 5 / 4 |
| 36 | 复杂酯与酰基化（原酸酯、缩醛、酰亚胺、氨基甲酸酯） | 50 | 45 / 1 / 4 / 0 | 32 / 9 / 9 / 0 | 36 / 27 |
| 37 | 母体选择（环与链、多个候选母体） | 31 | 31 / 0 / 0 / 0 | 26 / 2 / 3 / 0 | 30 / 17 |
| 38 | 立体（多中心、E/Z、杂原子、赝不对称、轴手性、rel/rac） | 93 | 63 / 20 / 10 / 0 | 62 / 20 / 11 / 0 | 53 / 57 |
| 39 | 组合（上述各类两两、三三组合） | 94 | 70 / 14（+1） / 9 / 0 | 32 / 15（+1） / 46 / 0 | 11 / 6 |
| 合计 |  | 980 | 765 / 143（+15） / 57 / 0 | 649 / 163（+15） / 153 / 0 | 156 / 133 |

### 保留集（299，引擎冻结后运行）

保留集首次运行之后，引擎改过两处，都不改变三个验收集的任何名称或判定（逐条比较；保留集只比较计数）：(1) 中文倍数词头后面的名称以数词开头时加括号（二(十二基)、丙-1,2,3-三醇三(十六酸)酯），修正“二十二基”“三十六酸酯”会被读成二十二基、三十六酸的歧义（在耗时测试的长链样本中发现）；(2) 四条拒绝说明改写，去掉“未核定”字样。分类器在保留集运行后改过两处（对三个验收集同样适用，并加了负例测试）：记录（盐）的立体单元数按各组分相加，使“只有一个立体单元时中文可不写位次”的规则也用于盐；新增中文规则 zh-axial-open（输入不携带轴构型时不写 M/P）。OPSIN 对保留集引擎名的核对在冻结后由独立的检查进程完成，只回报计数。

| 语言 | 1.0.24 | 1.0.25 | 逐条变化（1.0.24 → 1.0.25） |
|---|---|---|---|
| 英文 | 成功 42，拒绝 250，应拒绝 5，未确认 2，错名 0 | 成功 238，拒绝 32，应拒绝 5，未确认 24，错名 0 | 拒绝→成功 196，拒绝→未确认 22 |
| 中文 | 成功 36，拒绝 256，应拒绝 5，未确认 2，错名 0 | 成功 197，拒绝 38，应拒绝 5，未确认 59，错名 0 | 拒绝→成功 161，拒绝→未确认 57 |

- 英文退步（1.0.24 成功、1.0.25 不成功）：0；两版都成功但名称写法改变：0
- 中文退步（1.0.24 成功、1.0.25 不成功）：0；两版都成功但名称写法改变：0

| 层 | 类别 | 数 | 英文 成功 / 拒绝（+应拒绝）/ 未确认 / 错名 | 中文 成功 / 拒绝（+应拒绝）/ 未确认 / 错名 | 1.0.24 成功（英 / 中） |
|---|---|---|---|---|---|
| 21 | 磷（膦、氧化膦、膦酸 / 次膦酸 / 磷酸及酯） | 31 | 16 / 8（+2） / 5 / 0 | 15 / 8（+2） / 6 / 0 | 0 / 0 |
| 22 | 硼（硼酸、硼酸酯、硼烷、含硼环） | 5 | 1 / 1（+1） / 2 / 0 | 1 / 1（+1） / 2 / 0 | 0 / 0 |
| 23 | 硅（硅烷、硅醇、硅醚、硅氮、含硅环） | 16 | 14 / 0（+1） / 1 / 0 | 8 / 0（+1） / 7 / 0 | 0 / 0 |
| 24 | 同位素（²H、¹³C、¹⁵N、¹⁸O 等，多位点，与立体组合） | 18 | 15 / 0 / 3 / 0 | 14 / 0 / 4 / 0 | 0 / 0 |
| 25 | 有机正离子、负离子 | 19 | 15 / 4 / 0 / 0 | 14 / 4 / 1 / 0 | 0 / 0 |
| 26 | 两性离子 | 11 | 10 / 1 / 0 / 0 | 10 / 1 / 0 / 0 | 0 / 0 |
| 27 | 盐（显式记录） | 24 | 21 / 2（+1） / 0 / 0 | 17 / 3（+1） / 3 / 0 | 0 / 0 |
| 28 | 邻位稠合（非模板） | 11 | 11 / 0 / 0 / 0 | 10 / 0 / 1 / 0 | 4 / 4 |
| 29 | 邻位与迫位稠合 | 9 | 9 / 0 / 0 / 0 | 9 / 0 / 0 / 0 | 0 / 0 |
| 30 | 甾体与萜类骨架 | 21 | 20 / 0 / 1 / 0 | 18 / 0 / 3 / 0 | 0 / 0 |
| 31 | 桥环（von Baeyer、桥连稠环） | 5 | 2 / 2 / 1 / 0 | 2 / 2 / 1 / 0 | 1 / 1 |
| 32 | 多螺环与螺稠环 | 8 | 0 / 8 / 0 / 0 | 0 / 8 / 0 / 0 | 0 / 0 |
| 33 | 三个及以上的环集合 | 3 | 3 / 0 / 0 / 0 | 3 / 0 / 0 / 0 | 0 / 0 |
| 34 | N–N、N–O（肼、腙、偶氮、肟、N-氧化物等） | 34 | 33 / 0 / 1 / 0 | 25 / 0 / 9 / 0 | 1 / 1 |
| 35 | O–O、S–S（过氧化物、过氧酸、二硫化物、多硫烷） | 6 | 6 / 0 / 0 / 0 | 6 / 0 / 0 / 0 | 3 / 3 |
| 36 | 复杂酯与酰基化（原酸酯、缩醛、酰亚胺、氨基甲酸酯） | 16 | 15 / 0 / 1 / 0 | 11 / 2 / 3 / 0 | 4 / 3 |
| 37 | 母体选择（环与链、多个候选母体） | 19 | 18 / 0 / 1 / 0 | 14 / 1 / 4 / 0 | 17 / 12 |
| 38 | 立体（多中心、E/Z、杂原子、赝不对称、轴手性、rel/rac） | 18 | 11 / 4 / 3 / 0 | 11 / 4 / 3 / 0 | 9 / 10 |
| 39 | 组合（上述各类两两、三三组合） | 25 | 18 / 2 / 5 / 0 | 9 / 4 / 12 / 0 | 3 / 2 |
| 合计 |  | 299 | 238 / 32（+5） / 24 / 0 | 197 / 38（+5） / 59 / 0 | 42 / 36 |

**划分说明**：保留集按 `编写者部分:家族` 哈希划分，结果有 8 个家族标签（phosphoramidate、refuse-coordination、refuse-polymer、phenalene、naphthalimide、steroid-estrane、amine-oxide、nitrone）同时出现在开发集与保留集（不同编写者用了同名家族）。下表为排除这些家族后的“严格保留集”（282 个结构），只给计数：

| 语言 | 1.0.24 | 1.0.25 | 逐条变化（1.0.24 → 1.0.25） |
|---|---|---|---|
| 英文 | 成功 42，拒绝 235，应拒绝 3，未确认 2，错名 0 | 成功 224，拒绝 31，应拒绝 3，未确认 24，错名 0 | 拒绝→成功 182，拒绝→未确认 22 |
| 中文 | 成功 36，拒绝 241，应拒绝 3，未确认 2，错名 0 | 成功 188，拒绝 37，应拒绝 3，未确认 54，错名 0 | 拒绝→成功 152，拒绝→未确认 52 |

- 英文退步（1.0.24 成功、1.0.25 不成功）：0；两版都成功但名称写法改变：0
- 中文退步（1.0.24 成功、1.0.25 不成功）：0；两版都成功但名称写法改变：0

### 新增类别覆盖率（成功 / 该层结构数，不含应拒绝样本）

| 层 | 类别 | 开发集 英文 | 开发集 中文 | 保留集 英文 | 保留集 中文 |
|---|---|---|---|---|---|
| 21 | 磷（膦、氧化膦、膦酸 / 次膦酸 / 磷酸及酯） | 46/73（63.0%） | 38/73（52.1%） | 16/29（55.2%） | 15/29（51.7%） |
| 22 | 硼（硼酸、硼酸酯、硼烷、含硼环） | 53/61（86.9%） | 51/61（83.6%） | 1/4（25.0%） | 1/4（25.0%） |
| 23 | 硅（硅烷、硅醇、硅醚、硅氮、含硅环） | 56/66（84.8%） | 44/66（66.7%） | 14/15（93.3%） | 8/15（53.3%） |
| 24 | 同位素（²H、¹³C、¹⁵N、¹⁸O 等，多位点，与立体组合） | 57/62（91.9%） | 58/62（93.5%） | 15/18（83.3%） | 14/18（77.8%） |
| 25 | 有机正离子、负离子 | 33/49（67.3%） | 30/49（61.2%） | 15/19（78.9%） | 14/19（73.7%） |
| 26 | 两性离子 | 16/20（80.0%） | 16/20（80.0%） | 10/11（90.9%） | 10/11（90.9%） |
| 27 | 盐（显式记录） | 45/58（77.6%） | 37/58（63.8%） | 21/23（91.3%） | 17/23（73.9%） |
| 28 | 邻位稠合（非模板） | 65/68（95.6%） | 59/68（86.8%） | 11/11（100.0%） | 10/11（90.9%） |
| 29 | 邻位与迫位稠合 | 32/33（97.0%） | 24/33（72.7%） | 9/9（100.0%） | 9/9（100.0%） |
| 30 | 甾体与萜类骨架 | 19/19（100.0%） | 18/19（94.7%） | 20/21（95.2%） | 18/21（85.7%） |
| 31 | 桥环（von Baeyer、桥连稠环） | 22/34（64.7%） | 19/34（55.9%） | 2/5（40.0%） | 2/5（40.0%） |
| 32 | 多螺环与螺稠环 | 4/27（14.8%） | 4/27（14.8%） | 0/8（0.0%） | 0/8（0.0%） |
| 33 | 三个及以上的环集合 | 32/33（97.0%） | 32/33（97.0%） | 3/3（100.0%） | 3/3（100.0%） |
| 34 | N–N、N–O（肼、腙、偶氮、肟、N-氧化物等） | 46/56（82.1%） | 41/56（73.2%） | 33/34（97.1%） | 25/34（73.5%） |
| 35 | O–O、S–S（过氧化物、过氧酸、二硫化物、多硫烷） | 30/39（76.9%） | 26/39（66.7%） | 6/6（100.0%） | 6/6（100.0%） |
| 36 | 复杂酯与酰基化（原酸酯、缩醛、酰亚胺、氨基甲酸酯） | 45/50（90.0%） | 32/50（64.0%） | 15/16（93.8%） | 11/16（68.8%） |
| 37 | 母体选择（环与链、多个候选母体） | 31/31（100.0%） | 26/31（83.9%） | 18/19（94.7%） | 14/19（73.7%） |
| 38 | 立体（多中心、E/Z、杂原子、赝不对称、轴手性、rel/rac） | 63/93（67.7%） | 62/93（66.7%） | 11/18（61.1%） | 11/18（61.1%） |
| 39 | 组合（上述各类两两、三三组合） | 70/93（75.3%） | 32/93（34.4%） | 18/25（72.0%） | 9/25（36.0%） |

### 主要失败模式

开发集：

| 拒绝原因（引擎给出的说明） | 英文 | 中文 |
|---|---|---|
| 螺环的组分是稠环或桥环（如 spiro[环己烷-1,1′-茚]），本阶段暂不支持 | 24 | 24 |
| 含本阶段不支持的带电原子（如碳正离子、碳负离子、氧鎓、磷鎓） | 16 | 16 |
| 含磷、硅、硼的不饱和环，本阶段暂不支持 | 15 | 15 |
| 导入时丢失了相对 / 混合立体分组（AND / OR），不能给出确定的名称 | 15 | 15 |
| 含苯环的桥连稠环（如三蝶烯、吗啡烷骨架，需桥连稠环命名法），本阶段暂不支持 | 12 | 12 |
| 含本阶段不支持的负离子（如氮负离子、硫代羧酸根、羟胺负离子） | 7 | 7 |
| 含本阶段不支持的磷（如磷叶立德 P=C、P=N、五配位磷或带电磷氧化物） | 6 | 6 |
| 环中含带电或五价（λ⁵）的磷、硼原子，本阶段暂不支持 | 5 | 5 |
| 含重氮正离子、腈正离子等，本阶段暂不支持 | 5 | 5 |
| 含硫代磷酸、硫代膦酸及其酯，本阶段暂不支持 | 4 | 4 |
| 含 N 上带杂原子的胍，本阶段暂不支持 | 4 | 4 |
| 含多个同类的磷、硼主体（如双膦酸），本阶段暂不支持 | 3 | 3 |
| 含磷、硼含氧酸的酰卤、酰胺（氯替磷酸酯、氨基替膦酸等），本阶段暂不支持 | 3 | 3 |
| 环中含本阶段不支持的带电原子（如稠合位置的氮正离子） | 3 | 3 |
| 多元醇与不同酸形成的混合酯（中文写法），本阶段暂不给中文名 | 0 | 6 |
| 含 P–P、P–S、B–B 等键，本阶段暂不支持 | 2 | 2 |
| 含脒、亚氨酸酯、异脲等 C=N 衍生物，本阶段暂不支持 | 2 | 2 |
| 螺原子是杂原子，本阶段暂不支持 | 2 | 2 |
| 含硫酸酯、磺酰二胺等硫原子上有两个杂原子的结构，本阶段暂不支持 | 2 | 2 |
| 环亚基（中文写法） | 0 | 3 |
| 硫代酰胺的中文名称本阶段暂不给出，只给英文名 | 0 | 3 |
| 含不支持的元素：Se | 1 | 1 |
| 含带杂原子取代基的磷正离子、硼负离子或磷氧化物，本阶段暂不支持 | 1 | 1 |
| 无法用指示氢、加成氢或氢化前缀表示这个环系的氢化状态 | 1 | 1 |
| 含磺酸酐或 S–O–杂原子结构，本阶段暂不支持 | 1 | 1 |
| 含氰酸酯、氰胺、卤化氰等碳酸衍生物，本阶段暂不支持 | 1 | 1 |
| 含同位素标记，标记位于本阶段无法写出同位素描述符的位置（如酯基氧、连接基团中的杂原子） | 1 | 1 |
| 含连有杂原子的氮正离子（如肼正离子、N-氨基吡啶正离子），本阶段暂不支持 | 1 | 1 |
| 含连在杂原子上的硝基（如 N-硝基），本阶段暂不支持 | 1 | 1 |
| 二酰基过氧化物（过氧酸酐）在 CCS 2017 中无对应写法，本阶段只给英文名 | 0 | 2 |
| 含硫代酸、硫代酸酐等与硫相连的羰基结构，本阶段暂不支持 | 1 | 1 |
| 混合酯需要位次（中文写法），本阶段暂不给中文名 | 0 | 2 |
| 含多个碳酸酯或氨基甲酸酯基，本阶段暂不支持 | 1 | 1 |
| 磷原子上的构型与其他立体单元同时出现（需要位次），本阶段暂不支持 | 1 | 1 |
| 含价态异常的硫（六价硫只支持砜、磺酰基） | 1 | 1 |
| 环中含本阶段不支持的元素：B | 1 | 1 |
| 该环系的中文名称本阶段暂不给出 | 0 | 1 |
| 环与链的母体选择（中文命名原则不采用“环优先于链”），本阶段暂不给中文名 | 0 | 1 |
| N-取代的氨基羰基（中文写法） | 0 | 1 |
| 混合碳酸酯或醇部分较复杂（中文写法），本阶段暂不给中文名 | 0 | 1 |

英文未确认的构成：名称与期望不同、OPSIN 解析回同一结构但尚无规则依据判为变体 40；OPSIN 不能解析 17（OPSIN 不支持的写法：后缀内同位素描述符如 methan(²H)ol、赝不对称 r/s、多元醇混合酯如 ethane-1,2-diyl acetate benzoate、diazenedicarboxylate）；其他 0。
中文未确认的构成：名称与期望不同、尚无判定 136；期望名缺中文 17。

保留集（只给按原因汇总的计数）：

| 拒绝原因（引擎给出的说明） | 英文 | 中文 |
|---|---|---|
| 螺环的组分是稠环或桥环（如 spiro[环己烷-1,1′-茚]），本阶段暂不支持 | 8 | 8 |
| 含本阶段不支持的负离子（如氮负离子、硫代羧酸根、羟胺负离子） | 5 | 5 |
| 含亚磺酸及其衍生物（亚砜以外的 S=O），本阶段暂不支持 | 3 | 3 |
| 含磷、硅、硼的不饱和环，本阶段暂不支持 | 2 | 2 |
| 含带杂原子取代基的磷正离子、硼负离子或磷氧化物，本阶段暂不支持 | 2 | 2 |
| 含本阶段不支持的带电原子（如碳正离子、碳负离子、氧鎓、磷鎓） | 2 | 2 |
| 含苯环的桥连稠环（如三蝶烯、吗啡烷骨架，需桥连稠环命名法），本阶段暂不支持 | 2 | 2 |
| 导入时丢失了相对 / 混合立体分组（AND / OR），不能给出确定的名称 | 2 | 2 |
| 指定了构型的立体单元位于无法写出描述符的位置（如硫、氮原子或稠环内的双键），本阶段暂不支持 | 1 | 1 |
| 含本阶段不支持的磷（如磷叶立德 P=C、P=N、五配位磷或带电磷氧化物） | 1 | 1 |
| 环中含带电或五价（λ⁵）的磷、硼原子，本阶段暂不支持 | 1 | 1 |
| 含磷、硼含氧酸的酰卤、酰胺（氯替磷酸酯、氨基替膦酸等），本阶段暂不支持 | 1 | 1 |
| 含多个同类的磷、硼主体（如双膦酸），本阶段暂不支持 | 1 | 1 |
| 含硫酸酯、磺酰二胺等硫原子上有两个杂原子的结构，本阶段暂不支持 | 1 | 1 |
| 多元醇与不同酸形成的混合酯（中文写法），本阶段暂不给中文名 | 0 | 2 |
| 环亚基（中文写法） | 0 | 2 |
| 两个以上有机正离子的盐（中文写法），本阶段暂不给中文名 | 0 | 1 |
| N-取代的氨基羰基（中文写法） | 0 | 1 |

英文未确认的构成：名称与期望不同、OPSIN 解析回同一结构但尚无规则依据判为变体 21；OPSIN 不能解析 3；其他 0。
中文未确认的构成：名称与期望不同、尚无判定 55；期望名缺中文 4。

## 三、耗时（Node 22，本机，单位 ms：中位数 / 95% 分位 / 最大）

“前置结构分析”= 从画布模型得到命名输入（读入、价态检查、RDKit CIP 立体标记、成组）；“命名”= 引擎本身。整个界面操作的耗时见 docs/naming-scope.md 与页面测试。

| 验收集 | 结构数 | 前置结构分析 | 英文命名 | 中文命名 |
|---|---|---|---|---|
| 固定集 | 1210 | 1.5 / 5.9 / 188.3 | 0.5 / 2.6 / 42.0 | 0.3 / 2.6 / 14.0 |
| 扩展集开发 | 980 | 2.2 / 7.9 / 220.0 | 0.7 / 5.6 / 38.5 | 0.5 / 4.9 / 25.4 |
| 扩展集保留 | 299 | 2.7 / 9.8 / 180.8 | 0.8 / 6.2 / 87.5 | 0.6 / 6.0 / 19.5 |

## 四、逐条清单

### 固定集

#### 英文错名（0）

无。

#### 中文错名（0）

无。

#### 拒绝（期望给出名称的样本）（22）

| 编号 | 类别 | SMILES | 期望（英文） | 英文 | 中文 |
|---|---|---|---|---|---|
| A0128 | 2-cycloalkane | `CCCCCCC1CC1` | hexylcyclopropane | hexylcyclopropane | 环与链的母体选择（中文命名原则不采用“环优先于链”），本阶段暂不给中文名 |
| C0050 | 4-dioxole | `CC1(C)OC=CO1` | 2,2-dimethyl-2H-1,3-dioxole | 2,2-dimethyl-2H-1,3-dioxole | 该环系的中文名称本阶段暂不给出 |
| C0051 | 4-dioxine | `CC1=C(C)OC=CO1` | 2,3-dimethyl-1,4-dioxine | 2,3-dimethyl-1,4-dioxine | 该环系的中文名称本阶段暂不给出 |
| B0113 | 11-imide | `BrN1C(=O)CCC1=O` | 1-bromopyrrolidine-2,5-dione | 含连在氮、氧等原子上的卤素，本阶段暂不支持 | 含连在氮、氧等原子上的卤素，本阶段暂不支持 |
| B0151 | 11-urea | `NC(=N)O` | carbamimidic acid | 含脒、亚氨酸酯、异脲等 C=N 衍生物，本阶段暂不支持 | 含脒、亚氨酸酯、异脲等 C=N 衍生物，本阶段暂不支持 |
| B0169 | 11-guanidine | `C(=NC1CCCCC1)=NC1CCCCC1` | N,N′-dicyclohexylmethanediimine | 含 O=C=O、C=C=O（烯酮）等累积双键结构，本阶段暂不支持 | 含 O=C=O、C=C=O（烯酮）等累积双键结构，本阶段暂不支持 |
| B0171 | 11-carbonate | `CCOC(=O)OC` | ethyl methyl carbonate | ethyl methyl carbonate | 混合碳酸酯或醇部分较复杂（中文写法），本阶段暂不给中文名 |
| B0174 | 11-carbonate | `CC(C)(C)OC(=O)OC(=O)OC(C)(C)C` | di-tert-butyl dicarbonate | 含碳酸衍生物的酸酐，本阶段暂不支持 | 含碳酸衍生物的酸酐，本阶段暂不支持 |
| B0179 | 11-carbamate | `CNC(=O)Oc1cccc2ccccc12` | naphthalen-1-yl methylcarbamate | naphthalen-1-yl methylcarbamate | 酯的醇部分较复杂（中文写法），本阶段暂不给中文名 |
| B0194 | 11-peroxide | `O=C(OOC(=O)c1ccccc1)c1ccccc1` | dibenzoyl peroxide | benzoic peroxyanhydride | 二酰基过氧化物（过氧酸酐）在 CCS 2017 中无对应写法，本阶段只给英文名 |
| B0236 | 12-sulfone | `O=S1(=O)CCCC1` | 1λ⁶-thiolane-1,1-dione | 环中含亚砜、砜等高价硫（λ 写法），本阶段暂不支持 | 环中含亚砜、砜等高价硫（λ 写法），本阶段暂不支持 |
| B0249 | 12-thioester | `CSC(C)=O` | S-methyl ethanethioate | S-methyl ethanethioate | 硫代酸酯的中文名称本阶段暂不给出，只给英文名 |
| B0250 | 12-thioester | `COC(C)=S` | O-methyl ethanethioate | 含硫代酰胺、硫代酸及其酯等 C=S 衍生物，本阶段暂不支持 | 含硫代酰胺、硫代酸及其酯等 C=S 衍生物，本阶段暂不支持 |
| B0251 | 12-thioester | `CSC(=O)c1ccccc1` | S-methyl benzenecarbothioate | S-methyl benzenecarbothioate | 硫代酸酯的中文名称本阶段暂不给出，只给英文名 |
| B0252 | 12-thioester | `CC(=O)S` | ethanethioic S-acid | 含硫代酸、硫代酸酐等与硫相连的羰基结构，本阶段暂不支持 | 含硫代酸、硫代酸酐等与硫相连的羰基结构，本阶段暂不支持 |
| B0253 | 12-thioester | `CC(O)=S` | ethanethioic O-acid | 含硫代酰胺、硫代酸及其酯等 C=S 衍生物，本阶段暂不支持 | 含硫代酰胺、硫代酸及其酯等 C=S 衍生物，本阶段暂不支持 |
| B0254 | 12-thioamide | `CC(N)=S` | ethanethioamide | ethanethioamide | 硫代酰胺的中文名称本阶段暂不给出，只给英文名 |
| B0255 | 12-thioamide | `NC(=S)c1ccccc1` | benzenecarbothioamide | benzenecarbothioamide | 硫代酰胺的中文名称本阶段暂不给出，只给英文名 |
| B0256 | 12-thioamide | `CN(C)C=S` | N,N-dimethylmethanethioamide | N,N-dimethylmethanethioamide | 硫代酰胺的中文名称本阶段暂不给出，只给英文名 |
| B0271 | 13-phosphate | `CN(C)P(=O)(N(C)C)N(C)C` | N,N,N′,N′,N″,N″-hexamethylphosphoric triamide | 含带杂原子取代基的磷正离子、硼负离子或磷氧化物，本阶段暂不支持 | 含带杂原子取代基的磷正离子、硼负离子或磷氧化物，本阶段暂不支持 |
| D0091 | 15-cation | `[C+](c1ccccc1)(c1ccccc1)c1ccccc1` | triphenylmethylium | 含本阶段不支持的带电原子（如碳正离子、碳负离子、氧鎓、磷鎓） | 含本阶段不支持的带电原子（如碳正离子、碳负离子、氧鎓、磷鎓） |
| D0092 | 15-cation | `[CH+]1C=CC=CC=C1` | cyclohepta-2,4,6-trien-1-ylium | 含本阶段不支持的带电原子（如碳正离子、碳负离子、氧鎓、磷鎓） | 含本阶段不支持的带电原子（如碳正离子、碳负离子、氧鎓、磷鎓） |

#### 英文未确认（14）

| 编号 | 类别 | SMILES | 期望 | 引擎 | OPSIN |
|---|---|---|---|---|---|
| B0046 | 9-bridged | `CN1[C@@H]2CC[C@H]1C[C@@H](O)C2` | (1R,3r,5S)-8-methyl-8-azabicyclo[3.2.1]octan-3-ol | (1R,3r,5S)-8-methyl-8-azabicyclo[3.2.1]octan-3-ol | 不能解析 |
| B0047 | 9-bridged | `CN1[C@@H]2CC[C@H]1C[C@H](O)C2` | (1R,3s,5S)-8-methyl-8-azabicyclo[3.2.1]octan-3-ol | (1R,3s,5S)-8-methyl-8-azabicyclo[3.2.1]octan-3-ol | 不能解析 |
| B0142 | 11-hydroxylamine | `CNO` | N-methylhydroxylamine | N-hydroxymethanamine | 解析为同一结构 |
| B0149 | 11-azo | `CC(C)(C#N)N=NC(C)(C)C#N` | 2,2′-(diazene-1,2-diyl)bis(2-methylpropanenitrile) | 2-[(2-cyanopropan-2-yl)diazenyl]-2-methylpropanenitrile | 解析为同一结构 |
| B0223 | 12-disulfide | `c1ccc(cc1)SSc1ccccc1` | 1,1′-disulfanediyldibenzene | (phenyldisulfanyl)benzene | 解析为同一结构 |
| D0050 | 14-pseudo-ring | `O[C@@H]1CC[C@H](CC1)C(C)(C)C` | (1r,4r)-4-tert-butylcyclohexan-1-ol | (1r,4r)-4-tert-butylcyclohexan-1-ol | 不能解析 |
| D0051 | 14-pseudo-ring | `O[C@H]1CC[C@H](CC1)C(C)(C)C` | (1s,4s)-4-tert-butylcyclohexan-1-ol | (1s,4s)-4-tert-butylcyclohexan-1-ol | 不能解析 |
| D0055 | 14-pseudo | `OC(=O)[C@H](O)[C@@H](O)[C@H](O)C(=O)O` | (2R,3s,4S)-2,3,4-trihydroxypentanedioic acid | (2R,3s,4S)-2,3,4-trihydroxypentanedioic acid | 不能解析 |
| D0056 | 14-pseudo | `OC(=O)[C@H](O)[C@H](O)[C@H](O)C(=O)O` | (2R,3r,4S)-2,3,4-trihydroxypentanedioic acid | (2R,3r,4S)-2,3,4-trihydroxypentanedioic acid | 不能解析 |
| D0057 | 14-pseudo | `C[C@@H](O)[C@@H](O)[C@@H](O)C` | (2R,3s,4S)-pentane-2,3,4-triol | (2R,3s,4S)-pentane-2,3,4-triol | 不能解析 |
| D0058 | 14-pseudo | `C[C@@H](O)[C@H](O)[C@@H](O)C` | (2R,3r,4S)-pentane-2,3,4-triol | (2R,3r,4S)-pentane-2,3,4-triol | 不能解析 |
| D0070 | 15-isotope | `[2H]OC([2H])([2H])[2H]` | (2H3)methan(2H)ol | (²H₄)methanol | 解析为同一结构 |
| D0074 | 15-isotope | `[2H]C(Cl)(Cl)Cl` | trichloro(2H1)methane | trichloro(²H)methane | 不能解析 |
| D0082 | 15-isotope | `CCO[2H]` | ethan(2H)ol | ethan(²H)ol | 不能解析 |

#### 中文未确认（13）

| 编号 | 类别 | SMILES | 期望 | 引擎 |
|---|---|---|---|---|
| C0220 | 6-atom-link | `c1ccc(Sc2ccccc2)cc1` | （无） | (苯硫基)苯 |
| B0135 | 11-hydrazone | `CC(C)=NNc1ccc(cc1[N+](=O)[O-])[N+](=O)[O-]` | （无） | 1-(2,4-二硝基苯基)-2-(丙-2-亚基)肼 |
| B0296 | 13-boronate | `CC1(C)OB(OC1(C)C)B1OC(C)(C)C(C)(C)O1` | （无） | 4,4,4′,4′,5,5,5′,5′-八甲基-2,2′-联(1,3,2-二氧硼杂环戊烷) |
| D0070 | 15-isotope | `[2H]OC([2H])([2H])[2H]` | （无） | (²H₄)甲醇 |
| D0077 | 15-isotope | `O[13C](=O)c1ccccc1` | （无） | 苯(¹³C)甲酸 |
| D0080 | 15-isotope | `CC(=[18O])C` | （无） | 丙-2-(¹⁸O)酮 |
| D0082 | 15-isotope | `CCO[2H]` | （无） | 乙(²H)醇 |
| D0095 | 15-zwitterion | `[NH3+]CC(=O)[O-]` | （无） | 铵基乙酸根离子 |
| D0097 | 15-zwitterion | `C[C@H]([NH3+])C(=O)[O-]` | （无） | (S)-2-铵基丙酸根离子 |
| D0098 | 15-zwitterion | `C[N+](C)(C)CC(=O)[O-]` | （无） | (三甲基铵基)乙酸根离子 |
| D0099 | 15-zwitterion | `[NH3+]c1ccc(cc1)S(=O)(=O)[O-]` | （无） | 4-铵基苯-1-磺酸根离子 |
| D0101 | 15-zwitterion | `[NH3+]CCS(=O)(=O)[O-]` | （无） | 2-铵基乙-1-磺酸根离子 |
| D0102 | 15-zwitterion | `C[n+]1cccc(c1)C(=O)[O-]` | （无） | 1-甲基吡啶-1-正离子-3-甲酸根离子 |

#### 英文变体（另一种正确写法，含依据）（25）

| 编号 | 类别 | SMILES | 期望 | 引擎 | 依据 |
|---|---|---|---|---|---|
| A0241 | 3-pyrazine | `Cc1cnccn1` | methylpyrazine | 2-methylpyrazine | P-14.3.4.3 的示例（pyrazinecarboxylic acid）省去单取代对称杂环的位次；本程序对杂环有取代即写位次（第 2 节）。两种写法指同一结构 |
| C0054 | 4-triazine | `Clc1nc(Cl)nc(Cl)n1` | 2,4,6-trichloro-1,3,5-triazine | trichloro-1,3,5-triazine | IUPAC 2013 P-14.3.4.5：全部可取代位置都被同一种基团取代、化合物中不再有可取代的氢时，位次全部省略（例：dichlorotrioxetane (PIN)、chlorotrioxetane）；期望名写出位次是通行写法，同样指向该结构 |
| C0067 | 4-thiadiazole | `Clc1nsnc1Cl` | 3,4-dichloro-1,2,5-thiadiazole | dichloro-1,2,5-thiadiazole | IUPAC 2013 P-14.3.4.5：全部可取代位置都被同一种基团取代、化合物中不再有可取代的氢时，位次全部省略（例：dichlorotrioxetane (PIN)、chlorotrioxetane）；期望名写出位次是通行写法，同样指向该结构 |
| C0212 | 6-chain-link | `C(c1ccccc1)c1ccccc1` | 1,1′-methylenedibenzene | benzylbenzene | IUPAC 2013 P-15.3：多元（multiplicative）名称是 PIN，取代名 benzylbenzene / (benzenesulfonyl)benzene 是允许的一般名称；结构唯一 |
| C0216 | 6-chain-link | `c1ccc(cc1)/C=C/c1ccccn1` | 2-[(1E)-2-phenylethenyl]pyridine | 2-[(E)-2-phenylethen-1-yl]pyridine | IUPAC 2013 P-9 的 PIN 示例写作 4-[(E)-2-{…}ethen-1-yl]（两原子链的双键不写描述符位次，取代基名写出自由价位次 1）；期望名 (1E)-2-phenylethenyl 是另一种通行写法 |
| C0217 | 6-chain-link | `c1ccc(cc1)/C=C\c1ccccn1` | 2-[(1Z)-2-phenylethenyl]pyridine | 2-[(Z)-2-phenylethen-1-yl]pyridine | IUPAC 2013 P-9 的 PIN 示例写作 4-[(E)-2-{…}ethen-1-yl]（两原子链的双键不写描述符位次，取代基名写出自由价位次 1）；期望名 (1E)-2-phenylethenyl 是另一种通行写法 |
| C0238 | 6-chain-parent | `O=C(C(=O)c1ccccc1)c1ccccc1` | 1,2-diphenylethane-1,2-dione | diphenylethanedione | IUPAC 2013 P-64.2.2.1 示例：diphenylethanedione (PIN)（not benzil）；期望名写出位次的形式同样指向该结构 |
| B0095 | 10-macrocycle | `O=C1CCCCCCCCCCCCCCO1` | oxacyclohexadecan-2-one | 1-oxacyclohexadecan-2-one | IUPAC 2013 置换（“a”）名称写出杂原子位次，单个杂原子也写 1：1-azacyclotridecine、1-azacyclododeca-1,5,7,9,11-pentaen-6-yl（P-31.1.4.2.4、P-22.2.3 示例）；期望名省去“1-”是 CAS 式写法 |
| B0096 | 10-macrocycle | `O=C1CCCCCCCCCCCO1` | oxacyclotridecan-2-one | 1-oxacyclotridecan-2-one | IUPAC 2013 置换（“a”）名称写出杂原子位次，单个杂原子也写 1：1-azacyclotridecine、1-azacyclododeca-1,5,7,9,11-pentaen-6-yl（P-31.1.4.2.4、P-22.2.3 示例）；期望名省去“1-”是 CAS 式写法 |
| B0097 | 10-macrocycle | `O=C1CCCCCCCCCCCN1` | azacyclotridecan-2-one | 1-azacyclotridecan-2-one | IUPAC 2013 置换（“a”）名称写出杂原子位次，单个杂原子也写 1：1-azacyclotridecine、1-azacyclododeca-1,5,7,9,11-pentaen-6-yl（P-31.1.4.2.4、P-22.2.3 示例）；期望名省去“1-”是 CAS 式写法 |
| B0098 | 10-macrocycle | `CN1C(=O)CCCCCCCCCC1` | 1-methylazacyclododecan-2-one | 1-methyl-1-azacyclododecan-2-one | IUPAC 2013 置换（“a”）名称写出杂原子位次，单个杂原子也写 1：1-azacyclotridecine、1-azacyclododeca-1,5,7,9,11-pentaen-6-yl（P-31.1.4.2.4、P-22.2.3 示例）；期望名省去“1-”是 CAS 式写法 |
| B0123 | 11-imine | `C/N=C/c1ccccc1` | (E)-N-methyl-1-phenylmethanimine | (1E)-N-methyl-1-phenylmethanimine | IUPAC 2013 P-9 中两种写法都作 PIN 出现：(1E)-1-[…]-N-[…]methanimine 与 (Z)-N-hydroxy(4-chlorophenyl)(phenyl)methanimine；本程序与名称中的 1-phenyl 位次一致，写 (1E) |
| B0128 | 11-oxime | `O/N=C/c1ccccc1` | (E)-N-hydroxy-1-phenylmethanimine | (1E)-N-hydroxy-1-phenylmethanimine | IUPAC 2013 P-9 中两种写法都作 PIN 出现：(1E)-1-[…]-N-[…]methanimine 与 (Z)-N-hydroxy(4-chlorophenyl)(phenyl)methanimine；本程序与名称中的 1-phenyl 位次一致，写 (1E) |
| B0129 | 11-oxime | `O\N=C/c1ccccc1` | (Z)-N-hydroxy-1-phenylmethanimine | (1Z)-N-hydroxy-1-phenylmethanimine | IUPAC 2013 P-9 中两种写法都作 PIN 出现：(1E)-1-[…]-N-[…]methanimine 与 (Z)-N-hydroxy(4-chlorophenyl)(phenyl)methanimine；本程序与名称中的 1-phenyl 位次一致，写 (1E) / (1Z) |
| B0130 | 11-oxime | `C/C(=N\O)c1ccccc1` | (E)-N-hydroxy-1-phenylethan-1-imine | (1E)-N-hydroxy-1-phenylethan-1-imine | IUPAC 2013 P-9 中两种写法都作 PIN 出现：(1E)-1-[…]-N-[…]methanimine 与 (Z)-N-hydroxy(4-chlorophenyl)(phenyl)methanimine；本程序与名称中的 1-phenyl 位次一致，写 (1E) / (1Z) |
| B0233 | 12-sulfone | `O=S(=O)(c1ccccc1)c1ccccc1` | 1,1′-sulfonyldibenzene | (benzenesulfonyl)benzene | IUPAC 2013 P-15.3：多元（multiplicative）名称是 PIN，取代名 benzylbenzene / (benzenesulfonyl)benzene 是允许的一般名称；结构唯一 |
| B0234 | 12-sulfone | `Nc1ccc(cc1)S(=O)(=O)c1ccc(N)cc1` | 4,4′-sulfonyldianiline | 4-(4-aminobenzene-1-sulfonyl)aniline | IUPAC 2013 P-15.3：多元（multiplicative）名称是 PIN，取代名是允许的一般名称；结构唯一 |
| B0284 | 13-phosphonium | `C[P+](c1ccccc1)(c1ccccc1)c1ccccc1.[Br-]` | methyltriphenylphosphanium bromide | methyltri(phenyl)phosphanium bromide | mononuclear-paren |
| B0289 | 13-boron | `OB(O)/C=C/c1ccccc1` | [(E)-2-phenylethenyl]boronic acid | [(E)-2-phenylethen-1-yl]boronic acid | ethenyl-locant |
| B0298 | 13-silane | `C[Si](C)(C)Cl` | chlorotrimethylsilane | chlorotri(methyl)silane | mononuclear-paren |
| B0300 | 13-silane | `CC(C)(C)[Si](C)(C)Cl` | tert-butyl(chloro)dimethylsilane | tert-butyl(chloro)di(methyl)silane | mononuclear-paren |
| B0305 | 13-silylether | `CC(C)(C)[Si](C)(C)Oc1ccccc1` | tert-butyl(dimethyl)phenoxysilane | tert-butyldi(methyl)(phenoxy)silane | mononuclear-paren |
| B0306 | 13-silylether | `OCCCCO[Si](C)(C)C(C)(C)C` | 4-{[tert-butyl(dimethyl)silyl]oxy}butan-1-ol | 4-{[tert-butyldi(methyl)silyl]oxy}butan-1-ol | mononuclear-paren |
| B0307 | 13-silylether | `C[Si](C)(C)OC1=CCCCC1` | [(cyclohex-1-en-1-yl)oxy]trimethylsilane | [(cyclohex-1-en-1-yl)oxy]tri(methyl)silane | mononuclear-paren |
| D0067 | 14-axial | `C[CH]=[C@]=[CH]CC` | (Ra)-hexa-2,3-diene | hexa-2,3-diene | 条目说明：SMILES 的累积二烯构型（OpenSMILES @）在 RDKit 2023.09 读入时丢失；读入的结构不含轴手性时，唯一可接受的输出是不带描述符的 hexa-2,3-diene（本程序另注明构型未定） |

#### 中文变体（另一种正确写法，含依据）（244）

| 编号 | 类别 | SMILES | 期望 | 引擎 | 依据 |
|---|---|---|---|---|---|
| A0008 | 1-alkene | `C/C=C/CC` | (2E)-戊-2-烯 | (E)-戊-2-烯 | zh-stereo-locant |
| A0009 | 1-alkene | `C/C=C\CC` | (2Z)-戊-2-烯 | (Z)-戊-2-烯 | zh-stereo-locant |
| A0012 | 1-alkene | `C=C/C=C/C` | (3E)-戊-1,3-二烯 | (E)-戊-1,3-二烯 | zh-stereo-locant |
| A0013 | 1-alkene | `CCC(=C)CC` | 3-亚甲基戊烷 | 3-甲亚基戊烷 | zh-ylidene |
| A0020 | 1-enyne | `C#C/C=C/C` | (3E)-戊-3-烯-1-炔 | (E)-戊-3-烯-1-炔 | zh-stereo-locant |
| A0021 | 1-enyne | `C/C=C/CC#CC` | (2E)-庚-2-烯-5-炔 | (E)-庚-2-烯-5-炔 | zh-stereo-locant |
| A0022 | 1-enyne | `C/C=C\CC#CC` | (2Z)-庚-2-烯-5-炔 | (Z)-庚-2-烯-5-炔 | zh-stereo-locant |
| A0024 | 1-alcohol | `C[C@@H](O)CC` | (2R)-丁-2-醇 | (R)-丁-2-醇 | zh-stereo-locant |
| A0025 | 1-alcohol | `C[C@H](O)CC` | (2S)-丁-2-醇 | (S)-丁-2-醇 | zh-stereo-locant |
| A0026 | 1-alcohol | `C/C=C/CO` | (2E)-丁-2-烯-1-醇 | (E)-丁-2-烯-1-醇 | zh-stereo-locant |
| A0027 | 1-alcohol | `C/C=C\CO` | (2Z)-丁-2-烯-1-醇 | (Z)-丁-2-烯-1-醇 | zh-stereo-locant |
| A0041 | 1-halide | `C[C@@H](Cl)CC` | (2R)-2-氯丁烷 | (R)-2-氯丁烷 | zh-stereo-locant |
| A0046 | 1-halide | `C/C(Cl)=C/C` | (2Z)-2-氯丁-2-烯 | (Z)-2-氯丁-2-烯 | zh-stereo-locant |
| A0047 | 1-halide | `C/C(Cl)=C\C` | (2E)-2-氯丁-2-烯 | (E)-2-氯丁-2-烯 | zh-stereo-locant |
| A0048 | 1-halide | `C=C[C@@H](C)Cl` | (3R)-3-氯丁-1-烯 | (R)-3-氯丁-1-烯 | zh-stereo-locant |
| A0049 | 1-halide | `C=C[C@H](C)Cl` | (3S)-3-氯丁-1-烯 | (S)-3-氯丁-1-烯 | zh-stereo-locant |
| A0056 | 1-amine | `CC[C@H](C)N` | (2S)-丁-2-胺 | (S)-丁-2-胺 | zh-stereo-locant |
| A0057 | 1-amine | `CC[C@@H](C)N` | (2R)-丁-2-胺 | (R)-丁-2-胺 | zh-stereo-locant |
| A0059 | 1-amine | `C[C@@H](N)CO` | (2R)-2-氨基丙-1-醇 | (R)-2-氨基丙-1-醇 | zh-stereo-locant |
| A0061 | 1-aldehyde | `C/C=C/C=O` | (2E)-丁-2-烯醛 | (E)-丁-2-烯醛 | zh-stereo-locant |
| A0062 | 1-aldehyde | `C/C=C\C=O` | (2Z)-丁-2-烯醛 | (Z)-丁-2-烯醛 | zh-stereo-locant |
| A0066 | 1-aldehyde | `CC(C)=CCC/C(C)=C/C=O` | (2E)-3,7-二甲基辛-2,6-二烯醛 | (E)-3,7-二甲基辛-2,6-二烯醛 | zh-stereo-locant |
| A0067 | 1-aldehyde | `O=C[C@H](O)CO` | (2R)-2,3-二羟基丙醛 | (R)-2,3-二羟基丙醛 | zh-stereo-locant |
| A0068 | 1-aldehyde | `C/C=C(\C)C=O` | (2E)-2-甲基丁-2-烯醛 | (E)-2-甲基丁-2-烯醛 | zh-stereo-locant |
| A0075 | 1-ketone | `C/C=C/C(C)=O` | (3E)-戊-3-烯-2-酮 | (E)-戊-3-烯-2-酮 | zh-stereo-locant |
| A0076 | 1-ketone | `C/C=C\C(C)=O` | (3Z)-戊-3-烯-2-酮 | (Z)-戊-3-烯-2-酮 | zh-stereo-locant |
| A0077 | 1-ketone | `CC[C@@H](C)C(C)=O` | (3R)-3-甲基戊-2-酮 | (R)-3-甲基戊-2-酮 | zh-stereo-locant |
| A0078 | 1-acid | `CC[C@H](C)C(=O)O` | (2S)-2-甲基丁酸 | (S)-2-甲基丁酸 | zh-stereo-locant |
| A0079 | 1-acid | `CC[C@@H](C)C(=O)O` | (2R)-2-甲基丁酸 | (R)-2-甲基丁酸 | zh-stereo-locant |
| A0081 | 1-acid | `C/C=C/C(=O)O` | (2E)-丁-2-烯酸 | (E)-丁-2-烯酸 | zh-stereo-locant |
| A0082 | 1-acid | `C/C=C\C(=O)O` | (2Z)-丁-2-烯酸 | (Z)-丁-2-烯酸 | zh-stereo-locant |
| A0083 | 1-acid | `OC(=O)/C=C\C(=O)O` | (2Z)-丁-2-烯二酸 | (Z)-丁-2-烯二酸 | zh-stereo-locant |
| A0084 | 1-acid | `OC(=O)/C=C/C(=O)O` | (2E)-丁-2-烯二酸 | (E)-丁-2-烯二酸 | zh-stereo-locant |
| A0085 | 1-acid | `C[C@H](O)C(=O)O` | (2S)-2-羟基丙酸 | (S)-2-羟基丙酸 | zh-stereo-locant |
| A0086 | 1-acid | `C[C@@H](O)C(=O)O` | (2R)-2-羟基丙酸 | (R)-2-羟基丙酸 | zh-stereo-locant |
| A0092 | 1-acid | `N[C@@H](CO)C(=O)O` | (2S)-2-氨基-3-羟基丙酸 | (S)-2-氨基-3-羟基丙酸 | zh-stereo-locant |
| A0094 | 1-acid | `CC(C)C[C@H](N)C(=O)O` | (2S)-2-氨基-4-甲基戊酸 | (S)-2-氨基-4-甲基戊酸 | zh-stereo-locant |
| A0099 | 1-ester | `CC(=O)OC(C)C` | 乙酸丙-2-基酯 | 乙酸(丙-2-基)酯 | CCS 2017 p. 231：醇部分为带位次或复杂的烃基时加括号并保留“基”（丁二酸(2-乙酰氧基乙基)甲基酯）；期望名 乙酸丙-2-基酯 为不加括号的通行写法，两者指同一化合物 |
| A0101 | 1-ester | `CCCC(=O)OCC(C)C` | 丁酸2-甲基丙酯 | 丁酸(2-甲基丙基)酯 | 同 A0099（CCS 2017 p. 231 括号写法） |
| A0104 | 1-ester | `CCOC(=O)/C=C/C(=O)OCC` | (2E)-丁-2-烯二酸二乙酯 | (E)-丁-2-烯二酸二乙酯 | zh-stereo-locant |
| A0105 | 1-ester | `COC(=O)[C@H](C)O` | (2S)-2-羟基丙酸甲酯 | (S)-2-羟基丙酸甲酯 | zh-stereo-locant |
| A0106 | 1-ester | `CC(=O)O[C@@H](C)CC` | 乙酸(2S)-丁-2-基酯 | 乙酸[(2S)-丁-2-基]酯 | 同 A0099（CCS 2017 p. 231 括号写法），立体描述在醇部分之内 |
| A0108 | 1-ester | `CC(=O)COC(C)=O` | 乙酸2-氧亚基丙酯 | 乙酸(2-氧亚基丙基)酯 | 同 A0099（CCS 2017 p. 231 括号写法） |
| A0115 | 1-amide | `C[C@H](N)C(N)=O` | (2S)-2-氨基丙酰胺 | (S)-2-氨基丙酰胺 | zh-stereo-locant |
| A0140 | 2-cycloalkene | `C=C1CCCCC1` | 亚甲基环己烷 | 甲亚基环己烷 | zh-ylidene |
| A0149 | 2-cyclo-group | `C[C@@H]1CCCC(=O)C1` | (3R)-3-甲基环己-1-酮 | (R)-3-甲基环己-1-酮 | zh-stereo-locant |
| A0167 | 2-cyclo-group | `C[C@@H](O)C1CCCCC1` | (1R)-1-环己基乙-1-醇 | (R)-1-环己基乙-1-醇 | zh-stereo-locant |
| A0192 | 2-benzene | `C[C@@H](O)c1ccccc1` | (1R)-1-苯基乙-1-醇 | (R)-1-苯基乙-1-醇 | zh-stereo-locant |
| A0193 | 2-benzene | `C[C@H](O)c1ccccc1` | (1S)-1-苯基乙-1-醇 | (S)-1-苯基乙-1-醇 | zh-stereo-locant |
| A0204 | 2-benzene | `Oc1ccccc1O` | 苯-1,2-二醇 | 苯-1,2-二酚 | zh-phenol |
| A0205 | 2-benzene | `Oc1cccc(O)c1` | 苯-1,3-二醇 | 苯-1,3-二酚 | zh-phenol |
| A0212 | 2-benzene | `CC(=O)NCc1ccccc1` | N-苄基乙酰胺 | N-苯甲基乙酰胺 | zh-benzyl |
| A0214 | 2-benzene | `OC(=O)/C=C/c1ccccc1` | (2E)-3-苯基丙-2-烯酸 | (E)-3-苯基丙-2-烯酸 | zh-stereo-locant |
| A0215 | 2-benzene | `OC(=O)/C=C\c1ccccc1` | (2Z)-3-苯基丙-2-烯酸 | (Z)-3-苯基丙-2-烯酸 | zh-stereo-locant |
| A0218 | 2-benzene | `N[C@@H](Cc1ccccc1)C(=O)O` | (2S)-2-氨基-3-苯基丙酸 | (S)-2-氨基-3-苯基丙酸 | zh-stereo-locant |
| A0219 | 2-benzene | `N[C@H](Cc1ccccc1)C(=O)O` | (2R)-2-氨基-3-苯基丙酸 | (R)-2-氨基-3-苯基丙酸 | zh-stereo-locant |
| A0220 | 2-benzene | `C[C@H](N)c1ccccc1` | (1S)-1-苯基乙-1-胺 | (S)-1-苯基乙-1-胺 | zh-stereo-locant |
| A0221 | 2-benzene | `C[C@@H](N)c1ccccc1` | (1R)-1-苯基乙-1-胺 | (R)-1-苯基乙-1-胺 | zh-stereo-locant |
| A0232 | 3-pyridine | `OC(=O)/C=C/c1cccnc1` | (2E)-3-(吡啶-3-基)丙-2-烯酸 | (E)-3-(吡啶-3-基)丙-2-烯酸 | zh-stereo-locant |
| A0233 | 3-pyridine | `OC(=O)/C=C\c1cccnc1` | (2Z)-3-(吡啶-3-基)丙-2-烯酸 | (Z)-3-(吡啶-3-基)丙-2-烯酸 | zh-stereo-locant |
| A0235 | 3-pyridine | `C[C@@H](O)c1ccccn1` | (1R)-1-(吡啶-2-基)乙-1-醇 | (R)-1-(吡啶-2-基)乙-1-醇 | zh-stereo-locant |
| A0241 | 3-pyrazine | `Cc1cnccn1` | 甲基吡嗪 | 2-甲基吡嗪 | P-14.3.4.3 的示例（pyrazinecarboxylic acid）省去单取代对称杂环的位次；本程序对杂环有取代即写位次（第 2 节）。两种写法指同一结构 |
| A0263 | 3-imidazole | `N[C@@H](Cc1c[nH]cn1)C(=O)O` | (2S)-2-氨基-3-(1H-咪唑-4-基)丙酸 | (S)-2-氨基-3-(1H-咪唑-4-基)丙酸 | zh-stereo-locant |
| A0290 | 3-furan | `OC(=O)/C=C/c1ccco1` | (2E)-3-(呋喃-2-基)丙-2-烯酸 | (E)-3-(呋喃-2-基)丙-2-烯酸 | zh-stereo-locant |
| A0306 | 3-pyrrolidine | `C[C@@H]1CCCN1` | (2R)-2-甲基吡咯烷 | (R)-2-甲基吡咯烷 | zh-stereo-locant |
| A0307 | 3-pyrrolidine | `OC(=O)[C@@H]1CCCN1` | (2S)-吡咯烷-2-甲酸 | (S)-吡咯烷-2-甲酸 | zh-stereo-locant |
| A0308 | 3-pyrrolidine | `OC(=O)[C@H]1CCCN1` | (2R)-吡咯烷-2-甲酸 | (R)-吡咯烷-2-甲酸 | zh-stereo-locant |
| A0316 | 3-piperidine | `O[C@@H]1CCCNC1` | (3R)-哌啶-3-醇 | (R)-哌啶-3-醇 | zh-stereo-locant |
| A0317 | 3-piperidine | `O[C@H]1CCCNC1` | (3S)-哌啶-3-醇 | (S)-哌啶-3-醇 | zh-stereo-locant |
| A0327 | 3-morpholine | `C[C@@H]1CNCCO1` | (2R)-2-甲基吗啉 | (R)-2-甲基吗啉 | zh-stereo-locant |
| A0333 | 3-oxolane | `C[C@@H]1CCCO1` | (2R)-2-甲基氧杂环戊烷 | (R)-2-甲基氧杂环戊烷 | zh-stereo-locant |
| A0335 | 3-oxolane | `O[C@@H]1CCOC1` | (3R)-氧杂环戊-3-醇 | (R)-氧杂环戊-3-醇 | zh-stereo-locant |
| C0002 | 4-oxirane | `C[C@@H]1CO1` | (2R)-2-甲基氧杂环丙烷 | (R)-2-甲基氧杂环丙烷 | zh-stereo-locant |
| C0003 | 4-oxirane | `C[C@H]1CO1` | (2S)-2-甲基氧杂环丙烷 | (S)-2-甲基氧杂环丙烷 | zh-stereo-locant |
| C0012 | 4-azetidine | `OC(=O)[C@@H]1CCN1` | (2S)-氮杂环丁烷-2-甲酸 | (S)-氮杂环丁烷-2-甲酸 | zh-stereo-locant |
| C0013 | 4-azetidine | `OC(=O)[C@H]1CCN1` | (2R)-氮杂环丁烷-2-甲酸 | (R)-氮杂环丁烷-2-甲酸 | zh-stereo-locant |
| C0017 | 4-oxolane | `O[C@H]1CCOC1` | (3S)-氧杂环戊-3-醇 | (S)-氧杂环戊-3-醇 | zh-stereo-locant |
| C0019 | 4-oxolane | `C/C=C1\CCCO1` | (2E)-2-亚乙基氧杂环戊烷 | (E)-2-乙亚基氧杂环戊烷 | zh-stereo-locant, zh-ylidene |
| C0020 | 4-oxolane | `C/C=C1/CCCO1` | (2Z)-2-亚乙基氧杂环戊烷 | (Z)-2-乙亚基氧杂环戊烷 | zh-stereo-locant, zh-ylidene |
| C0030 | 4-thiazolidine | `OC(=O)[C@@H]1CSCN1` | (4R)-1,3-噻唑烷-4-甲酸 | (R)-1,3-噻唑烷-4-甲酸 | zh-stereo-locant |
| C0054 | 4-triazine | `Clc1nc(Cl)nc(Cl)n1` | 2,4,6-三氯-1,3,5-三嗪 | 三氯-1,3,5-三嗪 | IUPAC 2013 P-14.3.4.5：全部可取代位置都被同一种基团取代、化合物中不再有可取代的氢时，位次全部省略（例：dichlorotrioxetane (PIN)、chlorotrioxetane）；期望名写出位次是通行写法，同样指向该结构 |
| C0067 | 4-thiadiazole | `Clc1nsnc1Cl` | 3,4-二氯-1,2,5-噻二唑 | 二氯-1,2,5-噻二唑 | IUPAC 2013 P-14.3.4.5：全部可取代位置都被同一种基团取代、化合物中不再有可取代的氢时，位次全部省略（例：dichlorotrioxetane (PIN)、chlorotrioxetane）；期望名写出位次是通行写法，同样指向该结构 |
| C0073 | 5-hydro-azole | `C[C@@H]1COC(C)=N1` | (4R)-2,4-二甲基-4,5-二氢-1,3-噁唑 | (R)-2,4-二甲基-4,5-二氢-1,3-噁唑 | zh-stereo-locant |
| C0074 | 5-hydro-azole | `C[C@H]1COC(C)=N1` | (4S)-2,4-二甲基-4,5-二氢-1,3-噁唑 | (S)-2,4-二甲基-4,5-二氢-1,3-噁唑 | zh-stereo-locant |
| C0092 | 5-hydro-naphthalene | `O[C@@H]1CCCc2ccccc12` | (1R)-1,2,3,4-四氢萘-1-醇 | (R)-1,2,3,4-四氢萘-1-醇 | zh-stereo-locant |
| C0093 | 5-hydro-naphthalene | `O[C@H]1CCCc2ccccc12` | (1S)-1,2,3,4-四氢萘-1-醇 | (S)-1,2,3,4-四氢萘-1-醇 | zh-stereo-locant |
| C0097 | 5-hydro-indole | `C[C@H]1Cc2ccccc2N1` | (2S)-2-甲基-2,3-二氢-1H-吲哚 | (S)-2-甲基-2,3-二氢-1H-吲哚 | zh-stereo-locant |
| C0098 | 5-hydro-indole | `C[C@@H]1Cc2ccccc2N1` | (2R)-2-甲基-2,3-二氢-1H-吲哚 | (R)-2-甲基-2,3-二氢-1H-吲哚 | zh-stereo-locant |
| C0101 | 5-hydro-quinoline | `C[C@H]1CCc2ccccc2N1` | (2S)-2-甲基-1,2,3,4-四氢喹啉 | (S)-2-甲基-1,2,3,4-四氢喹啉 | zh-stereo-locant |
| C0102 | 5-hydro-quinoline | `C[C@@H]1CCc2ccccc2N1` | (2R)-2-甲基-1,2,3,4-四氢喹啉 | (R)-2-甲基-1,2,3,4-四氢喹啉 | zh-stereo-locant |
| C0105 | 5-hydro-benzopyran | `Oc1ccc2OCCCc2c1` | 3,4-二氢-2H-1-苯并吡喃-6-酚 | 3,4-二氢-2H-1-苯并吡喃-6-醇 | zh-phenol |
| C0112 | 5-ring-ketone | `C[C@H]1CCCC(=O)C1` | (3S)-3-甲基环己-1-酮 | (S)-3-甲基环己-1-酮 | zh-stereo-locant |
| C0113 | 5-ring-ketone | `C/C=C1\CCCCC1=O` | (2E)-2-亚乙基环己-1-酮 | (E)-2-乙亚基环己-1-酮 | zh-stereo-locant, zh-ylidene |
| C0114 | 5-ring-ketone | `C/C=C1/CCCCC1=O` | (2Z)-2-亚乙基环己-1-酮 | (Z)-2-乙亚基环己-1-酮 | zh-stereo-locant, zh-ylidene |
| C0140 | 5-lactone | `C[C@H]1CCC(=O)O1` | (5S)-5-甲基氧杂环戊-2-酮 | (S)-5-甲基氧杂环戊-2-酮 | zh-stereo-locant |
| C0141 | 5-lactone | `C[C@@H]1CCC(=O)O1` | (5R)-5-甲基氧杂环戊-2-酮 | (R)-5-甲基氧杂环戊-2-酮 | zh-stereo-locant |
| C0142 | 5-lactone | `C=C1CCOC1=O` | 3-亚甲基氧杂环戊-2-酮 | 3-甲亚基氧杂环戊-2-酮 | zh-ylidene |
| C0146 | 5-lactone | `C[C@@H]1COC(=O)O1` | (4R)-4-甲基-1,3-二氧杂环戊-2-酮 | (R)-4-甲基-1,3-二氧杂环戊-2-酮 | zh-stereo-locant |
| C0147 | 5-lactone | `CC1(C)OC(=O)CC(=O)O1` | 2,2-二甲基-1,3-二氧杂环己烷-4,6-二酮 | 2,2-二甲基-1,3-二氧杂环己-4,6-二酮 | zh-alkane |
| C0149 | 5-lactam | `OC(=O)[C@@H]1CCC(=O)N1` | (2S)-5-氧亚基吡咯烷-2-甲酸 | (S)-5-氧亚基吡咯烷-2-甲酸 | zh-stereo-locant |
| C0153 | 5-lactam | `CC(C)[C@H]1COC(=O)N1` | (4S)-4-(丙-2-基)-1,3-噁唑烷-2-酮 | (S)-4-(丙-2-基)-1,3-噁唑烷-2-酮 | zh-stereo-locant |
| C0154 | 5-lactam | `CC(C)[C@@H]1COC(=O)N1` | (4R)-4-(丙-2-基)-1,3-噁唑烷-2-酮 | (R)-4-(丙-2-基)-1,3-噁唑烷-2-酮 | zh-stereo-locant |
| C0176 | 6-ring-ring | `c1ccc([C@@H]2CCCN2)cc1` | (2S)-2-苯基吡咯烷 | (S)-2-苯基吡咯烷 | zh-stereo-locant |
| C0177 | 6-ring-ring | `c1ccc([C@H]2CCCN2)cc1` | (2R)-2-苯基吡咯烷 | (R)-2-苯基吡咯烷 | zh-stereo-locant |
| C0208 | 6-chain-link | `C(c1ccccc1)N1CCCCC1` | 1-苄基哌啶 | 1-苯甲基哌啶 | zh-benzyl |
| C0209 | 6-chain-link | `C(c1ccccc1)n1ccnc1` | 1-苄基-1H-咪唑 | 1-苯甲基-1H-咪唑 | zh-benzyl |
| C0210 | 6-chain-link | `C(c1ccccc1)c1ccccn1` | 2-苄基吡啶 | 2-苯甲基吡啶 | zh-benzyl |
| C0211 | 6-chain-link | `C(c1ccccc1)c1ccncc1` | 4-苄基吡啶 | 4-苯甲基吡啶 | zh-benzyl |
| C0212 | 6-chain-link | `C(c1ccccc1)c1ccccc1` | 二苯基甲烷 | 苯甲基苯 | 期望名是类名（二甲硫醚、二甲亚砜、二甲基砜、二苯砜、二苯基甲烷），本程序给取代名（(甲硫基)甲烷 等，按 IUPAC 2013 取代名的中文写法，含硫基团写法注明未核定）；两者都指向该结构 |
| C0216 | 6-chain-link | `c1ccc(cc1)/C=C/c1ccccn1` | 2-[(1E)-2-苯基乙烯基]吡啶 | 2-[(E)-2-苯基乙烯-1-基]吡啶 | IUPAC 2013 P-9 的 PIN 示例写作 4-[(E)-2-{…}ethen-1-yl]（两原子链的双键不写描述符位次，取代基名写出自由价位次 1）；期望名 (1E)-2-phenylethenyl 是另一种通行写法 |
| C0217 | 6-chain-link | `c1ccc(cc1)/C=C\c1ccccn1` | 2-[(1Z)-2-苯基乙烯基]吡啶 | 2-[(Z)-2-苯基乙烯-1-基]吡啶 | IUPAC 2013 P-9 的 PIN 示例写作 4-[(E)-2-{…}ethen-1-yl]（两原子链的双键不写描述符位次，取代基名写出自由价位次 1）；期望名 (1E)-2-phenylethenyl 是另一种通行写法 |
| C0219 | 6-atom-link | `Oc1ccc(OCc2ccccc2)cc1` | 4-(苄氧基)苯酚 | 4-(苯甲氧基)苯酚 | zh-benzyl |
| C0225 | 6-atom-link | `C(Nc1ccccc1)c1ccccc1` | N-苄基苯胺 | N-苯甲基苯胺 | zh-benzyl |
| C0238 | 6-chain-parent | `O=C(C(=O)c1ccccc1)c1ccccc1` | 1,2-二苯基乙烷-1,2-二酮 | 二苯基乙二酮 | IUPAC 2013 P-64.2.2.1 示例：diphenylethanedione (PIN)（not benzil）；期望名写出位次的形式同样指向该结构 |
| C0239 | 6-chain-parent | `O[C@H](c1ccccc1)[C@H](O)c1ccccc1` | (1R,2R)-1,2-二苯基乙烷-1,2-二醇 | (1R,2R)-1,2-二苯基乙-1,2-二醇 | zh-alkane |
| C0240 | 6-chain-parent | `O[C@@H](c1ccccc1)[C@H](O)c1ccccc1` | (1R,2S)-1,2-二苯基乙烷-1,2-二醇 | (1R,2S)-1,2-二苯基乙-1,2-二醇 | zh-alkane |
| C0241 | 6-chain-parent | `O=C(/C=C/c1ccccc1)c1ccccc1` | (2E)-1,3-二苯基丙-2-烯-1-酮 | (E)-1,3-二苯基丙-2-烯-1-酮 | zh-stereo-locant |
| C0242 | 6-chain-parent | `O=C(/C=C\c1ccccc1)c1ccccc1` | (2Z)-1,3-二苯基丙-2-烯-1-酮 | (Z)-1,3-二苯基丙-2-烯-1-酮 | zh-stereo-locant |
| C0245 | 6-ring-parent-pg | `O=C1CCCC/C1=C\c1ccccc1` | (2E)-2-亚苄基环己-1-酮 | (E)-2-苯甲亚基环己-1-酮 | zh-stereo-locant, zh-benzyl |
| C0246 | 6-ring-parent-pg | `O=C1CCCC/C1=C/c1ccccc1` | (2Z)-2-亚苄基环己-1-酮 | (Z)-2-苯甲亚基环己-1-酮 | zh-stereo-locant, zh-benzyl |
| C0312 | 8-naphthalene | `COc1ccc2cc(ccc2c1)[C@H](C)C(=O)O` | (2S)-2-(6-甲氧基萘-2-基)丙酸 | (S)-2-(6-甲氧基萘-2-基)丙酸 | zh-stereo-locant |
| C0313 | 8-naphthalene | `COc1ccc2cc(ccc2c1)[C@@H](C)C(=O)O` | (2R)-2-(6-甲氧基萘-2-基)丙酸 | (R)-2-(6-甲氧基萘-2-基)丙酸 | zh-stereo-locant |
| C0314 | 8-naphthalene | `C[C@@H](N)c1cccc2ccccc12` | (1R)-1-(萘-1-基)乙-1-胺 | (R)-1-(萘-1-基)乙-1-胺 | zh-stereo-locant |
| C0315 | 8-naphthalene | `C[C@H](N)c1cccc2ccccc12` | (1S)-1-(萘-1-基)乙-1-胺 | (S)-1-(萘-1-基)乙-1-胺 | zh-stereo-locant |
| C0346 | 8-indole | `N[C@@H](Cc1c[nH]c2ccccc12)C(=O)O` | (2S)-2-氨基-3-(1H-吲哚-3-基)丙酸 | (S)-2-氨基-3-(1H-吲哚-3-基)丙酸 | zh-stereo-locant |
| C0347 | 8-indole | `N[C@H](Cc1c[nH]c2ccccc12)C(=O)O` | (2R)-2-氨基-3-(1H-吲哚-3-基)丙酸 | (R)-2-氨基-3-(1H-吲哚-3-基)丙酸 | zh-stereo-locant |
| C0348 | 8-indole | `OC(=O)/C=C/c1c[nH]c2ccccc12` | (2E)-3-(1H-吲哚-3-基)丙-2-烯酸 | (E)-3-(1H-吲哚-3-基)丙-2-烯酸 | zh-stereo-locant |
| C0349 | 8-indole | `OC(=O)/C=C\c1c[nH]c2ccccc12` | (2Z)-3-(1H-吲哚-3-基)丙-2-烯酸 | (Z)-3-(1H-吲哚-3-基)丙-2-烯酸 | zh-stereo-locant |
| C0378 | 8-quinoline | `Oc1cccc2cccnc12` | 喹啉-8-酚 | 喹啉-8-醇 | zh-phenol |
| B0032 | 9-spiro | `O[C@@H]1CCC2(C1)CCCCC2` | (2R)-螺[4.5]癸-2-醇 | (R)-螺[4.5]癸-2-醇 | zh-stereo-locant |
| B0033 | 9-spiro | `O[C@H]1CCC2(C1)CCCCC2` | (2S)-螺[4.5]癸-2-醇 | (S)-螺[4.5]癸-2-醇 | zh-stereo-locant |
| B0049 | 9-bridged | `O[C@@H]1CN2CCC1CC2` | (3S)-1-氮杂二环[2.2.2]辛-3-醇 | (S)-1-氮杂二环[2.2.2]辛-3-醇 | zh-stereo-locant |
| B0050 | 9-bridged | `O[C@H]1CN2CCC1CC2` | (3R)-1-氮杂二环[2.2.2]辛-3-醇 | (R)-1-氮杂二环[2.2.2]辛-3-醇 | zh-stereo-locant |
| B0068 | 9-bridged | `C=C1C2CCC(C2)C1(C)C` | 2,2-二甲基-3-亚甲基二环[2.2.1]庚烷 | 2,2-二甲基-3-甲亚基二环[2.2.1]庚烷 | zh-ylidene |
| B0082 | 10-macrocycle | `O=C1C[C@H](C)CCCCCCCCCCCC1` | (3R)-3-甲基环十五-1-酮 | (R)-3-甲基环十五-1-酮 | zh-stereo-locant |
| B0083 | 10-macrocycle | `O=C1C[C@@H](C)CCCCCCCCCCCC1` | (3S)-3-甲基环十五-1-酮 | (S)-3-甲基环十五-1-酮 | zh-stereo-locant |
| B0084 | 10-macrocycle | `C1/C=C\CC/C=C/CC/C=C/C1` | (1Z,5E,9E)-环十二-1,5,9-三烯 | (1Z,5E,9E)-环十二碳-1,5,9-三烯 | zh-carbon |
| B0085 | 10-macrocycle | `C1/C=C/CC/C=C/CC/C=C/C1` | (1E,5E,9E)-环十二-1,5,9-三烯 | (1E,5E,9E)-环十二碳-1,5,9-三烯 | zh-carbon |
| B0086 | 10-macrocycle | `C1CCCCC/C=C\CCCC1` | (Z)-环十二烯 | (Z)-环十二碳烯 | zh-carbon |
| B0087 | 10-macrocycle | `C1CCCCC/C=C/CCCC1` | (E)-环十二烯 | (E)-环十二碳烯 | zh-carbon |
| B0095 | 10-macrocycle | `O=C1CCCCCCCCCCCCCCO1` | 氧杂环十六-2-酮 | 1-氧杂环十六-2-酮 | IUPAC 2013 置换（“a”）名称写出杂原子位次，单个杂原子也写 1：1-azacyclotridecine、1-azacyclododeca-1,5,7,9,11-pentaen-6-yl（P-31.1.4.2.4、P-22.2.3 示例）；期望名省去“1-”是 CAS 式写法 |
| B0096 | 10-macrocycle | `O=C1CCCCCCCCCCCO1` | 氧杂环十三-2-酮 | 1-氧杂环十三-2-酮 | IUPAC 2013 置换（“a”）名称写出杂原子位次，单个杂原子也写 1：1-azacyclotridecine、1-azacyclododeca-1,5,7,9,11-pentaen-6-yl（P-31.1.4.2.4、P-22.2.3 示例）；期望名省去“1-”是 CAS 式写法 |
| B0097 | 10-macrocycle | `O=C1CCCCCCCCCCCN1` | 氮杂环十三-2-酮 | 1-氮杂环十三-2-酮 | IUPAC 2013 置换（“a”）名称写出杂原子位次，单个杂原子也写 1：1-azacyclotridecine、1-azacyclododeca-1,5,7,9,11-pentaen-6-yl（P-31.1.4.2.4、P-22.2.3 示例）；期望名省去“1-”是 CAS 式写法 |
| B0098 | 10-macrocycle | `CN1C(=O)CCCCCCCCCC1` | 1-甲基氮杂环十二-2-酮 | 1-甲基-1-氮杂环十二-2-酮 | IUPAC 2013 置换（“a”）名称写出杂原子位次，单个杂原子也写 1：1-azacyclotridecine、1-azacyclododeca-1,5,7,9,11-pentaen-6-yl（P-31.1.4.2.4、P-22.2.3 示例）；期望名省去“1-”是 CAS 式写法 |
| B0109 | 11-anhydride | `O=C1CCC(=O)O1` | 氧杂环戊烷-2,5-二酮 | 氧杂环戊-2,5-二酮 | zh-alkane |
| B0118 | 11-imine | `CC(C)=N` | 丙-2-亚胺 | 丙烷-2-亚胺 | zh-alkane |
| B0119 | 11-imine | `CN=C(C)C` | N-甲基丙-2-亚胺 | N-甲基丙烷-2-亚胺 | zh-alkane |
| B0121 | 11-imine | `N=C1CCCCC1` | 环己亚胺 | 环己烷亚胺 | zh-alkane |
| B0122 | 11-imine | `c1ccc(cc1)/C=N/c1ccccc1` | (E)-N,1-二苯基甲亚胺 | (E)-N,1-二苯基甲烷亚胺 | zh-alkane |
| B0123 | 11-imine | `C/N=C/c1ccccc1` | (E)-N-甲基-1-苯基甲亚胺 | (E)-N-甲基-1-苯基甲烷亚胺 | zh-alkane |
| B0124 | 11-oxime | `CC(C)=NO` | 丙酮肟 | 丙-2-酮肟 | 肟按 CCS 2017 写作“羰基化合物名 + 肟”（戊-3-酮肟，CCS 示例）；丙-2-酮 是本程序对丙酮的系统名，期望名用保留名 丙酮 |
| B0130 | 11-oxime | `C/C(=N\O)c1ccccc1` | (E)-苯乙酮肟 | (E)-1-苯基乙-1-酮肟 | 肟按 CCS 2017 写作“羰基化合物名 + 肟”（戊-3-酮肟，CCS 示例）；1-苯基乙-1-酮 是本程序对苯乙酮的系统名，期望名用俗名 苯乙酮 |
| B0131 | 11-hydrazone | `CC(C)=NN` | 丙酮腙 | (丙-2-亚基)肼 | CCS 2017 p. 207：腙可按肼的取代名命名（1,2-二异丙亚基乙氮烷(肼)）；官能类名“丙酮腙”（p. 147 丙醛腙）也可用 |
| B0132 | 11-hydrazone | `CC(C)=NNc1ccccc1` | 丙酮苯腙 | 1-苯基-2-(丙-2-亚基)肼 | 同 B0131（肼的取代名，CCS 2017 p. 207） |
| B0133 | 11-hydrazone | `CC(C)N=Nc1ccccc1` | 苯基(丙-2-基)二氮烯 | 苯基(丙-2-基)乙氮烯 | CCS 2017 pp. 173–175：HN=NH 称 乙氮烯（diazene）；“二氮烯”为另一写法 |
| B0134 | 11-hydrazone | `N/N=C/c1ccccc1` | (E)-苯甲醛腙 | (E)-苯甲亚基肼 | 同 B0131（肼的取代名，CCS 2017 p. 207），(E) 为 C=N 的构型 |
| B0145 | 11-hydroxylamine | `NOCc1ccccc1` | O-苄基羟胺 | O-苯甲基羟胺 | zh-benzyl |
| B0146 | 11-azo | `c1ccc(cc1)/N=N/c1ccccc1` | (E)-二苯基二氮烯 | (E)-二苯基乙氮烯 | 同 B0133（乙氮烯，CCS 2017 pp. 173–175） |
| B0147 | 11-azo | `c1ccc(cc1)/N=N\c1ccccc1` | (Z)-二苯基二氮烯 | (Z)-二苯基乙氮烯 | 同 B0133（乙氮烯，CCS 2017 pp. 173–175） |
| B0148 | 11-azo | `Nc1ccc(cc1)/N=N/c1ccccc1` | 4-[(E)-苯基二氮烯基]苯胺 | 4-[(E)-苯基乙氮烯基]苯胺 | 同 B0133（乙氮烯基，CCS 2017 pp. 173–175） |
| B0149 | 11-azo | `CC(C)(C#N)N=NC(C)(C)C#N` | 2,2′-(二氮烯-1,2-二基)双(2-甲基丙腈) | 2-[(2-氰基丙-2-基)乙氮烯基]-2-甲基丙腈 | 取代命名（以较优先的腈为母体，另一半为取代基）；期望名为乘法命名，两者均为系统名，指同一结构 |
| B0157 | 11-urea | `CC(=O)NC(N)=O` | N-氨基甲酰基乙酰胺 | N-(氨基羰基)乙酰胺 | carbamoyl 的中文按 CCS 书正文写作 氨基羰基（“(氨基羰基氨基)”）；氨基甲酰基 是 1980 年版的写法 |
| B0172 | 11-carbonate | `O=C1OCCO1` | 1,3-二氧杂环戊烷-2-酮 | 1,3-二氧杂环戊-2-酮 | zh-alkane |
| B0173 | 11-carbonate | `CC1COC(=O)O1` | 4-甲基-1,3-二氧杂环戊烷-2-酮 | 4-甲基-1,3-二氧杂环戊-2-酮 | zh-alkane |
| B0191 | 11-nitroso | `ON=C1C=CC(=O)C=C1` | 4-(羟基亚氨基)环己-2,5-二烯-1-酮 | 4-(羟氨亚基)环己-2,5-二烯-1-酮 | CCS 2017 p. 206：=N–OH 作前缀写 羟氨亚基；“羟基亚氨基”为旧写法 |
| B0192 | 11-peroxide | `CC(C)(C)OOC(C)(C)C` | 二叔丁基过氧化物 | 2-(叔丁基过氧基)-2-甲基丙烷 | CCS 2017 p. 194：R–O–O– 作前缀写 R-过氧基（乙基过氧基）；“二叔丁基过氧化物”为官能类名称 |
| B0193 | 11-peroxide | `CC(C)(C)OO` | 叔丁基过氧化氢 | 2-过羟基-2-甲基丙烷 | CCS 2017 p. 194：氢过氧化物在中文中只用前缀 过羟基（1-过羟基-1,2,3,4-四氢萘）；“叔丁基过氧化氢”为通俗名 |
| B0211 | 12-thiol | `N[C@@H](CS)C(=O)O` | (2R)-2-氨基-3-巯基丙酸 | (R)-2-氨基-3-巯基丙酸 | zh-stereo-locant |
| B0212 | 12-thiol | `N[C@H](CS)C(=O)O` | (2S)-2-氨基-3-巯基丙酸 | (S)-2-氨基-3-巯基丙酸 | zh-stereo-locant |
| B0214 | 12-sulfide | `CSC` | 二甲硫醚 | (甲硫基)甲烷 | 期望名是类名（二甲硫醚、二甲亚砜、二甲基砜、二苯砜、二苯基甲烷），本程序给取代名（(甲硫基)甲烷 等，按 IUPAC 2013 取代名的中文写法，含硫基团写法注明未核定）；两者都指向该结构 |
| B0220 | 12-sulfide | `CSCC[C@H](N)C(=O)O` | (2S)-2-氨基-4-(甲硫基)丁酸 | (S)-2-氨基-4-(甲硫基)丁酸 | zh-stereo-locant |
| B0222 | 12-disulfide | `CSSC` | 二甲基二硫醚 | 二甲基二硫烷 | CCS 2017 p. 195：二硫化物以 二硫烷 为母体（二苯基二硫烷、乙基二硫烷）；“二硫醚”为旧写法 |
| B0223 | 12-disulfide | `c1ccc(cc1)SSc1ccccc1` | 二苯基二硫醚 | 二苯基二硫烷 | 同 B0222（CCS 2017 p. 195 二苯基二硫烷） |
| B0224 | 12-disulfide | `C=CCSSCC=C` | 二烯丙基二硫醚 | 二(丙-2-烯-1-基)二硫烷 | 同 B0222（CCS 2017 p. 195 二硫烷为母体） |
| B0226 | 12-sulfoxide | `CS(C)=O` | 二甲基亚砜 | (甲基亚磺酰基)甲烷 | 期望名是类名（二甲硫醚、二甲亚砜、二甲基砜、二苯砜、二苯基甲烷），本程序给取代名（(甲硫基)甲烷 等，按 IUPAC 2013 取代名的中文写法，含硫基团写法注明未核定）；两者都指向该结构 |
| B0227 | 12-sulfoxide | `CS(=O)c1ccccc1` | (甲亚磺酰基)苯 | (甲基亚磺酰基)苯 | zh-sulfonyl |
| B0228 | 12-sulfoxide | `C[S@@](=O)c1ccccc1` | [(R)-甲亚磺酰基]苯 | [(R)-甲基亚磺酰基]苯 | zh-sulfonyl |
| B0229 | 12-sulfoxide | `C[S@](=O)c1ccccc1` | [(S)-甲亚磺酰基]苯 | [(S)-甲基亚磺酰基]苯 | zh-sulfonyl |
| B0230 | 12-sulfoxide | `CS(=O)c1ccc(Cl)cc1` | 1-氯-4-(甲亚磺酰基)苯 | 1-氯-4-(甲基亚磺酰基)苯 | zh-sulfonyl |
| B0231 | 12-sulfone | `CS(C)(=O)=O` | 二甲基砜 | (甲基磺酰基)甲烷 | 期望名是类名（二甲硫醚、二甲亚砜、二甲基砜、二苯砜、二苯基甲烷），本程序给取代名（(甲硫基)甲烷 等，按 IUPAC 2013 取代名的中文写法，含硫基团写法注明未核定）；两者都指向该结构 |
| B0232 | 12-sulfone | `CS(=O)(=O)c1ccccc1` | (甲磺酰基)苯 | (甲基磺酰基)苯 | zh-sulfonyl |
| B0233 | 12-sulfone | `O=S(=O)(c1ccccc1)c1ccccc1` | 二苯砜 | (苯基磺酰基)苯 | 期望名是类名（二甲硫醚、二甲亚砜、二甲基砜、二苯砜、二苯基甲烷），本程序给取代名（(甲硫基)甲烷 等，按 IUPAC 2013 取代名的中文写法，含硫基团写法注明未核定）；两者都指向该结构 |
| B0234 | 12-sulfone | `Nc1ccc(cc1)S(=O)(=O)c1ccc(N)cc1` | 4,4′-磺酰基二苯胺 | 4-[(4-氨基苯基)磺酰基]苯胺 | IUPAC 2013 P-15.3：多元（multiplicative）名称是 PIN，取代名是允许的一般名称；结构唯一 |
| B0235 | 12-sulfone | `CS(=O)(=O)c1ccc(C)cc1` | 1-(甲磺酰基)-4-甲基苯 | 1-(甲基磺酰基)-4-甲基苯 | zh-sulfonyl |
| B0265 | 12-sulfonyl-sub | `CS(=O)(=O)c1ccc(cc1)C(=O)O` | 4-(甲磺酰基)苯甲酸 | 4-(甲基磺酰基)苯甲酸 | zh-sulfonyl |
| B0266 | 12-sulfonyl-sub | `CS(=O)(=O)c1cccc(c1)C(=O)O` | 3-(甲磺酰基)苯甲酸 | 3-(甲基磺酰基)苯甲酸 | zh-sulfonyl |
| B0270 | 13-phosphate | `CCOP(=O)(O)OCC` | 磷酸二乙酯 | 磷酸氢二乙酯 | 对应英文 diethyl hydrogen phosphate（P-65.6.3.2.3），写出未成酯的酸性氢；“磷酸二乙酯”省去“氢”，两者指同一化合物 |
| B0277 | 13-phosphonate | `CCOP(=O)(Cc1ccccc1)OCC` | 苄基膦酸二乙酯 | 苯甲基膦酸二乙酯 | zh-benzyl |
| B0279 | 13-phosphine | `c1ccc(cc1)P(c1ccccc1)c1ccccc1` | 三苯基膦 | 三苯基磷烷 | CCS 2017 p. 252：PH3 的烃基取代物命名为 X基(甲)磷烷，括注 X基膦（乙基(甲)磷烷(乙基膦)） |
| B0280 | 13-phosphine | `CP(C)C` | 三甲基膦 | 三甲基磷烷 | 同 B0279（CCS 2017 p. 252） |
| B0281 | 13-phosphine-oxide | `O=P(c1ccccc1)(c1ccccc1)c1ccccc1` | 三苯基氧化膦 | 三苯基-λ⁵-磷烷酮 | CCS 2017 p. 252–253：五价磷母体为 λ5-磷烷；P=O 用后缀“酮”（英文 triphenyl-λ5-phosphanone）；“三苯基氧化膦”为官能类旧名 |
| B0282 | 13-phosphine-oxide | `CP(C)(C)=O` | 三甲基氧化膦 | 三甲基-λ⁵-磷烷酮 | 同 B0281（λ5-磷烷酮） |
| B0283 | 13-phosphonium | `[Br-].c1ccc(cc1)[P+](c1ccccc1)(c1ccccc1)c1ccccc1` | 溴化四苯基鏻 | 溴化四苯基磷正离子 | CCS 2017 p. 264：PH4⁺ 写 (甲)磷(烷)正离子，注 b 说明曾仿“铵(离子)”用“鏻(离子)”，本建议倾向于不用这类生僻字；“鏻”为旧写法，两者指同一正离子 |
| B0284 | 13-phosphonium | `C[P+](c1ccccc1)(c1ccccc1)c1ccccc1.[Br-]` | 溴化甲基三苯基鏻 | 溴化甲基(三苯基)磷正离子 | CCS 2017 p. 264：PH4⁺ 写 (甲)磷(烷)正离子，注 b 说明曾仿“铵(离子)”用“鏻(离子)”，本建议倾向于不用这类生僻字；“鏻”为旧写法，两者指同一正离子 |
| B0289 | 13-boron | `OB(O)/C=C/c1ccccc1` | [(E)-2-苯基乙烯基]硼酸 | [(E)-2-苯基乙烯-1-基]硼酸 | zh-ethenyl-locant |
| B0293 | 13-boronate | `CC1(C)OB(OC1(C)C)c1ccccc1` | 4,4,5,5-四甲基-2-苯基-1,3,2-二氧杂硼杂环戊烷 | 4,4,5,5-四甲基-2-苯基-1,3,2-二氧硼杂环戊烷 | zh-hw-za |
| B0294 | 13-boronate | `CC1(C)OBOC1(C)C` | 4,4,5,5-四甲基-1,3,2-二氧杂硼杂环戊烷 | 4,4,5,5-四甲基-1,3,2-二氧硼杂环戊烷 | zh-hw-za |
| B0295 | 13-boronate | `C=CB1OC(C)(C)C(C)(C)O1` | 2-乙烯基-4,4,5,5-四甲基-1,3,2-二氧杂硼杂环戊烷 | 2-乙烯基-4,4,5,5-四甲基-1,3,2-二氧硼杂环戊烷 | zh-hw-za |
| B0298 | 13-silane | `C[Si](C)(C)Cl` | 氯三甲基硅烷 | 氯(三甲基)硅烷 | zh-mononuclear-paren |
| B0300 | 13-silane | `CC(C)(C)[Si](C)(C)Cl` | 叔丁基(氯)二甲基硅烷 | 叔丁基(氯)(二甲基)硅烷 | zh-mononuclear-paren |
| B0305 | 13-silylether | `CC(C)(C)[Si](C)(C)Oc1ccccc1` | 叔丁基(二甲基)苯氧基硅烷 | 叔丁基(二甲基)(苯氧基)硅烷 | 单核母体上后续取代基加括号（CCS 2017 p. 185 苄基(三甲基)铵）；期望名部分加括号，两者指同一化合物 |
| B0306 | 13-silylether | `OCCCCO[Si](C)(C)C(C)(C)C` | 4-{[叔丁基(二甲基)硅基]氧基}丁-1-醇 | 4-[叔丁基(二甲基)硅氧基]丁-1-醇 | “硅氧基”是 硅基+氧基 的缩写，与 甲基+氧基→甲氧基 相同；期望名不缩写，两者指同一基团 |
| B0307 | 13-silylether | `C[Si](C)(C)OC1=CCCCC1` | [(环己-1-烯-1-基)氧基]三甲基硅烷 | [(环己-1-烯-1-基)氧基](三甲基)硅烷 | zh-mononuclear-paren |
| B0309 | 13-siloxane | `C[Si]1(C)O[Si](C)(C)O[Si](C)(C)O[Si](C)(C)O1` | 八甲基环四硅氧烷 | 2,2,4,4,6,6,8,8-八甲基-1,3,5,7,2,4,6,8-四氧四硅杂环辛烷 | Hantzsch–Widman 名称（P-22.2.2；英文备选名 2,2,4,4,6,6,8,8-octamethyl-1,3,5,7,2,4,6,8-tetroxatetrasilocane）；“八甲基环四硅氧烷”为交替原子环的名称（P-22.2.4），两者指同一化合物 |
| B0310 | 13-siloxane | `C[Si](C)(C)N[Si](C)(C)C` | 1,1,1,3,3,3-六甲基二硅氮烷 | 1,1,1-三甲基-N-(三甲基硅基)硅胺 | 以硅胺（silanamine）为母体的取代名（与英文 1,1,1-trimethyl-N-(trimethylsilyl)silanamine 对应）；“六甲基二硅氮烷”以交替原子链为母体，两者指同一化合物 |
| D0004 | 14-RS | `OC(=O)[C@@H](N)C` | (2S)-2-氨基丙酸 | (S)-2-氨基丙酸 | zh-stereo-locant |
| D0015 | 14-meso | `C[C@@H](O)C[C@@H](O)C` | (2R,4S)-戊烷-2,4-二醇 | (2R,4S)-戊-2,4-二醇 | zh-alkane |
| D0016 | 14-RS | `C[C@@H](O)C[C@H](O)C` | (2R,4R)-戊烷-2,4-二醇 | (2R,4R)-戊-2,4-二醇 | zh-alkane |
| D0020 | 14-RS | `O[C@@H](c1ccccc1)[C@@H](O)c1ccccc1` | (1S,2S)-1,2-二苯基乙烷-1,2-二醇 | (1S,2S)-1,2-二苯基乙-1,2-二醇 | zh-alkane |
| D0021 | 14-EZ | `C/C=C/C` | (2E)-丁-2-烯 | (E)-丁-2-烯 | zh-stereo-locant |
| D0022 | 14-EZ | `C/C=C\C` | (2Z)-丁-2-烯 | (Z)-丁-2-烯 | zh-stereo-locant |
| D0028 | 14-EZ | `OC(=O)/C(C)=C\C` | (2Z)-2-甲基丁-2-烯酸 | (Z)-2-甲基丁-2-烯酸 | zh-stereo-locant |
| D0029 | 14-EZ | `OC(=O)/C(C)=C/C` | (2E)-2-甲基丁-2-烯酸 | (E)-2-甲基丁-2-烯酸 | zh-stereo-locant |
| D0054 | 14-ring | `N[C@@H]1CCCC[C@H]1N` | (1R,2R)-环己烷-1,2-二胺 | (1R,2R)-环己-1,2-二胺 | zh-alkane |
| D0057 | 14-pseudo | `C[C@@H](O)[C@@H](O)[C@@H](O)C` | (2R,3s,4S)-戊烷-2,3,4-三醇 | (2R,3s,4S)-戊-2,3,4-三醇 | zh-alkane |
| D0058 | 14-pseudo | `C[C@@H](O)[C@H](O)[C@@H](O)C` | (2R,3r,4S)-戊烷-2,3,4-三醇 | (2R,3r,4S)-戊-2,3,4-三醇 | zh-alkane |
| D0067 | 14-axial | `C[CH]=[C@]=[CH]CC` | (Ra)-己-2,3-二烯 | 己-2,3-二烯 | 条目说明：SMILES 的累积二烯构型（OpenSMILES @）在 RDKit 2023.09 读入时丢失；读入的结构不含轴手性时，唯一可接受的输出是不带描述符的 hexa-2,3-diene（本程序另注明构型未定） |
| D0074 | 15-isotope | `[2H]C(Cl)(Cl)Cl` | 三氯(2H1)甲烷 | 三氯(²H)甲烷 | zh-iso-count-1 |
| D0075 | 15-isotope | `C[13CH2]O` | (1-13C)乙-1-醇 | (1-¹³C)乙醇 | zh-iso-locant |
| D0076 | 15-isotope | `[13CH3]CO` | (2-13C)乙-1-醇 | (2-¹³C)乙醇 | zh-iso-locant |
| D0083 | 15-isotope-stereo | `C[C@@H]([2H])O` | (1R)-(1-2H1)乙-1-醇 | (R)-(1-²H₁)乙醇 | zh-stereo-locant, zh-iso-count-1, zh-iso-locant |
| D0084 | 15-isotope-stereo | `[2H]C[C@H](O)C` | (2R)-(1-2H1)丙-2-醇 | (R)-(1-²H₁)丙-2-醇 | zh-stereo-locant |
| D0086 | 15-cation | `C[N+](C)(C)C` | N,N,N-三甲基甲铵 | 四甲基铵 | CCS 2017 p. 264：季铵正离子写 四甲基铵 |
| D0087 | 15-anion | `CC(=O)[O-]` | 乙酸根 | 乙酸根离子 | CCS 2017 p. 268：单独的负离子写 乙酸根离子 |
| D0088 | 15-cation | `c1cc[nH+]cc1` | 吡啶-1-鎓 | 吡啶-1-正离子 | CCS 2017 pp. 264–265：环中氮正离子写 吡啶-1-正离子（不用“鎓”） |
| D0090 | 15-anion | `[O-]c1ccccc1` | 苯酚根 | 苯酚根离子 | CCS 2017 p. 268：单独的负离子写 …根离子 |
| D0093 | 15-cation | `CC[n+]1ccn(C)c1` | 1-乙基-3-甲基-1H-咪唑-3-鎓 | 1-乙基-3-甲基-1H-咪唑-3-正离子 | 同 D0088（-3-正离子，CCS 2017 p. 265） |
| D0094 | 15-cation | `C[N+](C)(C)CCO` | 2-羟基-N,N,N-三甲基乙-1-铵 | (2-羟基乙基)(三甲基)铵 | CCS 2017 p. 185：苄基(三甲基)铵 —— 铵正离子上的取代基按字母顺序列出，后续的加括号 |
| D0104 | 15-salt | `CC[NH+](CC)CC.[Cl-]` | 氯化N,N-二乙基乙铵 | 氯化-N,N-二乙基乙铵 | CCS 2017 p. 185：溴化-N-甲基苯铵 —— 字母位次前加短横 |
| D0106 | 15-salt-1:2 | `[Ca+2].CC(=O)[O-].CC(=O)[O-]` | 乙酸钙 | 二乙酸钙 | CCS 2017 p. 229：二乙酸钙（写出负离子个数） |
| D0107 | 15-salt | `C[N+](C)(C)C.[Cl-]` | 氯化四甲铵 | 氯化四甲基铵 | 同 D0086（CCS 2017 p. 264 四甲基铵） |
| D0108 | 15-salt | `C[N+](C)(C)CCO.[Cl-]` | 氯化胆碱 | 氯化(2-羟基乙基)(三甲基)铵 | 同 D0094（取代铵的系统名）；“氯化胆碱”为俗名 |
| D0110 | 15-salt-3:1 | `[Na+].[Na+].[Na+].[O-]C(=O)CC(O)(CC(=O)[O-])C(=O)[O-]` | 2-羟基丙烷-1,2,3-三甲酸三钠 | 2-羟基丙-1,2,3-三甲酸三钠 | zh-alkane |
| D0120 | 16-drug | `C[C@H](C(=O)O)c1ccc(CC(C)C)cc1` | (2S)-2-[4-(2-甲基丙基)苯基]丙酸 | (S)-2-[4-(2-甲基丙基)苯基]丙酸 | zh-stereo-locant |
| D0122 | 16-terpene | `CC1=CC[C@@H](CC1)C(C)=C` | (4R)-1-甲基-4-(丙-1-烯-2-基)环己-1-烯 | (R)-1-甲基-4-(丙-1-烯-2-基)环己-1-烯 | zh-stereo-locant |
| D0123 | 16-terpene | `CC1=CC[C@H](CC1=O)C(C)=C` | (5R)-2-甲基-5-(丙-1-烯-2-基)环己-2-烯-1-酮 | (R)-2-甲基-5-(丙-1-烯-2-基)环己-2-烯-1-酮 | zh-stereo-locant |
| D0124 | 16-terpene | `CC1=CC[C@@H](CC1=O)C(C)=C` | (5S)-2-甲基-5-(丙-1-烯-2-基)环己-2-烯-1-酮 | (S)-2-甲基-5-(丙-1-烯-2-基)环己-2-烯-1-酮 | zh-stereo-locant |
| D0129 | 16-amine | `NCCc1ccc(O)c(O)c1` | 4-(2-氨基乙基)苯-1,2-二醇 | 4-(2-氨基乙基)苯-1,2-二酚 | zh-phenol |
| D0141 | 16-terpene | `CC(C)=CCC/C(C)=C\C=O` | (2Z)-3,7-二甲基辛-2,6-二烯醛 | (Z)-3,7-二甲基辛-2,6-二烯醛 | zh-stereo-locant |
| D0142 | 16-terpene | `CC(C)=CCC/C(C)=C/CO` | (2E)-3,7-二甲基辛-2,6-二烯-1-醇 | (E)-3,7-二甲基辛-2,6-二烯-1-醇 | zh-stereo-locant |
| D0151 | 16-alkaloid | `CN[C@@H](C)[C@H](O)c1ccccc1` | (1R,2S)-2-(甲基氨基)-1-苯基丙-1-醇 | (1R,2S)-2-(甲氨基)-1-苯基丙-1-醇 | zh-methylamino |
| D0152 | 16-alkaloid | `CN[C@@H](C)[C@@H](O)c1ccccc1` | (1S,2S)-2-(甲基氨基)-1-苯基丙-1-醇 | (1S,2S)-2-(甲氨基)-1-苯基丙-1-醇 | zh-methylamino |
| D0156 | 16-phenylpropanoid | `COc1cc(CNC(=O)CCCC/C=C/C(C)C)ccc1O` | (6E)-N-[(4-羟基-3-甲氧基苯基)甲基]-8-甲基壬-6-烯酰胺 | (E)-N-[(4-羟基-3-甲氧基苯基)甲基]-8-甲基壬-6-烯酰胺 | zh-stereo-locant |
| D0157 | 16-amino-acid | `N[C@@H](Cc1ccc(O)c(O)c1)C(=O)O` | (2S)-2-氨基-3-(3,4-二羟基苯基)丙酸 | (S)-2-氨基-3-(3,4-二羟基苯基)丙酸 | zh-stereo-locant |

#### 应拒绝且已拒绝（32）

| 编号 | 类别 | SMILES | 英文 | 中文 |
|---|---|---|---|---|
| D0159 | 17-polymer | `*CC*` | 含 R 基、未知标签或无法展开的缩写 | 含 R 基、未知标签或无法展开的缩写 |
| D0160 | 17-polymer | `*CC(*)c1ccccc1` | 含 R 基、未知标签或无法展开的缩写 | 含 R 基、未知标签或无法展开的缩写 |
| D0161 | 17-polymer | `*CC(*)Cl` | 含 R 基、未知标签或无法展开的缩写 | 含 R 基、未知标签或无法展开的缩写 |
| D0162 | 17-polymer | `*OCCOC(=O)c1ccc(cc1)C(*)=O` | 含 R 基、未知标签或无法展开的缩写 | 含 R 基、未知标签或无法展开的缩写 |
| D0163 | 17-polymer | `*NCCCCCC(*)=O` | 含 R 基、未知标签或无法展开的缩写 | 含 R 基、未知标签或无法展开的缩写 |
| D0164 | 17-polymer | `*CC(*)C` | 含 R 基、未知标签或无法展开的缩写 | 含 R 基、未知标签或无法展开的缩写 |
| D0165 | 17-polymer | `*CCO*` | 含 R 基、未知标签或无法展开的缩写 | 含 R 基、未知标签或无法展开的缩写 |
| D0166 | 17-polymer | `*CC(*)(C)C(=O)OC` | 含 R 基、未知标签或无法展开的缩写 | 含 R 基、未知标签或无法展开的缩写 |
| D0167 | 17-Rgroup | `*C(=O)O \|$_R1;;;$\|` | 含 R 基、未知标签或无法展开的缩写 | 含 R 基、未知标签或无法展开的缩写 |
| D0168 | 17-Rgroup | `*c1ccc(*)cc1 \|$_R1;;;;;_R2;;$\|` | 含 R 基、未知标签或无法展开的缩写 | 含 R 基、未知标签或无法展开的缩写 |
| D0169 | 17-attach-point | `[*:1]c1ccccc1` | 含 R 基、未知标签或无法展开的缩写 | 含 R 基、未知标签或无法展开的缩写 |
| D0170 | 17-attach-point | `C=CC[*]` | 含 R 基、未知标签或无法展开的缩写 | 含 R 基、未知标签或无法展开的缩写 |
| D0171 | 17-attach-point | `[*]C(=O)N[*]` | 含 R 基、未知标签或无法展开的缩写 | 含 R 基、未知标签或无法展开的缩写 |
| D0172 | 17-variable-attach | `*C.Oc1ccccc1 \|m:0:4.5.6.7.8\|` | 含 R 基、未知标签或无法展开的缩写 | 含 R 基、未知标签或无法展开的缩写 |
| D0173 | 17-variable-attach | `Cc1ccccc1.*Cl \|m:7:2.3.4.5.6\|` | 含 R 基、未知标签或无法展开的缩写 | 含 R 基、未知标签或无法展开的缩写 |
| D0174 | 17-organometallic | `[cH-]1cccc1.[cH-]1cccc1.[Fe+2]` | 含本阶段不支持的带电原子（如碳正离子、碳负离子、氧鎓、磷鎓） | 含本阶段不支持的带电原子（如碳正离子、碳负离子、氧鎓、磷鎓） |
| D0175 | 17-organometallic | `C[Mg]Br` | 含不支持的元素：Mg | 含不支持的元素：Mg |
| D0176 | 17-organometallic | `Br[Mg]c1ccccc1` | 含不支持的元素：Mg | 含不支持的元素：Mg |
| D0177 | 17-metal-complex | `Cl[Pt](Cl)([NH3])[NH3]` | 无法读入：第 3 根键是配位键（键型 9），本程序还不能表示，没有读入这个结构 | 无法读入：第 3 根键是配位键（键型 9），本程序还不能表示，没有读入这个结构 |
| D0178 | 17-organometallic | `[Li]CCCC` | 含不支持的元素：Li | 含不支持的元素：Li |
| D0179 | 17-organometallic | `CC[Pb](CC)(CC)CC` | 含不支持的元素：Pb | 含不支持的元素：Pb |
| D0180 | 17-organometallic | `CC[Zn]CC` | 含不支持的元素：Zn | 含不支持的元素：Zn |
| D0181 | 17-metal-complex | `CC(=O)O[Pd]OC(C)=O` | 含不支持的元素：Pd | 含不支持的元素：Pd |
| D0182 | 17-organometallic | `CCCC[Sn](Cl)(CCCC)CCCC` | 含不支持的元素：Sn | 含不支持的元素：Sn |
| D0183 | 17-metal-complex | `[O+]#[C-][Ni]([C-]#[O+])([C-]#[O+])[C-]#[O+]` | 无法读入：第 2 根键是配位键（键型 9），本程序还不能表示，没有读入这个结构 | 无法读入：第 2 根键是配位键（键型 9），本程序还不能表示，没有读入这个结构 |
| D0184 | 17-radical | `[CH3]` | 含自由基 | 含自由基 |
| D0185 | 17-radical | `C[C](C)C` | 含自由基 | 含自由基 |
| D0186 | 17-radical | `[CH2]c1ccccc1` | 含自由基 | 含自由基 |
| D0187 | 17-radical | `CC1(C)CCCC(C)(C)N1[O]` | 含自由基 | 含自由基 |
| D0188 | 17-radical | `[O]c1ccccc1` | 含自由基 | 含自由基 |
| D0189 | 17-radical | `[C](c1ccccc1)(c1ccccc1)c1ccccc1` | 含自由基 | 含自由基 |
| D0190 | 17-radical | `[CH2]` | 含自由基 | 含自由基 |

#### 不适用（5）

| 编号 | 类别 | SMILES | 期望 | 依据 |
|---|---|---|---|---|
| D0059 | 14-relative | `Br[C@@H]1C[C@@H]1Cl` | rel-(1R,2S)-1-bromo-2-chlorocyclopropane | 期望名带 rel- / rac-，但集合中的 SMILES 是绝对构型（@ / @@），输入不含“相对 / 外消旋”的信息；程序按所画的绝对构型命名，本条不适用（app 中以 AND / OR 增强立体表示外消旋或相对构型，此类输入明确拒绝） |
| D0060 | 14-racemic | `C[C@@H](O)CCC` | rac-(2R)-pentan-2-ol | 期望名带 rel- / rac-，但集合中的 SMILES 是绝对构型（@ / @@），输入不含“相对 / 外消旋”的信息；程序按所画的绝对构型命名，本条不适用（app 中以 AND / OR 增强立体表示外消旋或相对构型，此类输入明确拒绝） |
| D0061 | 14-racemic | `O[C@@H]1CCCC[C@H]1Cl` | rac-(1R,2R)-2-chlorocyclohexan-1-ol | 期望名带 rel- / rac-，但集合中的 SMILES 是绝对构型（@ / @@），输入不含“相对 / 外消旋”的信息；程序按所画的绝对构型命名，本条不适用 |
| D0062 | 14-relative | `C[C@@H](O)[C@@H](C)c1ccccc1` | rel-(2R,3S)-3-phenylbutan-2-ol | 期望名带 rel- / rac-，但集合中的 SMILES 是绝对构型（@ / @@），输入不含“相对 / 外消旋”的信息；程序按所画的绝对构型命名，本条不适用（app 中以 AND / OR 增强立体表示外消旋或相对构型，此类输入明确拒绝） |
| D0063 | 14-racemic | `N[C@@H]1CCC[C@H](C)C1` | rac-(1R,3S)-3-methylcyclohexan-1-amine | 期望名带 rel- / rac-，但集合中的 SMILES 是绝对构型（@ / @@），输入不含“相对 / 外消旋”的信息；程序按所画的绝对构型命名，本条不适用（app 中以 AND / OR 增强立体表示外消旋或相对构型，此类输入明确拒绝） |

### 扩展集开发集

#### 英文错名（0）

无。

#### 中文错名（0）

无。

#### 拒绝（期望给出名称的样本）（163）

| 编号 | 类别 | SMILES | 期望（英文） | 英文 | 中文 |
|---|---|---|---|---|---|
| PB0023 | 21-phosphane-cyclic | `c1ccc(cc1)P1c2ccccc2-c2ccccc21` | 5-phenyl-5H-dibenzo[b,d]phosphole | 含磷、硅、硼的不饱和环，本阶段暂不支持 | 含磷、硅、硼的不饱和环，本阶段暂不支持 |
| PB0031 | 21-phosphane-oxide | `[Se]=P(c1ccccc1)(c1ccccc1)c1ccccc1` | triphenyl-λ⁵-phosphaneselone | 含不支持的元素：Se | 含不支持的元素：Se |
| PB0033 | 21-ylide | `C=P(c1ccccc1)(c1ccccc1)c1ccccc1` | methylidenetri(phenyl)-λ⁵-phosphane | 含本阶段不支持的磷（如磷叶立德 P=C、P=N、五配位磷或带电磷氧化物） | 含本阶段不支持的磷（如磷叶立德 P=C、P=N、五配位磷或带电磷氧化物） |
| PB0034 | 21-ylide | `CCOC(=O)C=P(c1ccccc1)(c1ccccc1)c1ccccc1` | ethyl (triphenyl-λ⁵-phosphanylidene)acetate | 含本阶段不支持的磷（如磷叶立德 P=C、P=N、五配位磷或带电磷氧化物） | 含本阶段不支持的磷（如磷叶立德 P=C、P=N、五配位磷或带电磷氧化物） |
| PB0035 | 21-ylide | `O=CC=P(c1ccccc1)(c1ccccc1)c1ccccc1` | (triphenyl-λ⁵-phosphanylidene)acetaldehyde | 含本阶段不支持的磷（如磷叶立德 P=C、P=N、五配位磷或带电磷氧化物） | 含本阶段不支持的磷（如磷叶立德 P=C、P=N、五配位磷或带电磷氧化物） |
| PB0036 | 21-ylide | `CCCCP(=CC#N)(CCCC)CCCC` | (tributyl-λ⁵-phosphanylidene)acetonitrile | 含本阶段不支持的磷（如磷叶立德 P=C、P=N、五配位磷或带电磷氧化物） | 含本阶段不支持的磷（如磷叶立德 P=C、P=N、五配位磷或带电磷氧化物） |
| PB0037 | 21-ylide | `c1ccc(cc1)N=P(c1ccccc1)(c1ccccc1)c1ccccc1` | N,P,P,P-tetraphenyl-λ⁵-phosphanimine | 含本阶段不支持的磷（如磷叶立德 P=C、P=N、五配位磷或带电磷氧化物） | 含本阶段不支持的磷（如磷叶立德 P=C、P=N、五配位磷或带电磷氧化物） |
| PB0047 | 21-phosphonic-acid | `OP(=O)(O)CP(=O)(O)O` | methylenebis(phosphonic acid) | 含多个同类的磷、硼主体（如双膦酸），本阶段暂不支持 | 含多个同类的磷、硼主体（如双膦酸），本阶段暂不支持 |
| PB0048 | 21-phosphonic-acid | `NCCCC(O)(P(=O)(O)O)P(=O)(O)O` | (4-amino-1-hydroxybutane-1,1-diyl)bis(phosphonic acid) | 含多个同类的磷、硼主体（如双膦酸），本阶段暂不支持 | 含多个同类的磷、硼主体（如双膦酸），本阶段暂不支持 |
| PB0057 | 21-phosphonate-ester | `COP(=O)(OC)C(=[N+]=[N-])C(C)=O` | dimethyl (1-diazo-2-oxopropyl)phosphonate | 含本阶段不支持的带电原子（如碳正离子、碳负离子、氧鎓、磷鎓） | 含本阶段不支持的带电原子（如碳正离子、碳负离子、氧鎓、磷鎓） |
| PB0059 | 21-phosphonate-ester | `CCOP(=O)(CP(=O)(OCC)OCC)OCC` | tetraethyl methylenebis(phosphonate) | 含多个同类的磷、硼主体（如双膦酸），本阶段暂不支持 | 含多个同类的磷、硼主体（如双膦酸），本阶段暂不支持 |
| PB0065 | 21-phosphinic-acid | `OP(=S)(c1ccccc1)c1ccccc1` | diphenylphosphinothioic O-acid | 含硫代磷酸、硫代膦酸及其酯，本阶段暂不支持 | 含硫代磷酸、硫代膦酸及其酯，本阶段暂不支持 |
| PB0067 | 21-acid-halide | `ClP(=O)(c1ccccc1)c1ccccc1` | diphenylphosphinic chloride | 含带杂原子取代基的磷正离子、硼负离子或磷氧化物，本阶段暂不支持 | 含带杂原子取代基的磷正离子、硼负离子或磷氧化物，本阶段暂不支持 |
| PB0069 | 21-acid-halide | `CCOP(=O)(Cl)OCC` | diethyl phosphorochloridate | 含磷、硼含氧酸的酰卤、酰胺（氯替磷酸酯、氨基替膦酸等），本阶段暂不支持 | 含磷、硼含氧酸的酰卤、酰胺（氯替磷酸酯、氨基替膦酸等），本阶段暂不支持 |
| PB0084 | 21-phosphate | `Cc1cn([C@H]2C[C@H](O)[C@@H](COP(O)(O)=O)O2)c(=O)[nH]c1=O` | [(2R,3S,5R)-3-hydroxy-5-(5-methyl-2,4-dioxo-3,4-dihydropyrimidin-1(2H)-yl)oxolan-2-yl]methyl dihydrogen phosphate | 无法用指示氢、加成氢或氢化前缀表示这个环系的氢化状态 | 无法用指示氢、加成氢或氢化前缀表示这个环系的氢化状态 |
| PB0086 | 21-cyclic-ester | `COP1(=O)OCCO1` | 2-methoxy-1,3,2λ⁵-dioxaphospholan-2-one | 环中含带电或五价（λ⁵）的磷、硼原子，本阶段暂不支持 | 环中含带电或五价（λ⁵）的磷、硼原子，本阶段暂不支持 |
| PB0088 | 21-cyclic-ester | `CC1(C)O[PH](=O)OC1(C)C` | 4,4,5,5-tetramethyl-1,3,2λ⁵-dioxaphospholan-2-one | 环中含带电或五价（λ⁵）的磷、硼原子，本阶段暂不支持 | 环中含带电或五价（λ⁵）的磷、硼原子，本阶段暂不支持 |
| PB0089 | 21-cyclic-ester | `O=P1(Oc2ccccc2O1)Oc1ccccc1` | 2-phenoxy-2H-1,3,2λ⁵-benzodioxaphosphol-2-one | 含磷、硅、硼的不饱和环，本阶段暂不支持 | 含磷、硅、硼的不饱和环，本阶段暂不支持 |
| PB0090 | 21-cyclic-ester | `O=P1(OCCCO1)c1ccccc1` | 2-phenyl-1,3,2λ⁵-dioxaphosphinan-2-one | 环中含带电或五价（λ⁵）的磷、硼原子，本阶段暂不支持 | 环中含带电或五价（λ⁵）的磷、硼原子，本阶段暂不支持 |
| PB0091 | 21-cyclic-ester | `ClCCN(CCCl)P1(=O)NCCCO1` | 2-[bis(2-chloroethyl)amino]-1,3,2λ⁵-oxazaphosphinan-2-one | 环中含带电或五价（λ⁵）的磷、硼原子，本阶段暂不支持 | 环中含带电或五价（λ⁵）的磷、硼原子，本阶段暂不支持 |
| PB0092 | 21-cyclic-ester | `ClCCNP1(=O)OCCCN1CCCl` | 3-(2-chloroethyl)-2-[(2-chloroethyl)amino]-1,3,2λ⁵-oxazaphosphinan-2-one | 环中含带电或五价（λ⁵）的磷、硼原子，本阶段暂不支持 | 环中含带电或五价（λ⁵）的磷、硼原子，本阶段暂不支持 |
| PB0094 | 21-amide | `[N-]=[N+]=NP(=O)(Oc1ccccc1)Oc1ccccc1` | diphenyl phosphorazidate | 含本阶段不支持的带电原子（如碳正离子、碳负离子、氧鎓、磷鎓） | 含本阶段不支持的带电原子（如碳正离子、碳负离子、氧鎓、磷鎓） |
| PB0096 | 21-thioester | `CCOP(=S)(OCC)Oc1ccc(cc1)[N+](=O)[O-]` | O,O-diethyl O-(4-nitrophenyl) phosphorothioate | 含硫代磷酸、硫代膦酸及其酯，本阶段暂不支持 | 含硫代磷酸、硫代膦酸及其酯，本阶段暂不支持 |
| PB0097 | 21-thioester | `CCOP(=S)(OCC)Oc1nc(Cl)c(Cl)cc1Cl` | O,O-diethyl O-(3,5,6-trichloropyridin-2-yl) phosphorothioate | 含硫代磷酸、硫代膦酸及其酯，本阶段暂不支持 | 含硫代磷酸、硫代膦酸及其酯，本阶段暂不支持 |
| PB0098 | 21-thioester | `CCOC(=O)CC(SP(=S)(OC)OC)C(=O)OCC` | diethyl 2-[(dimethoxyphosphorothioyl)sulfanyl]butanedioate | 含 P–P、P–S、B–B 等键，本阶段暂不支持 | 含 P–P、P–S、B–B 等键，本阶段暂不支持 |
| PB0099 | 21-thioester | `CCO[P@](=S)(Oc1ccc(cc1)[N+](=O)[O-])c1ccccc1` | (S)-[O-ethyl O-(4-nitrophenyl) phenylphosphonothioate] | 含硫代磷酸、硫代膦酸及其酯，本阶段暂不支持 | 含硫代磷酸、硫代膦酸及其酯，本阶段暂不支持 |
| PB0145 | 22-boronate-ester | `c1ccc(cc1)B1Oc2ccccc2O1` | 2-phenyl-2H-1,3,2-benzodioxaborole | 含磷、硅、硼的不饱和环，本阶段暂不支持 | 含磷、硅、硼的不饱和环，本阶段暂不支持 |
| PB0146 | 22-boronate-ester | `[BH]1Oc2ccccc2O1` | 2H-1,3,2-benzodioxaborole | 含磷、硅、硼的不饱和环，本阶段暂不支持 | 含磷、硅、硼的不饱和环，本阶段暂不支持 |
| PB0164 | 22-aminoborane | `c1ccc(cc1)B1Nc2ccccc2N1` | 2-phenyl-2,3-dihydro-1H-1,3,2-benzodiazaborole | 含磷、硅、硼的不饱和环，本阶段暂不支持 | 含磷、硅、硼的不饱和环，本阶段暂不支持 |
| PB0165 | 22-aminoborane | `c1ccc(cc1)B1Nc2cccc3cccc(N1)c23` | 2-phenyl-2,3-dihydro-1H-naphtho[1,8-de][1,3,2]diazaborinine | 含磷、硅、硼的不饱和环，本阶段暂不支持 | 含磷、硅、硼的不饱和环，本阶段暂不支持 |
| PB0166 | 22-boron-heterocycle | `OB1OCc2ccccc12` | 1,3-dihydro-2,1-benzoxaborol-1-ol | 含磷、硅、硼的不饱和环，本阶段暂不支持 | 含磷、硅、硼的不饱和环，本阶段暂不支持 |
| PB0167 | 22-boron-heterocycle | `OB1OCc2cc(F)ccc12` | 5-fluoro-1,3-dihydro-2,1-benzoxaborol-1-ol | 含磷、硅、硼的不饱和环，本阶段暂不支持 | 含磷、硅、硼的不饱和环，本阶段暂不支持 |
| PB0168 | 22-boron-heterocycle | `N#Cc1ccc(Oc2ccc3B(O)OCc3c2)cc1` | 4-[(1-hydroxy-1,3-dihydro-2,1-benzoxaborol-5-yl)oxy]benzonitrile | 含磷、硅、硼的不饱和环，本阶段暂不支持 | 含磷、硅、硼的不饱和环，本阶段暂不支持 |
| PB0197 | 23-silane-functional | `C[Si](C)(C)OS(=O)(=O)C(F)(F)F` | trimethylsilyl trifluoromethanesulfonate | 含磺酸酐或 S–O–杂原子结构，本阶段暂不支持 | 含磺酸酐或 S–O–杂原子结构，本阶段暂不支持 |
| PB0198 | 23-silane-functional | `C[Si](C)(C)C#N` | trimethylsilanecarbonitrile | 含氰酸酯、氰胺、卤化氰等碳酸衍生物，本阶段暂不支持 | 含氰酸酯、氰胺、卤化氰等碳酸衍生物，本阶段暂不支持 |
| PB0200 | 23-silane-functional | `C[Si](C)(C)C=[N+]=[N-]` | (diazomethyl)tri(methyl)silane | 含本阶段不支持的带电原子（如碳正离子、碳负离子、氧鎓、磷鎓） | 含本阶段不支持的带电原子（如碳正离子、碳负离子、氧鎓、磷鎓） |
| PB0226 | 23-silylamine | `CC(=N[Si](C)(C)C)O[Si](C)(C)C` | trimethylsilyl N-(trimethylsilyl)ethanimidate | 含脒、亚氨酸酯、异脲等 C=N 衍生物，本阶段暂不支持 | 含脒、亚氨酸酯、异脲等 C=N 衍生物，本阶段暂不支持 |
| PB0240 | 23-silacycle | `C[Si]1(C)C=CC=C1` | 1,1-dimethyl-1H-silole | 含磷、硅、硼的不饱和环，本阶段暂不支持 | 含磷、硅、硼的不饱和环，本阶段暂不支持 |
| PB0241 | 23-silacycle | `C[Si]1(C)C(c2ccccc2)=C(c2ccccc2)C(c2ccccc2)=C1c1ccccc1` | 1,1-dimethyl-2,3,4,5-tetraphenyl-1H-silole | 含磷、硅、硼的不饱和环，本阶段暂不支持 | 含磷、硅、硼的不饱和环，本阶段暂不支持 |
| PB0242 | 23-silacycle | `C[Si]1(C)c2ccccc2-c2ccccc21` | 5,5-dimethyl-5H-dibenzo[b,d]silole | 含磷、硅、硼的不饱和环，本阶段暂不支持 | 含磷、硅、硼的不饱和环，本阶段暂不支持 |
| PB0243 | 23-silacycle | `C1CC[Si]2(C1)CCCC2` | 5-silaspiro[4.4]nonane | 螺原子是杂原子，本阶段暂不支持 | 螺原子是杂原子，本阶段暂不支持 |
| IS0044 | 24-15N | `[15NH2]C(=O)[15NH2]` | (¹⁵N₂)urea | 含同位素标记，标记位于本阶段无法写出同位素描述符的位置（如酯基氧、连接基团中的杂原子） | 含同位素标记，标记位于本阶段无法写出同位素描述符的位置（如酯基氧、连接基团中的杂原子） |
| IS0088 | 25-anion | `COP([O-])(=O)OC` | dimethyl phosphate | 含本阶段不支持的负离子（如氮负离子、硫代羧酸根、羟胺负离子） | 含本阶段不支持的负离子（如氮负离子、硫代羧酸根、羟胺负离子） |
| IS0095 | 25-anion | `[CH-]1C=CC=C1` | cyclopenta-2,4-dien-1-ide | 含本阶段不支持的带电原子（如碳正离子、碳负离子、氧鎓、磷鎓） | 含本阶段不支持的带电原子（如碳正离子、碳负离子、氧鎓、磷鎓） |
| IS0096 | 25-anion | `N#C[C-](C#N)C#N` | tricyanomethanide | 含本阶段不支持的带电原子（如碳正离子、碳负离子、氧鎓、磷鎓） | 含本阶段不支持的带电原子（如碳正离子、碳负离子、氧鎓、磷鎓） |
| IS0113 | 25-dication | `C1C[NH+]2CC[NH+]1CC2` | 1,4-diazabicyclo[2.2.2]octane-1,4-diium | 环中含本阶段不支持的带电原子（如稠合位置的氮正离子） | 环中含本阶段不支持的带电原子（如稠合位置的氮正离子） |
| IS0114 | 25-cation | `C[N+]12CCC(CC1)CC2` | 1-methyl-1-azabicyclo[2.2.2]octan-1-ium | 环中含本阶段不支持的带电原子（如稠合位置的氮正离子） | 环中含本阶段不支持的带电原子（如稠合位置的氮正离子） |
| IS0118 | 25-cation | `CC(N)=[NH2+]` | ethanimidamidium | 含脒、亚氨酸酯、异脲等 C=N 衍生物，本阶段暂不支持 | 含脒、亚氨酸酯、异脲等 C=N 衍生物，本阶段暂不支持 |
| IS0119 | 25-cation | `NC(N)=[NH2+]` | guanidinium | 含 N 上带杂原子的胍，本阶段暂不支持 | 含 N 上带杂原子的胍，本阶段暂不支持 |
| IS0120 | 25-cation | `[NH2+]=C(Nc1ccccc1)Nc1ccccc1` | N,N′-diphenylguanidinium | 含 N 上带杂原子的胍，本阶段暂不支持 | 含 N 上带杂原子的胍，本阶段暂不支持 |
| IS0121 | 25-cation | `C[S+](C)C` | trimethylsulfanium | 含本阶段不支持的带电原子（如碳正离子、碳负离子、氧鎓、磷鎓） | 含本阶段不支持的带电原子（如碳正离子、碳负离子、氧鎓、磷鎓） |
| IS0122 | 25-cation | `c1ccc(cc1)[S+](c1ccccc1)c1ccccc1` | triphenylsulfanium | 含本阶段不支持的带电原子（如碳正离子、碳负离子、氧鎓、磷鎓） | 含本阶段不支持的带电原子（如碳正离子、碳负离子、氧鎓、磷鎓） |
| IS0124 | 25-cation | `N#[N+]c1ccccc1` | benzenediazonium | 含重氮正离子、腈正离子等，本阶段暂不支持 | 含重氮正离子、腈正离子等，本阶段暂不支持 |
| IS0125 | 25-cation | `C[O+](C)C` | trimethyloxidanium | 含本阶段不支持的带电原子（如碳正离子、碳负离子、氧鎓、磷鎓） | 含本阶段不支持的带电原子（如碳正离子、碳负离子、氧鎓、磷鎓） |
| IS0127 | 25-cation | `C[C+](C)C` | 2-methylpropan-2-ylium | 含本阶段不支持的带电原子（如碳正离子、碳负离子、氧鎓、磷鎓） | 含本阶段不支持的带电原子（如碳正离子、碳负离子、氧鎓、磷鎓） |
| IS0128 | 25-cation | `C[C+]=O` | acetylium | 含本阶段不支持的带电原子（如碳正离子、碳负离子、氧鎓、磷鎓） | 含本阶段不支持的带电原子（如碳正离子、碳负离子、氧鎓、磷鎓） |
| IS0152 | 26-pyridinium-zw | `[O-]S(=O)(=O)[n+]1ccccc1` | pyridin-1-ium-1-sulfonate | 含连有杂原子的氮正离子（如肼正离子、N-氨基吡啶正离子），本阶段暂不支持 | 含连有杂原子的氮正离子（如肼正离子、N-氨基吡啶正离子），本阶段暂不支持 |
| IS0155 | 26-phosphocholine | `C[N+](C)(C)CCOP(=O)(O)[O-]` | 2-(N,N-dimethylmethanaminiumyl)ethyl hydrogen phosphate | 含本阶段不支持的负离子（如氮负离子、硫代羧酸根、羟胺负离子） | 含本阶段不支持的负离子（如氮负离子、硫代羧酸根、羟胺负离子） |
| IS0177 | 27-phosphorus-salt | `[Na+].[Na+].[O-]P([O-])(=O)c1ccccc1` | disodium phenylphosphonate | 含本阶段不支持的负离子（如氮负离子、硫代羧酸根、羟胺负离子） | 含本阶段不支持的负离子（如氮负离子、硫代羧酸根、羟胺负离子） |
| IS0178 | 27-phosphorus-salt | `[Na+].[Na+].[O-]P([O-])(=O)Oc1cccc2ccccc12` | disodium naphthalen-1-yl phosphate | 含本阶段不支持的负离子（如氮负离子、硫代羧酸根、羟胺负离子） | 含本阶段不支持的负离子（如氮负离子、硫代羧酸根、羟胺负离子） |
| IS0179 | 27-phosphorus-salt | `[Na+].CCOP([O-])(=O)OCC` | sodium diethyl phosphate | 含本阶段不支持的负离子（如氮负离子、硫代羧酸根、羟胺负离子） | 含本阶段不支持的负离子（如氮负离子、硫代羧酸根、羟胺负离子） |
| IS0195 | 27-amine-salt | `NC(N)=[NH2+].[Cl-]` | guanidinium chloride | 含 N 上带杂原子的胍，本阶段暂不支持 | 含 N 上带杂原子的胍，本阶段暂不支持 |
| IS0196 | 27-organic-inorganic | `NC(N)=[NH2+].NC(N)=[NH2+].[O-]C([O-])=O` | diguanidinium carbonate | 含 N 上带杂原子的胍，本阶段暂不支持 | 含 N 上带杂原子的胍，本阶段暂不支持 |
| IS0206 | 27-ionic-liquid | `CCn1cc[n+](C)c1.CCOS([O-])(=O)=O` | 1-ethyl-3-methyl-1H-imidazol-3-ium ethyl sulfate | 含硫酸酯、磺酰二胺等硫原子上有两个杂原子的结构，本阶段暂不支持 | 含硫酸酯、磺酰二胺等硫原子上有两个杂原子的结构，本阶段暂不支持 |
| IS0208 | 27-ionic-liquid | `CCCC[N+]1(C)CCCC1.FC(F)(F)S(=O)(=O)[N-]S(=O)(=O)C(F)(F)F` | 1-butyl-1-methylpyrrolidin-1-ium bis(trifluoromethanesulfonyl)azanide | 含本阶段不支持的带电原子（如碳正离子、碳负离子、氧鎓、磷鎓） | 含本阶段不支持的带电原子（如碳正离子、碳负离子、氧鎓、磷鎓） |
| IS0212 | 27-diazonium | `[O-][N+](=O)c1ccc(cc1)[N+]#N.F[B-](F)(F)F` | 4-nitrobenzene-1-diazonium tetrafluoroborate | 含重氮正离子、腈正离子等，本阶段暂不支持 | 含重氮正离子、腈正离子等，本阶段暂不支持 |
| IS0213 | 27-diazonium | `Cc1ccc(cc1)[N+]#N.[Cl-]` | 4-methylbenzene-1-diazonium chloride | 含重氮正离子、腈正离子等，本阶段暂不支持 | 含重氮正离子、腈正离子等，本阶段暂不支持 |
| IS0216 | 27-onium-salt | `C[S+](C)C.[I-]` | trimethylsulfanium iodide | 含本阶段不支持的带电原子（如碳正离子、碳负离子、氧鎓、磷鎓） | 含本阶段不支持的带电原子（如碳正离子、碳负离子、氧鎓、磷鎓） |
| IS0217 | 27-onium-salt | `CC[O+](CC)CC.F[B-](F)(F)F` | triethyloxidanium tetrafluoroborate | 含本阶段不支持的带电原子（如碳正离子、碳负离子、氧鎓、磷鎓） | 含本阶段不支持的带电原子（如碳正离子、碳负离子、氧鎓、磷鎓） |
| IS0218 | 27-onium-salt | `c1ccc(cc1)[C+](c1ccccc1)c1ccccc1.F[B-](F)(F)F` | triphenylmethylium tetrafluoroborate | 含本阶段不支持的带电原子（如碳正离子、碳负离子、氧鎓、磷鎓） | 含本阶段不支持的带电原子（如碳正离子、碳负离子、氧鎓、磷鎓） |
| IS0240 | 25-cation | `c1ccc(cc1)[CH+]c1ccccc1` | diphenylmethylium | 含本阶段不支持的带电原子（如碳正离子、碳负离子、氧鎓、磷鎓） | 含本阶段不支持的带电原子（如碳正离子、碳负离子、氧鎓、磷鎓） |
| RC0062 | 28-orthofused | `CN(C)CCC=C1c2ccccc2CCc2ccccc21` | 3-(10,11-dihydro-5H-dibenzo[a,d][7]annulen-5-ylidene)-N,N-dimethylpropan-1-amine | 3-(10,11-dihydro-5H-dibenzo[a,d][7]annulen-5-ylidene)-N,N-dimethylpropan-1-amine | 环亚基（中文写法） |
| RC0063 | 28-orthofused | `CN1CCC(=C2c3ccccc3C=Cc3ccccc32)CC1` | 4-(5H-dibenzo[a,d][7]annulen-5-ylidene)-1-methylpiperidine | 4-(5H-dibenzo[a,d][7]annulen-5-ylidene)-1-methylpiperidine | 环亚基（中文写法） |
| RC0121 | 29-orthoperi | `O=c1oc2c(O)c(O)cc3c(=O)oc4c(O)c(O)cc1c4c23` | 2,3,7,8-tetrahydroxy[1]benzopyrano[5,4,3-cde][1]benzopyran-5,10-dione | 含苯环的桥连稠环（如三蝶烯、吗啡烷骨架，需桥连稠环命名法），本阶段暂不支持 | 含苯环的桥连稠环（如三蝶烯、吗啡烷骨架，需桥连稠环命名法），本阶段暂不支持 |
| RC0187 | 31-bridgedfused | `C1=CC2OC1c1ccccc12` | 1,4-dihydro-1,4-epoxynaphthalene | 含苯环的桥连稠环（如三蝶烯、吗啡烷骨架，需桥连稠环命名法），本阶段暂不支持 | 含苯环的桥连稠环（如三蝶烯、吗啡烷骨架，需桥连稠环命名法），本阶段暂不支持 |
| RC0188 | 31-bridgedfused | `CC12C=CC(C)(O1)c1ccccc12` | 1,4-dimethyl-1,4-dihydro-1,4-epoxynaphthalene | 含苯环的桥连稠环（如三蝶烯、吗啡烷骨架，需桥连稠环命名法），本阶段暂不支持 | 含苯环的桥连稠环（如三蝶烯、吗啡烷骨架，需桥连稠环命名法），本阶段暂不支持 |
| RC0191 | 31-bridgedfused | `c1ccc2c(c1)C1CCC2c2ccccc21` | 9,10-dihydro-9,10-ethanoanthracene | 含苯环的桥连稠环（如三蝶烯、吗啡烷骨架，需桥连稠环命名法），本阶段暂不支持 | 含苯环的桥连稠环（如三蝶烯、吗啡烷骨架，需桥连稠环命名法），本阶段暂不支持 |
| RC0192 | 31-bridgedfused | `C1=CC2c3ccccc3C1c1ccccc12` | 9,10-dihydro-9,10-ethenoanthracene | 含苯环的桥连稠环（如三蝶烯、吗啡烷骨架，需桥连稠环命名法），本阶段暂不支持 | 含苯环的桥连稠环（如三蝶烯、吗啡烷骨架，需桥连稠环命名法），本阶段暂不支持 |
| RC0193 | 31-bridgedfused | `c1ccc2c(c1)C1c3ccccc3C2c2ccccc21` | 9,10-dihydro-9,10-[1,2]benzenoanthracene | 含苯环的桥连稠环（如三蝶烯、吗啡烷骨架，需桥连稠环命名法），本阶段暂不支持 | 含苯环的桥连稠环（如三蝶烯、吗啡烷骨架，需桥连稠环命名法），本阶段暂不支持 |
| RC0194 | 31-bridgedfused | `O=C(O)C1C2c3ccccc3C(c3ccccc32)C1C(=O)O` | 9,10-dihydro-9,10-ethanoanthracene-11,12-dicarboxylic acid | 含苯环的桥连稠环（如三蝶烯、吗啡烷骨架，需桥连稠环命名法），本阶段暂不支持 | 含苯环的桥连稠环（如三蝶烯、吗啡烷骨架，需桥连稠环命名法），本阶段暂不支持 |
| RC0195 | 31-bridgedfused | `C1=CC2CCC1c1cc3ccccc3cc12` | 1,4-dihydro-1,4-ethanoanthracene | 含苯环的桥连稠环（如三蝶烯、吗啡烷骨架，需桥连稠环命名法），本阶段暂不支持 | 含苯环的桥连稠环（如三蝶烯、吗啡烷骨架，需桥连稠环命名法），本阶段暂不支持 |
| RC0196 | 31-bridgedfused | `c1ccc2c(c1)C1OOC2c2ccccc21` | 9,10-dihydro-9,10-epidioxyanthracene | 含苯环的桥连稠环（如三蝶烯、吗啡烷骨架，需桥连稠环命名法），本阶段暂不支持 | 含苯环的桥连稠环（如三蝶烯、吗啡烷骨架，需桥连稠环命名法），本阶段暂不支持 |
| RC0198 | 31-bridgedfused | `CN1CC[C@]23c4c5ccc(O)c4O[C@H]2[C@@H](O)C=C[C@H]3[C@H]1C5` | (4R,4aR,7S,7aR,12bS)-3-methyl-2,3,4,4a,7,7a-hexahydro-1H-4,12-methano[1]benzofuro[3,2-e]isoquinoline-7,9-diol | 含苯环的桥连稠环（如三蝶烯、吗啡烷骨架，需桥连稠环命名法），本阶段暂不支持 | 含苯环的桥连稠环（如三蝶烯、吗啡烷骨架，需桥连稠环命名法），本阶段暂不支持 |
| RC0199 | 31-bridgedfused | `COc1ccc2c3c1O[C@H]1[C@@H](O)C=C[C@H]4[C@@H](C2)N(C)CC[C@@]341` | (4R,4aR,7S,7aR,12bS)-9-methoxy-3-methyl-2,3,4,4a,7,7a-hexahydro-1H-4,12-methano[1]benzofuro[3,2-e]isoquinolin-7-ol | 含苯环的桥连稠环（如三蝶烯、吗啡烷骨架，需桥连稠环命名法），本阶段暂不支持 | 含苯环的桥连稠环（如三蝶烯、吗啡烷骨架，需桥连稠环命名法），本阶段暂不支持 |
| RC0200 | 31-bridgedfused | `Cc1ccc2c(c1)CN1CN2Cc2cc(C)ccc21` | 2,8-dimethyl-6H,12H-5,11-methanodibenzo[b,f][1,5]diazocine | 含苯环的桥连稠环（如三蝶烯、吗啡烷骨架，需桥连稠环命名法），本阶段暂不支持 | 含苯环的桥连稠环（如三蝶烯、吗啡烷骨架，需桥连稠环命名法），本阶段暂不支持 |
| RC0206 | 32-spiro | `C1=CC2(CCCCC2)c2ccccc21` | spiro[cyclohexane-1,1′-indene] | 螺环的组分是稠环或桥环（如 spiro[环己烷-1,1′-茚]），本阶段暂不支持 | 螺环的组分是稠环或桥环（如 spiro[环己烷-1,1′-茚]），本阶段暂不支持 |
| RC0207 | 32-spiro | `c1ccc2c(c1)CCC21CCCCC1` | 2′,3′-dihydrospiro[cyclohexane-1,1′-indene] | 螺环的组分是稠环或桥环（如 spiro[环己烷-1,1′-茚]），本阶段暂不支持 | 螺环的组分是稠环或桥环（如 spiro[环己烷-1,1′-茚]），本阶段暂不支持 |
| RC0208 | 32-spiro | `O=C1CC2(CCCCC2)c2ccccc21` | spiro[cyclohexane-1,1′-inden]-3′(2′H)-one | 螺环的组分是稠环或桥环（如 spiro[环己烷-1,1′-茚]），本阶段暂不支持 | 螺环的组分是稠环或桥环（如 spiro[环己烷-1,1′-茚]），本阶段暂不支持 |
| RC0209 | 32-spiro | `c1ccc2c(c1)NCC21CCNCC1` | 1,2-dihydrospiro[indole-3,4′-piperidine] | 螺环的组分是稠环或桥环（如 spiro[环己烷-1,1′-茚]），本阶段暂不支持 | 螺环的组分是稠环或桥环（如 spiro[环己烷-1,1′-茚]），本阶段暂不支持 |
| RC0210 | 32-spiro | `O=C1Nc2ccccc2C12CCNCC2` | spiro[indole-3,4′-piperidin]-2(1H)-one | 螺环的组分是稠环或桥环（如 spiro[环己烷-1,1′-茚]），本阶段暂不支持 | 螺环的组分是稠环或桥环（如 spiro[环己烷-1,1′-茚]），本阶段暂不支持 |
| RC0211 | 32-spiro | `CC(C)(C)OC(=O)N1CCC2(CC1)C(=O)Nc1ccccc12` | tert-butyl 2-oxo-1,2-dihydrospiro[indole-3,4′-piperidine]-1′-carboxylate | 螺环的组分是稠环或桥环（如 spiro[环己烷-1,1′-茚]），本阶段暂不支持 | 螺环的组分是稠环或桥环（如 spiro[环己烷-1,1′-茚]），本阶段暂不支持 |
| RC0212 | 32-spiro | `O=C1Nc2ccccc2C12CC2` | spiro[cyclopropane-1,3′-indol]-2′(1′H)-one | 螺环的组分是稠环或桥环（如 spiro[环己烷-1,1′-茚]），本阶段暂不支持 | 螺环的组分是稠环或桥环（如 spiro[环己烷-1,1′-茚]），本阶段暂不支持 |
| RC0219 | 32-spiro | `O=C1OC2(c3ccc(O)cc3Oc3cc(O)ccc32)c2ccccc21` | 3′,6′-dihydroxy-3H-spiro[[2]benzofuran-1,9′-xanthen]-3-one | 螺环的组分是稠环或桥环（如 spiro[环己烷-1,1′-茚]），本阶段暂不支持 | 螺环的组分是稠环或桥环（如 spiro[环己烷-1,1′-茚]），本阶段暂不支持 |
| RC0220 | 32-spiro | `CCN(CC)c1ccc2c(c1)Oc1cc(N(CC)CC)ccc1C21OC(=O)c2ccccc21` | 3′,6′-bis(diethylamino)-3H-spiro[[2]benzofuran-1,9′-xanthen]-3-one | 螺环的组分是稠环或桥环（如 spiro[环己烷-1,1′-茚]），本阶段暂不支持 | 螺环的组分是稠环或桥环（如 spiro[环己烷-1,1′-茚]），本阶段暂不支持 |
| RC0221 | 32-spiro | `COC1=CC(=O)C[C@@H](C)[C@]12Oc1c(Cl)c(OC)cc(OC)c1C2=O` | (2S,6′R)-7-chloro-2′,4,6-trimethoxy-6′-methyl-3H-spiro[[1]benzofuran-2,1′-cyclohexan]-2′-ene-3,4′-dione | 螺环的组分是稠环或桥环（如 spiro[环己烷-1,1′-茚]），本阶段暂不支持 | 螺环的组分是稠环或桥环（如 spiro[环己烷-1,1′-茚]），本阶段暂不支持 |
| RC0222 | 32-spiro | `O=C1OC2(CCCCC2)c2ccccc21` | 3H-spiro[[2]benzofuran-1,1′-cyclohexan]-3-one | 螺环的组分是稠环或桥环（如 spiro[环己烷-1,1′-茚]），本阶段暂不支持 | 螺环的组分是稠环或桥环（如 spiro[环己烷-1,1′-茚]），本阶段暂不支持 |
| RC0223 | 32-spiro | `CN1c2ccccc2C(C)(C)C12C=Cc1cc([N+](=O)[O-])ccc1O2` | 1′,3′,3′-trimethyl-6-nitro-1′,3′-dihydrospiro[[1]benzopyran-2,2′-indole] | 螺环的组分是稠环或桥环（如 spiro[环己烷-1,1′-茚]），本阶段暂不支持 | 螺环的组分是稠环或桥环（如 spiro[环己烷-1,1′-茚]），本阶段暂不支持 |
| RC0224 | 32-spiro | `CN1c2ccccc2C(C)(C)C12C=Cc1ccccc1O2` | 1′,3′,3′-trimethyl-1′,3′-dihydrospiro[[1]benzopyran-2,2′-indole] | 螺环的组分是稠环或桥环（如 spiro[环己烷-1,1′-茚]），本阶段暂不支持 | 螺环的组分是稠环或桥环（如 spiro[环己烷-1,1′-茚]），本阶段暂不支持 |
| RC0227 | 32-spiro | `c1ccc2c(c1)OC1(O2)Oc2ccccc2O1` | 2,2′-spirobi[[1,3]benzodioxole] | 螺环的组分是稠环或桥环（如 spiro[环己烷-1,1′-茚]），本阶段暂不支持 | 螺环的组分是稠环或桥环（如 spiro[环己烷-1,1′-茚]），本阶段暂不支持 |
| RC0228 | 32-spiro | `c1ccc2c(c1)OC1(CCCCC1)O2` | spiro[[1,3]benzodioxole-2,1′-cyclohexane] | 螺环的组分是稠环或桥环（如 spiro[环己烷-1,1′-茚]），本阶段暂不支持 | 螺环的组分是稠环或桥环（如 spiro[环己烷-1,1′-茚]），本阶段暂不支持 |
| RC0229 | 32-spiro | `C1CC2CC1CC21CC1` | spiro[bicyclo[2.2.1]heptane-2,1′-cyclopropane] | 螺环的组分是稠环或桥环（如 spiro[环己烷-1,1′-茚]），本阶段暂不支持 | 螺环的组分是稠环或桥环（如 spiro[环己烷-1,1′-茚]），本阶段暂不支持 |
| RC0230 | 32-spiro | `C1=CC2CC1CC21CC1` | spiro[bicyclo[2.2.1]heptane-2,1′-cyclopropan]-5-ene | 螺环的组分是稠环或桥环（如 spiro[环己烷-1,1′-茚]），本阶段暂不支持 | 螺环的组分是稠环或桥环（如 spiro[环己烷-1,1′-茚]），本阶段暂不支持 |
| RC0231 | 32-spiro | `CC(=O)S[C@@H]1CC2=CC(=O)CC[C@]2(C)[C@H]2CC[C@@]3(C)[C@@H](CC[C@@]34CCC(=O)O4)[C@H]12` | S-[(7R,8R,9S,10R,13S,14S,17R)-10,13-dimethyl-3,5′-dioxo-1,2,3,6,7,8,9,10,11,12,13,14,15,16-tetradecahydrospiro[cyclopenta[a]phenanthrene-17,2′-oxolan]-7-yl] ethanethioate | 螺环的组分是稠环或桥环（如 spiro[环己烷-1,1′-茚]），本阶段暂不支持 | 螺环的组分是稠环或桥环（如 spiro[环己烷-1,1′-茚]），本阶段暂不支持 |
| RC0232 | 32-spiro | `C1CCC2(CC1)OOC1(O2)C2CC3CC(C2)CC1C3` | dispiro[adamantane-2,3′-[1,2,4]trioxolane-5′,1″-cyclohexane] | 螺环的组分是稠环或桥环（如 spiro[环己烷-1,1′-茚]），本阶段暂不支持 | 螺环的组分是稠环或桥环（如 spiro[环己烷-1,1′-茚]），本阶段暂不支持 |
| RC0233 | 32-spiro | `O=C1CCC2(CC1)OOC1(O2)C2CC3CC(C2)CC1C3` | dispiro[adamantane-2,3′-[1,2,4]trioxolane-5′,1″-cyclohexan]-4″-one | 螺环的组分是稠环或桥环（如 spiro[环己烷-1,1′-茚]），本阶段暂不支持 | 螺环的组分是稠环或桥环（如 spiro[环己烷-1,1′-茚]），本阶段暂不支持 |
| RC0234 | 32-spiro | `c1ccc2c(c1)CCC1(C2)OCCO1` | 3′,4′-dihydro-1′H-spiro[[1,3]dioxolane-2,2′-naphthalene] | 螺环的组分是稠环或桥环（如 spiro[环己烷-1,1′-茚]），本阶段暂不支持 | 螺环的组分是稠环或桥环（如 spiro[环己烷-1,1′-茚]），本阶段暂不支持 |
| RC0235 | 32-spiro | `c1ccc2c(c1)CCNC21CCCC1` | 3′,4′-dihydro-2′H-spiro[cyclopentane-1,1′-isoquinoline] | 螺环的组分是稠环或桥环（如 spiro[环己烷-1,1′-茚]），本阶段暂不支持 | 螺环的组分是稠环或桥环（如 spiro[环己烷-1,1′-茚]），本阶段暂不支持 |
| RC0236 | 32-spiro | `CN1CCC2(CC1)c1ccccc1Oc1ccccc12` | 1-methylspiro[piperidine-4,9′-xanthene] | 螺环的组分是稠环或桥环（如 spiro[环己烷-1,1′-茚]），本阶段暂不支持 | 螺环的组分是稠环或桥环（如 spiro[环己烷-1,1′-茚]），本阶段暂不支持 |
| HL0026 | 34-hydrazone | `NN=C1c2ccccc2-c2ccccc12` | (9H-fluoren-9-ylidene)hydrazine | (9H-fluoren-9-ylidene)hydrazine | 环亚基（中文写法） |
| HL0034 | 34-semicarbazone | `CC(C)=NNC(N)=S` | 2-(propan-2-ylidene)hydrazine-1-carbothioamide | 2-(propan-2-ylidene)hydrazine-1-carbothioamide | 硫代酰胺的中文名称本阶段暂不给出，只给英文名 |
| HL0035 | 34-semicarbazone | `NC(=S)N/N=C/c1ccccc1` | (2E)-2-benzylidenehydrazine-1-carbothioamide | (2E)-2-benzylidenehydrazine-1-carbothioamide | 硫代酰胺的中文名称本阶段暂不给出，只给英文名 |
| HL0036 | 34-semicarbazone | `NC(=S)N/N=C/c1ccccn1` | (2E)-2-[(pyridin-2-yl)methylidene]hydrazine-1-carbothioamide | (2E)-2-[(pyridin-2-yl)methylidene]hydrazine-1-carbothioamide | 硫代酰胺的中文名称本阶段暂不给出，只给英文名 |
| HL0087 | 34-nitroso | `CN(C)[N+](=O)[O-]` | dimethylnitramide | 含连在杂原子上的硝基（如 N-硝基），本阶段暂不支持 | 含连在杂原子上的硝基（如 N-硝基），本阶段暂不支持 |
| HL0091 | 35-peroxide | `CCCCCCCCCCCC(=O)OOC(=O)CCCCCCCCCCC` | dodecanoic peroxyanhydride | dodecanoic peroxyanhydride | 二酰基过氧化物（过氧酸酐）在 CCS 2017 中无对应写法，本阶段只给英文名 |
| HL0092 | 35-peroxide | `O=C(OOC(=O)c1ccc(Cl)cc1)c1ccc(Cl)cc1` | 4-chlorobenzoic peroxyanhydride | 4-chlorobenzoic peroxyanhydride | 二酰基过氧化物（过氧酸酐）在 CCS 2017 中无对应写法，本阶段只给英文名 |
| HL0093 | 35-peroxide | `O=C(SSC(=O)c1ccccc1)c1ccccc1` | benzoic dithioperoxyanhydride | 含硫代酸、硫代酸酐等与硫相连的羰基结构，本阶段暂不支持 | 含硫代酸、硫代酸酐等与硫相连的羰基结构，本阶段暂不支持 |
| HL0107 | 35-peroxide | `C1OOCC=C1` | 3,6-dihydro-1,2-dioxine | 3,6-dihydro-1,2-dioxine | 该环系的中文名称本阶段暂不给出 |
| HL0140 | 36-ester | `CCOC(=O)C(=C)CC(=O)OC` | 1-ethyl 4-methyl 2-methylidenebutanedioate | 1-ethyl 4-methyl 2-methylidenebutanedioate | 混合酯需要位次（中文写法），本阶段暂不给中文名 |
| HL0141 | 36-ester | `CC(C)(C)OC(=O)C[C@H](N)C(=O)OCc1ccccc1` | 1-benzyl 4-tert-butyl (2S)-2-aminobutanedioate | 1-benzyl 4-tert-butyl (2S)-2-aminobutanedioate | 混合酯需要位次（中文写法），本阶段暂不给中文名 |
| HL0146 | 36-ester | `CC(=O)OCCOC(=O)c1ccccc1` | ethane-1,2-diyl acetate benzoate | ethane-1,2-diyl acetate benzoate | 多元醇与不同酸形成的混合酯（中文写法），本阶段暂不给中文名 |
| HL0147 | 36-ester | `CC(=O)OC[C@H](C)OC(=O)c1ccccc1` | (2S)-propane-1,2-diyl 1-acetate 2-benzoate | (2S)-propane-1,2-diyl 1-acetate 2-benzoate | 多元醇与不同酸形成的混合酯（中文写法），本阶段暂不给中文名 |
| HL0148 | 36-ester | `CC(=O)Oc1ccc(OC(=O)c2ccccc2)cc1` | 1,4-phenylene acetate benzoate | 1,4-phenylene acetate benzoate | 多元醇与不同酸形成的混合酯（中文写法），本阶段暂不给中文名 |
| HL0149 | 36-ester | `C=C(C)C(=O)OCCOC(=O)c1ccccc1` | ethane-1,2-diyl benzoate 2-methylprop-2-enoate | ethane-1,2-diyl benzoate 2-methylprop-2-enoate | 多元醇与不同酸形成的混合酯（中文写法），本阶段暂不给中文名 |
| HL0177 | 36-acylation | `CC(=O)OC[C@H]1O[C@@H](OC(C)=O)[C@H](OC(C)=O)[C@@H](OC(C)=O)[C@@H]1OC(C)=O` | 1,2,3,4,6-penta-O-acetyl-β-D-glucopyranose | (2S,3R,4S,5R,6R)-6-[(acetyloxy)methyl]oxane-2,3,4,5-tetrayl tetraacetate | 多元醇与不同酸形成的混合酯（中文写法），本阶段暂不给中文名 |
| HL0178 | 36-acylation | `CC(=O)OC[C@H]1O[C@@H](OC(C)=O)[C@H](OC(C)=O)[C@@H]1OC(C)=O` | 1,2,3,5-tetra-O-acetyl-β-D-ribofuranose | (2S,3R,4R,5R)-5-[(acetyloxy)methyl]oxolane-2,3,4-triyl triacetate | 多元醇与不同酸形成的混合酯（中文写法），本阶段暂不给中文名 |
| HL0188 | 36-carbamate | `O=C(Nc1ccccc1)OCCOC(=O)Nc1ccccc1` | ethane-1,2-diyl bis(phenylcarbamate) | 含多个碳酸酯或氨基甲酸酯基，本阶段暂不支持 | 含多个碳酸酯或氨基甲酸酯基，本阶段暂不支持 |
| HL0201 | 37-ringchain | `Nc1ccc(CCCCCCCCN)cn1` | 5-(8-aminooctyl)pyridin-2-amine | 5-(8-aminooctyl)pyridin-2-amine | 环与链的母体选择（中文命名原则不采用“环优先于链”），本阶段暂不给中文名 |
| HL0214 | 37-seniority | `NCCNC(=O)c1ccc(cc1)C(=O)O` | 4-[(2-aminoethyl)carbamoyl]benzoic acid | 4-[(2-aminoethyl)carbamoyl]benzoic acid | N-取代的氨基羰基（中文写法） |
| SX0055 | 38-heteroatom-stereo | `CC[S@+](C)c1ccccc1.[I-]` | (S)-ethyl(methyl)(phenyl)sulfanium iodide | 含本阶段不支持的带电原子（如碳正离子、碳负离子、氧鎓、磷鎓） | 含本阶段不支持的带电原子（如碳正离子、碳负离子、氧鎓、磷鎓） |
| SX0058 | 38-heteroatom-stereo | `CC(C)[C@@H]1CC[C@@H](C)C[C@H]1O[P@](C)(=O)c1ccccc1` | (1R,2S,5R)-5-methyl-2-(propan-2-yl)cyclohexyl (S)-[methyl(phenyl)phosphinate] | 磷原子上的构型与其他立体单元同时出现（需要位次），本阶段暂不支持 | 磷原子上的构型与其他立体单元同时出现（需要位次），本阶段暂不支持 |
| SX0059 | 38-heteroatom-stereo | `CCCS[P@](=O)(OCC)Oc1ccc(Br)cc1Cl` | O-(4-bromo-2-chlorophenyl) O-ethyl S-propyl (R)-phosphorothioate | 含 P–P、P–S、B–B 等键，本阶段暂不支持 | 含 P–P、P–S、B–B 等键，本阶段暂不支持 |
| SX0060 | 38-heteroatom-stereo | `COC(=O)[C@H](C)N[P@](=O)(Oc1ccccc1)c1ccccc1` | methyl (2S)-2-{[(R)-phenoxy(phenyl)phosphoryl]amino}propanoate | 含磷、硼含氧酸的酰卤、酰胺（氯替磷酸酯、氨基替膦酸等），本阶段暂不支持 | 含磷、硼含氧酸的酰卤、酰胺（氯替磷酸酯、氨基替膦酸等），本阶段暂不支持 |
| SX0063 | 38-heteroatom-stereo | `C[S@](=N)(=O)c1ccccc1` | (S)-imino(methyl)(phenyl)-λ⁶-sulfanone | 含价态异常的硫（六价硫只支持砜、磺酰基） | 含价态异常的硫（六价硫只支持砜、磺酰基） |
| SX0095 | 38-rel-rac | `N[C@@H]1CC[C@H](C1)c1ccccc1 \|o1:1,4\|` | rel-(1R,3R)-3-phenylcyclopentan-1-amine | 导入时丢失了相对 / 混合立体分组（AND / OR），不能给出确定的名称 | 导入时丢失了相对 / 混合立体分组（AND / OR），不能给出确定的名称 |
| SX0096 | 38-rel-rac | `C[C@H](O)[C@@H](C)c1ccccc1 \|&1:1,3\|` | rac-(2R,3R)-3-phenylbutan-2-ol | 导入时丢失了相对 / 混合立体分组（AND / OR），不能给出确定的名称 | 导入时丢失了相对 / 混合立体分组（AND / OR），不能给出确定的名称 |
| SX0097 | 38-rel-rac | `CN[C@@H]1CCCC[C@H]1NC \|&1:2,7\|` | rac-(1R,2R)-N¹,N²-dimethylcyclohexane-1,2-diamine | 导入时丢失了相对 / 混合立体分组（AND / OR），不能给出确定的名称 | 导入时丢失了相对 / 混合立体分组（AND / OR），不能给出确定的名称 |
| SX0099 | 38-rel-rac | `C[C@@H]1C[C@@H](C(C)(C)C)CC[C@H]1O \|o1:1,3,10\|` | rel-(1R,2R,4S)-4-tert-butyl-2-methylcyclohexan-1-ol | 导入时丢失了相对 / 混合立体分组（AND / OR），不能给出确定的名称 | 导入时丢失了相对 / 混合立体分组（AND / OR），不能给出确定的名称 |
| SX0100 | 38-rel-rac | `CCOC(=O)[C@@H](Br)[C@H](Br)c1ccccc1 \|&1:5,7\|` | ethyl rac-(2R,3R)-2,3-dibromo-3-phenylpropanoate | 导入时丢失了相对 / 混合立体分组（AND / OR），不能给出确定的名称 | 导入时丢失了相对 / 混合立体分组（AND / OR），不能给出确定的名称 |
| SX0101 | 38-rel-rac | `O[C@@H]1CCCC[C@H]1O[C@@H](C)CC \|o1:1,6\|` | (1R*,2R*)-2-{[(2S)-butan-2-yl]oxy}cyclohexan-1-ol | 导入时丢失了相对 / 混合立体分组（AND / OR），不能给出确定的名称 | 导入时丢失了相对 / 混合立体分组（AND / OR），不能给出确定的名称 |
| SX0102 | 38-rel-rac | `OC(=O)[C@H]1C[C@@H]2C=C[C@H]1CC2 \|&1:3,5,8\|` | rac-(1R,2S,4R)-bicyclo[2.2.2]oct-5-ene-2-carboxylic acid | 导入时丢失了相对 / 混合立体分组（AND / OR），不能给出确定的名称 | 导入时丢失了相对 / 混合立体分组（AND / OR），不能给出确定的名称 |
| SX0104 | 38-rel-rac | `O[C@@H](/C=C/C)c1ccccc1 \|&1:1\|` | rac-(1R,2E)-1-phenylbut-2-en-1-ol | 导入时丢失了相对 / 混合立体分组（AND / OR），不能给出确定的名称 | 导入时丢失了相对 / 混合立体分组（AND / OR），不能给出确定的名称 |
| SX0105 | 38-rel-rac | `C[C@@H](O)C[C@H](O)CCC \|o1:1,4\|` | rel-(2R,4R)-heptane-2,4-diol | 导入时丢失了相对 / 混合立体分组（AND / OR），不能给出确定的名称 | 导入时丢失了相对 / 混合立体分组（AND / OR），不能给出确定的名称 |
| SX0106 | 38-rel-rac | `c1ccc(cc1)[C@@H]1O[C@H]1c1ccccc1 \|&1:6,8\|` | rac-(2R,3R)-2,3-diphenyloxirane | 导入时丢失了相对 / 混合立体分组（AND / OR），不能给出确定的名称 | 导入时丢失了相对 / 混合立体分组（AND / OR），不能给出确定的名称 |
| SX0107 | 38-rel-rac | `C[C@@H](N)c1ccc2ccccc2c1.Cl \|&1:1\|` | rac-(1R)-1-(naphthalen-2-yl)ethan-1-amine hydrochloride | 导入时丢失了相对 / 混合立体分组（AND / OR），不能给出确定的名称 | 导入时丢失了相对 / 混合立体分组（AND / OR），不能给出确定的名称 |
| SX0108 | 38-rel-rac | `CCOC(=O)[C@@H]1O[C@@H]1c1ccccc1 \|o1:5,7\|` | ethyl rel-(2R,3R)-3-phenyloxirane-2-carboxylate | 导入时丢失了相对 / 混合立体分组（AND / OR），不能给出确定的名称 | 导入时丢失了相对 / 混合立体分组（AND / OR），不能给出确定的名称 |
| SX0109 | 38-rel-rac | `CC[S@@](=O)c1ccc(OC)cc1 \|&1:2\|` | rac-1-[(R)-ethanesulfinyl]-4-methoxybenzene | 导入时丢失了相对 / 混合立体分组（AND / OR），不能给出确定的名称 | 导入时丢失了相对 / 混合立体分组（AND / OR），不能给出确定的名称 |
| SX0110 | 38-rel-rac | `C[C@@H]1C[C@@H](O)[C@H](C)O1 \|o1:1,3,5\|` | rel-(2R,3S,5S)-2,5-dimethyloxolan-3-ol | 导入时丢失了相对 / 混合立体分组（AND / OR），不能给出确定的名称 | 导入时丢失了相对 / 混合立体分组（AND / OR），不能给出确定的名称 |
| SX0111 | 38-rel-rac | `C[C@H](O[C@@H]1CCCC[C@H]1C)C(=O)O \|o1:3,8\|` | (2S)-2-{[(1R*,2R*)-2-methylcyclohexyl]oxy}propanoic acid | 导入时丢失了相对 / 混合立体分组（AND / OR），不能给出确定的名称 | 导入时丢失了相对 / 混合立体分组（AND / OR），不能给出确定的名称 |
| SX0127 | 39-B+fused+stereo | `OB1O[C@@H](C)c2ccccc21` | (3S)-3-methyl-1,3-dihydro-2,1-benzoxaborol-1-ol | 含磷、硅、硼的不饱和环，本阶段暂不支持 | 含磷、硅、硼的不饱和环，本阶段暂不支持 |
| SX0128 | 39-B+fused | `OB1OCc2ccc(cc21)C(=O)O` | 1-hydroxy-1,3-dihydro-2,1-benzoxaborole-6-carboxylic acid | 含磷、硅、硼的不饱和环，本阶段暂不支持 | 含磷、硅、硼的不饱和环，本阶段暂不支持 |
| SX0129 | 39-B+bridged+stereo | `CC(C)CB1O[C@@H]2C[C@@H]3C[C@@H](C3(C)C)[C@]2(C)O1` | (3aS,4S,6S,7aR)-3a,5,5-trimethyl-2-(2-methylpropyl)hexahydro-4,6-methano-1,3,2-benzodioxaborole | 环中含本阶段不支持的元素：B | 环中含本阶段不支持的元素：B |
| SX0133 | 39-fused+ionic+stereo | `[Na+].C[C@]12CC[C@H]3[C@H]([C@@H]1CCC2=O)CCc1cc(OS(=O)(=O)[O-])ccc31` | sodium (8R,9S,13S,14S)-13-methyl-17-oxo-7,8,9,11,12,13,14,15,16,17-decahydro-6H-cyclopenta[a]phenanthren-3-yl sulfate | 含硫酸酯、磺酰二胺等硫原子上有两个杂原子的结构，本阶段暂不支持 | 含硫酸酯、磺酰二胺等硫原子上有两个杂原子的结构，本阶段暂不支持 |
| SX0140 | 39-Si+fused | `C[Si]1(C)CCCc2ccccc21` | 1,1-dimethyl-1,2,3,4-tetrahydro-1-benzosiline | 含磷、硅、硼的不饱和环，本阶段暂不支持 | 含磷、硅、硼的不饱和环，本阶段暂不支持 |
| SX0144 | 39-Si+spiro | `C1CCC[Si]2(CC1)CCCCC2` | 6-silaspiro[5.5]undecane | 螺原子是杂原子，本阶段暂不支持 | 螺原子是杂原子，本阶段暂不支持 |
| SX0153 | 39-P+ionic | `[Na+].[Na+].CC(O)(P(=O)(O)[O-])P(=O)(O)[O-]` | disodium dihydrogen (1-hydroxyethane-1,1-diyl)bis(phosphonate) | 含本阶段不支持的负离子（如氮负离子、硫代羧酸根、羟胺负离子） | 含本阶段不支持的负离子（如氮负离子、硫代羧酸根、羟胺负离子） |
| SX0157 | 39-P+ester | `CCOC(=O)C(C)=P(c1ccccc1)(c1ccccc1)c1ccccc1` | ethyl 2-(triphenyl-λ⁵-phosphanylidene)propanoate | 含本阶段不支持的磷（如磷叶立德 P=C、P=N、五配位磷或带电磷氧化物） | 含本阶段不支持的磷（如磷叶立德 P=C、P=N、五配位磷或带电磷氧化物） |
| SX0158 | 39-P+zwitterion+stereo | `C[N+](C)(C)CCOP(=O)([O-])OC[C@H](O)CO` | (2R)-2,3-dihydroxypropyl 2-(trimethylazaniumyl)ethyl phosphate | 含本阶段不支持的负离子（如氮负离子、硫代羧酸根、羟胺负离子） | 含本阶段不支持的负离子（如氮负离子、硫代羧酸根、羟胺负离子） |
| SX0160 | 39-P+fused | `CCOP(=O)(Nc1cccc2ccccc12)OCC` | diethyl N-(naphthalen-1-yl)phosphoramidate | 含磷、硼含氧酸的酰卤、酰胺（氯替磷酸酯、氨基替膦酸等），本阶段暂不支持 | 含磷、硼含氧酸的酰卤、酰胺（氯替磷酸酯、氨基替膦酸等），本阶段暂不支持 |
| SX0177 | 39-ionic+bridged | `[Br-].C(c1ccccc1)[N+]12CCC(CC1)CC2` | 1-benzyl-1-azabicyclo[2.2.2]octan-1-ium bromide | 环中含本阶段不支持的带电原子（如稠合位置的氮正离子） | 环中含本阶段不支持的带电原子（如稠合位置的氮正离子） |
| SX0184 | 39-ionic+B+N-N+fused | `F[B-](F)(F)F.N#[N+]c1ccc2ccccc2c1` | naphthalene-2-diazonium tetrafluoroborate | 含重氮正离子、腈正离子等，本阶段暂不支持 | 含重氮正离子、腈正离子等，本阶段暂不支持 |
| SX0185 | 39-ionic+B+N-N | `F[B-](F)(F)F.COc1ccc(cc1)[N+]#N` | 4-methoxybenzene-1-diazonium tetrafluoroborate | 含重氮正离子、腈正离子等，本阶段暂不支持 | 含重氮正离子、腈正离子等，本阶段暂不支持 |
| SX0215 | 39-spiro+stereo | `O=C1Nc2ccccc2[C@]12C[C@H]2c1ccccc1` | (1R,2S)-2-phenylspiro[cyclopropane-1,3′-indol]-2′(1′H)-one | 螺环的组分是稠环或桥环（如 spiro[环己烷-1,1′-茚]），本阶段暂不支持 | 螺环的组分是稠环或桥环（如 spiro[环己烷-1,1′-茚]），本阶段暂不支持 |
| SX0225 | 39-ester+stereo | `COC(=O)O[C@@H](C)Cc1ccccc1` | methyl (2S)-1-phenylpropan-2-yl carbonate | methyl (2S)-1-phenylpropan-2-yl carbonate | 混合碳酸酯或醇部分较复杂（中文写法），本阶段暂不给中文名 |

#### 英文未确认（57）

| 编号 | 类别 | SMILES | 期望 | 引擎 | OPSIN |
|---|---|---|---|---|---|
| PB0068 | 21-acid-halide | `ClP(c1ccccc1)c1ccccc1` | diphenylphosphinous chloride | chlorodi(phenyl)phosphane | 解析为同一结构 |
| PB0129 | 22-boronic-acid | `CC(C)C[C@H](NC(=O)[C@H](Cc1ccccc1)NC(=O)c1cnccn1)B(O)O` | [(1R)-3-methyl-1-({(2S)-3-phenyl-2-[(pyrazine-2-carbonyl)amino]propanoyl}amino)butyl]boronic acid | {(1R)-3-methyl-1-[(2S)-3-phenyl-2-(pyrazine-2-carboxamido)propanamido]butyl}boronic acid | 解析为同一结构 |
| PB0180 | 23-silane | `C[Si](C)(C)c1ccc(cc1)[Si](C)(C)C` | (1,4-phenylene)bis(trimethylsilane) | trimethyl[4-(trimethylsilyl)phenyl]silane | 解析为同一结构 |
| PB0182 | 23-silane | `C[Si](C)(C)C#C[Si](C)(C)C` | (ethyne-1,2-diyl)bis(trimethylsilane) | trimethyl[(trimethylsilyl)ethynyl]silane | 解析为同一结构 |
| IS0002 | 24-deuterium | `[2H]OC` | methan(²H)ol | methan(²H)ol | 不能解析 |
| IS0025 | 24-deuterium | `[2H]N([2H])c1ccc(C)cc1` | 4-methyl(N-²H₂)aniline | 4-methyl(N-²H₂)aniline | 不能解析 |
| IS0116 | 25-cation | `C/[NH+]=C/c1ccccc1` | (E)-N-methyl-1-phenylmethaniminium | (1E)-N-methyl-1-phenylmethaniminium | 解析为同一结构 |
| IS0147 | 26-sulfobetaine | `CCCCCCCCCCCC[N+](C)(C)CCCS([O-])(=O)=O` | 3-(N,N-dimethyldodecan-1-aminiumyl)propane-1-sulfonate | 3-[dodecyldi(methyl)azaniumyl]propane-1-sulfonate | 解析为同一结构 |
| IS0149 | 26-sulfobetaine | `C[n+]1ccn(CCCCS([O-])(=O)=O)c1` | 4-(3-methyl-1H-imidazol-3-ium-1-yl)butane-1-sulfonate | 4-(1-methyl-1H-imidazol-3-ium-3-yl)butane-1-sulfonate | 解析为同一结构 |
| IS0176 | 27-sulfonate-salt | `[Na+].[Na+].[O-]S(=O)(=O)c1ccc(cc1)/C=C/c1ccc(cc1)S([O-])(=O)=O` | disodium 4,4′-[(E)-ethene-1,2-diyl]di(benzene-1-sulfonate) | disodium 4-[(E)-2-(4-sulfonatophenyl)ethen-1-yl]benzene-1-sulfonate | 解析为同一结构 |
| IS0226 | 24-deuterium | `[2H]C(Br)(Br)Br` | tribromo(²H)methane | tribromo(²H)methane | 不能解析 |
| IS0233 | 24-deuterium | `[2H]C(=O)c1ccccc1` | benzene(²H)carbaldehyde | benzene(²H)carbaldehyde | 不能解析 |
| RC0019 | 28-orthofused | `c1cc2sc3ccsc3c2s1` | dithieno[3,2-b:2′,3′-d]thiophene | thieno[3,2-b:4,5-b′]dithiophene | 解析为同一结构 |
| RC0020 | 28-orthofused | `Brc1cc2sc3cc(Br)sc3c2s1` | 2,6-dibromodithieno[3,2-b:2′,3′-d]thiophene | 2,6-dibromothieno[3,2-b:4,5-b′]dithiophene | 解析为同一结构 |
| RC0047 | 28-orthofused | `CC(C)[Si](C#Cc1c2cc3ccccc3cc2c(C#C[Si](C(C)C)(C(C)C)C(C)C)c2cc3ccccc3cc12)(C(C)C)C(C)C` | 6,13-bis{[tri(propan-2-yl)silyl]ethynyl}pentacene | tri(propan-2-yl)[(13-{[tri(propan-2-yl)silyl]ethynyl}pentacen-6-yl)ethynyl]silane | 解析为同一结构 |
| RC0197 | 31-bridgedfused | `ClC1=C(Cl)C2(Cl)C3C4C=CC(C4)C3C1(Cl)C2(Cl)Cl` | 1,2,3,4,10,10-hexachloro-1,4,4a,5,8,8a-hexahydro-1,4:5,8-dimethanonaphthalene | 1,8,9,10,11,11-hexachlorotetracyclo[6.2.1.1³,⁶.0²,⁷]dodeca-4,9-diene | 解析为同一结构 |
| RC0247 | 33-ringassembly | `c1ccc(-c2c(-c3ccccc3)c(-c3ccccc3)c(-c3ccccc3)c(-c3ccccc3)c2-c2ccccc2)cc1` | 3′,4′,5′,6′-tetraphenyl-1,1′:2′,1″-terphenyl | 2′,3′,5′,6′-tetraphenyl-1,1′:4′,1″-terphenyl | 解析为同一结构 |
| HL0018 | 34-azo | `CCOC(=O)/N=N/C(=O)OCC` | diethyl (E)-diazenedicarboxylate | diethyl (E)-diazenedicarboxylate | 不能解析 |
| HL0043 | 34-azine | `Oc1ccc(cc1)C=NN=Cc1ccc(O)cc1` | 4,4′-[hydrazinediylidenedi(methanylylidene)]diphenol | 4-({[(4-hydroxyphenyl)methylidene]hydrazinylidene}methyl)phenol | 解析为同一结构 |
| HL0047 | 34-azo | `CC(C)(C#N)/N=N/C(C)(C)C#N` | 2,2′-[(E)-diazenediyl]bis(2-methylpropanenitrile) | 2-[(E)-(2-cyanopropan-2-yl)diazenyl]-2-methylpropanenitrile | 解析为同一结构 |
| HL0048 | 34-azo | `N#CC1(CCCCC1)/N=N/C1(CCCCC1)C#N` | 1,1′-[(E)-diazenediyl]di(cyclohexane-1-carbonitrile) | 1-[(E)-(1-cyanocyclohexyl)diazenyl]cyclohexane-1-carbonitrile | 解析为同一结构 |
| HL0071 | 34-oxime | `CO/N=C/c1ccccc1` | (E)-N-methoxy-1-phenylmethanimine | (1E)-N-methoxy-1-phenylmethanimine | 解析为同一结构 |
| HL0074 | 34-oxime | `CC(=O)O/N=C(\C)c1ccccc1` | 1-({[(1E)-1-phenylethylidene]amino}oxy)ethan-1-one | 1-({[(E)-1-phenylethylidene]amino}oxy)ethan-1-one | 解析为同一结构 |
| HL0082 | 34-N-oxide | `[O-]/[N+](C)=C\c1ccccc1` | (Z)-N-methyl-1-phenylmethanimine N-oxide | (1Z)-N-methyl-1-phenylmethanimine N-oxide | 解析为同一结构 |
| HL0083 | 34-N-oxide | `CC(C)(C)/[N+]([O-])=C/c1ccccc1` | (Z)-N-tert-butyl-1-phenylmethanimine N-oxide | (1Z)-N-tert-butyl-1-phenylmethanimine N-oxide | 解析为同一结构 |
| HL0110 | 35-disulfide | `OC(=O)c1ccccc1SSc1ccccc1C(=O)O` | 2,2′-disulfanediyldibenzoic acid | 2-[(2-carboxyphenyl)disulfanyl]benzoic acid | 解析为同一结构 |
| HL0113 | 35-disulfide | `OCCSSCCO` | 2,2′-disulfanediyldi(ethan-1-ol) | 2-[(2-hydroxyethyl)disulfanyl]ethan-1-ol | 解析为同一结构 |
| HL0114 | 35-disulfide | `OC(=O)CCSSCCC(=O)O` | 3,3′-disulfanediyldipropanoic acid | 3-[(2-carboxyethyl)disulfanyl]propanoic acid | 解析为同一结构 |
| HL0124 | 35-polysulfane | `OC(=O)c1ccc(cc1)SSSc1ccc(cc1)C(=O)O` | 4,4′-trisulfanediyldibenzoic acid | 4-[(4-carboxyphenyl)trisulfanyl]benzoic acid | 解析为同一结构 |
| HL0125 | 35-disulfide | `N[C@@H](CSSC[C@H](N)C(=O)O)C(=O)O` | L-cystine | (2R)-2-amino-3-{[(2R)-2-amino-2-carboxyethyl]disulfanyl}propanoic acid | 解析为同一结构 |
| HL0126 | 35-disulfide | `N[C@@H](CSSC[C@@H](N)C(=O)O)C(=O)O` | (2R,2′S)-3,3′-disulfanediylbis(2-aminopropanoic acid) | (2R)-2-amino-3-{[(2S)-2-amino-2-carboxyethyl]disulfanyl}propanoic acid | 解析为同一结构 |
| HL0127 | 35-disulfide | `CC(=O)N[C@@H](CSSC[C@H](NC(C)=O)C(=O)O)C(=O)O` | N,N′-diacetyl-L-cystine | (2R)-2-acetamido-3-{[(2R)-2-acetamido-2-carboxyethyl]disulfanyl}propanoic acid | 解析为同一结构 |
| HL0128 | 35-disulfide | `N[C@@H](CCSSCC[C@H](N)C(=O)O)C(=O)O` | (2S,2′S)-4,4′-disulfanediylbis(2-aminobutanoic acid) | (2S)-2-amino-4-{[(3S)-3-amino-3-carboxypropyl]disulfanyl}butanoic acid | 解析为同一结构 |
| HL0146 | 36-ester | `CC(=O)OCCOC(=O)c1ccccc1` | ethane-1,2-diyl acetate benzoate | ethane-1,2-diyl acetate benzoate | 不能解析 |
| HL0147 | 36-ester | `CC(=O)OC[C@H](C)OC(=O)c1ccccc1` | (2S)-propane-1,2-diyl 1-acetate 2-benzoate | (2S)-propane-1,2-diyl 1-acetate 2-benzoate | 不能解析 |
| HL0148 | 36-ester | `CC(=O)Oc1ccc(OC(=O)c2ccccc2)cc1` | 1,4-phenylene acetate benzoate | 1,4-phenylene acetate benzoate | 不能解析 |
| HL0149 | 36-ester | `C=C(C)C(=O)OCCOC(=O)c1ccccc1` | ethane-1,2-diyl benzoate 2-methylprop-2-enoate | ethane-1,2-diyl benzoate 2-methylprop-2-enoate | 不能解析 |
| HL0246 | 34-oxime | `O/N=C/c1ccccn1` | (E)-N-hydroxy-1-(pyridin-2-yl)methanimine | (1E)-N-hydroxy-1-(pyridin-2-yl)methanimine | 解析为同一结构 |
| SX0033 | 38-exocyclic-EZ | `O=C1/C(=C/c2ccccc2)CCc2ccccc21` | (2E)-2-benzylidene-3,4-dihydronaphthalen-1(2H)-one | (2E)-2-benzylidene-2,3-dihydronaphthalen-1(4H)-one | 解析为同一结构 |
| SX0048 | 38-stereo-in-substituent | `C[C@H](OCCO[C@@H](C)C(=O)O)C(=O)O` | (2S,2′S)-2,2′-[ethane-1,2-diylbis(oxy)]dipropanoic acid | (2S)-2-{2-[(1S)-1-carboxyethoxy]ethoxy}propanoic acid | 解析为同一结构 |
| SX0050 | 38-stereo-in-substituent | `C[C@H](C(=O)O)c1ccc(cc1)[C@@H](C)OC[C@@H]1CCCO1` | (2S)-2-{4-[(1R)-1-{[(2S)-oxolan-2-yl]methoxy}ethyl]phenyl}propanoic acid | (2S)-2-[4-((1R)-1-{[(2S)-oxolan-2-yl]methoxy}ethyl)phenyl]propanoic acid | 解析为同一结构 |
| SX0066 | 38-pseudoasymmetric | `OC[C@@H](O)[C@H](O)[C@@H](O)CO` | (2R,3r,4S)-pentane-1,2,3,4,5-pentol | (2R,3r,4S)-pentane-1,2,3,4,5-pentol | 不能解析 |
| SX0067 | 38-pseudoasymmetric | `NC[C@H]1CC[C@@H](CC1)C(=O)O` | (1r,4r)-4-(aminomethyl)cyclohexane-1-carboxylic acid | (1r,4r)-4-(aminomethyl)cyclohexane-1-carboxylic acid | 不能解析 |
| SX0068 | 38-pseudoasymmetric | `O[C@H]1CC[C@@H](CC1)OCc1ccccc1` | (1r,4r)-4-(benzyloxy)cyclohexan-1-ol | (1r,4r)-4-(benzyloxy)cyclohexan-1-ol | 不能解析 |
| SX0069 | 38-pseudoasymmetric | `OC(=O)[C@H](C)[C@@H](O)[C@H](C)C(=O)O` | (2R,3s,4S)-3-hydroxy-2,4-dimethylpentanedioic acid | (2R,3s,4S)-3-hydroxy-2,4-dimethylpentanedioic acid | 不能解析 |
| SX0070 | 38-pseudoasymmetric | `C[C@@H]1[C@H](O)CCC[C@@H]1O` | (1R,2s,3S)-2-methylcyclohexane-1,3-diol | (1R,2s,3S)-2-methylcyclohexane-1,3-diol | 不能解析 |
| SX0071 | 38-pseudoasymmetric | `C[C@H]1C[C@@H](O)C[C@@H](O)C1` | (1R,3S,5r)-5-methylcyclohexane-1,3-diol | (1R,3S,5r)-5-methylcyclohexane-1,3-diol | 不能解析 |
| SX0072 | 38-cip-rule3 | `C/C=C\[C@H](O)/C=C/C` | (2Z,4R,5E)-hepta-2,5-dien-4-ol | (2Z,4R,5E)-hepta-2,5-dien-4-ol | 不能解析 |
| SX0124 | 39-B+isotope | `[2H]C([2H])([2H])Oc1ccc(B2OC(C)(C)C(C)(C)O2)cc1` | 2-{4-[(²H₃)methoxy]phenyl}-4,4,5,5-tetramethyl-1,3,2-dioxaborolane | 2-[4-(²H₃)methoxyphenyl]-4,4,5,5-tetramethyl-1,3,2-dioxaborolane | 解析为同一结构 |
| SX0141 | 39-Si+isotope | `[2H]C([2H])([2H])[Si](c1ccccc1)(C([2H])([2H])[2H])C([2H])([2H])[2H]` | tris[(²H₃)methyl](phenyl)silane | tri[(²H₃)methyl](phenyl)silane | 解析为同一结构 |
| SX0178 | 39-ionic+bridged+stereo | `Cl.CN1[C@@H]2CC[C@H]1C[C@@H](O)C2` | (1R,3r,5S)-8-methyl-8-azabicyclo[3.2.1]octan-3-ol hydrochloride | (1R,3r,5S)-8-methyl-8-azabicyclo[3.2.1]octan-3-ol hydrochloride | 不能解析 |
| SX0190 | 39-N-N+stereo | `C/C(=N\N=C(/C)c1ccccc1)c1ccccc1` | bis[(1E)-1-phenylethylidene]hydrazine | (1E,2E)-1,2-bis(1-phenylethylidene)hydrazine | 解析为同一结构 |
| SX0192 | 39-N-N+stereo | `O=C(N/N=C(\C)c1ccccn1)c1ccccc1` | N′-[(1E)-1-(pyridin-2-yl)ethylidene]benzohydrazide | N′-[(E)-1-(pyridin-2-yl)ethylidene]benzohydrazide | 解析为同一结构 |
| SX0204 | 39-S-S+stereo | `CC(C)(C)OC(=O)N[C@@H](CSSC[C@H](NC(=O)OC(C)(C)C)C(=O)O)C(=O)O` | (2R,2′R)-3,3′-disulfanediylbis{2-[(tert-butoxycarbonyl)amino]propanoic acid} | (2R)-2-[(tert-butoxycarbonyl)amino]-3-({(2R)-2-[(tert-butoxycarbonyl)amino]-2-carboxyethyl}disulfanyl)propanoic acid | 解析为同一结构 |
| SX0205 | 39-S-S+stereo+salt | `COC(=O)[C@@H](N)CSSC[C@H](N)C(=O)OC.Cl.Cl` | dimethyl (2R,2′R)-3,3′-disulfanediylbis(2-aminopropanoate) dihydrochloride | methyl (2R)-2-amino-3-{[(2R)-2-amino-3-methoxy-3-oxopropyl]disulfanyl}propanoate dihydrochloride | 解析为同一结构 |
| SX0207 | 39-S-S+fused | `c1ccc2sc(SSc3nc4ccccc4s3)nc2c1` | 2,2′-disulfanediylbis(1,3-benzothiazole) | 2-[(1,3-benzothiazol-2-yl)disulfanyl]-1,3-benzothiazole | 解析为同一结构 |
| SX0228 | 39-ester+stereo | `CCOC(=O)[C@H](Cc1ccccc1)OC(=O)c1ccccc1` | ethyl (2S)-2-(benzoyloxy)-3-phenylpropanoate | (2S)-1-ethoxy-1-oxo-3-phenylpropan-2-yl benzoate | 解析为同一结构 |

#### 中文未确认（153）

| 编号 | 类别 | SMILES | 期望 | 引擎 |
|---|---|---|---|---|
| PB0004 | 21-phosphane | `CC(C)c1cc(C(C)C)c(c(c1)C(C)C)-c1ccccc1P(C1CCCCC1)C1CCCCC1` | （无） | 二环己基[2′,4′,6′-三(丙-2-基)[1,1′-联苯]-2-基]磷烷 |
| PB0007 | 21-phosphane | `Nc1ccccc1P` | （无） | 2-亚膦基苯胺 |
| PB0014 | 21-bisphosphane | `c1ccc(cc1)P(c1ccccc1)c1ccccc1P(c1ccccc1)c1ccccc1` | 1,2-苯叉基二(二苯基磷烷) | 1,2-二(二苯基亚膦基)苯 |
| PB0015 | 21-bisphosphane | `c1ccc(cc1)P(c1ccccc1)c1ccc2ccccc2c1-c1c(ccc2ccccc12)P(c1ccccc1)c1ccccc1` | （无） | 2,2′-二(二苯基亚膦基)-1,1′-联萘 |
| PB0016 | 21-bisphosphane | `CC1(C)c2cccc(P(c3ccccc3)c3ccccc3)c2Oc2c(P(c3ccccc3)c3ccccc3)cccc21` | （无） | 4,5-二(二苯基亚膦基)-9,9-二甲基-9H-呫吨 |
| PB0032 | 21-phosphonium | `[Br-].OC(=O)CCC[P+](c1ccccc1)(c1ccccc1)c1ccccc1` | 溴化(3-羧基丙基)三苯基鏻 | 溴化(3-羧基丙基)(三苯基)磷正离子 |
| PB0061 | 21-phosphonate-ester | `CCOP(=O)(OCC)C(Nc1ccc(C)cc1)c1ccccc1` | [(4-甲基苯氨基)(苯基)甲基]膦酸二乙酯 | {[(4-甲基苯基)氨基](苯基)甲基}膦酸二乙酯 |
| PB0068 | 21-acid-halide | `ClP(c1ccccc1)c1ccccc1` | 二苯基次亚膦酰氯 | 氯(二苯基)磷烷 |
| PB0085 | 21-phosphate | `N[C@@H](COP(O)(O)=O)C(O)=O` | O-磷酰基-L-丝氨酸 | (S)-2-氨基-3-(膦酸基氧基)丙酸 |
| PB0129 | 22-boronic-acid | `CC(C)C[C@H](NC(=O)[C@H](Cc1ccccc1)NC(=O)c1cnccn1)B(O)O` | （无） | {(1R)-3-甲基-1-[(2S)-3-苯基-2-(吡嗪-2-甲酰氨基)丙酰氨基]丁基}硼酸 |
| PB0169 | 22-borate-salt | `[K+].COc1ccc(cc1)[B-](F)(F)F` | (4-甲氧基苯基)三氟硼酸钾 | 三氟(4-甲氧基苯基)硼酸钾 |
| PB0170 | 22-borate-salt | `[K+].F[B-](F)(F)c1cccnc1` | (吡啶-3-基)三氟硼酸钾 | 三氟(吡啶-3-基)硼酸钾 |
| PB0176 | 23-silane | `C/C=C/C[Si](C)(C)C` | [(2E)-丁-2-烯-1-基]三甲基硅烷 | [(2E)-丁-2-烯-1-基](三甲基)硅烷 |
| PB0180 | 23-silane | `C[Si](C)(C)c1ccc(cc1)[Si](C)(C)C` | 1,4-苯叉基二(三甲基硅烷) | 三甲基[4-(三甲基硅基)苯基]硅烷 |
| PB0182 | 23-silane | `C[Si](C)(C)C#C[Si](C)(C)C` | 乙炔-1,2-叉基二(三甲基硅烷) | 三甲基[(三甲基硅基)乙炔基]硅烷 |
| PB0183 | 23-silane | `C#C[Si](C(C)C)(C(C)C)C(C)C` | 乙炔基三(丙-2-基)硅烷 | 乙炔基[三(丙-2-基)]硅烷 |
| PB0193 | 23-halosilane | `CC(C)[Si](Cl)(C(C)C)C(C)C` | 氯三(丙-2-基)硅烷 | 氯[三(丙-2-基)]硅烷 |
| PB0203 | 23-silanol | `CC(C)(C)[Si](O)(O)C(C)(C)C` | 二叔丁基硅烷二醇 | 二叔丁基硅二醇 |
| PB0204 | 23-silanol | `O[Si](O)(O)c1ccccc1` | 苯基硅烷三醇 | 苯基硅三醇 |
| PB0209 | 23-alkoxysilane | `CO[Si](CCCOC(=O)C(C)=C)(OC)OC` | 2-甲基丙-2-烯酸3-(三甲氧基硅基)丙酯 | 2-甲基丙-2-烯酸[3-(三甲氧基硅基)丙基]酯 |
| PB0218 | 23-silyl-ether | `OCCCO[Si](C(C)C)(C(C)C)C(C)C` | 3-{[三(丙-2-基)硅基]氧基}丙-1-醇 | 3-[三(丙-2-基)硅氧基]丙-1-醇 |
| PB0219 | 23-silyl-ether | `C[C@@H](O)CO[Si](c1ccccc1)(c1ccccc1)C(C)(C)C` | (2R)-1-[(叔丁基二苯基硅基)氧基]丙-2-醇 | (R)-1-[叔丁基(二苯基)硅氧基]丙-2-醇 |
| PB0222 | 23-silyl-enol-ether | `CO/C=C/C(=C)O[Si](C)(C)C` | {[(3E)-4-甲氧基丁-1,3-二烯-2-基]氧基}三甲基硅烷 | {[(3E)-4-甲氧基丁-1,3-二烯-2-基]氧基}(三甲基)硅烷 |
| PB0224 | 23-silylamine | `C[Si](C)(C)Nc1ccccc1` | 1,1,1-三甲基-N-苯基硅烷胺 | 1,1,1-三甲基-N-苯基硅胺 |
| PB0225 | 23-silylamine | `CCN(CC)[Si](C)(C)C` | N,N-二乙基-1,1,1-三甲基硅烷胺 | N,N-二乙基-1,1,1-三甲基硅胺 |
| PB0228 | 23-silylamine | `CC(C)(C)[Si](C)(C)n1ccc2ccccc21` | 1-(叔丁基二甲基硅基)-1H-吲哚 | 1-[叔丁基(二甲基)硅基]-1H-吲哚 |
| IS0062 | 24-drug | `[2H]C([2H])([2H])N1CCC[C@H]1c1cccnc1` | 3-{(2S)-1-[(²H₃)甲基]吡咯烷-2-基}吡啶 | 3-[(2S)-1-(²H₃)甲基吡咯烷-2-基]吡啶 |
| IS0090 | 25-dianion | `[O-]c1ccccc1[O-]` | 苯-1,2-双酚根离子 | 苯-1,2-二酚根离子 |
| IS0115 | 25-cation | `C=[N+](C)C` | N,N-二甲基甲亚铵离子 | N,N-二甲基甲烷亚铵 |
| IS0116 | 25-cation | `C/[NH+]=C/c1ccccc1` | (E)-N-甲基-1-苯基甲亚铵离子 | (E)-N-甲基-1-苯基甲烷亚铵 |
| IS0130 | 25-dication | `C[n+]1ccc(cc1)-c1cc[n+](C)cc1` | 1,1′-二甲基-4,4′-联吡啶-1,1′-双正离子 | 1,1′-二甲基[4,4′-联吡啶]-1,1′-双正离子 |
| IS0147 | 26-sulfobetaine | `CCCCCCCCCCCC[N+](C)(C)CCCS([O-])(=O)=O` | 3-[十二烷基(二甲基)铵基]丙烷-1-磺酸根离子 | 3-[十二基(二甲基)铵基]丙-1-磺酸根离子 |
| IS0149 | 26-sulfobetaine | `C[n+]1ccn(CCCCS([O-])(=O)=O)c1` | 4-(3-甲基-1H-咪唑-3-正离子-1-基)丁烷-1-磺酸根离子 | 4-(1-甲基-1H-咪唑-3-正离子-3-基)丁-1-磺酸根离子 |
| IS0165 | 27-metal-carboxylate | `[Ca+2].C[C@H](O)C([O-])=O.C[C@H](O)C([O-])=O` | 二[(2S)-2-羟基丙酸]钙 | 二[(S)-2-羟基丙酸]钙 |
| IS0170 | 27-ester-salt | `[Na+].CCOC(=O)CCC([O-])=O` | 丁二酸钠乙酯 | 4-乙氧基-4-氧亚基丁酸钠 |
| IS0176 | 27-sulfonate-salt | `[Na+].[Na+].[O-]S(=O)(=O)c1ccc(cc1)/C=C/c1ccc(cc1)S([O-])(=O)=O` | 4,4′-[(E)-乙烯-1,2-叉基]二(苯-1-磺酸)二钠 | 4-{(E)-2-[4-(磺酸根离子基)苯基]乙烯-1-基}苯-1-磺酸二钠 |
| IS0188 | 27-amine-salt | `BrCC[NH3+].[Br-]` | 溴化-2-溴乙-1-铵 | 溴化 2-溴乙-1-铵 |
| IS0191 | 27-amine-salt | `C[C@H]([NH2+]C)[C@H](O)c1ccccc1.[Cl-]` | (1R,2S)-2-(甲基氨基)-1-苯基丙-1-醇盐酸盐 | 氯化(1R,2S)-1-羟基-N-甲基-1-苯基丙-2-铵 |
| IS0211 | 27-quat-heteroarene | `C[n+]1ccc(cc1)-c1cc[n+](C)cc1.[Cl-].[Cl-]` | 二氯化 1,1′-二甲基-4,4′-联吡啶-1,1′-双正离子 | 二氯化 1,1′-二甲基[4,4′-联吡啶]-1,1′-双正离子 |
| IS0214 | 27-onium-salt | `[Cl-].C(c1ccccc1)[P+](c1ccccc1)(c1ccccc1)c1ccccc1` | 氯化苄基三苯基磷正离子 | 氯化苯甲基(三苯基)磷正离子 |
| IS0215 | 27-onium-salt | `COC[P+](c1ccccc1)(c1ccccc1)c1ccccc1.[Cl-]` | 氯化(甲氧基甲基)三苯基磷正离子 | 氯化(甲氧基甲基)(三苯基)磷正离子 |
| IS0220 | 27-organic-organic | `C[C@@H]([NH3+])c1ccccc1.O[C@@H](C([O-])=O)c1ccccc1` | (R)-羟基(苯基)乙酸(1R)-1-苯基乙-1-铵 | (R)-羟基(苯基)乙酸(R)-1-苯基乙-1-铵 |
| IS0227 | 24-deuterium | `[2H]C([2H])([2H])C(C)=O` | (1,1,1-²H₃)丙酮 | (1,1,1-²H₃)丙-2-酮 |
| IS0231 | 24-stereo | `CC(=O)O[C@@H]([2H])C` | 乙酸(1S)-(1-²H₁)乙酯 | 乙酸[(S)-(1-²H₁)乙基]酯 |
| RC0019 | 28-orthofused | `c1cc2sc3ccsc3c2s1` | 二噻吩并[3,2-b:2′,3′-d]噻吩 | 噻吩并[3,2-b:4,5-b′]二噻吩 |
| RC0020 | 28-orthofused | `Brc1cc2sc3cc(Br)sc3c2s1` | 2,6-二溴二噻吩并[3,2-b:2′,3′-d]噻吩 | 2,6-二溴噻吩并[3,2-b:4,5-b′]二噻吩 |
| RC0047 | 28-orthofused | `CC(C)[Si](C#Cc1c2cc3ccccc3cc2c(C#C[Si](C(C)C)(C(C)C)C(C)C)c2cc3ccccc3cc12)(C(C)C)C(C)C` | 6,13-二{[三(丙-2-基)硅基]乙炔基}并五苯 | 三(丙-2-基)[(13-{[三(丙-2-基)硅基]乙炔基}并五苯-6-基)乙炔基]硅烷 |
| RC0055 | 28-orthofused | `Cc1c2ccccc2c(C)c2c1ccc1ccccc12` | 7,12-二甲基苯并[a]蒽 | 7,12-二甲基四芬 |
| RC0056 | 28-orthofused | `O=C1c2ccccc2C(=O)c2c1ccc1ccccc21` | 苯并[a]蒽-7,12-二酮 | 四芬-7,12-二酮 |
| RC0071 | 28-orthofused | `CC1=[N+](C)c2ccc3ccccc3c2C1(C)C.[I-]` | 碘化1,1,2,3-四甲基-1H-苯并[e]吲哚-3-鎓 | 碘化 1,1,2,3-四甲基-1H-苯并[e]吲哚-3-正离子 |
| RC0078 | 28-orthofused | `CN1CC(=O)N2[C@H](c3ccc4c(c3)OCO4)c3[nH]c4ccccc4c3C[C@@H]2C1=O` | （无） | (6R,12aR)-6-(2H-1,3-苯并二氧杂环戊烯-5-基)-2-甲基-2,3,6,7,12,12a-六氢吡嗪并[1′,2′:1,6]吡啶并[3,4-b]吲哚-1,4-二酮 |
| RC0095 | 29-orthoperi | `O=C1C=Cc2cccc3cccc1c23` | 1H-非那烯-1-酮 | 1H-萉-1-酮 |
| RC0096 | 29-orthoperi | `c1cc2c3c(cccc3c1)CCC2` | 2,3-二氢-1H-非那烯 | 2,3-二氢-1H-萉 |
| RC0103 | 29-orthoperi | `Oc1ccc2ccc3c4ccccc4cc4ccc1c2c43` | 苯并[a]芘-3-醇 | 苯并[pqr]四芬-3-酚 |
| RC0104 | 29-orthoperi | `c1cc2ccc3cc4c(c5ccc(c1)c2c35)CCCC4` | 7,8,9,10-四氢苯并[a]芘 | 7,8,9,10-四氢苯并[pqr]四芬 |
| RC0105 | 29-orthoperi | `C1=Cc2c3ccccc3cc3cccc1c23` | （无） | 醋蒽烯 |
| RC0106 | 29-orthoperi | `c1ccc2c3c4c(cccc4cc2c1)CC3` | （无） | 1,2-二氢醋蒽烯 |
| RC0113 | 29-orthoperi | `C1=Nc2cccc3cccc(c23)N1` | （无） | 1H-呸啶 |
| RC0114 | 29-orthoperi | `CC1=Nc2cccc3cccc(c23)N1` | （无） | 2-甲基-1H-呸啶 |
| RC0132 | 30-steroid | `CCC(=O)O[C@H]1CC[C@H]2[C@@H]3CCC4=CC(=O)CC[C@]4(C)[C@H]3CC[C@]12C` | 丙酸(8R,9S,10R,13S,14S,17S)-10,13-二甲基-3-氧亚基-2,3,6,7,8,9,10,11,12,13,14,15,16,17-十四氢-1H-环戊并[a]菲-17-基酯 | 丙酸[(8R,9S,10R,13S,14S,17S)-10,13-二甲基-3-氧亚基-2,3,6,7,8,9,10,11,12,13,14,15,16,17-十四氢-1H-环戊并[a]菲-17-基]酯 |
| RC0165 | 31-bridgedfused | `C1=CC2C3C=CC(C3)C2C1` | 3a,4,7,7a-四氢-1H-4,7-亚甲基茚 | 三环[5.2.1.0²,⁶]癸-3,8-二烯 |
| RC0185 | 31-bridgedfused | `O=C1OC(=O)C2C3C=CC(C3)C12` | 3a,4,7,7a-四氢-4,7-亚甲基-2-苯并呋喃-1,3-二酮 | 4-氧杂三环[5.2.1.0²,⁶]癸-8-烯-3,5-二酮 |
| RC0186 | 31-bridgedfused | `CC12C(=O)OC(=O)C1(C)C1CCC2O1` | 3a,7a-二甲基六氢-4,7-环氧-2-苯并呋喃-1,3-二酮 | 2,6-二甲基-4,10-二氧杂三环[5.2.1.0²,⁶]癸-3,5-二酮 |
| RC0197 | 31-bridgedfused | `ClC1=C(Cl)C2(Cl)C3C4C=CC(C4)C3C1(Cl)C2(Cl)Cl` | 1,2,3,4,10,10-六氯-1,4,4a,5,8,8a-六氢-1,4:5,8-二亚甲基萘 | 1,8,9,10,11,11-六氯四环[6.2.1.1³,⁶.0²,⁷]十二碳-4,9-二烯 |
| RC0247 | 33-ringassembly | `c1ccc(-c2c(-c3ccccc3)c(-c3ccccc3)c(-c3ccccc3)c(-c3ccccc3)c2-c2ccccc2)cc1` | 3′,4′,5′,6′-四苯基-1,1′:2′,1″-三联苯 | 2′,3′,5′,6′-四苯基-1,1′:4′,1″-三联苯 |
| HL0041 | 34-azine | `CC(C)=NN=C1CCCCC1` | 环己酮丙-2-亚基腙 | 1-环己亚基-2-(丙-2-亚基)肼 |
| HL0043 | 34-azine | `Oc1ccc(cc1)C=NN=Cc1ccc(O)cc1` | 4,4′-[肼二亚基二(甲基亚基)]二苯酚 | 4-({[(4-羟基苯基)甲亚基]肼亚基}甲基)苯酚 |
| HL0047 | 34-azo | `CC(C)(C#N)/N=N/C(C)(C)C#N` | 2,2′-[(E)-乙氮烯叉基]二(2-甲基丙腈) | 2-[(E)-(2-氰基丙-2-基)乙氮烯基]-2-甲基丙腈 |
| HL0048 | 34-azo | `N#CC1(CCCCC1)/N=N/C1(CCCCC1)C#N` | 1,1′-[(E)-乙氮烯叉基]二(环己烷-1-甲腈) | 1-[(E)-(1-氰基环己基)乙氮烯基]环己烷-1-甲腈 |
| HL0069 | 34-oxime | `O/N=C/C=N/O` | (1E,2E)-乙二醛二肟 | (1E,2E)-N¹,N²-二羟基乙烷-1,2-二亚胺 |
| HL0071 | 34-oxime | `CO/N=C/c1ccccc1` | (E)-苯甲醛 O-甲基肟 | (E)-N-甲氧基-1-苯基甲烷亚胺 |
| HL0072 | 34-oxime | `CC(C)=NOCc1ccccc1` | 丙酮 O-苄基肟 | N-(苯甲氧基)丙烷-2-亚胺 |
| HL0074 | 34-oxime | `CC(=O)O/N=C(\C)c1ccccc1` | (E)-1-苯基乙-1-酮 O-乙酰基肟 | 1-({[(E)-1-苯基乙亚基]氨基}氧基)乙-1-酮 |
| HL0082 | 34-N-oxide | `[O-]/[N+](C)=C\c1ccccc1` | (Z)-N-甲基-1-苯基甲亚胺 N-氧化物 | (Z)-N-甲基-1-苯基甲烷亚胺氧化物 |
| HL0083 | 34-N-oxide | `CC(C)(C)/[N+]([O-])=C/c1ccccc1` | (Z)-N-叔丁基-1-苯基甲亚胺 N-氧化物 | (Z)-N-叔丁基-1-苯基甲烷亚胺氧化物 |
| HL0109 | 35-disulfide | `c1ccc(nc1)SSc1ccccn1` | 2,2′-二硫叉基二吡啶 | 2-[(吡啶-2-基)二硫烷基]吡啶 |
| HL0110 | 35-disulfide | `OC(=O)c1ccccc1SSc1ccccc1C(=O)O` | 2,2′-二硫叉基二苯甲酸 | 2-[(2-羧基苯基)二硫烷基]苯甲酸 |
| HL0113 | 35-disulfide | `OCCSSCCO` | 2,2′-二硫叉基二(乙-1-醇) | 2-[(2-羟基乙基)二硫烷基]乙-1-醇 |
| HL0114 | 35-disulfide | `OC(=O)CCSSCCC(=O)O` | 3,3′-二硫叉基二丙酸 | 3-[(2-羧基乙基)二硫烷基]丙酸 |
| HL0124 | 35-polysulfane | `OC(=O)c1ccc(cc1)SSSc1ccc(cc1)C(=O)O` | 4,4′-丙硫烷叉基二苯甲酸 | 4-[(4-羧基苯基)三硫烷基]苯甲酸 |
| HL0125 | 35-disulfide | `N[C@@H](CSSC[C@H](N)C(=O)O)C(=O)O` | L-胱氨酸 | (2R)-2-氨基-3-{[(2R)-2-氨基-2-羧基乙基]二硫烷基}丙酸 |
| HL0126 | 35-disulfide | `N[C@@H](CSSC[C@@H](N)C(=O)O)C(=O)O` | (2R,2′S)-3,3′-二硫叉基二(2-氨基丙酸) | (2R)-2-氨基-3-{[(2S)-2-氨基-2-羧基乙基]二硫烷基}丙酸 |
| HL0127 | 35-disulfide | `CC(=O)N[C@@H](CSSC[C@H](NC(C)=O)C(=O)O)C(=O)O` | N,N′-二乙酰基-L-胱氨酸 | (2R)-2-乙酰氨基-3-{[(2R)-2-乙酰氨基-2-羧基乙基]二硫烷基}丙酸 |
| HL0128 | 35-disulfide | `N[C@@H](CCSSCC[C@H](N)C(=O)O)C(=O)O` | (2S,2′S)-4,4′-二硫叉基二(2-氨基丁酸) | (2S)-2-氨基-4-{[(3S)-3-氨基-3-羧基丙基]二硫烷基}丁酸 |
| HL0139 | 36-ester | `COC(=O)CCC(=O)OCc1ccccc1` | 丁二酸苄基甲基酯 | 丁二酸苯甲甲酯 |
| HL0150 | 36-ester | `C=C(C)C(=O)OCCN(C)C` | 2-甲基丙-2-烯酸2-(二甲基氨基)乙酯 | 2-甲基丙-2-烯酸[2-(二甲氨基)乙基]酯 |
| HL0151 | 36-ester | `C=CC(=O)OCCC#N` | 丙-2-烯酸2-氰基乙酯 | 丙-2-烯酸(2-氰基乙基)酯 |
| HL0174 | 36-acylation | `CC(=O)N[C@@H](COC(C)=O)C(=O)O` | (2S)-2-乙酰氨基-3-乙酰氧基丙酸 | (S)-2-乙酰氨基-3-(乙酰氧基)丙酸 |
| HL0176 | 36-acylation | `CC(=O)OC1CCN(CC1)C(C)=O` | 乙酸1-乙酰基哌啶-4-基酯 | 乙酸(1-乙酰基哌啶-4-基)酯 |
| HL0179 | 36-acylation | `CC(=O)OC[C@@H](OC(C)=O)[C@@H](OC(C)=O)[C@H](OC(C)=O)[C@H](COC(C)=O)OC(C)=O` | 1,2,3,4,5,6-六-O-乙酰基-D-葡萄糖醇 | (2R,3R,4R,5S)-己-1,2,3,4,5,6-六醇六乙酸酯 |
| HL0183 | 36-imide | `CC(=O)ON1C(=O)CCC1=O` | 乙酸2,5-二氧亚基吡咯烷-1-基酯 | 乙酸(2,5-二氧亚基吡咯烷-1-基)酯 |
| HL0185 | 36-carbamate | `OC[C@H](Cc1ccccc1)NC(=O)OCc1ccccc1` | N-[(2S)-1-羟基-3-苯基丙-2-基]氨基甲酸苄酯 | N-[(2S)-1-羟基-3-苯基丙-2-基]氨基甲酸苯甲酯 |
| HL0194 | 36-acylation | `CC(=O)N(C)CC(=O)OC` | 2-(N-甲基乙酰氨基)乙酸甲酯 | [乙酰基(甲基)氨基]乙酸甲酯 |
| HL0227 | 37-seniority | `CCN(CC)CCNC(=O)c1ccc(N)cc1` | 4-氨基-N-[2-(二乙基氨基)乙基]苯甲酰胺 | 4-氨基-N-[2-(二乙氨基)乙基]苯甲酰胺 |
| HL0238 | 37-ringester | `O=C(Oc1ccc2ccccc2c1)c1cccs1` | 噻吩-2-甲酸萘-2-基酯 | 噻吩-2-甲酸(萘-2-基)酯 |
| HL0240 | 37-ringester | `Cc1ccc(cc1)C(=O)Oc1cccc2cccnc12` | 4-甲基苯甲酸喹啉-8-基酯 | 4-甲基苯甲酸(喹啉-8-基)酯 |
| SX0033 | 38-exocyclic-EZ | `O=C1/C(=C/c2ccccc2)CCc2ccccc21` | (2E)-2-苄亚基-3,4-二氢萘-1(2H)-酮 | (E)-2-苯甲亚基-2,3-二氢萘-1(4H)-酮 |
| SX0036 | 38-exocyclic-EZ | `O/N=C1/CCCC[C@H]1C` | (1Z,2R)-2-甲基环己-1-酮肟 | (1Z,2R)-N-羟基-2-甲基环己烷-1-亚胺 |
| SX0044 | 38-stereo-in-substituent | `CC[C@H](C)OC(=O)[C@H](O)c1ccccc1` | (R)-羟基(苯基)乙酸(2S)-丁-2-基酯 | (2R)-2-羟基-2-苯基乙酸[(2S)-丁-2-基]酯 |
| SX0048 | 38-stereo-in-substituent | `C[C@H](OCCO[C@@H](C)C(=O)O)C(=O)O` | (2S,2′S)-2,2′-[乙烷-1,2-二基二(氧基)]二丙酸 | (2S)-2-{2-[(1S)-1-羧基乙氧基]乙氧基}丙酸 |
| SX0049 | 38-stereo-in-substituent | `CC(C)[C@@H]1CC[C@@H](C)C[C@H]1OC(=O)/C=C/c1ccccc1` | (2E)-3-苯基丙-2-烯酸(1R,2S,5R)-5-甲基-2-(丙-2-基)环己基酯 | (2E)-3-苯基丙-2-烯酸[(1R,2S,5R)-5-甲基-2-(丙-2-基)环己基]酯 |
| SX0050 | 38-stereo-in-substituent | `C[C@H](C(=O)O)c1ccc(cc1)[C@@H](C)OC[C@@H]1CCCO1` | (2S)-2-{4-[(1R)-1-{[(2S)-氧杂环戊-2-基]甲氧基}乙基]苯基}丙酸 | (2S)-2-[4-((1R)-1-{[(2S)-氧杂环戊-2-基]甲氧基}乙基)苯基]丙酸 |
| SX0057 | 38-heteroatom-stereo | `COc1ccccc1[P@@](C)(=O)c1ccccc1` | (S)-(2-甲氧基苯基)(甲基)苯基氧化膦 | (S)-(2-甲氧基苯基)(甲基)(苯基)-λ⁵-磷烷酮 |
| SX0061 | 38-heteroatom-stereo | `CC(C)(C)[Si@](C)(O)c1ccccc1` | (S)-叔丁基(甲基)苯基硅醇 | (S)-叔丁基(甲基)(苯基)硅醇 |
| SX0062 | 38-heteroatom-stereo | `C[C@@H]1CCCC[N@+]1(C)[O-]` | (1S,2R)-1,2-二甲基哌啶-1-氧化物 | (1S,2R)-1,2-二甲基哌啶 1-氧化物 |
| SX0064 | 38-heteroatom-stereo | `CCC[P@+](C)(Cc1ccccc1)c1ccccc1.[Br-]` | 溴化(R)-苄基(甲基)苯基(丙基)鏻 | 溴化(R)-苯甲基(甲基)(苯基)(丙基)磷正离子 |
| SX0090 | 38-axial-allene | `c1ccccc1C([H])=[C@@]=C([H])C` | [(1P)-丁-1,2-二烯-1-基]苯 | (丁-1,2-二烯-1-基)苯 |
| SX0124 | 39-B+isotope | `[2H]C([2H])([2H])Oc1ccc(B2OC(C)(C)C(C)(C)O2)cc1` | 2-{4-[(²H₃)甲氧基]苯基}-4,4,5,5-四甲基-1,3,2-二氧硼杂环戊烷 | 2-[4-(²H₃)甲氧基苯基]-4,4,5,5-四甲基-1,3,2-二氧硼杂环戊烷 |
| SX0125 | 39-B+stereo | `N[C@@H](Cc1ccc(B(O)O)cc1)C(=O)O` | (2S)-2-氨基-3-[4-(二羟基硼基)苯基]丙酸 | (S)-2-氨基-3-(4-硼酸基苯基)丙酸 |
| SX0130 | 39-Si+fused+stereo | `CC(C)(C)[Si](C)(C)O[C@H]1CC[C@@]2(C)C(=CC[C@@H]3[C@@H]2CC[C@]2(C)C(=O)CC[C@@H]32)C1` | (3S,8R,9S,10R,13S,14S)-3-{[叔丁基(二甲基)硅基]氧基}-10,13-二甲基-1,2,3,4,7,8,9,10,11,12,13,14,15,16-十四氢-17H-环戊并[a]菲-17-酮 | (3S,8R,9S,10R,13S,14S)-3-[叔丁基(二甲基)硅氧基]-10,13-二甲基-1,2,3,4,7,8,9,10,11,12,13,14,15,16-十四氢-17H-环戊并[a]菲-17-酮 |
| SX0131 | 39-Si+fused+stereo | `CC(C)(C)[Si](C)(C)Oc1ccc2c(c1)CC[C@@H]1[C@@H]2CC[C@]2(C)C(=O)CC[C@@H]12` | (8R,9S,13S,14S)-3-{[叔丁基(二甲基)硅基]氧基}-13-甲基-6,7,8,9,11,12,13,14,15,16-十氢-17H-环戊并[a]菲-17-酮 | (8R,9S,13S,14S)-3-[叔丁基(二甲基)硅氧基]-13-甲基-6,7,8,9,11,12,13,14,15,16-十氢-17H-环戊并[a]菲-17-酮 |
| SX0132 | 39-fused+ester+stereo | `CC(=O)O[C@H]1CC[C@H]2[C@@H]3CCc4cc(O)ccc4[C@H]3CC[C@]12C` | 乙酸(8R,9S,13S,14S,17S)-3-羟基-13-甲基-7,8,9,11,12,13,14,15,16,17-十氢-6H-环戊并[a]菲-17-基酯 | 乙酸[(8R,9S,13S,14S,17S)-3-羟基-13-甲基-7,8,9,11,12,13,14,15,16,17-十氢-6H-环戊并[a]菲-17-基]酯 |
| SX0138 | 39-Si+stereo+ester | `COC(=O)C[C@H](C)O[Si](c1ccccc1)(c1ccccc1)C(C)(C)C` | (3S)-3-{[叔丁基(二苯基)硅基]氧基}丁酸甲酯 | (S)-3-[叔丁基(二苯基)硅氧基]丁酸甲酯 |
| SX0142 | 39-Si+ionic | `[I-].C[N+](C)(C)C[Si](C)(C)C` | 碘化N,N,N-三甲基-1-(三甲基硅基)甲铵 | 碘化三甲基[(三甲基硅基)甲基]铵 |
| SX0145 | 39-Si+N-O+stereo | `C/C(=N\O)c1ccc(O[Si](C)(C)C(C)(C)C)cc1` | (1E)-1-(4-{[叔丁基(二甲基)硅基]氧基}苯基)乙-1-酮肟 | (E)-1-{4-[叔丁基(二甲基)硅氧基]苯基}乙-1-酮肟 |
| SX0146 | 39-Si+stereo+ester | `CCOC(=O)[C@H](O[Si](C)(C)C(C)(C)C)[C@@H](O[Si](C)(C)C(C)(C)C)C(=O)OCC` | (2R,3R)-2,3-二{[叔丁基(二甲基)硅基]氧基}丁二酸二乙酯 | (2R,3R)-2,3-二[叔丁基(二甲基)硅氧基]丁二酸二乙酯 |
| SX0149 | 39-P+ionic | `[Br-].OC(=O)CCCC[P+](c1ccccc1)(c1ccccc1)c1ccccc1` | 溴化(4-羧基丁基)三苯基鏻 | 溴化(4-羧基丁基)(三苯基)磷正离子 |
| SX0150 | 39-P+ionic+fused | `[Br-].C(c1ccc2ccccc2c1)[P+](c1ccccc1)(c1ccccc1)c1ccccc1` | 溴化[(萘-2-基)甲基]三苯基鏻 | 溴化[(萘-2-基)甲基](三苯基)磷正离子 |
| SX0155 | 39-P+stereo+ester | `CCOC(=O)[C@@H](C)P(=O)(OCC)OCC` | (2R)-2-(二乙氧基磷酰基)丙酸乙酯 | (R)-2-(二乙氧基膦酰基)丙酸乙酯 |
| SX0159 | 39-P+isotope+ionic | `[I-].[2H]C([2H])([2H])[P+](c1ccccc1)(c1ccccc1)c1ccccc1` | 碘化[(²H₃)甲基]三苯基鏻 | 碘化(²H₃)甲基(三苯基)磷正离子 |
| SX0161 | 39-isotope+salt+stereo | `C[C@@H](N)c1c([2H])c([2H])c([2H])c([2H])c1[2H].Cl` | (1R)-1-[(²H₅)苯基]乙-1-胺盐酸盐 | (R)-1-(²H₅)苯基乙-1-胺盐酸盐(1/1) |
| SX0162 | 39-isotope+salt+stereo | `[2H]C([2H])([2H])N[C@@H](C)C(=O)O.Cl` | (2S)-2-[(²H₃)甲基氨基]丙酸盐酸盐 | (S)-2-[(²H₃)甲氨基]丙酸盐酸盐(1/1) |
| SX0163 | 39-isotope+zwitterion | `[NH3+][13CH2][13C](=O)[O-]` | （无） | 铵基(¹³C₂)乙酸根离子 |
| SX0164 | 39-isotope+zwitterion+stereo | `[NH3+][C@@H](C[13c]1[13cH][13cH][13cH][13cH][13cH]1)C(=O)[O-]` | （无） | (S)-2-铵基-3-(¹³C₆)苯基丙酸根离子 |
| SX0168 | 39-isotope+salt+stereo | `N[C@](C([2H])([2H])[2H])([2H])C(=O)O.Cl` | (2S)-2-氨基(2,3,3,3-²H₄)丙酸盐酸盐 | (S)-2-氨基(2,3,3,3-²H₄)丙酸盐酸盐(1/1) |
| SX0169 | 39-isotope+N-N+salt | `[15NH2][15NH]c1ccccc1.Cl` | 苯基(¹⁵N₂)肼盐酸盐 | 苯基(¹⁵N₂)肼盐酸盐(1/1) |
| SX0170 | 39-isotope+S-S | `[2H]C([2H])([2H])SSC([2H])([2H])[2H]` | 二[(²H₃)甲基]二硫醚 | 二[(²H₃)甲基]二硫烷 |
| SX0173 | 39-ionic+N-N+stereo | `[Na+].Cc1cc(ccc1O)/N=N/c1ccc(cc1)S([O-])(=O)=O` | 4-[(E)-(4-羟基-3-甲基苯基)乙氮烯基]苯磺酸钠 | 4-[(E)-(4-羟基-3-甲基苯基)乙氮烯基]苯-1-磺酸钠 |
| SX0174 | 39-ionic+N-N+stereo | `[Na+].CN(C)c1ccc(cc1)/N=N/c1ccc(cc1)S([O-])(=O)=O` | 4-{(E)-[4-(二甲基氨基)苯基]乙氮烯基}苯磺酸钠 | 4-{(E)-[4-(二甲氨基)苯基]乙氮烯基}苯-1-磺酸钠 |
| SX0175 | 39-ionic+N-N+fused | `[Na+].Oc1ccc2ccccc2c1/N=N/c1ccc(cc1)S([O-])(=O)=O` | 4-[(E)-(2-羟基萘-1-基)乙氮烯基]苯磺酸钠 | 4-[(E)-(2-羟基萘-1-基)乙氮烯基]苯-1-磺酸钠 |
| SX0176 | 39-ionic+N-N+fused | `[Na+].[Na+].Oc1ccc2cc(ccc2c1/N=N/c1ccc(cc1)S([O-])(=O)=O)S([O-])(=O)=O` | （无） | 6-羟基-5-{(E)-[4-(磺酸根离子基)苯基]乙氮烯基}萘-2-磺酸二钠 |
| SX0178 | 39-ionic+bridged+stereo | `Cl.CN1[C@@H]2CC[C@H]1C[C@@H](O)C2` | (1R,3r,5S)-8-甲基-8-氮杂二环[3.2.1]辛-3-醇盐酸盐 | (1R,3r,5S)-8-甲基-8-氮杂二环[3.2.1]辛-3-醇盐酸盐(1/1) |
| SX0179 | 39-ionic+fused | `CC[n+]1c(C)ccc2ccccc21.[I-]` | 碘化1-乙基-2-甲基喹啉-1-鎓 | 碘化 1-乙基-2-甲基喹啉-1-正离子 |
| SX0181 | 39-ionic+stereo | `C[C@H]([NH3+])c1ccccc1.O[C@@H](C(=O)O)[C@@H](O)C([O-])=O` | （无） | (2R,3R)-3-羧基-2,3-二羟基丙酸(S)-1-苯基乙-1-铵 |
| SX0182 | 39-ionic+fused | `[I-].Cn1c[n+](C)c2ccccc21` | 碘化1,3-二甲基-1H-苯并咪唑-3-鎓 | 碘化 1,3-二甲基-1H-苯并咪唑-3-正离子 |
| SX0183 | 39-ionic+B | `F[B-](F)(F)F.CCCCn1cc[n+](C)c1` | 1-丁基-3-甲基-1H-咪唑-3-鎓四氟硼酸盐 | 四氟硼酸 1-丁基-3-甲基-1H-咪唑-3-正离子 |
| SX0187 | 39-ionic+fused+stereo | `C[C@@H]([NH3+])c1cccc2ccccc12.OC(=O)/C=C/C(=O)[O-]` | （无） | (E)-3-羧基丙-2-烯酸(R)-1-(萘-1-基)乙-1-铵 |
| SX0190 | 39-N-N+stereo | `C/C(=N\N=C(/C)c1ccccc1)c1ccccc1` | 二[(1E)-1-苯基乙亚基]肼 | (1E,2E)-1,2-二(1-苯基乙亚基)肼 |
| SX0197 | 39-N-O+fused | `[O-][N+](=O)c1cc[n+]([O-])c2ccccc12` | 4-硝基喹啉-N-氧化物 | 4-硝基喹啉 1-氧化物 |
| SX0199 | 39-N-O+fused+ester | `O=C(ON1C(=O)c2ccccc2C1=O)C1CCCCC1` | 环己烷甲酸1,3-二氧亚基-1,3-二氢-2H-异吲哚-2-基酯 | 环己烷甲酸(1,3-二氧亚基-1,3-二氢-2H-异吲哚-2-基)酯 |
| SX0201 | 39-O-O+fused+stereo | `C[C@]1(OO)CCCc2ccccc21` | （无） | (S)-1-过羟基-1-甲基-1,2,3,4-四氢萘 |
| SX0202 | 39-O-O+ester+stereo | `CCCC[C@@H](CC)C(=O)OOC(C)(C)C` | (2R)-2-乙基己烷过氧酸叔丁酯 | (R)-2-乙基过氧己酸叔丁酯 |
| SX0204 | 39-S-S+stereo | `CC(C)(C)OC(=O)N[C@@H](CSSC[C@H](NC(=O)OC(C)(C)C)C(=O)O)C(=O)O` | (2R,2′R)-3,3′-二硫烷二基二{2-[(叔丁氧羰基)氨基]丙酸} | (2R)-2-[(叔丁氧羰基)氨基]-3-({(2R)-2-[(叔丁氧羰基)氨基]-2-羧基乙基}二硫烷基)丙酸 |
| SX0205 | 39-S-S+stereo+salt | `COC(=O)[C@@H](N)CSSC[C@H](N)C(=O)OC.Cl.Cl` | (2R,2′R)-3,3′-二硫烷二基二(2-氨基丙酸)二甲酯二盐酸盐 | (2R)-2-氨基-3-{[(2R)-2-氨基-3-甲氧基-3-氧亚基丙基]二硫烷基}丙酸甲酯盐酸盐(1/2) |
| SX0207 | 39-S-S+fused | `c1ccc2sc(SSc3nc4ccccc4s3)nc2c1` | 2,2′-二硫烷二基二(1,3-苯并噻唑) | 2-[(1,3-苯并噻唑-2-基)二硫烷基]-1,3-苯并噻唑 |
| SX0211 | 39-N-N+stereo+salt | `Cl.NN[C@@H](Cc1ccccc1)C(=O)O` | (2S)-2-肼基-3-苯基丙酸盐酸盐 | (S)-2-肼基-3-苯基丙酸盐酸盐(1/1) |
| SX0213 | 39-N-N+fused+salt | `Cl.NNc1nncc2ccccc12` | 1-肼基酞嗪盐酸盐 | 1-肼基酞嗪盐酸盐(1/1) |
| SX0216 | 39-fused+stereo | `O=C1C[C@@H]2[C@@H](CO)[C@H](O)C[C@@H]2O1` | (3aR,4S,5R,6aS)-5-羟基-4-(羟甲基)六氢-2H-环戊并[b]呋喃-2-酮 | (3aR,4S,5R,6aS)-5-羟基-4-(羟基甲基)六氢-2H-环戊并[b]呋喃-2-酮 |
| SX0221 | 39-bridged+ester | `CC1(OC(=O)C(C)=C)C2CC3CC(C2)CC1C3` | 2-甲基丙-2-烯酸2-甲基金刚烷-2-基酯 | 2-甲基丙-2-烯酸(2-甲基金刚烷-2-基)酯 |
| SX0223 | 39-perifused+salt | `Cl.Cc1nc2cccc3cccc([nH]1)c23` | （无） | 2-甲基-1H-呸啶盐酸盐(1/1) |
| SX0226 | 39-fused+stereo+ester | `CC(C)(C)OC(=O)N1[C@H](CO)Cc2ccccc21` | (2S)-2-(羟甲基)-2,3-二氢-1H-吲哚-1-甲酸叔丁酯 | (S)-2-(羟基甲基)-2,3-二氢-1H-吲哚-1-甲酸叔丁酯 |
| SX0228 | 39-ester+stereo | `CCOC(=O)[C@H](Cc1ccccc1)OC(=O)c1ccccc1` | (2S)-2-(苯甲酰氧基)-3-苯基丙酸乙酯 | 苯甲酸[(2S)-1-乙氧基-1-氧亚基-3-苯基丙-2-基]酯 |
| SX0230 | 39-fused+stereo+ester | `C[C@H](OC(=O)c1cc2ccccc2[nH]1)c1ccccc1` | 1H-吲哚-2-甲酸(1S)-1-苯基乙酯 | 1H-吲哚-2-甲酸[(1S)-1-苯基乙基]酯 |

#### 英文变体（另一种正确写法，含依据）（13）

| 编号 | 类别 | SMILES | 期望 | 引擎 | 依据 |
|---|---|---|---|---|---|
| PB0052 | 21-phosphonate-ester | `CCOP(=O)(/C=C/c1ccccc1)OCC` | diethyl [(E)-2-phenylethenyl]phosphonate | diethyl [(E)-2-phenylethen-1-yl]phosphonate | ethenyl-locant |
| PB0078 | 21-phosphate | `COP(=O)(OC)OC=C(Cl)Cl` | 2,2-dichloroethenyl dimethyl phosphate | 2,2-dichloroethen-1-yl dimethyl phosphate | ethenyl-locant |
| PB0121 | 22-boronic-acid | `OB(O)/C=C/c1ccc(F)cc1` | [(E)-2-(4-fluorophenyl)ethenyl]boronic acid | [(E)-2-(4-fluorophenyl)ethen-1-yl]boronic acid | ethenyl-locant |
| PB0137 | 22-boronate-ester | `CC1(C)OB(OC1(C)C)/C=C/c1ccccc1` | 4,4,5,5-tetramethyl-2-[(E)-2-phenylethenyl]-1,3,2-dioxaborolane | 4,4,5,5-tetramethyl-2-[(E)-2-phenylethen-1-yl]-1,3,2-dioxaborolane | ethenyl-locant |
| PB0177 | 23-silane | `C[Si](C)(C)/C=C\c1ccccc1` | trimethyl[(Z)-2-phenylethenyl]silane | trimethyl[(Z)-2-phenylethen-1-yl]silane | ethenyl-locant |
| IS0012 | 24-stereo | `[2H]/C=C/c1ccccc1` | [(E)-(2-²H₁)ethenyl]benzene | [(E)-(2-²H₁)ethen-1-yl]benzene | ethenyl-locant |
| SX0121 | 39-B+ionic+stereo | `[K+].F[B-](F)(F)/C=C/c1ccccc1` | potassium trifluoro[(E)-2-phenylethenyl]boranuide | potassium trifluoro[(E)-2-phenylethen-1-yl]boranuide | ethenyl-locant |
| SX0149 | 39-P+ionic | `[Br-].OC(=O)CCCC[P+](c1ccccc1)(c1ccccc1)c1ccccc1` | (4-carboxybutyl)triphenylphosphanium bromide | (4-carboxybutyl)tri(phenyl)phosphanium bromide | mononuclear-paren |
| SX0150 | 39-P+ionic+fused | `[Br-].C(c1ccc2ccccc2c1)[P+](c1ccccc1)(c1ccccc1)c1ccccc1` | [(naphthalen-2-yl)methyl]triphenylphosphanium bromide | [(naphthalen-2-yl)methyl]tri(phenyl)phosphanium bromide | mononuclear-paren |
| SX0159 | 39-P+isotope+ionic | `[I-].[2H]C([2H])([2H])[P+](c1ccccc1)(c1ccccc1)c1ccccc1` | [(²H₃)methyl]triphenylphosphanium iodide | (²H₃)methyltri(phenyl)phosphanium iodide | mononuclear-paren, iso-prefix-paren |
| SX0161 | 39-isotope+salt+stereo | `C[C@@H](N)c1c([2H])c([2H])c([2H])c([2H])c1[2H].Cl` | (1R)-1-[(²H₅)phenyl]ethan-1-amine hydrochloride | (1R)-1-(²H₅)phenylethan-1-amine hydrochloride | iso-prefix-paren |
| SX0164 | 39-isotope+zwitterion+stereo | `[NH3+][C@@H](C[13c]1[13cH][13cH][13cH][13cH][13cH]1)C(=O)[O-]` | (2S)-2-azaniumyl-3-[(¹³C₆)phenyl]propanoate | (2S)-2-azaniumyl-3-(¹³C₆)phenylpropanoate | iso-prefix-paren |
| SX0166 | 39-isotope+fused | `[2H]C([2H])([2H])Oc1ccc2ncccc2c1` | 6-[(²H₃)methoxy]quinoline | 6-(²H₃)methoxyquinoline | iso-prefix-paren |

#### 中文变体（另一种正确写法，含依据）（103）

| 编号 | 类别 | SMILES | 期望 | 引擎 | 依据 |
|---|---|---|---|---|---|
| PB0026 | 21-phosphane-oxide | `Nc1ccccc1P(=O)(c1ccccc1)c1ccccc1` | (2-氨基苯基)二苯基-λ⁵-磷烷酮 | (2-氨基苯基)(二苯基)-λ⁵-磷烷酮 | zh-mononuclear-paren |
| PB0050 | 21-phosphonic-acid | `OC(=O)CCC(CC(O)=O)(C(O)=O)P(=O)(O)O` | 2-膦酸基丁烷-1,2,4-三甲酸 | 2-膦酸基丁-1,2,4-三甲酸 | zh-alkane |
| PB0052 | 21-phosphonate-ester | `CCOP(=O)(/C=C/c1ccccc1)OCC` | [(E)-2-苯基乙烯基]膦酸二乙酯 | [(E)-2-苯基乙烯-1-基]膦酸二乙酯 | zh-ethenyl-locant |
| PB0078 | 21-phosphate | `COP(=O)(OC)OC=C(Cl)Cl` | 磷酸(2,2-二氯乙烯基)二甲基酯 | 磷酸(2,2-二氯乙烯-1-基)二甲基酯 | zh-ethenyl-locant |
| PB0121 | 22-boronic-acid | `OB(O)/C=C/c1ccc(F)cc1` | [(E)-2-(4-氟苯基)乙烯基]硼酸 | [(E)-2-(4-氟苯基)乙烯-1-基]硼酸 | zh-ethenyl-locant |
| PB0137 | 22-boronate-ester | `CC1(C)OB(OC1(C)C)/C=C/c1ccccc1` | 4,4,5,5-四甲基-2-[(E)-2-苯基乙烯基]-1,3,2-二氧硼杂环戊烷 | 4,4,5,5-四甲基-2-[(E)-2-苯基乙烯-1-基]-1,3,2-二氧硼杂环戊烷 | zh-ethenyl-locant |
| PB0156 | 22-borane | `ClB(C1CCCCC1)C1CCCCC1` | 氯二环己基硼烷 | 氯(二环己基)硼烷 | zh-mononuclear-paren |
| PB0174 | 23-silane | `C=C[Si](C)(C)C` | 乙烯基三甲基硅烷 | 乙烯基(三甲基)硅烷 | zh-mononuclear-paren |
| PB0177 | 23-silane | `C[Si](C)(C)/C=C\c1ccccc1` | 三甲基[(Z)-2-苯基乙烯基]硅烷 | 三甲基[(Z)-2-苯基乙烯-1-基]硅烷 | zh-ethenyl-locant |
| PB0178 | 23-silane | `COc1ccc(cc1)[Si](C)(C)C` | (4-甲氧基苯基)三甲基硅烷 | (4-甲氧基苯基)(三甲基)硅烷 | zh-mononuclear-paren |
| PB0179 | 23-silane | `C[Si](C)(c1ccccc1)c1ccccc1` | 二甲基二苯基硅烷 | 二甲基(二苯基)硅烷 | zh-mononuclear-paren |
| PB0191 | 23-halosilane | `C[Si](C)(C)Br` | 溴三甲基硅烷 | 溴(三甲基)硅烷 | zh-mononuclear-paren |
| PB0192 | 23-halosilane | `CC[Si](Cl)(CC)CC` | 氯三乙基硅烷 | 氯(三乙基)硅烷 | zh-mononuclear-paren |
| PB0194 | 23-halosilane | `CC(C)(C)[Si](Cl)(c1ccccc1)c1ccccc1` | 叔丁基(氯)二苯基硅烷 | 叔丁基(氯)(二苯基)硅烷 | zh-mononuclear-paren |
| PB0195 | 23-halosilane | `C[Si](C)(Cl)Cl` | 二氯二甲基硅烷 | 二氯(二甲基)硅烷 | zh-mononuclear-paren |
| PB0212 | 23-silyl-ether | `C[Si](C)(C)Oc1ccc(Br)cc1` | (4-溴苯氧基)三甲基硅烷 | (4-溴苯氧基)(三甲基)硅烷 | zh-mononuclear-paren |
| PB0220 | 23-silyl-enol-ether | `C[Si](C)(C)OC1=CCCc2ccccc12` | [(3,4-二氢萘-1-基)氧基]三甲基硅烷 | [(3,4-二氢萘-1-基)氧基](三甲基)硅烷 | zh-mononuclear-paren |
| PB0239 | 23-silacycle | `C[Si]1(C)CCC(=O)CC1` | 1,1-二甲基硅杂环己烷-4-酮 | 1,1-二甲基硅杂环己-4-酮 | zh-alkane |
| PB0248 | 23-silane-hetaryl | `C[Si](C)(C)c1ccco1` | (呋喃-2-基)三甲基硅烷 | (呋喃-2-基)(三甲基)硅烷 | zh-mononuclear-paren |
| IS0007 | 24-stereo | `CC[C@H]([2H])O` | (1S)-(1-²H₁)丙-1-醇 | (S)-(1-²H₁)丙-1-醇 | zh-stereo-locant |
| IS0008 | 24-stereo | `C[C@H]([2H])CC` | (2S)-(2-²H₁)丁烷 | (S)-(2-²H₁)丁烷 | zh-stereo-locant |
| IS0009 | 24-stereo | `CCC[C@@H]([2H])N` | (1R)-(1-²H₁)丁-1-胺 | (R)-(1-²H₁)丁-1-胺 | zh-stereo-locant |
| IS0029 | 24-deuterium | `[2H]C([2H])([2H])Oc1ccc(C=O)cc1` | 4-[(²H₃)甲氧基]苯甲醛 | 4-(²H₃)甲氧基苯甲醛 | zh-iso-prefix-paren |
| IS0032 | 24-13C | `[13CH3]c1ccccn1` | 2-[(¹³C)甲基]吡啶 | 2-(¹³C)甲基吡啶 | zh-iso-prefix-paren |
| IS0052 | 24-15N | `N[C@@H](Cc1c[15nH]c2ccccc12)C(=O)O` | (2S)-2-氨基-3-[(¹⁵N)-1H-吲哚-3-基]丙酸 | (S)-2-氨基-3-[(¹⁵N)-1H-吲哚-3-基]丙酸 | zh-stereo-locant |
| IS0054 | 24-deuterium | `[2H]C([2H])([2H])n1ccnc1` | 1-[(²H₃)甲基]-1H-咪唑 | 1-(²H₃)甲基-1H-咪唑 | zh-iso-prefix-paren |
| IS0073 | 25-anion | `C[C@H](O)C(=O)[O-]` | (2S)-2-羟基丙酸根离子 | (S)-2-羟基丙酸根离子 | zh-stereo-locant |
| IS0075 | 25-trianion | `[O-]C(=O)CC(O)(CC([O-])=O)C([O-])=O` | 2-羟基丙烷-1,2,3-三甲酸根离子 | 2-羟基丙-1,2,3-三甲酸根离子 | zh-alkane |
| IS0101 | 25-cation | `C[C@H]([NH3+])c1ccccc1` | (1S)-1-苯基乙-1-铵离子 | (S)-1-苯基乙-1-铵 | zh-stereo-locant, zh-ion-lizi |
| IS0102 | 25-cation | `C[NH+](C)c1ccccc1` | N,N-二甲基苯铵离子 | N,N-二甲基苯铵 | zh-ion-lizi |
| IS0103 | 25-cation | `c1ccc(C[n+]2ccccc2)cc1` | 1-苄基吡啶-1-正离子 | 1-苯甲基吡啶-1-正离子 | zh-benzyl |
| IS0129 | 25-dication | `[NH3+]CCCCCC[NH3+]` | 己烷-1,6-二铵离子 | 己-1,6-二铵 | zh-alkane, zh-ion-lizi |
| IS0137 | 26-amino-acid | `[O-]C(=O)[C@@H]1CCC[NH2+]1` | (2S)-吡咯烷-1-正离子-2-甲酸根离子 | (S)-吡咯烷-1-正离子-2-甲酸根离子 | zh-stereo-locant |
| IS0144 | 26-betaine | `C[N+](C)(C)C[C@H](O)CC([O-])=O` | (3R)-3-羟基-4-(三甲基铵基)丁酸根离子 | (R)-3-羟基-4-(三甲基铵基)丁酸根离子 | zh-stereo-locant |
| IS0146 | 26-sulfobetaine | `C[N+](C)(C)CCCS([O-])(=O)=O` | 3-(三甲基铵基)丙烷-1-磺酸根离子 | 3-(三甲基铵基)丙-1-磺酸根离子 | zh-alkane |
| IS0148 | 26-sulfobetaine | `[O-]S(=O)(=O)CCC[n+]1ccccc1` | 3-(吡啶-1-正离子-1-基)丙烷-1-磺酸根离子 | 3-(吡啶-1-正离子-1-基)丙-1-磺酸根离子 | zh-alkane |
| IS0171 | 27-aminoacid-salt | `[Na+].[Na+].N[C@@H](CCC([O-])=O)C([O-])=O` | (2S)-2-氨基戊二酸二钠 | (S)-2-氨基戊二酸二钠 | zh-stereo-locant |
| IS0172 | 27-aminoacid-salt | `[Na+].N[C@@H](Cc1ccccc1)C([O-])=O` | (2S)-2-氨基-3-苯基丙酸钠 | (S)-2-氨基-3-苯基丙酸钠 | zh-stereo-locant |
| IS0189 | 27-amine-salt | `[NH3+]CC[NH3+].[Cl-].[Cl-]` | 二氯化乙烷-1,2-二铵 | 二氯化乙-1,2-二铵 | zh-alkane |
| IS0221 | 27-drug-salt | `[NH4+].CC(C)Cc1ccc(cc1)[C@H](C)C([O-])=O` | (2S)-2-[4-(2-甲基丙基)苯基]丙酸铵 | (S)-2-[4-(2-甲基丙基)苯基]丙酸铵 | zh-stereo-locant |
| IS0232 | 24-stereo | `[2H]C([2H])([2H])[C@@H](C)O` | (2R)-(1,1,1-²H₃)丙-2-醇 | (R)-(1,1,1-²H₃)丙-2-醇 | zh-stereo-locant |
| IS0241 | 25-cation | `[NH3+]c1cccc2ccccc12` | 萘-1-铵离子 | 萘-1-铵 | zh-ion-lizi |
| IS0245 | 26-amino-acid | `C[N+]1(C)CCC[C@H]1C([O-])=O` | (2S)-1,1-二甲基吡咯烷-1-正离子-2-甲酸根离子 | (S)-1,1-二甲基吡咯烷-1-正离子-2-甲酸根离子 | zh-stereo-locant |
| IS0246 | 26-aminosulfonate | `[NH3+]CCCS([O-])(=O)=O` | 3-铵基丙烷-1-磺酸根离子 | 3-铵基丙-1-磺酸根离子 | zh-alkane |
| IS0251 | 27-dicarboxylate | `[Na+].[Na+].[O-]C(=O)/C=C/C([O-])=O` | (2E)-丁-2-烯二酸二钠 | (E)-丁-2-烯二酸二钠 | zh-stereo-locant |
| RC0023 | 28-orthofused | `COC(=O)[C@H](c1ccccc1Cl)N1CCc2sccc2C1` | (2S)-(2-氯苯基)(6,7-二氢噻吩并[3,2-c]吡啶-5(4H)-基)乙酸甲酯 | (S)-(2-氯苯基)(6,7-二氢噻吩并[3,2-c]吡啶-5(4H)-基)乙酸甲酯 | zh-stereo-locant |
| RC0027 | 28-orthofused | `C1C[C@H]2CNCCN2C1` | (8aS)-八氢吡咯并[1,2-a]吡嗪 | (S)-八氢吡咯并[1,2-a]吡嗪 | zh-stereo-locant |
| RC0037 | 28-orthofused | `c1ccc([C@H]2CN3CCSC3=N2)cc1` | (6S)-6-苯基-2,3,5,6-四氢咪唑并[2,1-b][1,3]噻唑 | (S)-6-苯基-2,3,5,6-四氢咪唑并[2,1-b][1,3]噻唑 | zh-stereo-locant |
| RC0053 | 28-orthofused | `Oc1ccc2c3ccccc3c3ccccc3c2c1` | 三亚苯-2-醇 | 三亚苯-2-酚 | zh-phenol |
| RC0159 | 30-terpenoid | `C[C@]12CCC(=O)C=C1CCCC2=O` | (8aS)-8a-甲基-3,4,8,8a-四氢萘-1,6(2H,7H)-二酮 | (S)-8a-甲基-3,4,8,8a-四氢萘-1,6(2H,7H)-二酮 | zh-stereo-locant |
| RC0160 | 30-terpenoid | `C[C@]12CCC(=O)C=C1CCC2=O` | (7aS)-7a-甲基-2,3,7,7a-四氢-1H-茚-1,5(6H)-二酮 | (S)-7a-甲基-2,3,7,7a-四氢-1H-茚-1,5(6H)-二酮 | zh-stereo-locant |
| RC0175 | 31-vonbaeyer | `O=C1C2C3CC4C2C(=O)C2C1C3C42` | 五环[5.4.0.0²,⁶.0³,¹⁰.0⁵,⁹]十一烷-8,11-二酮 | 五环[5.4.0.0²,⁶.0³,¹⁰.0⁵,⁹]十一-8,11-二酮 | zh-alkane |
| RC0204 | 32-spiro | `O=C1C2(CCCCC2)C(=O)C12CCCCC2` | 二螺[5.1.5⁸.1⁶]十四烷-7,14-二酮 | 二螺[5.1.5⁸.1⁶]十四-7,14-二酮 | zh-alkane |
| RC0241 | 33-ringassembly | `Oc1ccc(-c2ccc(-c3ccccc3)cc2)cc1` | [1,1′:4′,1″-三联苯]-4-醇 | [1,1′:4′,1″-三联苯]-4-酚 | zh-phenol |
| RC0250 | 33-ringassembly | `Oc1ccc(-c2ccc(-c3ccc(-c4ccc(O)cc4)cc3)cc2)cc1` | [1,1′:4′,1″:4″,1‴-四联苯]-4,4‴-二醇 | [1,1′:4′,1″:4″,1‴-四联苯]-4,4‴-二酚 | zh-phenol |
| HL0027 | 34-hydrazone | `C/C(=N\Nc1ccccc1)c1ccccc1` | (2E)-1-苯基-2-(1-苯基乙亚基)肼 | (E)-1-苯基-2-(1-苯基乙亚基)肼 | zh-stereo-locant |
| HL0040 | 34-azine | `c1ccc(cc1)/C=N/N=C/c1ccccc1` | (1E,2E)-1,2-二苄亚基肼 | (1E,2E)-1,2-二苯甲亚基肼 | zh-benzyl |
| HL0129 | 35-disulfide | `CSSC[C@H](N)C(=O)O` | (2R)-2-氨基-3-(甲基二硫烷基)丙酸 | (R)-2-氨基-3-(甲基二硫烷基)丙酸 | zh-stereo-locant |
| HL0181 | 36-imide | `O=C1C=CC(=O)N1Cc1ccccc1` | 1-苄基-1H-吡咯-2,5-二酮 | 1-苯甲基-1H-吡咯-2,5-二酮 | zh-benzyl |
| HL0189 | 36-acylation | `CN(Cc1ccccc1)C(=O)Cc1ccccc1` | N-苄基-N-甲基-2-苯基乙酰胺 | N-苯甲基-N-甲基-2-苯基乙酰胺 | zh-benzyl |
| HL0191 | 36-amine | `CNCCN(C)Cc1ccccc1` | N¹-苄基-N¹,N²-二甲基乙-1,2-二胺 | N¹-苯甲基-N¹,N²-二甲基乙-1,2-二胺 | zh-benzyl |
| HL0228 | 37-nested | `CN(C)CCN(C)c1ccc(cc1)C(=O)O` | 4-{[2-(二甲基氨基)乙基](甲基)氨基}苯甲酸 | 4-{[2-(二甲氨基)乙基](甲基)氨基}苯甲酸 | zh-methylamino |
| HL0232 | 37-nested | `CN(C)CCOc1ccc(cc1)C(C)=O` | 1-{4-[2-(二甲基氨基)乙氧基]苯基}乙-1-酮 | 1-{4-[2-(二甲氨基)乙氧基]苯基}乙-1-酮 | zh-methylamino |
| SX0011 | 38-chain-multi | `O=C(NCc1ccccc1)[C@@H](C)[C@H](O)/C=C/C` | (2S,3R,4E)-N-苄基-3-羟基-2-甲基己-4-烯酰胺 | (2S,3R,4E)-N-苯甲基-3-羟基-2-甲基己-4-烯酰胺 | zh-benzyl |
| SX0013 | 38-ring-multi | `C[C@@]1(O)CC[C@@H](C(C)=C)C[C@@H]1O` | (1R,2S,4R)-1-甲基-4-(丙-1-烯-2-基)环己烷-1,2-二醇 | (1R,2S,4R)-1-甲基-4-(丙-1-烯-2-基)环己-1,2-二醇 | zh-alkane |
| SX0014 | 38-ring-multi | `O[C@@H]1CC[C@H](O)[C@@H](O)[C@@H]1O` | (1R,2R,3R,4S)-环己烷-1,2,3,4-四醇 | (1R,2R,3R,4S)-环己-1,2,3,4-四醇 | zh-alkane |
| SX0017 | 38-ring-multi | `CO[C@@H]1O[C@@H](C)[C@H](O)[C@@H](O)[C@@H]1O` | (2R,3S,4R,5R,6S)-2-甲氧基-6-甲基氧杂环己烷-3,4,5-三醇 | (2R,3S,4R,5R,6S)-2-甲氧基-6-甲基氧杂环己-3,4,5-三醇 | zh-alkane |
| SX0021 | 38-ring-multi | `C[C@@H](O)[C@@H]1O[C@H]1c1ccccc1` | (1R)-1-[(2S,3S)-3-苯基氧杂环丙烷-2-基]乙-1-醇 | (1R)-1-[(2S,3S)-3-苯基氧杂环丙-2-基]乙-1-醇 | zh-alkane |
| SX0026 | 38-medium-ring-EZ | `O=C1/C=C/CCCCC1` | (2E)-环辛-2-烯-1-酮 | (E)-环辛-2-烯-1-酮 | zh-stereo-locant |
| SX0028 | 38-medium-ring-EZ | `O=C1CCC/C=C/CCCC1` | (5E)-环癸-5-烯-1-酮 | (E)-环癸-5-烯-1-酮 | zh-stereo-locant |
| SX0034 | 38-exocyclic-EZ | `O=C1/C(=C/c2ccccc2)CCC/C1=C\c1ccccc1` | (2E,6E)-2,6-二苄亚基环己-1-酮 | (2E,6E)-2,6-二苯甲亚基环己-1-酮 | zh-benzyl |
| SX0037 | 38-exocyclic-EZ | `O=C1Nc2ccccc2/C1=C/c1ccccc1` | (3Z)-3-苄亚基-1,3-二氢-2H-吲哚-2-酮 | (Z)-3-苯甲亚基-1,3-二氢-2H-吲哚-2-酮 | zh-stereo-locant, zh-benzyl |
| SX0038 | 38-exocyclic-EZ | `C/C=C1/CCOC1=O` | (3Z)-3-乙亚基氧杂环戊-2-酮 | (Z)-3-乙亚基氧杂环戊-2-酮 | zh-stereo-locant |
| SX0040 | 38-exocyclic-EZ | `O=C1NC(=O)/C(=C/c2ccccc2)S1` | (5Z)-5-苄亚基-1,3-噻唑烷-2,4-二酮 | (Z)-5-苯甲亚基-1,3-噻唑烷-2,4-二酮 | zh-stereo-locant, zh-benzyl |
| SX0068 | 38-pseudoasymmetric | `O[C@H]1CC[C@@H](CC1)OCc1ccccc1` | (1r,4r)-4-(苄氧基)环己-1-醇 | (1r,4r)-4-(苯甲氧基)环己-1-醇 | zh-benzyl |
| SX0070 | 38-pseudoasymmetric | `C[C@@H]1[C@H](O)CCC[C@@H]1O` | (1R,2s,3S)-2-甲基环己烷-1,3-二醇 | (1R,2s,3S)-2-甲基环己-1,3-二醇 | zh-alkane |
| SX0071 | 38-pseudoasymmetric | `C[C@H]1C[C@@H](O)C[C@@H](O)C1` | (1R,3S,5r)-5-甲基环己烷-1,3-二醇 | (1R,3S,5r)-5-甲基环己-1,3-二醇 | zh-alkane |
| SX0073 | 38-isotope-stereo | `C[C@@](O)([2H])c1ccccc1` | (1S)-1-苯基(1-²H)乙-1-醇 | (S)-1-苯基(1-²H)乙-1-醇 | zh-stereo-locant |
| SX0075 | 38-isotope-stereo | `OC(=O)/C([2H])=C/c1ccccc1` | (2E)-3-苯基(2-²H)丙-2-烯酸 | (E)-3-苯基(2-²H)丙-2-烯酸 | zh-stereo-locant |
| SX0076 | 38-isotope-stereo | `N[C@@H](C)[13C](=O)O` | (2S)-2-氨基(1-¹³C)丙酸 | (S)-2-氨基(1-¹³C)丙酸 | zh-stereo-locant |
| SX0087 | 38-axial-allene | `CC(=O)C([H])=[C@]=C([H])C` | (3M)-己-3,4-二烯-2-酮 | 己-3,4-二烯-2-酮 | zh-axial-open |
| SX0088 | 38-axial-allene | `C[C@@H](O)C([H])=[C@@]=C([H])C` | (2R,3P)-己-3,4-二烯-2-醇 | (2R)-己-3,4-二烯-2-醇 | zh-axial-open |
| SX0089 | 38-axial-allene | `CCOC(=O)C([H])=[C@]=C([H])C(=O)OCC` | (2M)-戊-2,3-二烯二酸二乙酯 | 戊-2,3-二烯二酸二乙酯 | zh-axial-open |
| SX0091 | 38-axial-biaryl | `Oc1ccc2cc(Br)ccc2c1-c1c(O)ccc2cc(Br)ccc12` | (1M)-6,6′-二溴[1,1′-联萘]-2,2′-二醇 | 6,6′-二溴[1,1′-联萘]-2,2′-二酚 | zh-phenol, zh-axial-open |
| SX0092 | 38-axial-biaryl | `COCOc1ccc2ccccc2c1-c1c(OCOC)ccc2ccccc12` | (1M)-2,2′-二(甲氧基甲氧基)-1,1′-联萘 | 2,2′-二(甲氧基甲氧基)-1,1′-联萘 | zh-axial-open |
| SX0093 | 38-axial-biaryl | `Cc1cccc(N)c1-c1c(C)cccc1N` | (1M)-6,6′-二甲基[1,1′-联苯]-2,2′-二胺 | 6,6′-二甲基[1,1′-联苯]-2,2′-二胺 | zh-axial-open |
| SX0094 | 38-axial-biaryl | `COc1ccc2ccccc2c1-c1c(O)ccc2ccccc12` | (1P)-2′-甲氧基[1,1′-联萘]-2-醇 | 2′-甲氧基[1,1′-联萘]-2-酚 | zh-phenol, zh-axial-open |
| SX0112 | 39-B+fused | `CC1(C)OB(c2cc3ccccc3o2)OC1(C)C` | 2-(4,4,5,5-四甲基-1,3,2-二氧硼杂环戊烷-2-基)-1-苯并呋喃 | 2-(4,4,5,5-四甲基-1,3,2-二氧硼杂环戊-2-基)-1-苯并呋喃 | zh-alkane |
| SX0114 | 39-B+fused | `CC1(C)OB(c2ccc3[nH]ccc3c2)OC1(C)C` | 5-(4,4,5,5-四甲基-1,3,2-二氧硼杂环戊烷-2-基)-1H-吲哚 | 5-(4,4,5,5-四甲基-1,3,2-二氧硼杂环戊-2-基)-1H-吲哚 | zh-alkane |
| SX0115 | 39-B+fused+ester | `CC(C)(C)OC(=O)n1cc(B2OC(C)(C)C(C)(C)O2)c2ccccc21` | 3-(4,4,5,5-四甲基-1,3,2-二氧硼杂环戊烷-2-基)-1H-吲哚-1-甲酸叔丁酯 | 3-(4,4,5,5-四甲基-1,3,2-二氧硼杂环戊-2-基)-1H-吲哚-1-甲酸叔丁酯 | zh-alkane |
| SX0117 | 39-B+fused | `CC1(C)OB(c2ccc3n(-c4ccccc4)c4ccccc4c3c2)OC1(C)C` | 9-苯基-3-(4,4,5,5-四甲基-1,3,2-二氧硼杂环戊烷-2-基)-9H-咔唑 | 9-苯基-3-(4,4,5,5-四甲基-1,3,2-二氧硼杂环戊-2-基)-9H-咔唑 | zh-alkane |
| SX0121 | 39-B+ionic+stereo | `[K+].F[B-](F)(F)/C=C/c1ccccc1` | 三氟[(E)-2-苯基乙烯基]硼酸钾 | 三氟[(E)-2-苯基乙烯-1-基]硼酸钾 | zh-ethenyl-locant |
| SX0123 | 39-B+fused | `CN1CC(=O)OB(c2cc3ccccc3o2)OC(=O)C1` | 2-(1-苯并呋喃-2-基)-6-甲基-1,3,6,2-二氧氮硼杂环辛烷-4,8-二酮 | 2-(1-苯并呋喃-2-基)-6-甲基-1,3,6,2-二氧氮硼杂环辛-4,8-二酮 | zh-alkane |
| SX0139 | 39-Si+bridged+stereo | `C[Si](C)(C)OC1=C[C@@H]2CC[C@H]1C2` | {[(1S,4R)-二环[2.2.1]庚-2-烯-2-基]氧基}三甲基硅烷 | {[(1S,4R)-二环[2.2.1]庚-2-烯-2-基]氧基}(三甲基)硅烷 | zh-mononuclear-paren |
| SX0151 | 39-P+stereo+ester | `COC[C@@H](C)OP(=O)(OCc1ccccc1)OCc1ccccc1` | 磷酸二苄基(2R)-1-甲氧基丙-2-基酯 | 磷酸二苯甲基[(2R)-1-甲氧基丙-2-基]酯 | zh-benzyl, zh-iso-prefix-paren |
| SX0166 | 39-isotope+fused | `[2H]C([2H])([2H])Oc1ccc2ncccc2c1` | 6-[(²H₃)甲氧基]喹啉 | 6-(²H₃)甲氧基喹啉 | zh-iso-prefix-paren |
| SX0167 | 39-isotope+ester+stereo | `CCO[13C](=O)[C@H](C)O` | (2S)-2-羟基(1-¹³C)丙酸乙酯 | (S)-2-羟基(1-¹³C)丙酸乙酯 | zh-stereo-locant |
| SX0180 | 39-ionic+stereo | `[Na+].CC(C)Cc1ccc(cc1)[C@H](C)C([O-])=O` | (2S)-2-[4-(2-甲基丙基)苯基]丙酸钠 | (S)-2-[4-(2-甲基丙基)苯基]丙酸钠 | zh-stereo-locant |
| SX0192 | 39-N-N+stereo | `O=C(N/N=C(\C)c1ccccn1)c1ccccc1` | N′-[(1E)-1-(吡啶-2-基)乙亚基]苯甲酰肼 | N′-[(E)-1-(吡啶-2-基)乙亚基]苯甲酰肼 | zh-stereo-locant |
| SX0195 | 39-N-O+stereo | `CON(C)C(=O)[C@@H](C)c1ccccc1` | (2S)-N-甲氧基-N-甲基-2-苯基丙酰胺 | (S)-N-甲氧基-N-甲基-2-苯基丙酰胺 | zh-stereo-locant |
| SX0203 | 39-O-O+spiro+stereo | `C1CCC2(CC1)OO[C@@H](c1ccccc1)O2` | (3S)-3-苯基-1,2,4-三氧杂螺[4.5]癸烷 | (S)-3-苯基-1,2,4-三氧杂螺[4.5]癸烷 | zh-stereo-locant |
| SX0210 | 39-N-N+fused+stereo | `Oc1ccc2ccccc2c1/N=N/c1ccc(cc1)[N+](=O)[O-]` | 1-[(E)-(4-硝基苯基)乙氮烯基]萘-2-醇 | 1-[(E)-(4-硝基苯基)乙氮烯基]萘-2-酚 | zh-phenol |
| SX0227 | 39-spiro+stereo+lactone | `C[C@H]1CC2(CCCCC2)OC1=O` | (3S)-3-甲基-1-氧杂螺[4.5]癸-2-酮 | (S)-3-甲基-1-氧杂螺[4.5]癸-2-酮 | zh-stereo-locant |

#### 应拒绝且已拒绝（15）

| 编号 | 类别 | SMILES | 英文 | 中文 |
|---|---|---|---|---|
| PB0103 | 21-refuse | `[Fe+2].P(c1ccccc1)(c1ccccc1)[c-]1cccc1.P(c1ccccc1)(c1ccccc1)[c-]1cccc1` | 含本阶段不认识的无机组分 | 含本阶段不认识的无机组分 |
| PB0106 | 21-refuse | `*N=P(Cl)(Cl)*` | 含 R 基、未知标签或无法展开的缩写 | 含 R 基、未知标签或无法展开的缩写 |
| PB0173 | 22-refuse | `*B1OC(C)(C)C(C)(C)O1` | 含 R 基、未知标签或无法展开的缩写 | 含 R 基、未知标签或无法展开的缩写 |
| PB0256 | 23-refuse | `*O[Si](C)(C)*` | 含 R 基、未知标签或无法展开的缩写 | 含 R 基、未知标签或无法展开的缩写 |
| PB0257 | 23-refuse | `C[Si](C)(C)C[Li]` | 含不支持的元素：Li | 含不支持的元素：Li |
| IS0261 | 25-radical-cation | `C[N+](C)C` | 含自由基 | 含自由基 |
| IS0262 | 25-radical-anion | `[O-]c1ccc([O])cc1` | 含自由基 | 含自由基 |
| IS0263 | 27-organometallic | `[Li]c1ccccc1` | 含不支持的元素：Li | 含不支持的元素：Li |
| IS0264 | 27-coordination-salt | `CC#N->[Cu+](<-N#CC)(<-N#CC)<-N#CC.F[B-](F)(F)F` | 无法读入：第 3 根键是配位键（键型 9），本程序还不能表示，没有读入这个结构 | 无法读入：第 3 根键是配位键（键型 9），本程序还不能表示，没有读入这个结构 |
| RC0122 | 29-orthoperi | `[CH]1C=Cc2cccc3cccc1c23` | 含自由基 | 含自由基 |
| RC0273 | 33-ringassembly | `*c1cc(CCCCCC)c(*)s1` | 含 R 基、未知标签或无法展开的缩写 | 含 R 基、未知标签或无法展开的缩写 |
| HL0252 | 34-N-oxide | `CC(C)(C)N([O])C(C)(C)C` | 含自由基 | 含自由基 |
| HL0253 | 34-hydrazine | `O=[N+]([O-])c1cc([N+](=O)[O-])c([N]N(c2ccccc2)c2ccccc2)c([N+](=O)[O-])c1` | 含自由基 | 含自由基 |
| HL0254 | 35-peroxide | `CC(C)(C)O[O]` | 含自由基 | 含自由基 |
| SX0198 | 39-N-O+radical | `CC1(C)CC(O)CC(C)(C)N1[O]` | 含自由基 | 含自由基 |

#### 不适用（0）

无。

保留集的逐条清单不在本报告内，单独存放（naming-acceptance-holdout.md）。读过它之后，这批条目就不能再作为后续版本的盲测保留集。

