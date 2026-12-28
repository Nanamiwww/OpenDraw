# ChemDraw 样例文件

这些文件由 ChemDraw 生成，取自两个开源项目的测试资料，内容没有改动，用来检查 CDXML 和 CDX 的读取：`node tools/test-chemdraw-files.cjs`。

| 来源 | 许可 | 文件 |
|---|---|---|
| [RDKit](https://github.com/rdkit/rdkit)，修订 `68481ef3`，`Code/GraphMol/test_data/CDXML/` | BSD 3-Clause | `aromatic`、`element-list`、`floating-protecting-group`、`github7501-dative`、`malformed`、`qbond_hydrogen`、`ring-stereo1`（两种格式）、`rxn1`、`sgroups_and_remove_atoms_5`、`stereo` |
| [Indigo](https://github.com/epam/Indigo)，修订 `77b5ca1c`，`api/tests/integration/tests/` | Apache-2.0 | `2333-EnhancedStereochemistry`、`Esterification_Rxn2`、`arrow_tail_head`、`bad-header`、`bonds`、`chemdraw-nested-units`、`reactions_with_brackets_2801`、`rectangle`、`test` |

许可证全文见源码根目录的 `THIRD_PARTY_LICENSES.txt`。

`expected.json` 保留原始验收结果。新版与该基线的预期差异通过 `tools/test-chemdraw-files.cjs` 单列。部分特殊键仍按相近线型显示，原始键级、可选元素和部分查询条件可随原生文件与 ChemDraw 格式保留。相关对象不直接作确定分子命名。另见 [文件互通检查](../../../docs/interchange.md)。`bad-header.cdx` 和 `malformed.cdxml` 已损坏，应当拒绝读入。

保留原始文件和基准。用 `tools/interop/chemsets.py`、`tools/interop/rewrite.cjs` 和 `tools/interop/verify_indigo.py` 在单独的测试目录中交叉检查。
