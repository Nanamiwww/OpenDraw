# 命名验收：扩展集保留集逐条清单（OpenDraw 1.0.25）

本文件由 report.mjs 直接写出，开发者未阅读。读过之后，这批条目就不能再作为后续版本的盲测保留集。

#### 英文错名（0）

无。

#### 中文错名（0）

无。

#### 拒绝（期望给出名称的样本）（38）

| 编号 | 类别 | SMILES | 期望（英文） | 英文 | 中文 |
|---|---|---|---|---|---|
| PB0019 | 21-phosphane-stereo | `COc1ccccc1[P@](CC[P@](c1ccccc1)c1ccccc1OC)c1ccccc1` | (ethane-1,2-diyl)bis[(R)-(2-methoxyphenyl)(phenyl)phosphane] | 指定了构型的立体单元位于无法写出描述符的位置（如硫、氮原子或稠环内的双键），本阶段暂不支持 | 指定了构型的立体单元位于无法写出描述符的位置（如硫、氮原子或稠环内的双键），本阶段暂不支持 |
| PB0022 | 21-phosphane-cyclic | `C1=CC=CP1c1ccccc1` | 1-phenyl-1H-phosphole | 含磷、硅、硼的不饱和环，本阶段暂不支持 | 含磷、硅、硼的不饱和环，本阶段暂不支持 |
| PB0024 | 21-phosphane-cyclic | `c1ccc(cc1)-c1cc(cc(p1)-c1ccccc1)-c1ccccc1` | 2,4,6-triphenylphosphinine | 含本阶段不支持的磷（如磷叶立德 P=C、P=N、五配位磷或带电磷氧化物） | 含本阶段不支持的磷（如磷叶立德 P=C、P=N、五配位磷或带电磷氧化物） |
| PB0029 | 21-phosphane-oxide | `O=P1(CCCC1)c1ccccc1` | 1-phenyl-1λ⁵-phospholan-1-one | 环中含带电或五价（λ⁵）的磷、硼原子，本阶段暂不支持 | 环中含带电或五价（λ⁵）的磷、硼原子，本阶段暂不支持 |
| PB0066 | 21-acid-halide | `ClP(Cl)(=O)c1ccccc1` | phenylphosphonic dichloride | 含带杂原子取代基的磷正离子、硼负离子或磷氧化物，本阶段暂不支持 | 含带杂原子取代基的磷正离子、硼负离子或磷氧化物，本阶段暂不支持 |
| PB0081 | 21-phosphate | `[K+].[O-]P(=O)(OCc1ccccc1)OCc1ccccc1` | potassium dibenzyl phosphate | 含本阶段不支持的负离子（如氮负离子、硫代羧酸根、羟胺负离子） | 含本阶段不支持的负离子（如氮负离子、硫代羧酸根、羟胺负离子） |
| PB0093 | 21-amide | `CCOP(=O)(Nc1ccccc1)OCC` | diethyl N-phenylphosphoramidate | 含磷、硼含氧酸的酰卤、酰胺（氯替磷酸酯、氨基替膦酸等），本阶段暂不支持 | 含磷、硼含氧酸的酰卤、酰胺（氯替磷酸酯、氨基替膦酸等），本阶段暂不支持 |
| PB0095 | 21-amide | `CN(C)P(=S)(N(C)C)N(C)C` | hexamethylphosphorothioic triamide | 含带杂原子取代基的磷正离子、硼负离子或磷氧化物，本阶段暂不支持 | 含带杂原子取代基的磷正离子、硼负离子或磷氧化物，本阶段暂不支持 |
| PB0114 | 22-boronic-acid | `OB(O)c1ccc(cc1)B(O)O` | (1,4-phenylene)bis(boronic acid) | 含多个同类的磷、硼主体（如双膦酸），本阶段暂不支持 | 含多个同类的磷、硼主体（如双膦酸），本阶段暂不支持 |
| IS0086 | 25-dianion | `[O-]P([O-])(=O)c1ccccc1` | phenylphosphonate | 含本阶段不支持的负离子（如氮负离子、硫代羧酸根、羟胺负离子） | 含本阶段不支持的负离子（如氮负离子、硫代羧酸根、羟胺负离子） |
| IS0087 | 25-anion | `OP([O-])(=O)c1ccccc1` | hydrogen phenylphosphonate | 含本阶段不支持的负离子（如氮负离子、硫代羧酸根、羟胺负离子） | 含本阶段不支持的负离子（如氮负离子、硫代羧酸根、羟胺负离子） |
| IS0126 | 25-cation | `Cc1ccc(cc1)[I+]c1ccc(C)cc1` | bis(4-methylphenyl)iodanium | 含本阶段不支持的带电原子（如碳正离子、碳负离子、氧鎓、磷鎓） | 含本阶段不支持的带电原子（如碳正离子、碳负离子、氧鎓、磷鎓） |
| IS0154 | 26-aminophosphonate | `[NH3+]CP(=O)(O)[O-]` | hydrogen (azaniumylmethyl)phosphonate | 含本阶段不支持的负离子（如氮负离子、硫代羧酸根、羟胺负离子） | 含本阶段不支持的负离子（如氮负离子、硫代羧酸根、羟胺负离子） |
| IS0173 | 27-sulfate-ester-salt | `[Na+].CCCCCCCCCCCCOS([O-])(=O)=O` | sodium dodecyl sulfate | 含硫酸酯、磺酰二胺等硫原子上有两个杂原子的结构，本阶段暂不支持 | 含硫酸酯、磺酰二胺等硫原子上有两个杂原子的结构，本阶段暂不支持 |
| IS0190 | 27-amine-salt | `[NH3+]c1ccccc1.[NH3+]c1ccccc1.[O-]S([O-])(=O)=O` | dianilinium sulfate | bis(anilinium) sulfate | 两个以上有机正离子的盐（中文写法），本阶段暂不给中文名 |
| IS0219 | 27-onium-salt | `c1ccc(cc1)[I+]c1ccccc1.[O-]S(=O)(=O)C(F)(F)F` | diphenyliodanium trifluoromethanesulfonate | 含本阶段不支持的带电原子（如碳正离子、碳负离子、氧鎓、磷鎓） | 含本阶段不支持的带电原子（如碳正离子、碳负离子、氧鎓、磷鎓） |
| IS0235 | 25-anion | `[O-]S(=O)c1ccccc1` | benzenesulfinate | 含亚磺酸及其衍生物（亚砜以外的 S=O），本阶段暂不支持 | 含亚磺酸及其衍生物（亚砜以外的 S=O），本阶段暂不支持 |
| RC0189 | 31-bridgedfused | `c1ccc2c(c1)C1CCC2C1` | 1,2,3,4-tetrahydro-1,4-methanonaphthalene | 含苯环的桥连稠环（如三蝶烯、吗啡烷骨架，需桥连稠环命名法），本阶段暂不支持 | 含苯环的桥连稠环（如三蝶烯、吗啡烷骨架，需桥连稠环命名法），本阶段暂不支持 |
| RC0190 | 31-bridgedfused | `C1=CC2CC1c1ccccc12` | 1,4-dihydro-1,4-methanonaphthalene | 含苯环的桥连稠环（如三蝶烯、吗啡烷骨架，需桥连稠环命名法），本阶段暂不支持 | 含苯环的桥连稠环（如三蝶烯、吗啡烷骨架，需桥连稠环命名法），本阶段暂不支持 |
| RC0213 | 32-spiro | `c1ccc2c(c1)Oc1ccccc1C21c2ccccc2-c2ccccc21` | spiro[fluorene-9,9′-xanthene] | 螺环的组分是稠环或桥环（如 spiro[环己烷-1,1′-茚]），本阶段暂不支持 | 螺环的组分是稠环或桥环（如 spiro[环己烷-1,1′-茚]），本阶段暂不支持 |
| RC0214 | 32-spiro | `Brc1ccc2c(c1)C1(c3ccccc3Oc3ccccc31)c1cc(Br)ccc1-2` | 2,7-dibromospiro[fluorene-9,9′-xanthene] | 螺环的组分是稠环或桥环（如 spiro[环己烷-1,1′-茚]），本阶段暂不支持 | 螺环的组分是稠环或桥环（如 spiro[环己烷-1,1′-茚]），本阶段暂不支持 |
| RC0215 | 32-spiro | `c1ccc2c(c1)-c1ccccc1C21c2ccccc2-c2ccccc21` | 9,9′-spirobi[fluorene] | 螺环的组分是稠环或桥环（如 spiro[环己烷-1,1′-茚]），本阶段暂不支持 | 螺环的组分是稠环或桥环（如 spiro[环己烷-1,1′-茚]），本阶段暂不支持 |
| RC0216 | 32-spiro | `Brc1ccc2c(c1)C1(c3cc(Br)ccc3-2)c2cc(Br)ccc2-c2ccc(Br)cc21` | 2,2′,7,7′-tetrabromo-9,9′-spirobi[fluorene] | 螺环的组分是稠环或桥环（如 spiro[环己烷-1,1′-茚]），本阶段暂不支持 | 螺环的组分是稠环或桥环（如 spiro[环己烷-1,1′-茚]），本阶段暂不支持 |
| RC0217 | 32-spiro | `c1ccc2c(c1)-c1ccccc1C21CC1` | spiro[cyclopropane-1,9′-fluorene] | 螺环的组分是稠环或桥环（如 spiro[环己烷-1,1′-茚]），本阶段暂不支持 | 螺环的组分是稠环或桥环（如 spiro[环己烷-1,1′-茚]），本阶段暂不支持 |
| RC0218 | 32-spiro | `C1=CC2(CCC3(CC2)c2ccccc2-c2ccccc23)c2ccccc21` | dispiro[fluorene-9,1′-cyclohexane-4′,1″-indene] | 螺环的组分是稠环或桥环（如 spiro[环己烷-1,1′-茚]），本阶段暂不支持 | 螺环的组分是稠环或桥环（如 spiro[环己烷-1,1′-茚]），本阶段暂不支持 |
| RC0225 | 32-spiro | `c1ccc2c(c1)CCC21CCc2ccccc21` | 2,2′,3,3′-tetrahydro-1,1′-spirobi[indene] | 螺环的组分是稠环或桥环（如 spiro[环己烷-1,1′-茚]），本阶段暂不支持 | 螺环的组分是稠环或桥环（如 spiro[环己烷-1,1′-茚]），本阶段暂不支持 |
| RC0226 | 32-spiro | `CC1(C)CC2(CC(C)(C)c3cc(O)c(O)cc32)c2cc(O)c(O)cc21` | 3,3,3′,3′-tetramethyl-2,2′,3,3′-tetrahydro-1,1′-spirobi[indene]-5,5′,6,6′-tetrol | 螺环的组分是稠环或桥环（如 spiro[环己烷-1,1′-茚]），本阶段暂不支持 | 螺环的组分是稠环或桥环（如 spiro[环己烷-1,1′-茚]），本阶段暂不支持 |
| HL0137 | 36-ester | `CCC(=O)OC(COC(C)=O)COC(C)=O` | propane-1,2,3-triyl 1,3-diacetate 2-propanoate | propane-1,2,3-triyl 1,3-diacetate 2-propanoate | 多元醇与不同酸形成的混合酯（中文写法），本阶段暂不给中文名 |
| HL0138 | 36-ester | `CC(=O)OCC(COC(C)=O)(COC(C)=O)COC(C)=O` | methanetetrayltetrakis(methylene) tetraacetate | 2,2-bis[(acetyloxy)methyl]propane-1,3-diyl diacetate | 多元醇与不同酸形成的混合酯（中文写法），本阶段暂不给中文名 |
| HL0235 | 37-nested | `OC(=O)CCCCNC(=O)Nc1ccc(Cl)c(Cl)c1` | 5-{[(3,4-dichlorophenyl)carbamoyl]amino}pentanoic acid | 5-{[(3,4-dichlorophenyl)carbamoyl]amino}pentanoic acid | N-取代的氨基羰基（中文写法） |
| SX0053 | 38-heteroatom-stereo | `CC(C)(C)[S@](N)=O` | (R)-2-methylpropane-2-sulfinamide | 含亚磺酸及其衍生物（亚砜以外的 S=O），本阶段暂不支持 | 含亚磺酸及其衍生物（亚砜以外的 S=O），本阶段暂不支持 |
| SX0054 | 38-heteroatom-stereo | `CC(C)(C)[S@@](=O)/N=C/c1ccccc1` | (R)-N-[(E)-benzylidene]-2-methylpropane-2-sulfinamide | 含亚磺酸及其衍生物（亚砜以外的 S=O），本阶段暂不支持 | 含亚磺酸及其衍生物（亚砜以外的 S=O），本阶段暂不支持 |
| SX0098 | 38-rel-rac | `O[C@@H](C(=O)O)c1ccccc1 \|&1:1\|` | rac-(R)-hydroxy(phenyl)acetic acid | 导入时丢失了相对 / 混合立体分组（AND / OR），不能给出确定的名称 | 导入时丢失了相对 / 混合立体分组（AND / OR），不能给出确定的名称 |
| SX0103 | 38-rel-rac | `O=C1CCC[C@@H]2CCCC[C@H]12 \|o1:5,10\|` | rel-(4aR,8aR)-octahydronaphthalen-1(2H)-one | 导入时丢失了相对 / 混合立体分组（AND / OR），不能给出确定的名称 | 导入时丢失了相对 / 混合立体分组（AND / OR），不能给出确定的名称 |
| SX0154 | 39-P+ionic+stereo | `[Na+].[Na+].C[C@@H]1O[C@@H]1P(=O)([O-])[O-]` | disodium [(2R,3S)-3-methyloxiran-2-yl]phosphonate | 含本阶段不支持的负离子（如氮负离子、硫代羧酸根、羟胺负离子） | 含本阶段不支持的负离子（如氮负离子、硫代羧酸根、羟胺负离子） |
| SX0156 | 39-P+fused | `O=P1(c2ccccc2)C=Cc2ccccc21` | 1-phenyl-1H-1λ⁵-phosphindol-1-one | 含磷、硅、硼的不饱和环，本阶段暂不支持 | 含磷、硅、硼的不饱和环，本阶段暂不支持 |
| SX0188 | 39-N-N+fused+stereo | `Cc1ccc(cc1)S(=O)(=O)N/N=C1\CCc2ccccc21` | N′-[(1E)-2,3-dihydro-1H-inden-1-ylidene]-4-methylbenzene-1-sulfonohydrazide | N′-[(E)-2,3-dihydro-1H-inden-1-ylidene]-4-methylbenzene-1-sulfonohydrazide | 环亚基（中文写法） |
| SX0189 | 39-N-N+fused+stereo | `[O-][N+](=O)c1ccc(N/N=C2\CCCc3ccccc23)c(c1)[N+]([O-])=O` | 1-[(1E)-3,4-dihydronaphthalen-1(2H)-ylidene]-2-(2,4-dinitrophenyl)hydrazine | (1E)-1-(3,4-dihydronaphthalen-1(2H)-ylidene)-2-(2,4-dinitrophenyl)hydrazine | 环亚基（中文写法） |

#### 英文未确认（24）

| 编号 | 类别 | SMILES | 期望 | 引擎 | OPSIN |
|---|---|---|---|---|---|
| PB0001 | 21-phosphane | `CC(C)(C)P(C(C)(C)C)C(C)(C)C` | tri-tert-butylphosphane | tritert-butylphosphane | 解析为同一结构 |
| PB0012 | 21-bisphosphane | `C(P(c1ccccc1)c1ccccc1)P(c1ccccc1)c1ccccc1` | methylenebis(diphenylphosphane) | {[(diphenylphosphanyl)methyl](phenyl)phosphanyl}benzene | 解析为同一结构 |
| PB0013 | 21-bisphosphane | `c1ccc(cc1)P(CCP(c1ccccc1)c1ccccc1)c1ccccc1` | (ethane-1,2-diyl)bis(diphenylphosphane) | {[2-(diphenylphosphanyl)ethyl](phenyl)phosphanyl}benzene | 解析为同一结构 |
| PB0020 | 21-phosphane-stereo | `C[C@@H]([C@H](C)P(c1ccccc1)c1ccccc1)P(c1ccccc1)c1ccccc1` | [(2S,3S)-butane-2,3-diyl]bis(diphenylphosphane) | {[(2S,3S)-3-(diphenylphosphanyl)butan-2-yl](phenyl)phosphanyl}benzene | 解析为同一结构 |
| PB0021 | 21-phosphane-stereo | `C[C@@H]1CC[C@@H](C)P1c1ccccc1P1[C@H](C)CC[C@H]1C` | 1,1′-(1,2-phenylene)bis[(2R,5R)-2,5-dimethylphospholane] | (2R,5R)-1-{2-[(2R,5R)-2,5-dimethylphospholan-1-yl]phenyl}-2,5-dimethylphospholane | 解析为同一结构 |
| PB0161 | 22-aminoborane | `CN(C)B(N(C)C)N(C)C` | N,N,N′,N′,N″,N″-hexamethylboranetriamine | N-[bis(dimethylamino)boranyl]-N-methylmethanamine | 解析为同一结构 |
| PB0162 | 22-aminoborane | `CN(C)B(c1ccccc1)c1ccccc1` | N,N-dimethyl-1,1-diphenylboranamine | N-(diphenylboranyl)-N-methylmethanamine | 解析为同一结构 |
| PB0233 | 23-siloxane | `C[Si](C)(CCCN)O[Si](C)(C)CCCN` | 3,3′-(1,1,3,3-tetramethyldisiloxane-1,3-diyl)di(propan-1-amine) | 3-[3-(3-aminopropyl)-1,1,3,3-tetramethyldisiloxanyl]propan-1-amine | 解析为同一结构 |
| IS0040 | 24-deuterium | `[2H]C(=O)N(C([2H])([2H])[2H])C([2H])([2H])[2H]` | N,N-di[(²H₃)methyl](²H)formamide | N,N-di[(²H₃)methyl](²H)formamide | 不能解析 |
| IS0066 | 24-multi | `[15NH2][13CH2][13C](=O)O` | (¹³C₂,¹⁵N)glycine | (¹⁵N)amino(¹³C₂)acetic acid | 解析为同一结构 |
| IS0067 | 24-stereo | `[2H][C@@H](N)C(=O)O` | (2R)-(2-²H₁)glycine | (2R)-2-amino(2-²H₁)acetic acid | 解析为同一结构 |
| RC0153 | 30-steroid | `C[C@H](CCC(=O)NCC(=O)O)[C@H]1CC[C@H]2[C@@H]3[C@H](O)C[C@@H]4C[C@H](O)CC[C@]4(C)[C@H]3C[C@H](O)[C@]12C` | N-{(4R)-4-[(3R,5S,7R,8R,9S,10S,12S,13R,14S,17R)-3,7,12-trihydroxy-10,13-dimethylhexadecahydro-1H-cyclopenta[a]phenanthren-17-yl]pentanoyl}glycine | {(4R)-4-[(3R,5S,7R,8R,9S,10S,12S,13R,14S,17R)-3,7,12-trihydroxy-10,13-dimethylhexadecahydro-1H-cyclopenta[a]phenanthren-17-yl]pentanamido}acetic acid | 解析为同一结构 |
| RC0201 | 31-bridgedfused | `C1CCN2C[C@@H]3C[C@@H](CN4CCCC[C@@H]34)[C@H]2C1` | (7S,7aR,14S,14aS)-dodecahydro-7,14-methano-2H,6H-dipyrido[1,2-a:1′,2′-e][1,5]diazocine | (1S,2R,9S,10S)-7,15-diazatetracyclo[7.7.1.0²,⁷.0¹⁰,¹⁵]heptadecane | 解析为同一结构 |
| HL0033 | 34-semicarbazone | `CCC(C)=NNC(=O)NC` | 2-(butan-2-ylidene)-N-methylhydrazine-1-carboxamide | (butan-2-ylidene)-N-methylhydrazinecarboxamide | 解析为同一结构 |
| HL0137 | 36-ester | `CCC(=O)OC(COC(C)=O)COC(C)=O` | propane-1,2,3-triyl 1,3-diacetate 2-propanoate | propane-1,2,3-triyl 1,3-diacetate 2-propanoate | 不能解析 |
| HL0236 | 37-nested | `COC(=O)c1ccc(Oc2ccc(cc2)C(=O)OC)cc1` | dimethyl 4,4′-oxydibenzoate | methyl 4-[4-(methoxycarbonyl)phenoxy]benzoate | 解析为同一结构 |
| SX0042 | 38-stereo-in-substituent | `CC[C@@H](C)c1ccc(cc1)[C@H](C)NC(C)=O` | N-[(1S)-1-{4-[(2R)-butan-2-yl]phenyl}ethyl]acetamide | N-((1S)-1-{4-[(2R)-butan-2-yl]phenyl}ethyl)acetamide | 解析为同一结构 |
| SX0065 | 38-pseudoasymmetric | `C[C@@H](O)[C@H](C)[C@H](C)O` | (2R,3r,4S)-3-methylpentane-2,4-diol | (2R,3r,4S)-3-methylpentane-2,4-diol | 不能解析 |
| SX0078 | 38-isotope-stereo | `N[C@@H]([2H])C(=O)O` | (2S)-amino(2-²H₁)acetic acid | (2S)-2-amino(2-²H₁)acetic acid | 解析为同一结构 |
| SX0126 | 39-B+stereo | `CC(C)C[C@H](NC(=O)CNC(=O)c1cc(Cl)ccc1Cl)B(O)O` | [(1R)-1-({[(2,5-dichlorobenzoyl)amino]acetyl}amino)-3-methylbutyl]boronic acid | {(1R)-1-[(2,5-dichlorobenzamido)acetamido]-3-methylbutyl}boronic acid | 解析为同一结构 |
| SX0171 | 39-isotope+bridged+salt | `[2H]C([2H])([2H])C12CC3CC(C([2H])([2H])[2H])(C1)CC(N)(C3)C2.Cl` | 3,5-bis[(²H₃)methyl]adamantan-1-amine hydrochloride | 3,5-di[(²H₃)methyl]adamantan-1-amine hydrochloride | 解析为同一结构 |
| SX0188 | 39-N-N+fused+stereo | `Cc1ccc(cc1)S(=O)(=O)N/N=C1\CCc2ccccc21` | N′-[(1E)-2,3-dihydro-1H-inden-1-ylidene]-4-methylbenzene-1-sulfonohydrazide | N′-[(E)-2,3-dihydro-1H-inden-1-ylidene]-4-methylbenzene-1-sulfonohydrazide | 解析为同一结构 |
| SX0189 | 39-N-N+fused+stereo | `[O-][N+](=O)c1ccc(N/N=C2\CCCc3ccccc23)c(c1)[N+]([O-])=O` | 1-[(1E)-3,4-dihydronaphthalen-1(2H)-ylidene]-2-(2,4-dinitrophenyl)hydrazine | (1E)-1-(3,4-dihydronaphthalen-1(2H)-ylidene)-2-(2,4-dinitrophenyl)hydrazine | 解析为同一结构 |
| SX0209 | 39-S-S+stereo | `C[C@H](O)C(=O)NCCSSCCNC(=O)[C@H](C)O` | (2S,2′S)-N,N′-[disulfanediylbis(ethane-2,1-diyl)]bis(2-hydroxypropanamide) | (2S)-2-hydroxy-N-[2-({2-[(2S)-2-hydroxypropanamido]ethyl}disulfanyl)ethyl]propanamide | 解析为同一结构 |

#### 中文未确认（59）

| 编号 | 类别 | SMILES | 期望 | 引擎 |
|---|---|---|---|---|
| PB0012 | 21-bisphosphane | `C(P(c1ccccc1)c1ccccc1)P(c1ccccc1)c1ccccc1` | 甲叉基二(二苯基磷烷) | {[(二苯基亚膦基)甲基](苯基)亚膦基}苯 |
| PB0013 | 21-bisphosphane | `c1ccc(cc1)P(CCP(c1ccccc1)c1ccccc1)c1ccccc1` | 乙-1,2-叉基二(二苯基磷烷) | {[2-(二苯基亚膦基)乙基](苯基)亚膦基}苯 |
| PB0020 | 21-phosphane-stereo | `C[C@@H]([C@H](C)P(c1ccccc1)c1ccccc1)P(c1ccccc1)c1ccccc1` | [(2S,3S)-丁-2,3-叉基]二(二苯基磷烷) | {[(2S,3S)-3-(二苯基亚膦基)丁-2-基](苯基)亚膦基}苯 |
| PB0021 | 21-phosphane-stereo | `C[C@@H]1CC[C@@H](C)P1c1ccccc1P1[C@H](C)CC[C@H]1C` | 1,1′-(1,2-苯叉基)二[(2R,5R)-2,5-二甲基磷杂环戊烷] | (2R,5R)-1-{2-[(2R,5R)-2,5-二甲基磷杂环戊-1-基]苯基}-2,5-二甲基磷杂环戊烷 |
| PB0082 | 21-phosphate | `OCC(CO)OP(=O)(O)O` | 磷酸二氢-1,3-二羟基丙-2-基酯 | 磷酸二氢1,3-二羟基丙-2-酯 |
| PB0100 | 21-acyl-prefix | `OC(=O)c1ccc(cc1)P(=O)(c1ccccc1)c1ccccc1` | 4-(二苯基次膦酰基)苯甲酸 | 4-(二苯基膦酰基)苯甲酸 |
| PB0161 | 22-aminoborane | `CN(C)B(N(C)C)N(C)C` | N,N,N′,N′,N″,N″-六甲基硼烷三胺 | N-[二(二甲氨基)硼烷基]-N-甲基甲胺 |
| PB0162 | 22-aminoborane | `CN(C)B(c1ccccc1)c1ccccc1` | N,N-二甲基-1,1-二苯基硼烷胺 | N-(二苯基硼烷基)-N-甲基甲胺 |
| PB0190 | 23-silane-stereo | `C[Si@](O)(c1ccccc1)c1cccc2ccccc12` | (S)-甲基(萘-1-基)(苯基)硅烷醇 | (S)-甲基(萘-1-基)(苯基)硅醇 |
| PB0214 | 23-silyl-ether | `COC(=O)CCCO[Si](C)(C)C(C)(C)C` | 4-[(叔丁基二甲基硅基)氧基]丁酸甲酯 | 4-[叔丁基(二甲基)硅氧基]丁酸甲酯 |
| PB0215 | 23-silyl-ether | `C[C@H](O[Si](C)(C)C(C)(C)C)C(=O)OC` | (2S)-2-[(叔丁基二甲基硅基)氧基]丙酸甲酯 | (S)-2-[叔丁基(二甲基)硅氧基]丙酸甲酯 |
| PB0216 | 23-silyl-ether | `CC(C)(C)[Si](C)(C)Oc1ccc(C=O)cc1` | 4-[(叔丁基二甲基硅基)氧基]苯甲醛 | 4-[叔丁基(二甲基)硅氧基]苯甲醛 |
| PB0217 | 23-silyl-ether | `O[C@@H]1CCCC[C@H]1O[Si](C)(C)C(C)(C)C` | (1R,2R)-2-[(叔丁基二甲基硅基)氧基]环己-1-醇 | (1R,2R)-2-[叔丁基(二甲基)硅氧基]环己-1-醇 |
| PB0233 | 23-siloxane | `C[Si](C)(CCCN)O[Si](C)(C)CCCN` | 3,3′-(1,1,3,3-四甲基二硅氧烷-1,3-叉基)二(丙-1-胺) | 3-[3-(3-氨基丙基)-1,1,3,3-四甲基二硅氧烷基]丙-1-胺 |
| PB0249 | 23-silane-functional | `OCC[Si](C)(C)C` | 2-(三甲基硅基)乙醇 | 2-(三甲基硅基)乙-1-醇 |
| IS0045 | 24-deuterium | `[2H]C([2H])([2H])S(=O)C([2H])([2H])[2H]` | (²H₆)二甲基亚砜 | [(²H₃)甲基亚磺酰基](²H₃)甲烷 |
| IS0065 | 24-15N | `[15NH2]CC(=O)O` | (¹⁵N)甘氨酸 | (¹⁵N)氨基乙酸 |
| IS0066 | 24-multi | `[15NH2][13CH2][13C](=O)O` | (¹³C₂,¹⁵N)甘氨酸 | (¹⁵N)氨基(¹³C₂)乙酸 |
| IS0067 | 24-stereo | `[2H][C@@H](N)C(=O)O` | (2R)-(2-²H₁)甘氨酸 | (R)-2-氨基(2-²H₁)乙酸 |
| IS0100 | 25-cation | `C[N+](C)(C)Cc1ccccc1` | 苄基(三甲基)铵离子 | 苯甲基(三甲基)铵 |
| IS0199 | 27-quat | `CCCCCCCCCCCCCCCC[N+](C)(C)C.[Br-]` | 溴化十六烷基三甲基铵 | 溴化十六基(三甲基)铵 |
| IS0210 | 27-quat-heteroarene | `Cc1c(CCO)sc[n+]1Cc1ccccc1.[Cl-]` | 氯化 3-苄基-5-(2-羟乙基)-4-甲基-1,3-噻唑-3-正离子 | 氯化 3-苯甲基-5-(2-羟基乙基)-4-甲基-1,3-噻唑-3-正离子 |
| IS0255 | 27-amine-salt | `COc1ccc([NH3+])cc1.[Cl-]` | 氯化-4-甲氧基苯铵 | 氯化 4-甲氧基苯铵 |
| RC0073 | 28-orthofused | `CCCCC(CC)COc1c2ccsc2c(OCC(CC)CCCC)c2ccsc12` | 4,8-二[(2-乙基己基)氧基]苯并[1,2-b:4,5-b′]二噻吩 | 4,8-二(2-乙基己氧基)苯并[1,2-b:4,5-b′]二噻吩 |
| RC0128 | 30-steroid | `C[C@]12CC[C@@H]3c4ccc(OC(=O)c5ccccc5)cc4CC[C@H]3[C@@H]1CC[C@@H]2O` | 苯甲酸(8R,9S,13S,14S,17S)-17-羟基-13-甲基-7,8,9,11,12,13,14,15,16,17-十氢-6H-环戊并[a]菲-3-基酯 | 苯甲酸[(8R,9S,13S,14S,17S)-17-羟基-13-甲基-7,8,9,11,12,13,14,15,16,17-十氢-6H-环戊并[a]菲-3-基]酯 |
| RC0144 | 30-steroid | `CC(=O)O[C@H]1CC[C@@]2(C)C(=CC[C@H]3[C@@H]4CC[C@H]([C@H](C)CCCC(C)C)[C@@]4(C)CC[C@@H]32)C1` | 乙酸(3S,8S,9S,10R,13R,14S,17R)-10,13-二甲基-17-[(2R)-6-甲基庚-2-基]-2,3,4,7,8,9,10,11,12,13,14,15,16,17-十四氢-1H-环戊并[a]菲-3-基酯 | 乙酸{(3S,8S,9S,10R,13R,14S,17R)-10,13-二甲基-17-[(2R)-6-甲基庚-2-基]-2,3,4,7,8,9,10,11,12,13,14,15,16,17-十四氢-1H-环戊并[a]菲-3-基}酯 |
| RC0153 | 30-steroid | `C[C@H](CCC(=O)NCC(=O)O)[C@H]1CC[C@H]2[C@@H]3[C@H](O)C[C@@H]4C[C@H](O)CC[C@]4(C)[C@H]3C[C@H](O)[C@]12C` | N-{(4R)-4-[(3R,5S,7R,8R,9S,10S,12S,13R,14S,17R)-3,7,12-三羟基-10,13-二甲基十六氢-1H-环戊并[a]菲-17-基]戊酰基}甘氨酸 | {(4R)-4-[(3R,5S,7R,8R,9S,10S,12S,13R,14S,17R)-3,7,12-三羟基-10,13-二甲基十六氢-1H-环戊并[a]菲-17-基]戊酰氨基}乙酸 |
| RC0201 | 31-bridgedfused | `C1CCN2C[C@@H]3C[C@@H](CN4CCCC[C@@H]34)[C@H]2C1` | （无） | (1S,2R,9S,10S)-7,15-二氮杂四环[7.7.1.0²,⁷.0¹⁰,¹⁵]十七烷 |
| HL0020 | 34-hydrazone | `c1ccc(cc1)N/N=C/c1ccccc1` | (E)-苯甲醛苯腙 | (E)-1-苯甲亚基-2-苯基肼 |
| HL0032 | 34-semicarbazone | `NC(=O)N/N=C/c1ccccc1` | (E)-苯甲醛缩氨基脲 | (E)-2-苯甲亚基肼-1-甲酰胺 |
| HL0033 | 34-semicarbazone | `CCC(C)=NNC(=O)NC` | 丁-2-酮-4-甲基缩氨基脲 | (丁-2-亚基)-N-甲基肼甲酰胺 |
| HL0037 | 34-hydrazide | `Cc1ccc(cc1)S(=O)(=O)NN` | 4-甲基苯磺酰肼 | 4-甲基苯-1-磺酰肼 |
| HL0038 | 34-hydrazone | `CC(C)=NNS(=O)(=O)c1ccc(C)cc1` | 4-甲基-N′-(丙-2-亚基)苯磺酰肼 | 4-甲基-N′-(丙-2-亚基)苯-1-磺酰肼 |
| HL0039 | 34-hydrazone | `Cc1ccc(cc1)S(=O)(=O)N/N=C/c1ccccc1` | N′-[(E)-苄亚基]-4-甲基苯磺酰肼 | N′-[(E)-苯甲亚基]-4-甲基苯-1-磺酰肼 |
| HL0066 | 34-hydroxylamine | `CC(=O)NOCc1ccccc1` | N-苄氧基乙酰胺 | N-(苯甲氧基)乙酰胺 |
| HL0075 | 34-N-oxide | `CCCCCCCCCCCC[N+](C)(C)[O-]` | N,N-二甲基十二烷-1-胺 N-氧化物 | N,N-二甲基十二-1-胺氧化物 |
| HL0077 | 34-N-oxide | `CC[N+](CC)(CC)[O-]` | 三乙胺氧化物 | N,N-二乙基乙胺氧化物 |
| HL0134 | 36-ester | `CC(OC(C)=O)OC(C)=O` | 二乙酸乙-1,1-叉双酯 | 乙-1,1-二醇二乙酸酯 |
| HL0143 | 36-ester | `CCOC(=O)[C@H](C)OC(C)=O` | (2S)-2-乙酰氧基丙酸乙酯 | (S)-2-(乙酰氧基)丙酸乙酯 |
| HL0155 | 36-ester | `CC(=O)OC1CCOC1=O` | 乙酸2-氧亚基氧杂环戊-3-基酯 | 乙酸(2-氧亚基氧杂环戊-3-基)酯 |
| HL0236 | 37-nested | `COC(=O)c1ccc(Oc2ccc(cc2)C(=O)OC)cc1` | 4,4′-氧叉基二苯甲酸二甲酯 | 4-[4-(甲氧羰基)苯氧基]苯甲酸甲酯 |
| HL0241 | 37-ringester | `O=C(Oc1cccnc1)C1CCCCC1` | 环己烷甲酸吡啶-3-基酯 | 环己烷甲酸(吡啶-3-基)酯 |
| HL0242 | 37-ringester | `O=C(OC1CCOCC1)c1ccccc1` | 苯甲酸氧杂环己-4-基酯 | 苯甲酸(氧杂环己-4-基)酯 |
| HL0243 | 37-ringester | `O=C(Oc1ccc2[nH]ccc2c1)C1CC1` | 环丙烷甲酸1H-吲哚-5-基酯 | 环丙烷甲酸(1H-吲哚-5-基)酯 |
| SX0042 | 38-stereo-in-substituent | `CC[C@@H](C)c1ccc(cc1)[C@H](C)NC(C)=O` | N-[(1S)-1-{4-[(2R)-丁-2-基]苯基}乙基]乙酰胺 | N-((1S)-1-{4-[(2R)-丁-2-基]苯基}乙基)乙酰胺 |
| SX0056 | 38-heteroatom-stereo | `C[C@H]1CCCC[N@@+]1(C)Cc1ccccc1.[Br-]` | 溴化(1S,2S)-1-苄基-1,2-二甲基哌啶-1-鎓 | 溴化(1S,2S)-1-苯甲基-1,2-二甲基哌啶-1-正离子 |
| SX0078 | 38-isotope-stereo | `N[C@@H]([2H])C(=O)O` | (2S)-氨基(2-²H₁)乙酸 | (S)-2-氨基(2-²H₁)乙酸 |
| SX0126 | 39-B+stereo | `CC(C)C[C@H](NC(=O)CNC(=O)c1cc(Cl)ccc1Cl)B(O)O` | [(1R)-1-({[(2,5-二氯苯甲酰基)氨基]乙酰基}氨基)-3-甲基丁基]硼酸 | {(1R)-1-[(2,5-二氯苯甲酰氨基)乙酰氨基]-3-甲基丁基}硼酸 |
| SX0152 | 39-P+perifused | `O=P(c1ccccc1)(c1ccccc1)c1ccc2ccc3cccc4ccc1c2c34` | 二苯基(芘-1-基)氧化膦 | 二苯基(芘-1-基)-λ⁵-磷烷酮 |
| SX0171 | 39-isotope+bridged+salt | `[2H]C([2H])([2H])C12CC3CC(C([2H])([2H])[2H])(C1)CC(N)(C3)C2.Cl` | 3,5-二[(²H₃)甲基]金刚烷-1-胺盐酸盐 | 3,5-二[(²H₃)甲基]金刚烷-1-胺盐酸盐(1/1) |
| SX0186 | 39-ionic+spiro | `Cl.C1CC2(CCNCC2)OC1` | 1-氧杂-8-氮杂螺[4.5]癸烷盐酸盐 | 1-氧杂-8-氮杂螺[4.5]癸烷盐酸盐(1/1) |
| SX0194 | 39-N-O+fused+stereo | `C/C(=N\OCc1ccccc1)c1ccc2ccccc2c1` | (1E)-1-(萘-2-基)乙-1-酮O-苄基肟 | (E)-N-(苯甲氧基)-1-(萘-2-基)乙烷-1-亚胺 |
| SX0206 | 39-S-S+stereo | `NC(=O)CCCC[C@@H]1CCSS1` | 5-[(3R)-1,2-二硫杂环戊烷-3-基]戊酰胺 | 5-[(3R)-1,2-二硫杂环戊-3-基]戊酰胺 |
| SX0208 | 39-S-S+salt | `Cl.NCCSSc1ccccn1` | 2-[(吡啶-2-基)二硫烷基]乙-1-胺盐酸盐 | 2-[(吡啶-2-基)二硫烷基]乙-1-胺盐酸盐(1/1) |
| SX0209 | 39-S-S+stereo | `C[C@H](O)C(=O)NCCSSCCNC(=O)[C@H](C)O` | (2S,2′S)-N,N′-[二硫烷二基二(乙烷-2,1-二基)]二(2-羟基丙酰胺) | (2S)-2-羟基-N-[2-({2-[(2S)-2-羟基丙酰氨基]乙基}二硫烷基)乙基]丙酰胺 |
| SX0212 | 39-N-O+stereo | `CC(C)(C)/[N+]([O-])=C/c1ccncc1` | （无） | (Z)-N-叔丁基-1-(吡啶-4-基)甲烷亚胺氧化物 |
| SX0214 | 39-N-O+perifused | `O/N=C1/Cc2cccc3cccc1c23` | （无） | (Z)-苊烯-1(2H)-酮肟 |
| SX0218 | 39-bridged+stereo+ester+salt | `Cl.CC(=O)O[C@H]1CN2CCC1CC2` | 乙酸(3R)-1-氮杂二环[2.2.2]辛-3-基酯盐酸盐 | 乙酸[(3R)-1-氮杂二环[2.2.2]辛-3-基]酯盐酸盐(1/1) |
| SX0224 | 39-perifused+N-O | `O/N=C1/C=Cc2cccc3cccc1c23` | （无） | (Z)-1H-萉-1-酮肟 |

#### 英文变体（另一种正确写法，含依据）（0）

无。

#### 中文变体（另一种正确写法，含依据）（36）

| 编号 | 类别 | SMILES | 期望 | 引擎 | 依据 |
|---|---|---|---|---|---|
| PB0003 | 21-phosphane | `CC(C)(C)P(c1ccccc1)c1ccccc1` | 叔丁基二苯基磷烷 | 叔丁基(二苯基)磷烷 | zh-mononuclear-paren |
| PB0223 | 23-silyl-enol-ether | `COC(O[Si](C)(C)C)=C(C)C` | [(1-甲氧基-2-甲基丙-1-烯-1-基)氧基]三甲基硅烷 | [(1-甲氧基-2-甲基丙-1-烯-1-基)氧基](三甲基)硅烷 | zh-mononuclear-paren |
| PB0234 | 23-siloxane | `O[Si](O[Si](O)(c1ccccc1)c1ccccc1)(c1ccccc1)c1ccccc1` | 1,1,3,3-四苯基二硅氧烷-1,3-二醇 | 1,1,3,3-四苯基二硅氧-1,3-二醇 | zh-alkane |
| PB0250 | 23-silane-functional | `ClCOCC[Si](C)(C)C` | [2-(氯甲氧基)乙基]三甲基硅烷 | [2-(氯甲氧基)乙基](三甲基)硅烷 | zh-mononuclear-paren |
| IS0013 | 24-stereo | `[2H][C@](C)(O)c1ccccc1` | (1R)-1-苯基(1-²H)乙-1-醇 | (R)-1-苯基(1-²H)乙-1-醇 | zh-stereo-locant |
| IS0064 | 24-stereo | `[2H]C([2H])([2H])[C@H](N)C(=O)O` | (2S)-2-氨基(3,3,3-²H₃)丙酸 | (S)-2-氨基(3,3,3-²H₃)丙酸 | zh-stereo-locant |
| IS0068 | 24-stereo | `N[C@@H](Cc1c([2H])c([2H])c([2H])c([2H])c1[2H])C(=O)O` | (2S)-2-氨基-3-[(²H₅)苯基]丙酸 | (S)-2-氨基-3-(²H₅)苯基丙酸 | zh-stereo-locant, zh-iso-prefix-paren |
| IS0069 | 24-34S | `N[C@@H](C[34SH])C(=O)O` | (2R)-2-氨基-3-[(³⁴S)巯基]丙酸 | (R)-2-氨基-3-(³⁴S)巯基丙酸 | zh-stereo-locant, zh-iso-prefix-paren |
| IS0085 | 25-dianion | `[O-]S(=O)(=O)CCS([O-])(=O)=O` | 乙烷-1,2-二磺酸根离子 | 乙-1,2-二磺酸根离子 | zh-alkane |
| IS0099 | 25-cation | `CC[NH+](CC)CC` | N,N-二乙基乙铵离子 | N,N-二乙基乙铵 | zh-ion-lizi |
| IS0108 | 25-cation | `Cc1csc[n+]1Cc1ccccc1` | 3-苄基-4-甲基-1,3-噻唑-3-正离子 | 3-苯甲基-4-甲基-1,3-噻唑-3-正离子 | zh-benzyl |
| IS0131 | 26-amino-acid | `[NH3+][C@@H](Cc1ccccc1)C([O-])=O` | (2S)-2-铵基-3-苯基丙酸根离子 | (S)-2-铵基-3-苯基丙酸根离子 | zh-stereo-locant |
| IS0132 | 26-amino-acid | `[NH3+][C@@H](Cc1ccc(O)cc1)C([O-])=O` | (2S)-2-铵基-3-(4-羟基苯基)丙酸根离子 | (S)-2-铵基-3-(4-羟基苯基)丙酸根离子 | zh-stereo-locant |
| IS0133 | 26-amino-acid | `[NH3+][C@@H](CO)C([O-])=O` | (2S)-2-铵基-3-羟基丙酸根离子 | (S)-2-铵基-3-羟基丙酸根离子 | zh-stereo-locant |
| IS0134 | 26-amino-acid | `[NH3+][C@@H](CS)C([O-])=O` | (2R)-2-铵基-3-巯基丙酸根离子 | (R)-2-铵基-3-巯基丙酸根离子 | zh-stereo-locant |
| IS0135 | 26-amino-acid | `[NH3+][C@@H](CCC(=O)O)C([O-])=O` | (2S)-2-铵基-4-羧基丁酸根离子 | (S)-2-铵基-4-羧基丁酸根离子 | zh-stereo-locant |
| IS0200 | 27-quat | `CC[N+](CC)(CC)Cc1ccccc1.[Cl-]` | 氯化苄基(三乙基)铵 | 氯化苯甲基(三乙基)铵 | zh-benzyl |
| IS0201 | 27-isotope-salt | `[2H]C([2H])([2H])[N+](C([2H])([2H])[2H])(C([2H])([2H])[2H])C([2H])([2H])[2H].[Cl-]` | 氯化四[(²H₃)甲基]铵 | 氯化四(²H₃)甲基铵 | zh-iso-prefix-paren |
| IS0202 | 27-quat | `CC(=O)OCC[N+](C)(C)C.[Cl-]` | 氯化[2-(乙酰氧基)乙基]三甲基铵 | 氯化[2-(乙酰氧基)乙基](三甲基)铵 | zh-mononuclear-paren |
| IS0237 | 25-cation | `CC[N+](CC)(CC)CC` | 四乙基铵离子 | 四乙基铵 | zh-ion-lizi |
| IS0242 | 25-cation | `C[N+](C)(C)CC=C` | 三甲基(丙-2-烯-1-基)铵离子 | 三甲基(丙-2-烯-1-基)铵 | zh-ion-lizi |
| IS0243 | 26-amino-acid | `CC(C)[C@H]([NH3+])C([O-])=O` | (2S)-2-铵基-3-甲基丁酸根离子 | (S)-2-铵基-3-甲基丁酸根离子 | zh-stereo-locant |
| IS0244 | 26-amino-acid | `[NH3+][C@@H](Cc1c[nH]cn1)C([O-])=O` | (2S)-2-铵基-3-(1H-咪唑-4-基)丙酸根离子 | (S)-2-铵基-3-(1H-咪唑-4-基)丙酸根离子 | zh-stereo-locant |
| IS0257 | 27-quat | `CCCCCCCC[N+](C)(C)CCCCCCCC.[Br-]` | 溴化二甲基二辛基铵 | 溴化二甲基(二辛基)铵 | zh-mononuclear-paren |
| IS0258 | 27-quat | `C[N+](C)(C)CCCl.[Cl-]` | 氯化(2-氯乙基)三甲基铵 | 氯化(2-氯乙基)(三甲基)铵 | zh-mononuclear-paren |
| RC0243 | 33-ringassembly | `Oc1c(-c2ccccc2)cccc1-c1ccccc1` | [1,1′:3′,1″-三联苯]-2′-醇 | [1,1′:3′,1″-三联苯]-2′-酚 | zh-phenol |
| HL0021 | 34-hydrazone | `C/C=N/Nc1ccc(cc1[N+](=O)[O-])[N+](=O)[O-]` | (2E)-1-(2,4-二硝基苯基)-2-乙亚基肼 | (E)-1-(2,4-二硝基苯基)-2-乙亚基肼 | zh-stereo-locant |
| HL0054 | 34-azo | `CN(C)/N=N/c1ccccc1` | (1E)-3,3-二甲基-1-苯基丙氮-1-烯 | (E)-3,3-二甲基-1-苯基丙氮-1-烯 | zh-stereo-locant |
| HL0120 | 35-disulfide | `O[C@H]1CSSC[C@@H]1O` | (4R,5R)-1,2-二硫杂环己烷-4,5-二醇 | (4R,5R)-1,2-二硫杂环己-4,5-二醇 | zh-alkane |
| HL0132 | 36-ester | `CC(=C)C(=O)OCCCCOC(=O)C(C)=C` | 丁烷-1,4-二醇二(2-甲基丙-2-烯酸)酯 | 丁-1,4-二醇二(2-甲基丙-2-烯酸)酯 | zh-alkane |
| HL0135 | 36-ester | `O=C(OCC(COC(=O)c1ccccc1)OC(=O)c1ccccc1)c1ccccc1` | 丙烷-1,2,3-三醇三苯甲酸酯 | 丙-1,2,3-三醇三苯甲酸酯 | zh-alkane |
| HL0136 | 36-ester | `CCCC(=O)OCC(COC(=O)CCC)OC(=O)CCC` | 丙烷-1,2,3-三醇三丁酸酯 | 丙-1,2,3-三醇三丁酸酯 | zh-alkane |
| HL0157 | 36-ester | `CCOC(=O)[C@@H]1CCC(=O)N1` | (2S)-5-氧亚基吡咯烷-2-甲酸乙酯 | (S)-5-氧亚基吡咯烷-2-甲酸乙酯 | zh-stereo-locant |
| HL0234 | 37-nested | `CC(C)(C)OC(=O)N[C@@H](Cc1ccc(OCc2ccccc2)cc1)C(=O)O` | (2S)-3-[4-(苄氧基)苯基]-2-[(叔丁氧羰基)氨基]丙酸 | (S)-3-[4-(苯甲氧基)苯基]-2-[(叔丁氧羰基)氨基]丙酸 | zh-stereo-locant, zh-benzyl |
| SX0136 | 39-Si+spiro+stereo | `C1CCO[C@]2(C1)C[C@@H](O[Si](C)(C)C(C)(C)C)CCO2` | 叔丁基{[(4S,6S)-1,7-二氧杂螺[5.5]十一烷-4-基]氧基}二甲基硅烷 | 叔丁基{[(4S,6S)-1,7-二氧杂螺[5.5]十一-4-基]氧基}(二甲基)硅烷 | zh-alkane, zh-mononuclear-paren |
| SX0137 | 39-Si+spiro+stereo | `C[Si](C)(C)O[C@H]1CO[C@]2(C1)CCCCO2` | {[(3R,5S)-1,6-二氧杂螺[4.5]癸烷-3-基]氧基}三甲基硅烷 | {[(3R,5S)-1,6-二氧杂螺[4.5]癸-3-基]氧基}(三甲基)硅烷 | zh-alkane, zh-mononuclear-paren |

#### 应拒绝且已拒绝（5）

| 编号 | 类别 | SMILES | 英文 | 中文 |
|---|---|---|---|---|
| PB0104 | 21-refuse | `c1ccc(cc1)P(->[Au]Cl)(c1ccccc1)c1ccccc1` | 无法读入：第 7 根键是配位键（键型 9），本程序还不能表示，没有读入这个结构 | 无法读入：第 7 根键是配位键（键型 9），本程序还不能表示，没有读入这个结构 |
| PB0105 | 21-refuse | `[P](c1ccccc1)c1ccccc1` | 含自由基 | 含自由基 |
| PB0172 | 22-refuse | `[B](c1ccccc1)c1ccccc1` | 含自由基 | 含自由基 |
| PB0255 | 23-refuse | `[Si](c1ccccc1)(c1ccccc1)c1ccccc1` | 含自由基 | 含自由基 |
| IS0265 | 27-polymer-salt | `[Na+].*CC(*)C([O-])=O` | 含 R 基、未知标签或无法展开的缩写 | 含 R 基、未知标签或无法展开的缩写 |

#### 不适用（0）

无。
