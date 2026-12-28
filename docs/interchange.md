# 文件互通与回读

[English](#choosing-an-exchange-format)　[绘图](drawing.md)　[反应分析](analysis.md)

保留一份 `.chemdoc` 原稿。选中需要交换的对象后按 **Ctrl+E**，选择格式和范围。在“回读比较”里先看结构、构型和数据是否一致。导出后还可核对写出的内容。

**楔键与标识符**  对潜在四面体碳中心，如果已经画出楔键，化学引擎仍无法确定构型，普通 SMILES、CXSMILES 和标准 InChI 可能会丢失这条信息。请先在“结构检查”定位并核对。可以继续保存原稿或导出保留楔键的 MOL、SDF。未画楔键的未指定中心仍按未指定处理。

**三维 SDF 的立体构型**  导入二维画布时，坐标会投影到平面。空间坐标隐含的立体信息可能无法转换为楔键。保留原始三维文件，在“结构 → 导入检查”核对手性中心、双键构型与分组。整理结构只能调整布局。即使二维回读比较一致，也请把导出结果与原始三维文件单独核对。


| 目标 | 建议格式 | 接收方要核对的内容 |
|---|---|---|
| 继续绘图、保留透视、条件、核磁归属、实验档案 | `.chemdoc` | 旧程序可能无法识别新增数据。需要旧版图稿时用“保存兼容副本”并另取文件名 |
| 在其他绘图软件中编辑结构、反应和富文本 | CDXML 或 CDX | 立体标记、文字、括号、试剂角色和原子映射。含氮氧自由基、元素列表时优先 CDXML |
| 发送一条结构或一批记录 | MOL 或 SDF，版本选“自动” | 原子电荷、同位素、配位键、增强立体、记录拆分、重复单元和原子数据 |
| 单步或整条反应路线 | RXN 或 MDL RDfile | 每步反应物、产物、试剂和映射位点 |
| 数据库检索 | SMARTS 或 MOL / SDF 查询模板 | 用一条应命中和一条应排除的结构检查约束 |
| 投稿或组图 | SVG、PDF、EMF 或 TIFF | 实际图宽、裁边、希腊字母、上下标和细线。希望双击回编的 Office 对象用 Ctrl+J |

## 在图稿中移动选区

要保留计量表、用量分配、收率来源、原子数据或实验档案与结构的关联，请在原图中拖动选区或用方向键微调。跨文件继续编辑这些资料时，请打开完整的 `.chemdoc` 原稿并另存一份。

按 **Ctrl+X** 时，程序会先检查选区、箭头带出的条件文字，以及断键后会一并移除的孤立碳原子。若剪切会破坏关联或违反锁定、隐藏、固定位置等限制，程序会在写入剪贴板前停下，保留原图和选区。同一页上与这些资料无关的文字、图形和结构仍可剪切。没有选区时，Ctrl+X 只复制整张图。

看到“已剪切”后再按 **Ctrl+V**。如果写入剪贴板期间切换了文档或更改了选区，可能只完成了复制。此时再粘贴会创建副本。普通复制的内部片段可带完整分子记录的名称和 SDF 字段，计量表、分配计划、收率来源、DAT 组和实验档案不会随之转移。画布上可见的收率文字仍会出现在图片中。

## ChemDraw 文件

**交叉键与条件文字。** 16F 会比较 CDX 和 CDXML 中实际相交键的前后关系。相同的可见遮挡可以有不同的层次编号。来自其它软件的多步反应，打开后检查每步的试剂、溶剂、温度和时间是否随正确的箭头移动。若缺少明确锚点，文字可能仍是独立对象。计量表与实验记录请随 `.chemdoc` 保留。

**在 OpenDraw 中继续改图。** 16E 导出 CDXML 或 CDX 时，会分别记录局部楔键宽度、虚楔间隔和双键间距。用 OpenDraw 重新打开后，点箭头检查条件是否仍按试剂、温度等分栏。用其他软件另存时，分栏信息或箭头引用可能改变。遇到分栏与可见文字不符时，以可见文字为准，重新编辑相应条件。用 `.chemdoc` 保存可继续编辑的原稿。

**箭头两侧。** CDX 和 CDXML 将较陡的箭头按左、右区分两侧。OpenDraw 按实际写入的箭杆方向区分两侧，保留斜向和近竖直箭头的条件。调转箭头后，已确认的反应物和产物按当前方向导出。用其他软件读取时，请核对反应角色。部分读取器能读出试剂结构，但未将它列为反应试剂。可参考 CDX 规范中的[上方对象](https://chemapps.stolaf.edu/iupac/cdx/sdk/properties/ReactionStep_ObjectsAboveArrow.htm)和[下方对象](https://chemapps.stolaf.edu/iupac/cdx/sdk/properties/ReactionStep_ObjectsBelowArrow.htm)。

**导出一部分结构。** 选中一根键导出时，只写入实际保留的连接点，并根据保留的键重算断口的隐含氢。例如，从 –CH₂O– 一端断开后，剩余部分可显示为 –CH₂OH 或 –OCH₃。单独截出没有外接键的缩写时，文件会写出展开的原子与键。要连同两端交换，请选中整个结构。

**多端缩写。** 连接点顺序会影响非对称基团的连接关系。若文件只定义了一个端点，其余端点只有一种合法配对时才能补全。排序冲突、重复或指向不存在的连接点时，请核对源文件，必要时在来源软件中展开缩写后再交换。

**超宽图。** 若 CDX 导出提示坐标超出范围，请改用 CDXML，或缩小选区单独导出。

**带电元素列表。** 从 16D 起，用 CDX 或 CDXML 交换带电的查询原子时，分别核对元素列表和形式电荷。较早的 OpenDraw（含 1.0.44、16B 和 16C）可能读出列表却丢失电荷。交换时请附完整原生图稿。含此类结构的原生图稿和图片内嵌结构采用版本保护。旧版仍可显示图片，无法从中读取这些受保护的结构。外部编辑器需逐例核对。

导入时可以保留常见立体分组、楔键、富文本、颜色、连接点、嵌套缩写、反应、固定重复次数和线性聚合物括号。线性重复单元无连接字段时按[首尾相接](https://chemapps.stolaf.edu/iupac/cdx/sdk/properties/Polymer_RepeatPattern.htm)读取，文件明确写为未知时保留未知。核对反应时请看配对双方，交换程序可能重新编号。

**遇到“无法确认反应方向”时**，先将箭头与反应物或产物排在同一行，检查试剂是否位于箭杆上方或下方，再导出完整步骤。若从其他文件导入的角色与画面无法对应，OpenDraw 会暂停导出该步骤的 CDXML 和 CDX。原始映射留在图稿里。单独选取结构，或者只选箭头及其条件文字，仍可导出。

若反应箭头和关联的收率文字一同导出到 CDXML 或 CDX，而收率来源已经改变，请先核对计量表和反应条件。软件会保留图稿内容并暂停本次导出。单独导出无关结构不受影响。

带元素列表、备选键级、环链限制或反应条件的对象可用原生图稿或 ChemDraw 格式保存。属性面板换成普通元素或普通键会撤掉对应的特殊属性。部分导入键型以相近线型显示，画面相似不代表结构相同。未确定的查询不能直接用于具体分子的命名或质量计算。

不支持的嵌入图片、谱图和部分厂商对象会在导入时说明。原图的嵌套层次、未显示属性和逐字字体度量在不同程序中可能有变化。具体替换见[写给 ChemDraw 的文件](drawing.md#写给-chemdraw-的文件)。

**兼容性实例**　EPAM Indigo 1.32.0 读取二进制 CDX 时，在氮氧自由基样本中漏掉了自由基，也未能读取元素列表样本。换用 CDXML 后可保留这些内容。在带 Revvity CDX 支持的 RDKit 2026.09.3 中另行检查了开源样本和生成的分子文件。以上是文件库的测试结果，接收方仍需在实际安装的绘图软件中核对。

## 记录名、格式和三维来源

- **SMILES 列表**　以空白分隔结构和记录名。紧跟结构的 `|…|` 属于 CXSMILES。记录名可能与该扩展混淆时，改用 SDF 或修改名称再导出。样品名 `V2000-001` 不会决定文件类型。配位箭头 `->` 属于结构。
- **文件格式**　文件名与可识别的 MOL、SDF 或 SMILES 内容冲突时，打开或插入前先选择读取格式。化合物库可跳过该文件，继续处理其余项目。残缺的连接表不能用改扩展名的方式修复。
- **SDF 字段**　普通值中的行尾制表符及只含空格的内容行按原值读取。空行结束一个字段。超过 500 个字段、尾部损坏或存在无法完整解释的化学声明时，核对提示中的记录号。库不会把缺失声明的截断记录当成确定结构。请保留原件，检查导出后的字段名、顺序和值。
- **三维输入**　画布编辑的是二维投影。打开“结构 → 导入检查”，核对原子和双键的立体标记。能按原子顺序和连接可靠对应时列出识别到的变化，无法比较时回看原件。“标记为已核对”只改变检查状态，不能指定唯一的绝对构型。
- **取回坐标**　受支持的三维记录可以随原生图稿保留来源副本。点“原始三维 MOL…”导出单条，或用“导出原始三维结构…”导出多条。导出重建文件头，保留原始连接表和坐标，不携带 SD 字段。此副本不会随画布修改。复制片段不附带整份来源。保留原始文件，分享前可移除副本。

## 分子记录与 SGroup

- **版本**　常规分子优先 V2000。配位键、多组增强立体、大结构、长字段名和多字节原子数据等使用 V3000。显式选 V2000 且数据超出格式能力时，导出窗口会指出原因。
- **记录**　分子名称和普通字段在“数据”页编辑。MOL 保存一个结构记录，SDF 可按原记录或独立结构划分。按原记录导出可将盐和混合物保持在一起。拆分时检查字段取舍。
- **原子数据**　选中一个或多个原子，展开“原子数据”，点“添加原子数据”。选中整分子时，在“数据”页可以按字段回到对应原子。点击字段修改或删除，Ctrl+Z 撤销。删除参与原子会移除所属数据组，以免将整组数据错误地分配给剩余原子。
- **交换数据**　原稿保存原子数据。导出 MOL 或 SDF 时，如需发送，勾选“附带原子数据”。同一组的原子须处于同一条导出记录。普通复制、Office 对象和图片内的可编辑图不附带这些数据。原子编号可重排，比较时检查与字段关联的化学位点。
- **范围**　普通单行文本 DAT 组每组最多 512 个原子。字段名最多 80 个 UTF-8 字节，值最多 200 个字节。V2000 字段名限 30 个 ASCII 字符。文档最多 4,096 组。保留字段名、值和成员，显示坐标、排版、厂商指令、多值字段和嵌套数据组不在该范围。另支持常用缩写 SUP 和可识别的线性 SRU。其他分组请查看导入检查。格式可参阅 [CTfile Formats，第 20 和 86–89 页](https://www.daylight.com/meetings/mug05/Kappler/ctfile.pdf#page=20)。
- **查询**　打开“子结构检索”，导入模板，可在同一 SDF 的多条查询中切换。查询导出只含检索条件，不复制文件头和记录数据。用 V3000 SMARTSQ 保留需要额外约束的原子。每批至多 64 条。无法完整解析时保留原文件。

## 单步与多步反应

在箭头上核对计量表或导入时记录的角色。圈选完整步骤，包括箭头和试剂。单步可用 RXN。调转箭头后，RXN 按当前方向写入反应物和产物，映射编号随原子保留。导出预览与回读检查采用同一方向。多步在导出窗口选“RDfile 多步反应集”。每一步各写一个 RXN，公用中间体随参与的每一步分别写出。导入支持以 `$RDFILE 1` 开头、仅含反应记录的 MDL RDfile。最多 96 步，合计最多 6,144 个原子。附加字段、实验条件、批次、分流用量和版式保存在原稿中，RDfile 仅交换反应结构、角色和映射。

**从旧反应库恢复楔键**  若旧记录的楔键无法唯一确定构型，仍可预览、备份和插入原图。受影响的组分不参与结构检索，导出表中对应一侧的 SMILES 留空。请在画布上核对并修正后再存为新反应。独立 RXN 文件可用“文件 → 打开”读入画布。仅有旧的 SMILES 文本时，无法还原已经缺失的楔键。

## 图稿与验证范围

PDF 优先嵌入可用字体。字体文件无法读取或无法嵌入时，相关字形会以图像保存，不能作为普通文字选取。导出会根据最终图宽计算字形图像的分辨率。资源受限时，提示中的 dpi 指该批字形中最低的有效值，不代表矢量线条的分辨率。可减小导出图宽或拆分出图区域后重试。

SVG 可以保留可编辑文字、统一字体或将文字转为路径。转路径后不能在排版软件中直接编辑字符。PDF 按选定尺寸输出矢量图并嵌入可用字体子集，缺字可退回高分辨率字形。EMF 受 Windows 字体和接收软件缩放方式影响。SVG 和 PNG 可勾选随图保存可编辑结构，公开图片前请确认是否要附带结构。

回读会在另一份文档中解析导出内容。检查的项目随格式变化，包括电荷、同位素、立体分组、特殊连接、原子映射、字段、反应角色、文字及位置。组分过多、截断的选区或无法确认的图会标为待核对。桌面版写盘后还会重开目标并比较字节。浏览器版检查提供下载的内容。跨软件字距、缩放、换行和对象编辑效果仍需在目标程序中确认。

## Choosing an exchange format

To keep measurements, yield sources, atom data and experiment records linked, drag the selection or use the arrow keys. **Ctrl+X** checks attached captions and implicit carbons that would disappear with a bond. It stops before writing the clipboard if the move would break a link or violate an edit restriction. Unrelated objects remain movable. With no selection it copies the drawing. Wait for cut confirmation before pasting. A change of tab or selection during the transfer can leave you with a copy and the original still in place.

An ordinary OpenDraw copy can include a complete molecule record's name and SDF fields. Worksheets, allocation plans, yield links, DAT groups and experiment records stay in the original drawing. Visible yield text can still appear in a copied picture. To keep the complete data in another file, open the original `.chemdoc` and use Save As.

Save the working copy as `.chemdoc`. Press **Ctrl+E**, choose a format and expand the readback comparison. Review stereochemistry, charges, mapped atoms, coordinates and fields. Use CDXML to exchange editable drawings with other editors. In Indigo 1.32.0 our binary CDX tests lost the radical in a nitroxide and failed to read an element list. CDXML preserved both in these tests.

Selecting part of a molecule for CDX or CDXML export keeps only the selected connections and recalculates implicit hydrogen counts at the cut. A detached abbreviation may be written as explicit atoms and bonds. Select the full molecule to keep both ends. For a steep arrow, CDX places “above” objects on the left and “below” objects on the right. Check reagent roles after import. Some readers return the molecule without assigning it to the reaction.

Use MOL for a structure and SDF for records. Select atoms and open **Atom data** to add site-specific plain text. To share these DAT groups, explicitly include atom data on MOL or SDF export. Keep all atoms of a group in one record. Search templates belong in the substructure search dialog. Use RXN for one step and MDL RDfile for reaction-only sets. Experiment fields, quantities, layout and shared intermediate links stay in the original drawing.

For a legacy reaction with conflicting wedges, you can still preview, back up or insert the drawing. Structure search skips the affected participant and the table omits SMILES for its side. Open a standalone RXN on the canvas and correct the wedges before adding a new entry. An old SMILES string alone cannot recover missing stereochemistry.

If OpenDraw cannot confirm the direction of an imported step, it stops the CDXML or CDX export of that complete step. Align the arrow with a reactant or product and check the agent positions. The original atom map stays in the drawing. You can still export a structure alone or the arrow with its captions.

Choose SVG with text for later lettering edits, SVG outlines for portable glyph shapes, or PDF for a fixed page size. Use **Ctrl+J** for editable Office objects. Readback checks files. Rendering and editing also depend on the receiving application.
