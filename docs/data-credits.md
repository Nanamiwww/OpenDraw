# 科学数据与图表来源 · Data credits

## 核磁位移 · NMR

预测数据包含来自 [nmrshiftdb2](https://www.nmrshiftdb.org/) 的信息，按 [nmrshiftdb2 Database License](../frontend/dist/nmr/DATABASE-LICENSE.txt) 提供。OpenDraw 对记录进行了筛选、归组和参数化处理。参见[参数文件](../frontend/dist/nmr/)和[训练与适用范围](nmr.md)。

Contains information from nmrshiftdb2 (www.nmrshiftdb.org), which is made available here under the [nmrshiftdb2 Database License](../frontend/dist/nmr/DATABASE-LICENSE.txt). OpenDraw filtered assignments and derived prediction parameters. See the [parameter files](../frontend/dist/nmr/) and [model notes](nmr.md).

溶剂与耦合参数由 OpenDraw 从 Jun-Jie Wang 和 Rong Zhu 的 [NMRexp](https://doi.org/10.5281/zenodo.17296666) 筛选、对齐和拟合得到，原始数据按 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 提供。图示为乙酸乙酯的预测谱。

OpenDraw aligned and fitted solvent and coupling data derived from [NMRexp](https://doi.org/10.5281/zenodo.17296666) by Jun-Jie Wang and Rong Zhu, licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The example shows predicted shifts for ethyl acetate.

## 色度图 · Chromaticity

色匹配函数来自 [CIE 2019，CIE 1931 标准色度观察者](https://doi.org/10.25039/CIE.DS.xvudnb9b)。OpenDraw 将其归一化为色品轨迹。原始数据及衍生轨迹按 [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) 提供。[发射光谱示例](../examples/emission-cie.tsv)使用合成数据。

[CIE 2019, Colour-matching functions of CIE 1931 standard colorimetric observer](https://doi.org/10.25039/CIE.DS.xvudnb9b), International Commission on Illumination, Vienna. OpenDraw normalized the coordinates to draw the spectral locus. The table and the derived locus remain under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). The [example emission spectrum](../examples/emission-cie.tsv) is synthetic.

[第三方声明与许可 · Third-party notices](../THIRD_PARTY_LICENSES.txt)
