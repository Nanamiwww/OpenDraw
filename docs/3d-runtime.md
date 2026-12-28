# OpenDraw 三维构象组件

此组件用于从二维结构生成构象。计算 HOMO 和 LUMO 还需单独的 [xTB 组件](orbitals.md)。本次预览使用[计算版组装工具](https://github.com/Nanamiwww/OpenDraw/tree/main/tools/lab-setup)在本机准备组件。

## 使用现有坐标

在 Windows 版进入“分析 → 三维构象… → 打开三维文件…”。可先用随包的 `lactic-acid-3d.sdf`。查看已有的 MOL 或 SDF 三维坐标、旋转、缩放、测量和导出 XYZ 都可以在主程序中完成。普通画布的“打开”主要用于编辑二维结构，请从三维窗口读取原始空间坐标。若只有隐式氢，查看器标明缺少坐标的氢原子数，导出的 XYZ 也带有提示。要做轨道计算，先给出全部氢坐标。

## 从二维结构生成构象

已完成本机组装时，可直接执行第 2 步。

1. 运行[计算版组装工具](https://github.com/Nanamiwww/OpenDraw/tree/main/tools/lab-setup)，或按照下方“构建与许可”从四份原始档案生成 `OpenDraw-3D`，放到 `OpenDraw.exe` 同一目录。
2. 在画布选择一个完整分子，打开“分析 → 三维构象…”。检查立体标记后选至多 1、3 或 6 个构象，点“生成构象”。首次可能要等几秒。可以取消。运行不需要网络、管理员权限或全局 Python。
3. 选择生成的构象，切换显示方式，按 Home 复位。核对成立后可导出当前构象的 SDF 或 XYZ。原图稿保持二维。XYZ 仅包含元素和空间坐标，不能完整表达键级、电荷和立体信息。

```text
OpenDraw.exe
OpenDraw-3D/
    python.exe
    python314.zip
    rdkit/
    numpy/
    PIL/
    …
```

主程序校验整个目录后启动单次本地计算，主程序内置固定的计算脚本。输入经标准输入传入，组件不安装到系统，不写入用户的 Python 配置。缺文件、多出文件或摘要不符都会中止。请将自己的脚本、结果和测试文件保存在组件目录之外。更换桌面程序前先保留原组件，随后检查新程序要求。不要在组件目录内安装依赖。

## 计算范围

以下限制适用于独立的“三维构象”窗口。“分子轨道”使用单独的受限请求模式，另支持指定自由基、部分重主族和直接坐标入口。两处限制分别见[轨道计算范围](orbitals.md#计算范围)和下文。

- 生成入口限单个已识别分子，输入 2–160 个原子，补氢后最多 420 个原子。支持元素 H、B、C、N、O、F、Si、P、S、Cl、Br、I。盐、多片段、金属、自由基、未明确的基团和部分特殊键会被拒绝。支持的元素组合仍可能缺少合适的力场参数。
- 使用 RDKit [ETKDGv3](https://www.rdkit.org/docs/source/rdkit.Chem.rdDistGeom.html) 固定种子采样，先尝试 MMFF94s，参数不全时改用可用的 UFF。只接纳收敛且通过结构回读的候选，按能量排序并去除几何非常接近的结果。每次计算的时间上限为 45 秒。
- ΔE 是相对于本次最低能量候选的力场能量差，单位 kcal/mol。结果适合检查形状和局部几何。不可据此指定绝对构型、断言全局能量最低、比较不同分子的稳定性或代替溶液自由能计算。
- 当 R/S 或 E/Z 未指定时，不同候选可能对应不同的立体异构体。三维和轨道窗口均隐藏力场 ΔE。三维窗口禁止导出这类候选。轨道窗口仅在确认后允许导出带候选标记的坐标或输入文件。导入已有坐标时请核对文件来源、构型和单位。

## 构建与许可

组件完整保留以下发行档案中的文件。脚本 `tools/build-3d-runtime.py` 固定四个档案的 SHA-256，并在写入空目录前核对。保留 Python 的 `LICENSE.txt`、RDKit 的 `rdkit/license.txt` 以及各发行包 `.dist-info/licenses/` 下的许可和第三方声明。组件依赖适用其各自的许可。

| 组件 | 发行文件 |
| --- | --- |
| [CPython](https://www.python.org/downloads/release/python-31411/) | `python-3.14.11-embed-amd64.zip` |
| [RDKit](https://pypi.org/project/rdkit/2026.9.3/) | `rdkit-2026.9.3-cp314-cp314-win_amd64.whl` |
| [NumPy](https://pypi.org/project/numpy/2.5.5/) | `numpy-2.5.5-cp314-cp314-win_amd64.whl` |
| [Pillow](https://pypi.org/project/pillow/13.0.0/) | `pillow-13.0.0-cp314-cp314-win_amd64.whl` |

在源代码根目录准备一个空的工作位置和保存上述四个文件的 `downloads` 目录。以下命令适用于 Windows PowerShell。

```powershell
python tools/build-3d-runtime.py downloads .build/OpenDraw-3D --archive .build/OpenDraw-2.0.0-3D-windows-x64.zip
& .\.build\OpenDraw-3D\python.exe -I -S -B -X utf8 tools/test-conformer-engine.py
$env:OPENDRAW_TEST_3D = (Resolve-Path .\.build\OpenDraw-3D).Path
go test -count=1 -run 'TestOptionalConformerRuntime|TestRuntimeMustMatch' .
```

预期 2,052 个文件，按路径排序、逐文件 SHA-256 计算的清单摘要为 `cfaebb4d1901287fcf3ff5726efef802db1cbed943054b05118b544ee37de6d1`。清单算法见脚本和 `conformer_windows.go`。用 `--archive` 生成压缩包时，脚本将逐文件回读验证并输出整个 ZIP 的 SHA-256。打包时保留顶层 `OpenDraw-3D/`。主程序和 MCP 的常规压缩包不需要包含此目录。

## 体积与启动开销的离线复核

供维护者使用。当前应用仍要求完整的 2,052 个文件，每次生成都重新读入并核对摘要。请勿手动删减正在使用的组件。测试副本只用于评估依赖，不能替换正式目录、制作更新包或作为已经通过兼容验收的精简版。

在完整源码根目录，用本机 64 位 Windows Python 启动 `tools/profile-3d-runtime.py`。它只使用标准库，实际生成构象由独立副本中的 CPython 在 `-I -B -S -X utf8` 下运行。传入的 `$source3D` 应指向原始完整组件，`$work` 应位于另一个受控的本地固定磁盘目录中，路径尚不存在，父目录已存在。两者不能相互包含。比较五组时建议预留 1 GiB 临时空间。工作区内保留各组副本和证据，脚本不会清理原目录。

```powershell
python -I -B tools/profile-3d-runtime.py $source3D $work --runs 11 --compare
if ($LASTEXITCODE -ne 0) { throw '组件对照测量失败' }
$env:OPENDRAW_PROFILE_EVIDENCE = $work
python -I -B tools/test-profile-3d-runtime.py
if ($LASTEXITCODE -ne 0) { throw '测量记录回读失败' }
```

首次只想测完整副本时可省略 `--compare`。对照结果回读测试需要五组数据。工具仅接受固定摘要的完整源目录。每个试验副本的文件集合由该清单和明确的筛选条件决定。程序在每次启动前重算整个副本的摘要并保持文件和目录句柄，启动时将子进程放入独立 Windows Job。各组轮流先运行，计时请求使用相同的八碳链和三个候选上限。另用 11 组请求比较完整响应，覆盖立体化学、同位素、MMFF94s、UFF、轨道入口和预期拒绝，并调用 `tools/test-conformer-engine.py` 独立读回构象。

| 对照条件 | 本版文件数变化 | 未压缩体积变化 | 仍需复核 |
| --- | ---: | ---: | --- |
| 保留全部文件 | 0 | 0 | 完整副本用于应用集成测试 |
| 排除 RDKit 的 .pyi 存根及 NumPy 测试文件 | −772 | −9.00 MiB | 开发工具和依赖自检的使用范围 |
| 在上一组基础上排除 f2py 的其余文件 | −817 | −9.56 MiB | 缺少 f2py 的影响，测试文件只计算一次 |
| 单独排除 PIL 代码 | −114 | −14.06 MiB | Pillow 图像接口不可用，须另核 RDKit 绘图等路径 |
| 合并上述排除项 | −931 | −23.62 MiB | 两种接口都缺失，不能据构象一致推定其他用途可用 |

在本次固定组件和合成用例中，各组响应一致。所有试验均保留许可和分发元数据。删减后的目录已不符合原 wheel 的完整文件清单，任何后续分包方案都需要新的可重建清单、来源和许可复核、完整性拒绝测试、取消测试及独立兼容审查。可先评估只移出类型存根和测试资源的方案。

`report.json` 分开记录复制后的首次测量、重复样本及中位数、最近秩 P95 和最大值。各组的 `included.sha256` 与 `omitted.sha256` 可用于逐文件回读。目录耗时包括遍历、句柄和 SHA-256，子进程时间包含启动、导入和计算，总时间还包括检查及释放资源。内存指标为 Windows Job 记录的子进程提交内存峰值。压缩节省量只估算原始 DEFLATE 数据，不含 ZIP 头。复制会预热系统文件缓存，首次样本不代表冷启动。正式比较需另在低配磁盘与 SSD 上分别采集冷暖样本，记录磁盘、系统负载和实时防护条件。不要为跑测试关闭防护或清空系统缓存。

## English quick start

Use **Analysis → 3D conformers → Open 3D file…** to inspect an existing MOL or SDF without installing anything. For generation, use [Lab Setup](https://github.com/Nanamiwww/OpenDraw/tree/main/tools/lab-setup#instructions) or build the component from the four original archives so that `OpenDraw-3D/python.exe` sits directly below the folder containing `OpenDraw.exe`. Do not install or write other files inside the runtime. Each generation request checks the complete runtime and runs an isolated local process. Select one supported molecule and specify its stereochemistry. Compare ΔE only within a single run with defined stereochemistry. Unspecified R/S or E/Z may yield different stereoisomers. The conformer and orbital windows hide relative force-field energies for these candidates. The 3D window disables export. The orbital window allows only marked candidate coordinates or input files after confirmation. Generated structures with unspecified stereochemistry are for inspection only. Keep original coordinates and experimental records separately.
