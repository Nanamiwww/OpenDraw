# 公开 CUBE 与 Molden 文件的开发验证

本页配合[本地分子轨道说明](orbitals.md)和[外部计算记录说明](CALCULATION_IMPORT.md)使用。CUBE 提供离散格点值，Molden 文件可以提供原子坐标、基组和轨道展开系数。外部场文件仅供读取和展示，不会自动成为当前结构的计算档案。请保留原始计算文件及程序版本。

## 复现

源码包中的清单 `tools/quantum-fields-public-samples.json` 包含 17 个公开文件的固定提交链接、原始字节数、SHA-256 和预期处理方式。原件不随软件分发。按资料的使用条件，从固定提交取得原始字节，在同一独立目录按清单 ID 保存为 `c01.cube` 到 `c06.cube` 和 `m01.molden` 到 `m11.molden`。不能以浏览器显示的 HTML 页面代替原文件，也不要转换换行符。

在源码根目录用 Node.js 24 运行下列检查。脚本在本地校验字节和摘要，然后调用现有解析器、网格采样和模块 Worker。它不联网、不执行样本中的文本，也不运行量化软件。

```powershell
$env:OPENDRAW_TEST_QC_FIELDS = (Resolve-Path -LiteralPath '.\local-fields').Path
node .\tools\test-quantum-fields-public.mjs
node .\tools\test-quantum-fields-public.mjs --json
node .\tools\test-orbital-science.mjs
```

未设置 `OPENDRAW_TEST_QC_FIELDS` 时，公开样本检查会明确提示仅核对清单。`--json` 要求原件齐全，每份样本的来源、检查数据和预期拒绝原因为标准输出的一部分。原件不匹配将停止检查。合成边界测试另由 `test-orbital-science.mjs` 运行。

## 如何理解 CUBE

- **长度与场值分开核对。**标准 CUBE 的坐标和步进向量按 bohr 处理。负格点数的实际写入约定存在差异，程序要求指定单位。请对照原始写出选项、已知键长或配对样本。手工设置长度单位只转换坐标和网格几何。场值的物理量和单位需另行确认。参阅 [h5cube 对 CUBE 格式的整理](https://h5cube-spec.readthedocs.io/en/latest/cubeformat.html)。
- **网格顺序与数据集。**源文本按 X 外、Y 中、Z 内的顺序逐点核对，内部数组以 X 为最内层。负原子数表示后续有数据集编号。它与格点数的正负含义分开处理。[苯的轨道样本](https://github.com/OpenChemistry/avogadrodata/blob/c281918f51a600d453f9cd10bfdbe51bd85eae3e/data/cube/benzene-homo.cube)标有数据集 21，正、负等值面都可读取。对这个明确的波函数样本，按体素体积加权的平方和约为 1.000131。密度、静电势或未知标量不能套用同一归一化条件。
- **非正交格。**顶点用三条格向量和原点进行仿射变换。法向沿三条真实方向的方向导数必须与原索引格中的梯度一致。用绝对行列式计算体素体积。[IOData 斜格样本](https://github.com/theochem/iodata/blob/25926adfa44a8001b4d0ff5ffcf650a5fd5ab396/iodata/test/data/aelta.cube)是人工构造的格式测试，不代表真实科研体系。在等值 0.1 下核对 708 个顶点，逐坐标最大偏差小于 0.000001 Å，归一化方向分量最大偏差小于 0.00000006。
- **输入边界。**c01 为水密度。c03 与 c06 是同一套甲烷标量场的两种坐标表示。[c03](https://github.com/theochem/grid/blob/dbc4fe1b715773bcb1a44a1c5e4f6c8aa8302968/src/grid/data/tests/cubegen_ch4_6_gen_negative.cube)明确选择 Å 后，所有格点值与 c06 一致，原子坐标在 0.000001 Å 内相符。c04 声明了三个原子，随后直接给出格点数据。解析器拒绝此缺少原子表的文件。

## 如何理解 Molden

几何的 AU 与 Angs 单位由原子段决定，基组求值使用原子单位。按 [Molden 格式说明](https://www.theochem.ru.nl/molden/molden_format.html)区分 5D 球谐和 6D 笛卡尔分量。轨道整体翻相不改变轨道本身。不同程序的结果比较时，每条轨道只允许统一翻转一次，不能对各中心、各瓣叶或各点单独改符号。

| 样本 | 核对内容 |
| --- | --- |
| m01、m08 | 水的 s、p 收缩基函数。分别检查已含归一因子的输入和 Angs 坐标 |
| [m02](https://github.com/OpenChemistry/avogadrodata/blob/c281918f51a600d453f9cd10bfdbe51bd85eae3e/data/qtaim/h2o-hf-631gd/orca-hf-6-31gd-5d/h2o.molden)、[m03](https://github.com/OpenChemistry/avogadrodata/blob/c281918f51a600d453f9cd10bfdbe51bd85eae3e/data/qtaim/h2o-hf-631gd/psi4-hf-6-31gd-5d/h2o.molden)、m06 | 同一水分子 5D 结果，分别来自 ORCA、Psi4、PySCF |
| [m04](https://github.com/OpenChemistry/avogadrodata/blob/c281918f51a600d453f9cd10bfdbe51bd85eae3e/data/qtaim/h2o-hf-631gd/psi4-hf-6-31gd-6d/h2o.molden)、m11 | 同一水分子 6D 结果，比较 Psi4 与 PySCF |
| [m05](https://github.com/OpenChemistry/avogadrodata/blob/c281918f51a600d453f9cd10bfdbe51bd85eae3e/data/molden/no2.molden)、[m10](https://github.com/cclib/cclib/blob/d3e84f053379cddb9d1ffdadd99cb79e24410fc8/test/io/data/molden5.7_dvb_un_sp.molden) | 双自旋数据。分别有 42 + 42 和 60 + 60 条轨道。α、β 的列表、导出名称和 CUBE 标题分别从 1 编号 |
| m07 | 实际包含 f 壳，当前求值器拒绝。仅声明未使用的高角动量排列不等于文件中有对应壳层 |
| [m09](https://github.com/theochem/iodata/blob/25926adfa44a8001b4d0ff5ffcf650a5fd5ab396/iodata/test/data/be_cisd_321g_psi4_singlet.molden) | Be CISD 样本的 9 个 `Ene` 数值都等于占据数的一半，能量含义待核对。保留原数，导出标注 `unverified`，不换成 eV |

ORCA 的部分 `orca_2mkl` 文件采用已含归一因子的系数，d 壳基于 xy 的归一约定。m02 和 m05 在 xx 约定下的原始 d 自重叠接近 3。只有写出程序标记、5D 声明和自重叠共同支持时，才接受除以 √3 的换算。另见 [IOData 相应的归一约定处理](https://github.com/theochem/iodata/blob/25926adfa44a8001b4d0ff5ffcf650a5fd5ab396/iodata/formats/molden.py#L428-L487)。PySCF 写出的版本标记可以独立识别。测试还检查错误的 5D/6D 声明和任意插入的前言遭拒。

### 验证依据与边界

1. 测试单独解析这些固定样本的稠密系数表。用高斯乘积定理和各轴至四阶的解析矩构造全空间重叠矩阵 S，再对每一列系数 c 计算 cᵀSc。318 条轨道中，归一偏差均小于 0.00002。此检查包括真实收缩系数的有限打印精度。
2. 在同一水分子的 18 条 5D 或 19 条 6D 轨道上，每条选取 48 个非对称位置进行程序间比较。ORCA 与 Psi4 的 5D 带符号振幅最大绝对差约 8.38 × 10⁻⁸，Psi4 与 PySCF 的 5D、6D 比较均小于 2.7 × 10⁻⁹。比较仅针对清单所列的同体系、同设置样本。
3. 用直接多项式和指数函数求值，核对应用实际采样的 56 条轨道。其中包括各自旋的占据边界、虚轨道和主要 d 分量。1,392 个带符号采样点的最大绝对差约 3.24 × 10⁻⁷，单位为 bohr^(-3/2)。相位、坐标单位和分量排列出现错误时，仅看积分可能无法发现。
4. 有限网格不能替代全空间积分。m03 的氧深芯轨道在 0.28 bohr 预览步长下平方积分约为 1.196，重采样至 0.11 bohr 后约为 1.0026。程序从原系数重新采样。若受网格预算限制，积分仍偏离 1 超过 0.025，则停止绘制或导出。该阈值是应用的显示保护条件，不能据此宣称波函数方法正确。
5. 模块 Worker 额外回读 m09 与 m10 的 CUBE 导出，核对表头、原子位置和带符号点值。m10 的第 94 条全局记录是 β 通道第 34 条，导出应显示 `beta MO 34`。m09 的可疑 `Ene` 必须保持原值。该规则只能识别部分常见歧义，实际轨道类型及能量列仍应与源程序输出核对。

以上是固定样本上的解析、坐标和数值回归。不能据此推断其他生成程序、任意轨道排列、简并空间对应关系、密度与势的物理含义，或实际科研方法的精度。不要把只读文件中的可视化距离连线当作已验证的化学键。
