// Web copy is separate from product translations. Chemical names come from the workbench.
export const groups = [
  ['materials', '螺环与稠杂环', 'Spiro & fused rings'],
  ['isotopes', '立体化学与同位素', 'Stereo & isotopes'],
  ['reagents', '有机金属与有机硒', 'Organometallics & selenium'],
  ['coord', '配合物与盐', 'Complexes & salts'],
  ['nucleotide', '核苷酸', 'Nucleotides'],
  ['peptide', '短肽与环肽', 'Peptides']
];
export const cases=[
 ['spiro','含硼螺环','Spiro compound',3],
 ['fluorene','二辛基芴','Dioctylfluorene',3],
 ['boron','硼氮稠环','B,N-fused rings',1],
 ['metal','钌配合物','Ru complex',0],
 ['cyclic','环二肽','Cyclic dipeptide',3]
];
export const tour=[
 {id:'draw',file:'editor-reaction',page:'59',doc:'figure-text',
   zh:['绘制反应路线','拖动时对齐结构和箭头，按栏宽整理多步反应。编号、同位素和收率可在同一行分别排版。','查看反应式排版','OpenDraw 编辑器内的酯化反应。甲醇的碳标记为碳 13，产物中保留同一标记。示例收率为 85%。'],
   en:['Draw reaction schemes','Snap structures and arrows into alignment. Lay out steps to fit a column, then style labels, isotopes and yields in place.','Lay out a reaction','An esterification drawn in OpenDraw. The carbon-13 label on methanol is retained in the product. The yield is illustrative.']},
 {id:'names',file:'locants',page:'24',doc:'naming/showcase',
   zh:['核对中英文名称','按 Ctrl+K 查看整张图稿的命名结果。选中名称中的一段，同时核对母体、取代基和位次。','打开命名工作台指南','命名工作台列出螺环、铁配合物与核苷酸，右侧标出螺环母体及位次。'],
   en:['Check names and locants','Press Ctrl+K to name the structures on a page. Follow a fragment of a Chinese or English name back to the atoms it describes.','Use the naming workspace','The naming workspace shows a spiro compound, an iron complex and a nucleotide. Locants are marked on the parent ring system.']},
 {id:'nmr',file:'nmr-overlay',page:'49',
   zh:['预测核磁位移','在同一坐标轴比较不同溶剂下的预测位移，选中信号定位结构中的原子，再导出峰表。','了解溶剂与叠谱','乙酸乙酯在 DMSO-d₆ 和 CDCl₃ 中的预测氢谱叠图。'],
   en:['Predict NMR shifts','Overlay predicted shifts for different solvents. Select a signal to find its atoms, then export the peak table.','Compare solvent predictions','Predicted proton shifts for ethyl acetate in DMSO-d₆ and CDCl₃.']},
 {id:'light',file:'emission-cie',page:'85',doc:'emission-cie',ext:'tsv',
   zh:['分析发射光谱','导入波长和强度，核对发射峰、半峰宽与 CIE 1931 色坐标，导出图和数据。','查看光谱分析步骤','OpenDraw 光物理分析窗口中的发射光谱和 CIE 1931 色度图。'],
   en:['Analyze emission spectra','Import wavelength and intensity data, inspect the peak, FWHM and CIE 1931 chromaticity, and export the plot or table.','Analyze an emission spectrum','An emission spectrum and the CIE 1931 chromaticity diagram in OpenDraw.']},
 {id:'orbitals',file:'orbitals-ndi',page:'83',doc:'dimethyl-ndi',
   zh:['计算分子轨道','用本地计算套件比较 HOMO 与 LUMO 的空间分布，导出轨道图和 CUBE 文件。图中为 NDI 衍生物的气相 GFN2-xTB 单点计算。','查看计算方法和适用范围','NDI 衍生物的 HOMO 与 LUMO 等值面，轨道能级差为 1.90 eV。'],
   en:['Compare molecular orbitals','Use the Lab bundle to compare HOMO and LUMO isosurfaces, then export images or CUBE files. This NDI example uses a gas-phase GFN2-xTB single point.','Explore methods and limits','HOMO and LUMO isosurfaces of an NDI derivative. The orbital energy gap is 1.90 eV.']}
];
export const packages=[
 ['setup','OpenDraw-2.0.0-windows-x64-setup.exe','Windows 安装程序','Windows installer','在当前用户下安装桌面版，可从 Windows 设置卸载。','Install the desktop edition for your account. Uninstall it from Windows Settings.'],
 ['desktop','OpenDraw-2.0.0-windows-x64.zip','桌面版','Desktop','绘图、中英文命名、核磁预测和光谱分析。','Drawing, bilingual naming, NMR prediction and spectral analysis.'],
 ['mcp','OpenDraw-2.0.0-mcp-windows-x64.zip','桌面版 + MCP','Desktop + MCP','包含桌面版、便携 Node.js 和本地 MCP 服务。','Desktop with a portable Node.js runtime and local MCP server.'],
 ['lab','OpenDraw-2.0.0-lab-windows-x64.zip','本地计算套件','Lab bundle','包含 MCP 版、三维构象和 xTB 轨道计算组件。','Everything in MCP plus 3D conformers and xTB calculations.']
];
export const questions=[
 [['需要联网吗？','绘图、中文命名和随包的预测在本机运行。主动查询 PubChem 会发送查询内容。检查更新会访问 GitHub，默认由你手动发起。连接外部 AI 客户端时，先确认其数据处理方式。'],['Does OpenDraw need internet access?','Drawing, Chinese naming and bundled predictions run locally. Optional PubChem lookups send the query. Update checks contact GitHub and are manual by default. Check the data policy of any AI client you connect.']],
 [['如何在 Word 或 PowerPoint 里继续编辑？','在 OpenDraw 中启用当前版本的双击编辑关联，选中结构后按 Ctrl+J。在 Office 中粘贴，双击对象编辑后选择“更新文档”，再保存宿主文档。移动程序目录后需重新关联。'],['How do I edit a structure in Word or PowerPoint?','Enable double-click editing for this copy of OpenDraw. Select a structure, press Ctrl+J and paste in Office. Double-click to edit, choose Update document, then save the host file. Re-enable the association if the executable moves.']], 
 [['能否根据中文名找回结构？','按 Ctrl+Shift+N 输入名称，核对预览再插入。反查支持范围与生成名称的范围不同。遇到歧义，请补充取代位置和立体标记。'],['Can I turn a Chinese name back into a structure?','Press Ctrl+Shift+N, enter a name and inspect the preview before inserting. The parser covers a different set of names from the naming engine. Include locants and stereochemical descriptors where needed.']],
 [['从旧版升级要注意什么？','先备份图稿。便携版请完整解压到新目录，保留旧目录，按需重新设置文件关联、Office 关联和 MCP 路径。计算套件中的三维和 xTB 组件需单独更新。'],['How do I upgrade?','Back up your drawings. Extract a portable edition into a new folder and keep the previous copy. Review file associations, Office integration and MCP paths. The 3D and xTB components have their own update procedure.']]
];
