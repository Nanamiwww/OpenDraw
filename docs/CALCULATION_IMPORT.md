# 外部计算、电子态与档案核对

本页适用于随本源码提供的 OpenDraw 2.0.0。先检查所用构建是否支持 `calculationDetails`。相同版本号的旧构建可能只支持早期记录。

## 同一构建中的 ORCA 记录

新候选对可自动比较的 ORCA 结果使用第 2 版核对规则。核查末阶段的能量组成、收敛信息、电子态与几何。旧档保留原值，重新核对时请另存一份副本，并重新读取原始日志。不能把自旋翻转计算的初始多重度当作最终电子态。导出前请根据原始输出核对阶段和电子态。

含新版核对信息的图稿在 Candidate 15C 中可能提示“计算记录无效”。请保留添加记录前的原稿，用写入这份记录的候选版打开新副本。旧版无法回读时请勿移除保护字段或覆盖原稿。

## 从坐标到归档

1. 在化合物档案的计算页选择导入方式。**核对并关联**会检查单一结构、原子种类和数目、距离推断的连接关系，以及当前支持的立体化学。**独立预览**可核对另一构型、过渡态、配合物或未定立体中心样本，不能写入当前结构。**仅读坐标**只提取有终止、状态和坐标证据的几何，舍弃能量和轨道。此模式也会拒绝未收敛或缺少有效终止标记的工作。
2. 导入 Gaussian `.log`、ORCA `.out` 或 XYZ 文本。输入须在 24 MiB 以内，最多 550,000 行，单行最多 160,000 个字符，每组 1–320 个中心。XYZ 要有原子数、注释行和 Å 坐标。金配合物可以写作 `Au complex | Angstrom` 或 `Au(III) chlorocomplex, Angstrom`。只有实际含 Au 且标题给出明确的 Å 单位和元素语境时才按金元素处理该符号。XYZ 只接受 Å。带 Bohr、a₀、pm 或 nm 等明确长度标记的坐标须先在原程序中换算，勿直接改单位标签。没有注明单位时仍须自行确认。
3. 核对原始文件、运行方法、坐标方向、电荷和多重度。多中心自由基的总自旋要人工确认。点击**添加到档案**后保存文档。每份档案最多 48 条计算记录，重复确认同一记录不会增加条数。外部程序输出、输入文件和检查点需另行留存。
4. 可将数值表导出为 TSV 或带 UTF-8 BOM 的 CSV。表中保留可识别的原始量、单位、来源行和可用的 SHA-256。无来源哈希时不自动比较相对能量。报告不保留原始命令、路径、标题或日志全文，哈希只能校验字节是否一致。
5. 改绘后属于原结构的记录保留为历史，不能自动作为当前结构的能量依据。要比较新结构，请重新导入并核对。独立候选坐标经确认可导出输入文件，标题中带候选标记。若外部工具删除了标记，仍要人工核对结构身份。

### 导入时遇到不一致

- 先看坐标注释。比如 `in units of pm`、`以 pm 为单位` 都需要先换算。注释中另列的光谱波长或文件生成时间不能用来确定长度单位。遇到没有约定格式的注释，请回到坐标生成程序确认。
- 比较结果时，核对末次自洽场计算的参考态、轨道表的自旋通道和输入方法。Gaussian 路由行若明确写出 R、U 或 RO 前缀，需与最终 `SCF Done` 的参考态一致。ORCA 还会检查末次设置中可识别的交换、相关项和重复声明。冲突记录保留原数值，暂停自动比较。程序不会只凭某个交换项给泛函命名。
- 档案中的轨道来源行指向整组表格的起点。分子轨道窗口导出的对照表按通道给出原文件的行号。Gaussian 对应各通道的首行占据轨道能级，ORCA 对应各自的表头。请按同一文件的 SHA-256 回查。

- 几何不能确定双键两侧的取向或四面体手性时，请使用独立预览。程序会检查原始坐标和转换为四位小数后能否作出可靠且一致的判定。请保留原始坐标，不要通过移动个别原子来强行匹配。
- ORCA 会核对末次作业的主轨道基组、方法和坐标声明中的电荷与多重度。识别单条 `*xyz`、`* xyz`、`* xyzfile` 及简单内坐标声明。只读取两个数值，不读取或保存外部文件名。辅助基组不会替代主基组。若声明有冲突，可按来源行核对。多条声明、片段附加参数或复杂的 `%coords` 块均需人工核对。确认可按输出的电子态归档，仍不自动作差。相关语法见 ORCA 6.1 手册的[坐标输入](https://www.faccts.de/docs/orca/6.1/manual/contents/essentialelements/coordinates.html)与[注释和大小写](https://www.faccts.de/docs/orca/6.1/manual/contents/essentialelements/input.html)。
- Gaussian 和 ORCA 的主能量行按原子单位读取。若末次结果明确标出其他单位或带有无法核实的尾注，停止导入，避免把 eV 或 kJ/mol 当成 Hartree。普通 XYZ 文件的注释不作为电子态依据。预览和表格中的电荷、多重度取自输入设置，可能沿用画布默认值，不能据此认定真实基态。
- 早期试用稿只保留主能量的数值，无法从档案倒推出单位或完整输入回显。缺少主能量行核对标记的扩展记录仍可打开和另存，旧数值标为单位待核对，暂停自动作差和系列汇总。请保留原件，从原始输出重新导入。标记只说明导入时做过的检查，不证明文件来源或结果正确。
- 温度或压力重复时，不从多组条件中任取一组计算 ΔG。即使整组热化学条件无法使用，若其中重印的电子能与主结果矛盾，仍单独保留有冲突的读数和来源行，同时停用 ΔE、ΔG。仅热修正矛盾时，仍可独立判断电子能。

系列工作台在查看或导出能级时重新核对几何。若记录与当前结构不符，电子能、输入电子态、主基组相互矛盾，或这些条件有尚未澄清的警告，表格保留记录编号和核对提示，对应能级留空。含此类行的 `Orbitals.tsv` 在末列给出 `Review` 原因。分子轨道窗口快速对照保留原始轨道能级并标注“待核对”，导出表也会附上原因。原始档案保留，便于核对和重新导入。

## 输入模板

OpenDraw 仅写出输入文本。Gaussian 和 ORCA 需要在拥有相应授权、程序、基组和资源的计算环境中另行运行。请先以小体系核对程序版本、关键字回显、收敛和返回单位，尤其是依赖外部基组、有效芯势、积分网格和数值导数的作业。

| 设置 | Gaussian GJF | ORCA INP |
| --- | --- | --- |
| 基态任务 | SP、Opt、Freq、Opt Freq | 同左。r2SCAN-3c 的频率步骤用 NumFreq |
| 方法 | B3LYP、PBE0、HF、M06-2X、ωB97X-D | B3LYP、PBE0、HF、M06-2X、r2SCAN-3c |
| 基组 | def2-SVP、def2-TZVP | 同左。r2SCAN-3c 由复合方法指定 |
| 附加色散 | B3LYP 或 PBE0 可选 GD3BJ | B3LYP 或 PBE0 可选 D3BJ |
| 溶剂 | 气相或 SMD | 气相或 CPCM |
| 资源 | `%NProcShared` 1–1024，`%Mem` 为作业总内存设置 | `%pal nprocs` 2–1024，串行可留空。`%maxcore` 按每个处理核填写 |
| 垂直激发 | `TD=(Singlets,NStates=n)` 或 `TDA=(Singlets,NStates=n)` | `%tddft` 中显式写 `nroots`、`tda true/false` 和 `triplets false` |

资源项可留空。内存输入界限为 64–1,048,576 MB，实际分配须服从机器和调度器限制。ORCA 的 MaxCore 约束主要工作区，进程总占用还会有其他开销。切换 GJF 和 INP 时分别保留资源参数。参阅 [MSU Gaussian 使用说明](https://docs.icer.msu.edu/Running_Gaussian_by_Command_Lines/)、[ORCA 并行设置](https://www.faccts.de/docs/orca/6.1/manual/contents/essentialelements/parallel.html)和 [ORCA 内存说明](https://www.faccts.de/docs/orca/6.1/tutorials/first_steps/memory.html)。

溶剂选项包括水、氯仿、二甲亚砜、乙腈、甲苯和四氢呋喃。ALPB、SMD 与 CPCM 的模型和参数不同，切换程序后需重新核对。模板不会复制本地溶剂设置或插入日志、标签和自定义命令。元素输入边界为原子序数 1–36 以及 Sn、Te、I。此边界不能保证每种方法和基组都适用，尤其需要核查重元素的芯电子和相对论处理。参阅 [ORCA 隐式溶剂](https://www.faccts.de/docs/orca/6.1/manual/contents/essentialelements/solvationmodels.html)。

TD/TDA 模板限多重度 1、B3LYP 或 PBE0、气相、无附加 D3(BJ)，请求 1–100 个单重激发根。实际求得的根数取决于轨道空间、方法和收敛。可对照 [Gaussian TD 回显](https://github.com/cclib/cclib-data/blob/fe0f0f7fa4a36e3693a6ec36c5ce6250627bd7cf/Gaussian/Gaussian09/OPT_td_g09.out)、[Gaussian TDA 回显](https://github.com/cclib/cclib-data/blob/fe0f0f7fa4a36e3693a6ec36c5ce6250627bd7cf/Gaussian/Gaussian09/benzene_excited_states_optimization_issue889.log)和 [ORCA 6.1 激发态手册](https://www.faccts.de/docs/orca/6.1/manual/contents/spectroscopyproperties/tddft.html)。模板组合测试仅验证导出文本和输入约束，实际运行仍需按目标软件版本复验。

## 各项物理量的证据

### 电子态与前线轨道

- 多重度为 2S + 1。画布无自由基标志时默认单重态，单中心一点或双点按本软件约定分别给出二重态或三重态。多个中心可以有不同耦合方式。电子数与多重度的奇偶约束仅用于排除不可能的状态，不能决定基态或耦合方式。
- 程序另存日志或输入指定的电荷与多重度、画布默认值及必要的确认。即使确认电子态，仍须通过结构核对。几何近似匹配不能判定成键机理、波函数稳定性、电子激发性质或自旋污染。
- Gaussian 从完整的占据和虚轨道表读取能量，按 1 Eh = 27.211386245988 eV 换算。ORCA 交叉核对 Eh、eV 和占据。U 型保留独立 α、β 通道。RO 型依据打印的电子数、占据和多重度保留单组空间轨道及 SOMO。只给出一组时不补造 β 轨道。
- [ORCA 6.1 ROKS 样本](https://github.com/jhonapontee/methyl-dimer-spin-coupling/blob/66bd120a4e867b81d90d5f0829eb1b773956da19/CH3/ch3.out)的高虚轨道有局部倒序。仅在 RO 占据次序有效且首个虚轨道确为全部打印虚轨道的最低值时接受。分数占据、单占与双占能级交错、缺少虚轨道、数字溢出星号、自然占据名义下的表和 CASSCF 结果，不能强制转成整数 SOMO 或普通 HOMO/LUMO。
- 本地单组开壳层的 U+1 是所指定的引擎态。具有独立 α、β 数据的本地记录按两条通道归档。分数占据仍保留在相应只读视图中，不会按阈值伪造整数归档。

### 作业、几何与能量

- Gaussian 使用末个完整作业的 `SCF Done` 参考能，ORCA 使用 `FINAL SINGLE POINT ENERGY`，单位 Eh。HF 参考能不能作为 MP2、CCSD、EOM 或激发态总能。ORCA 只有在 E(SCF) + DE(CIS)、E(tot) 和最终总能同时吻合时才把该值标为 CIS/TD-DFT 总能。另有校正或来源不清者保留最终能和核对提示，见[校正项示例](https://github.com/szczypinski-group/pyMultiwfn/blob/6e39a7d73b5d59db91afb909b9f271ea0f458dd1/tutorials/optoelectronic_materials/tddft.out)。
- [Gaussian 09](https://github.com/cclib/cclib-data/blob/fe0f0f7fa4a36e3693a6ec36c5ce6250627bd7cf/Gaussian/Gaussian09/BSL_opt_freq_DFT.out) 和 [Gaussian 16](https://github.com/cclib/cclib-data/blob/fe0f0f7fa4a36e3693a6ec36c5ce6250627bd7cf/Gaussian/Gaussian16/water_neutral_nbo_opt_freq.out) 的 Opt Freq 可有内部 Link1 步骤。只在明确的内部联动、既有优化收敛、方法与电子态一致、能量及几何核对通过时采认前一步优化。不会跨独立作业拼接轨道。对同作业内重复的频率 SCF，只有能量、几何、状态和方法一致且末次完全没有轨道表才允许复用，残缺表不能回退。
- 末次坐标与优化收敛分开标记。能量、频率和偶极矩各保留可用的原始行号，坐标为 Å。Gaussian 的偶极分量按 D 保存，ORCA 分量按原子单位保存，模长换算按 1 a.u. = 2.54174647 D 核对。带电体系的偶极矩依赖原点，分量还依赖坐标轴。原点或密度来源不明确时保留未知状态。
- `SCRF=Check` 不能独立证明溶剂或气相。ORCA 的 SMD 也会出现 CPCM 标题，需要结合输入回显和输出描述符。CPCM/COSMO 单独标记。自定义介电常数不能反推出唯一溶剂，见 [ORCA SMD 样本](https://github.com/cclib/cclib/blob/d3e84f053379cddb9d1ffdadd99cb79e24410fc8/data/ORCA/basicORCA5.0/water_hf_solvent_smd.log)。

### 同位素和原子质量

Gaussian 会核对符号输入中的同位素声明、`IAtWgt` 与 `AtmWgt` 的原子序号和配对、逐原子热化学质量及已打印的总质量。内部 Link1 延续步还会检查前一步的标记。相互独立、正常结束的作业分别处理。[Gaussian 09](https://github.com/cclib/cclib/blob/d3e84f053379cddb9d1ffdadd99cb79e24410fc8/data/Gaussian/basicGaussian09/dvb_nmr.log#L103-L142) 和 [Gaussian 16](https://github.com/cclib/cclib/blob/d3e84f053379cddb9d1ffdadd99cb79e24410fc8/data/Gaussian/basicGaussian16/dvb_nmr.log#L103-L144) 的两份 NMR 输出都有十个明确标记的 ¹³C。将它们关联到普通二乙烯基苯会丢失研究对象的同位素身份。

ORCA 会核对原子单位坐标表中的逐原子质量、编号、元素顺序及已打印的总质量。归档时，末次原子单位坐标换算到 Å 后还须与末次 Å 坐标相符。Gaussian 默认主同位素质量和 ORCA 常见平均原子量分别核对，不能混用。使用自定义质量或 `Mass2016` 的日志超出本版自动关联范围。参阅 [ORCA 坐标与质量设置](https://www.faccts.de/docs/orca/6.1/manual/contents/essentialelements/coordinates.html)及[频率设置](https://www.faccts.de/docs/orca/6.1/manual/contents/structurereactivity/frequencies.html)。

| 证据 | 处理 |
| --- | --- |
| 普通质量表完整 | 显示并随记录保存逐原子质量（u）与来源行，后续仍要核对结构和电子态 |
| 没有质量表，也没有识别到标记或异常 | 显示未列出质量。可按普通日志核对，不能计算自动 ΔG |
| 显式同位素或非标准质量 | 完整导入、仅读坐标的普通结果及轨道快捷对照均拒绝。证据能逐原子核对时，可在独立窗口查看带警示的坐标和质量，禁止关联与导出。仅凭质量不推断具体核素 |
| 质量表残缺、序号错位、前后矛盾或与总质量冲突 | 拒绝，不用另一条导入路径补齐 |
| 旧外部记录缺少质量核查信息 | 保留原值和警示，禁止自动比较或重新关联。仅可导出带警示的结果表。需要重新核对时请导入原始文件 |

若上游已删去所有标记及质量证据，无法从元素、坐标或总质量恢复同位素位点。请保留原始输入、输出和检查点。当前没有把带标记的日志自动关联到同位素画布的功能。

### 频率、热化学和相对量

- 保留带符号的 cm⁻¹ 波数。Gaussian HPModes 有时打印两套数值，只有数目、顺序和数值完全一致才合并。ORCA 的 3N 列表只有在开头存在对应的精确零值时才投影掉平移和转动，线形分子用 5 项，非线形用 6 项。参阅 [ORCA 带对称性标签的频率输出](https://github.com/cclib/cclib/blob/d3e84f053379cddb9d1ffdadd99cb79e24410fc8/data/ORCA/basicORCA6.0/dvb_ir.out)。
- 频率数不齐、投影频率、零值或负频需要核查原始振型和优化设置。[出现负频的样本](https://github.com/patonlab/pyQRC/blob/d06769abcdfcdfed2e62199981218a66d83ba465/examples/orca5/acetaldehyde.out)不能凭一个数值认定为过渡态。无负频也不能证明找到全局最低构象。建议检查实际振型、约束、数值误差，并按研究目的验证反应路径。
- 记录已打印的 ZPE、热校正、U、H、G、温度和压力，能量用 Eh，温度用 K，压力用 atm。总 Gibbs 自由能已含校正，勿再次相加。出现多温度区段、校正关系不一致或熵处理警示时限制比较。ORCA 的准刚性转子谐振子处理与普通谐振子处理分别记录。
- 档案用 Δε（eV）表示单条记录内的前线轨道能级差。对开壳层的独立 α、β 能级，分别在同一自旋通道内相减。记录之间的 ΔE 和 ΔG 使用 kcal/mol，均取当前值减所选参照值。
- 自动 ΔE 只用于同一当前结构中已核对并有原件摘要的记录。程序、版本、参考态、实际电子计数、元素组成、方法、基组、色散、介质和溶剂等必须匹配，设置不完整、激发态或历史结果不参与。用当前值减参考值，按 1 Eh = 627.5094740631 kcal/mol 换算。
- 自动 ΔG 还要求气相、优化收敛、振动表完整且振动频率均为正、热力学总量与校正相符。两份记录的逐原子标准质量、总质量、温度、压力、统计模型、已应用的频率缩放因子、平移转动零模数、低频截止值和准谐振参考频率均须有一致证据。按元素核对标准质量后允许调整原子顺序。不同的同位素位点不能靠相同的分子总质量通过。
- 对每份 ORCA 记录，先从零开始核对参与热化学的首个模式序号和模式总数，再逐行比对波数及热振动贡献。核对点群、旋转对称数、原文中的 C1 提示和实际采用的转动项。可选对称数表中其余各行只是假设值。各构象可以有不同的转动对称数。当前仅识别有相应打印证据的 C、D、Cs、Ci 等常见点群和两类线形点群，旋转对称数限 1–12。不会从坐标自行判定点群是否正确。
- 逐项核对零点能、热修正、内能 U、焓 H、各项 TS 与总自由能 G。包括 U = E + ZPE + 各项热修正、H = U + 焓修正、G = H − TS，以及 G − E 与单列校正值是否相符。相同量的重复打印须一致。对保留八位小数的 Eh 项，每个相加项及结果可有末位半个单位的打印误差，另计浮点舍入。频率和单项热振动贡献只印两位小数，按项累计其舍入范围。由已缩放频率核对零点能时使用 [NIST 能量换算表](https://physics.nist.gov/cuu/pdf/factors_2022.pdf)中的 1 Eh/(hc) = 219474.63136314 cm⁻¹。程序只做数值互证，不重新计算配分函数。
- 自动比较前会重读这些证据。旧档缺少该组证据仍可查看。若证据不足或同一作业内相互矛盾，不给出自动 ΔG。转动熵附表只核对本作业所用的对称数。如果该行的 Eh 与 kcal/mol 两列不符，停用 ΔG，保留独立满足条件的 ΔE。如果主结果和热化学表中的电子能本身超出打印精度仍不一致，界面标出两处来源行，停用 ΔE、ΔG，表格保留原值和冲突标记。需要恢复自动比较时，请保留旧档并重新导入完整输出核对。相对量计算不能识别上游已经改成自洽数值的错误日志。
- 本版只对已识别的 ORCA 6.1.x 气相 QRRHO 输出开放自动 ΔG。须有完整的 3N 频率表、与几何相符的 5 或 6 个前导零值，以及相互印证的热化学区段和设置。投影开关、外部 Hessian 或重复、矛盾的设置会限制比较。Gaussian 等证据不全的输出仍可查看已打印的 G，在其余条件满足时可比较 ΔE。没有 ΔG 表示证据不足，不能按零处理。参阅 [ORCA 频率](https://www.faccts.de/docs/orca/6.1/manual/contents/structurereactivity/frequencies.html)与[热化学手册](https://www.faccts.de/docs/orca/6.1/manual/contents/structurereactivity/thermochemistry.html)。
- 前导零值仅证明输出形式相符。仍须在原程序中核对投影、低频振型、标准态、约束、构象采样和方法适用性。相同版本和数值条件也不能单独证明研究结论。

### 激发态

Gaussian 从最终 SCF 后的激发态表读取。表允许在布居分析之前出现。ORCA 5/6 对照实际状态、能量、波数、已打印的自旋和对称性，将电偶极长度表的振子强度与该态配对。ORCA 6 的总序号与分自旋序号可能不同，见 [ORCA 6 样本](https://github.com/cclib/cclib/blob/d3e84f053379cddb9d1ffdadd99cb79e24410fc8/data/ORCA/basicORCA6.0/dvb_td.out)。明确打印的 `0` 保留数值，只有禁阻文字时不补零。速度表和自旋轨道耦合校正表不能代换长度表。重复或冲突的数据块按需省略并提示核对。

峰表只表示源程序报告的激发能、波长及可核实的 f。不会从轨道能隙推导吸收峰，也不会由此推算发射、SOC、NTO、量子产率或激发态寿命。请求根数与实际读出的电子跃迁分别保存。

## 兼容与复现

新本机 GFN2-xTB 记录在有可靠输出时另外保存稀疏 Wiberg 键级、优化起点和关联复绘文件所需的数据摘要，使用 `calculationProperties` 保护。档案内的数值可独立读取，复绘轨道还要对应的 [ODMO 文件](orbitals.md)。这些记录与 Gaussian、ORCA 外部日志采用各自的来源核对规则。

含新增证据的文档使用 `OpenDraw.Document` 信封，并声明 `calculationDetails`。旧构建应拒读不认识的能力。不要移除能力声明或手工降版本。旧档无确认记录时保留原值，重新导入原件可补齐依据。保存前请保留一份原档，跨机前用相同的新构建重新打开并核对计算记录。

源码包中的公开样本清单 `tools/calculation-public-samples.json` 列出 216 份不同 SHA-256 的原始日志。选自固定提交的 [cclib-data](https://github.com/cclib/cclib-data/tree/fe0f0f7fa4a36e3693a6ec36c5ce6250627bd7cf)、[cclib](https://github.com/cclib/cclib/tree/d3e84f053379cddb9d1ffdadd99cb79e24410fc8) 和清单所列的公开项目。样本包含完整工作、受限与非受限开壳层、溶剂、激发态、扫描、片段和未收敛输出。原始日志不随源码分发。

在获准使用相应资料后，从清单链接取得固定提交的原始文件，保留原始换行与字节，将本地只读副本命名为 `id.log`，如 `r003.log`。在源码根目录用 Node.js 24 运行。脚本不联网，不执行日志，也不调用量化软件。

```powershell
node .\tools\test-calculations.mjs
node .\tools\test-calculation-evidence.mjs
$env:OPENDRAW_TEST_QC_CORPUS = (Resolve-Path -LiteralPath '.\local-corpus').Path
node .\tools\test-calculation-public.mjs
node .\tools\test-calculation-public.mjs --json
node .\tools\test-calculation-mass.mjs
```

不设 `OPENDRAW_TEST_QC_CORPUS` 时，公开样本测试只检查清单并明示跳过原件。`--json` 要求原件齐全，向标准输出返回逐份 URL、哈希、结果字段、来源行和降级或拒绝原因。哈希或字节数错误会终止测试。

| 原件处理 | 数量 | 范围 |
| --- | ---: | --- |
| 主记录 | 171 | 满足日志记录所需的基本证据，关联到具体画布仍要通过结构和电子态核对，选填量可能缺失 |
| 仅读坐标 | 27 | 不能用缺失、过期、分数占据或不适用的轨道表归档 |
| 仅能级 | 3 | 可在轨道对照中查看，缺少可用坐标或计算态证据 |
| 常规入口拒绝 | 15 | 包括未正常完成、收敛失败、片段、仅有初猜、附带混合作业记录等。其中 b011、b038 两份有明确同位素标记，允许受限的只读预览 |

`test-calculation-mass.mjs` 先用合成文本检查相同总质量、不同标记位点和残缺证据。指定样本目录时，另加上述两份 Gaussian 输出与 [s014 甲基自由基](https://github.com/patonlab/yadda/blob/5fcf48a26b1bb83b24b253b60c341114f87bbf94/examples/orca_ts/ch3_rad.out#L4551-L4763)、[s015 丙烯](https://github.com/patonlab/yadda/blob/5fcf48a26b1bb83b24b253b60c341114f87bbf94/examples/orca_ts/propene.out#L5935-L6305)。两份 ORCA 日志属于不同分子，彼此不可比较。测试分别在每份日志的内存副本上改变单项设置，或对总能统一平移 0.001 Eh 以检查参照交换后的符号与换算。共 94 个条件或证据变体覆盖频率、热化学分项、对称数和符号等情形。另用自带的合成线形和非线形振动表单独检查证据读取，不需要下载日志。以上变体只验证软件逻辑。真实同一目标的不同构象另见下方的正戊烷实例。

其中 5 份带有调度器尾段的原文件按原样拒绝。测试另在内存中截取至 ORCA 终止行，只用于验证格式差异。四份可核对两个 SOMO，一份存在占据能级交错。这五个衍生输入单列，不加入原件计数。上述固定样本的解析结果不能外推为兼容率或数值准确度。尚需在实际授权环境复核模板运行、版本差异、特殊基组和研究体系的物理适用性。

### 原始作业成对核对

以下 4 份公开输出与上表 216 份原件的 SHA-256 无重合。我们在 OpenDraw 中读入并比较结果，未在本机重新运行 ORCA。源码包的 `tools/calculation-paired-samples.json` 还列出了原始地址、字节数和来源行号。

| 样本 | 本地文件名 | SHA-256 |
| --- | --- | --- |
| 异丁烯，单进程 | `pair-0.out` | `0f3a10be1f5617ed286fdc63de5497592ab102e36c810c82eda03fd05df44f16` |
| 异丁烯，并行 | `pair-1.out` | `cfbb2922653358dcac1d5b6e744f2755f9d0c0e29637acca813861024a646d40` |
| 正戊烷 TT | `pair-2.out` | `892f83c823a7ddda1d38e02324973a8cff7ef532cfdeb66674c667840f460be3` |
| 正戊烷 GG | `pair-3.out` | `c9219a01e50392121dc732c3e5491ac2c263f313937d6a0b799ff40edc1f6d4c` |

[正戊烷 TT](https://github.com/patonlab/Kinisot/blob/b1969d5164b1ef69a5a51d46c60bea8b952925a2/tests/data/orca/pentane_TT.out#L4835) 和 [正戊烷 GG](https://github.com/patonlab/Kinisot/blob/b1969d5164b1ef69a5a51d46c60bea8b952925a2/tests/data/orca/pentane_GG.out#L5439) 两份日志来自 Paton Lab 的 Kinisot 测试数据。两者均为 ORCA 6.1.0、气相 r²SCAN-3c、0 电荷、单重态、298.15 K、1 atm、QRRHO。按末次打印的 Å 坐标独立计算两处碳链二面角的绝对值，TT 约 179.98° 和 179.99°，GG 约 58.57° 和 58.39°。两份日志的 45 个振动模式均为正，最低值分别为 111.89 和 97.44 cm⁻¹。这个对照只核对文件内容，不判定构象搜索是否完整。

| 记录 | 电子能 E（Eh） | 自由能 G（Eh） |
| --- | ---: | ---: |
| TT | [−197.692760009146](https://github.com/patonlab/Kinisot/blob/b1969d5164b1ef69a5a51d46c60bea8b952925a2/tests/data/orca/pentane_TT.out#L4835) | [−197.56311226](https://github.com/patonlab/Kinisot/blob/b1969d5164b1ef69a5a51d46c60bea8b952925a2/tests/data/orca/pentane_TT.out#L5803) |
| GG | [−197.691399911975](https://github.com/patonlab/Kinisot/blob/b1969d5164b1ef69a5a51d46c60bea8b952925a2/tests/data/orca/pentane_GG.out#L5439) | [−197.56080703](https://github.com/patonlab/Kinisot/blob/b1969d5164b1ef69a5a51d46c60bea8b952925a2/tests/data/orca/pentane_GG.out#L6407) |

以 TT 为参照，GG 的 ΔE 为 +0.8535 kcal/mol，ΔG 为 +1.4466 kcal/mol。交换参照后数值反号。独立脚本从原文取能量、焓、熵校正与 G，使用十进制运算检查恒等式和换算。图形界面测试覆盖两个方向、CSV 和 TSV、受保护保存及重开，并检查 480、780 和 1350 像素窗口。两个构象的差值只适用于这对计算条件，不能当作实验热力学数据。

[异丁烯单进程示例](https://github.com/miroi/open-collection/blob/9ca6dfcbe8ffce200d233419344f042ecad2f695/theoretical_chemistry/software/orca/runs/thermodynamics/gem-butene/gem-butene_b3lyp-d4_opt_freq.log_out_SAVED) 和 [并行示例](https://github.com/miroi/open-collection/blob/9ca6dfcbe8ffce200d233419344f042ecad2f695/theoretical_chemistry/software/orca/runs/thermodynamics/gem-butene/gem-butene_b3lyp-d4_opt_freqN4.log_out_SAVED) 保留了 ORCA 版本后缀 `6.1.0-f.0` 及计时行后的日期。仅对明确的单行 `Finished at` 时间戳接受该尾部。混入下一份作业或任意文字仍拒读。独立 D4 关键词须与末次电子能步骤的 DFTD4 和色散校正行互证。此类输入保留 D4 标签，因未记录完整参数，禁用自动相对能量。复合方法内含的色散处理仍按该方法整体核对。

按上表文件名保存原始字节，勿转码或改换行。下列离线检查可在源码目录运行，图形界面检查另需 Chrome 和 Playwright。

```powershell
$env:OPENDRAW_TEST_QC_PAIRS = (Resolve-Path ".\paired-inputs").Path
python -I -B -X utf8 tools/check-calculation-pairs.py $env:OPENDRAW_TEST_QC_PAIRS
node tools/test-calculation-pairs.mjs --json
node tools/test-calculation-pair-ui.cjs
```
