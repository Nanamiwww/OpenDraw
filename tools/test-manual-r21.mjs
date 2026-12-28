import {currentExample} from './rule22/revisions.mjs';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync,statSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {languages} from '../frontend/dist/js/i18n.js';
import assets from './manual-assets.cjs';

const read=f=>readFileSync(f,'utf8').replace(/\r\n?/g,'\n');
const guide='frontend/dist/guide/';
const master=read(guide+'manual.md');
const subfiles=book=>[...book.matchAll(/^!\[.+?\]\((figs\/(?:[a-z]{2}(?:-[A-Z]{2})?\/)?[\w-]+\.webp)\)$/gm)].map(m=>m[1]);
// Sort by the durable topic id for content checks, never by its current position.
const anchors=book=>[...book.matchAll(/^<a id="guide-(\d+)"><\/a>$/gm)].map(m=>Number(m[1]));
const chapters=book=>{
  const keys=anchors(book);
  const entries=book.split(/^### /m).slice(1);
  assert.equal(entries.length,keys.length);
  assert.deepEqual([...keys].sort((a,b)=>a-b),Array.from({length:assets.chapters},(_,i)=>i+1));
  return entries.map((v,i)=>[keys[i],v]).sort((a,b)=>a[0]-b[0]).map(pair=>pair[1]);
};
// A translated chapter must keep the actionable parts of its source, including
// warnings and copyable examples. A language may include extra reference rows.
const masterEntries=chapters(master);
// Reader indices follow durable IDs. The public guide, including the
// release notes, describes the displayed count and the emitted sheets.
for(const file of ['README.md','README.en.md','docs/README.md','CHANGELOG.md']){
  const doc=read(file),counts=Array.from(doc.matchAll(/(?<![\d.])(\d{2,3})\s*(?:节|sections\b)/g),m=>+m[1]);
  assert(counts.includes(assets.chapters),file+' guide section count');
}
const testing=read('docs/TESTING.md');
const withContents=[...testing.matchAll(/(?:两页目录共|加目录共|含目录共|合计)\s*(\d+)\s*页/g)];
assert(withContents.length>0&&withContents.every(m=>+m[1]===assets.pages),'Guide print total is inconsistent');
assert(testing.includes('各 '+assets.chapters+' 节')&&testing.includes(assets.screenshots+' 张界面图'));
const steps=part=>Array.from(part.matchAll(/^(?:\d+\. |[->] |#### )/gm),m=>m[0]);
const samples=part=>part.match(/^\x60{3}[^\n]*\n[\s\S]*?^\x60{3}$/gm)||[];
const tableRows=part=>(part.match(/^\|.+\|$/gm)||[]).length;
const sectionTerms=new Map([
  [6,['InChI=1S/','.inchi']],[14,['&1','or1']],[16,['100']],
  [45,['OMe','CO[*:1]']],[47,['75']],
  [52,['234.8753','236.8732','238.8712']],[53,['Ctrl+,','Word / PPT']],
  [57,['$RXN','.rxn','V2000','V3000','RDfile','999']],[60,['MOL']],
  [62,['Ctrl+Z','Ctrl+Shift+X']],[63,['OTEG','OTBS']],
  [64,['C₄H₁₄O₃']],[65,['series-sites.chemdoc','*OC','Ctrl+D','1e OMe H','1f CN H']],
  [66,['series.chemdoc','#1','#2']],[67,['linked-yield.chemdoc','75 mg','70 mg','Ctrl+Shift+X']],
  [68,['Figure 1','PNG','600 dpi','ZIP']],[69,['Ctrl+C','Ctrl+J','Word / PPT','CDXML']],
  [70,['synthetic-record.chemdoc','153.054621','153.054927','Demo-A']],
  [71,['synthetic-record.chemdoc','5000','SVG','TSV']],
  [72,['400 MHz','7.20 2 8.4×2 1.2','7.91 2 8.8']],[73,['simulated-titration.tsv','log D','pKₐ']],
  [74,['lactic-acid-3d.sdf','OpenDraw-3D','ETKDGv3']],[75,['carbon-skeleton.png','C₆H₆']],
  [76,['series.chemdoc','c1ccccc1','Morgan']],
  [77,['aspirin.chemdoc','Ctrl+K']],[78,['Alt']],[79,['repeat-unit.chemdoc','C₈H₁₈O₃','128']],
  [80,['pyridine-r.chemdoc','H F Cl Br','H F Me OMe','SMARTS','SDF','4096']],
  [81,['stepwise.chemdoc','PMI','AE','RME','TSV']],[82,['aspirin.chemdoc','Ctrl+E','CDXML','SMILES']],
  [83,['dimethyl-ndi.chemdoc','OpenDraw-3D','OpenDraw-xTB','GFN2-xTB','ALPB','CUBE','Gaussian','ORCA']],
  [84,['spectra.chemdoc','CH₂','¹H']],[85,['synthetic-record.chemdoc','CIE 1931','FWHM','TSV','SVG']],
  [86,['IRF','τA','τI']],[87,['Φref','SE']],[88,['Stern–Volmer','KSV','M⁻¹','kq']],
  [39,['opendraw_name_structure','opendraw_analyze_structure','opendraw_create_document','opendraw_name_batch',
    'opendraw_structure_from_name','opendraw_structures_from_names','opendraw_analyze_batch','opendraw_spectra_batch','opendraw_reactions_batch']],
  [40,['python -B python/example.py']],[90,['NDI']],[91,['45°']],[92,['P','M','SDF','[6]','c1ccc2c(c1)ccc1ccc3ccc4ccc5ccccc5c4c3c12']],
  [93,['Science','Elsevier','Ctrl+E','series.chemdoc']],[94,['PS','PMMA','Cl','OH']],
  [95,['COc1ccc(Br)cc1','COc1cc(Br)ccc1','Ctrl+I','SVG']],[96,['aspirin.chemdoc','Site','Acetyl C=O','DAT','MOL','SDF','CDXML','RDfile','RXN']],
  [97,['ndi-series.chemdoc','R1','R2','HRMS','Me','Et','Φ']],[98,['ndi-series.chemdoc','Compounds.tsv','ZIP','SVG']],[99,['allocation.chemdoc','ZIP']],
  [100,['70 mg','40 mg','35 mg','5 mg','AE','PMI','TSV','Ctrl+Shift+X']],
  [101,['series.chemdoc','CDCl₃','C2','Δδ','TSV','SVG']],[102,['pKₐ','log S','30000','Cn1cnc2c1c(=O)n(C)c(=O)n2C','[M + H]⁺']],
  [103,['synthetic-record.chemdoc','simulated-abs.tsv','simulated-em.tsv','CIE 1931']],
  [104,['Ctrl+I','water.xyz','PBE0','def2-TZVP','GJF','INP','HOMO','LUMO','guide-83']],[106,['Ctrl+I','[CH3]','spGFN2-xTB','2S + 1 = 2','SOMO','α','β','2S + 1 = 1']],
  [107,['Ctrl+I','2S + 1 = 1','xTB','Å','TSV','XYZ']],[108,['LUMO','.cube','.molden','bohr','Å','NTO','PNG']],
  [109,['cucl4.xyz','2S + 1 = 2','−2','CuCl4 demo','MOL','SDF']],[110,['Ctrl+I','CCO','ALPB','eV','Eₕ','PNG','TSV']],
  [111,['Ctrl+I','14.16','14.39','eV','CUBE','Esc','Gaussian','ORCA']],
  [112,['CCO','ODMO','SHA-256','.odmo','#guide-111']],[113,['dimethyl-ndi.chemdoc','1.8973','eV','TSV','SVG','1, 2, 4-6','#guide-83']],
  [114,['2, 1, 3','RMSD','WBO','104.0°','107.3°','0.920','#guide-111']],
  [115,['0.54','1, 2','XY','XZ','YZ','TSV','SVG','0.001','eV','#guide-113']],
  [116,['Ctrl+I','CCCCCC','2, 3','TSV','Δq']],[117,['lactic-acid-3d.sdf','AND','MOL']],
  [119,['Shift','Ctrl+Z','#guide-120','figs/']],
  [120,['aspirin.chemdoc','Ctrl+R','F4','Tab','Shift+Tab','Esc','60°']],
  [118,['simulated-em.tsv','Emission (photons/s/nm)','W/nm','CIE 1931','560 mAU','0.56 AU','TSV']],
  [105,['reaction-worksheet.chemdoc','1.0.43','1.0.44','2.0.0','#guide-104']]
]);
const figures=subfiles(master);
const {NAMING_VERSION}=await import('../frontend/dist/js/naming.js');
assert(read('docs/ui-terms.md').includes('规则 '+NAMING_VERSION+'”'));
const refs=JSON.parse(read('tools/rule21/showcase.json')).map(currentExample);
assert.equal(Object.keys(languages).length,10);
assert.equal(new Set(figures).size,assets.figures);
assert.deepEqual(readdirSync(guide+'figs').filter(n=>n.endsWith('.webp')).sort(),figures.map(n=>n.slice(5)).sort());
const figuresByLocale=new Set(), englishAndChinese=new Map();
const ids=figures.map(p=>p.slice(5,-5));
assert.equal(assets.shared.size,11);
assert.equal(ids.filter(id=>assets.shared.has(id)).length,assets.shared.size);
assert.ok(ids.includes('drag-ring')&&ids.includes('drag-copy')&&ids.includes('drag-turn')&&ids.includes('guide-join'));
const labels=book=>[...book.matchAll(/^!\[(.+?)\]\(figs\//gm)].map(m=>m[1].match(/[①-⑳]/g)??[]);
for(const lang of Object.keys(languages)){
  const book=read(guide+(lang==='zh-CN'?'manual':lang)+'.md');
  // Keep the palette's visual symbols and localized name together. A bare
  // dagger in the manual is not enough to find the corresponding tool.
  const dagger=lang==='zh-CN'?'单剑号 †':(await import('../frontend/dist/locales/'+lang+'.js')).default['单剑号 †'];
  const symbols=book.split('\n').find(row=>row.startsWith('|')&&row.includes('δ⁺'));
  assert(dagger && symbols?.includes('δ⁻') && symbols.includes('‡') &&
    symbols.toLowerCase().includes(dagger.toLowerCase()),lang+' symbol palette');
  const key = text => lang==='de' ? text.replaceAll('Ctrl+', 'Strg+') : text;
  assert(book.includes(key('Ctrl+Shift+N')) && !book.includes(key('Ctrl+F')),lang);
  if (lang==='de') assert(!book.includes('Ctrl+'), 'German shortcut labels');
  const entries=chapters(book);
  assert.equal(entries.length,assets.chapters,lang);
  assert.equal((book.match(/^## /gm)||[]).length,12,lang);
  assert.deepEqual(anchors(book),anchors(master));
  for(const id of [106,107,108,109,110])assert(entries[82].includes('](#guide-'+id+')'),lang+' molecular-orbital cross-reference '+id);
  assert.deepEqual(anchors(book).slice(27,35),[91,119,92,94,18,19,120,20]);
  assert.deepEqual(anchors(book).slice(91,108),[103,118,74,117,83,111,104,112,106,107,108,109,110,113,114,115,116]);
  for(const id of [117,118,119,120])assert(book.includes('](#guide-'+id+')'),lang+' reference '+id);
  assert(!/\bSI\b|guide-si\.webp|双语补充信息/.test(book),lang+' obsolete guide page');
  assert.deepEqual(anchors(book).slice(4,9),[5,53,54,89,6]);
  for(const [index,example] of [[54,'perspective-before.chemdoc'],[54,'perspective-after.chemdoc'],
    [55,'series.chemdoc'],[56,'esterification.rsmi'],[57,'aspirin.cdxml'],[58,'esterification.chemdoc'],[59,'objects.chemdoc'],[61,'route.chemdoc']]){
    assert(entries[index].includes(example)&&statSync('examples/'+example).isFile(),lang+' '+example);
    assert(entries[index].includes('](figs/') && book.includes('](#guide-'+(index+1)+')'),lang+' '+(index+1));
  }
  const catalog=lang==='zh-CN'?null:(await import('../frontend/dist/locales/'+lang+'.js')).default;
  assert(entries[8].includes('](#guide-10)'),lang+' more rings');
  for (const [id,labels] of [[10,['椅式环己烷（左高）','椅式环己烷（右高）']],
                             [120,['设置旋转中心','重置旋转中心','重复旋转']]]) {
    for (const label of labels) assert(entries[id-1].includes(catalog?catalog[label]:label),lang+' / '+id+' / '+label);
  }
  for(const file of ['rule-'+NAMING_VERSION+'.chemdoc','docs/naming-144-r'+NAMING_VERSION+'.md']){
    assert(book.includes(file)&&statSync(file.startsWith('docs/')?file:'examples/'+file).isFile(),lang+' '+file);
  }
  for(const title of ['属性面板','复制图片','复制可编辑对象']){
    assert(book.includes(catalog?catalog[title]:title),lang+' '+title);
  }
  assert(book.includes('[ ]ₙ')&&book.includes('Shift+Z')&&!book.includes('M = 1'),lang+' controls');
  for(const [id,names] of [
    [64,['按比例计算']],[65,['固定选区并整理结构','绕连接点旋转','替换取代基','按 R 基表生成结构']],
    [66,['骨架对齐与差异','重复结构与异构体检查','化合物编号','锁定编号']],
    [67,['检查反应路线','反应模板','带入计量表结果']],[68,['格式刷','复制格式','选择同类对象','应用格式','出图区域与批量导出']],
    [69,['本机历史记录','保存兼容副本']],[70,['化合物档案']],[71,['用峰位新增测试条件']],
    [72,['一阶裂分模拟']],[73,['解离与分配']],[74,['三维构象']],[75,['从图片提取结构']],[76,['本机化合物库']],
    [77,['位次与基团']],[78,['管理参考线']],[79,['聚合物重复单元']],[80,['组合枚举与筛选']],[81,['多步反应投料']],
    [82,['回读比较']],[83,['分子轨道']],[84,['自旋模拟']],[85,['发射与色坐标']],[86,['寿命拟合']],[87,['相对量子产率']],[88,['动态猝灭']],
    [89,['自定义工作区','附加快捷键']],[90,['候选布局','固定键角','固定环系','仅整理选区']],
    [91,['绕原子变换…','交换取代基…','调整碳链…','显示全部对象']],[92,['轴、螺旋与平面手性','未指定']],
    [93,['统一图稿样式','分图编号']],[94,['聚合物设计','嵌段共聚物']],[95,['结构差异','与当前版本比较']],
    [96,['原子数据','添加原子数据']],[97,['系列工作台','编辑 R 基']],[98,['导出组图与表格…','组图','列数']],
    [99,['本机反应库','组分加入化合物库']],[100,['按步骤导出 ZIP…','编辑后自动排版','反应中心…']],
    [101,['核磁谱图对比','导出峰归属']],[102,['结构预测','同位素分量']],[103,['实测光谱','用峰位新增测试条件']],
    [104,['计算化学','添加到档案']],[105,['保存兼容副本','文档最低版本']]]){
    assert(entries[0].includes('](#guide-'+id+')'),lang+' link to '+id);
    for(const name of names)assert(entries[id-1].includes(catalog?catalog[name]:name),lang+' '+id+' '+name);
  }
  for(const [i,re] of [[29,/180[.,]0423 Da.*180[.,]042259/],[64,/110[.,]0943 Da.*110[.,]094294/],[66,/16[.,]46 g\/mol.*16[.,]455/],
    [67,/79[.,]4\s*%/],[70,/153[.,]0546\D.*153[.,]054621.*\+2[.,]0 ppm/],[72,/0[.,]022 ppm/],[73,/1[.,]70/],[81,/4[.,]90/],[83,/11[.,]49.*9[.,]59.*1[.,]90/],[84,/7[.,]1/],
    [85,/86[.,]9.*530[.,]7.*97[.,]3/],[86,/2[.,]37.*3[.,]83/],[87,/46[.,]59/],[101,/\+0[.,]03 ppm/],[102,/3[.,]7.*−1[.,]3/],[102,/196[.,]0901/]])
    assert.match(entries[i-1],re,lang+' numeric check '+i);
  assert(entries[38].includes('opendraw_structure_from_name')&&entries[38].includes('(S)-2-羟基丙酸')&&/ruleVersion.{1,8}22/.test(entries[38]),lang+' inverse MCP');
  assert(entries[7].includes('2-(乙酰氧基)苯甲酸'),lang+' local example');
  assert(entries[58].includes('Shift') && entries[58].includes('Alt') && entries[58].includes('figure-text.chemdoc'),lang);
  assert(entries[54].includes(key('Ctrl+Shift+D'))&&entries[54].includes('SVG'),lang);
  assert(entries[60].includes(key('Ctrl+G'))&&entries[61].includes(key('Ctrl+Shift+X'))&&entries[61].includes(key('Ctrl+→'))&&entries[62].includes('OTBS'),lang);
  if(lang==='zh-CN')assert(!/(?<!量子)产率|[「」]/.test(book),'Simplified Chinese yield or punctuation');
  if(lang==='zh-TW')assert(!/(?<!量子)產率/.test(book),'Traditional Chinese yield');
  if(lang==='en')assert(!/\bcentres\b/.test(book),'US guide terminology');
  assert.match(book,/^# OpenDraw 2\.0\.0 /);
  assert(!/(?<!\^)\{\d+\}|@\d+|\bundefined\b/.test(book),lang);
  assert.match(entries[46],/88[.,]11\s*(?:mg|мг)/,lang+' theoretical ester mass');
  assert.match(entries[46],/85[.,]1\s*%/,lang+' ester yield');
  assert.match(entries[50],/4[.,]12\s*\/\s*60[.,]4(?!\d)/,lang+' HSQC display');
  assert(entries[26].includes('环-(甘氨酰-丙氨酰-亮氨酰-)'),lang+' peptide');
  assert(entries[41].includes('1,2-二(辛酰基)-sn-甘油-3-磷酰胆碱'),lang+' phospholipid');
  assert.match(entries[49],/474[.,]53\s*(?:Hz|Гц)/,lang+' frequency difference');
  assert.equal((book.match(/^> \[!(?:TIP|NOTE|WARNING)\]\n> \S/gm)||[]).length,25,lang+' two-line alerts');
  assert.equal((book.match(/^> /gm)||[]).length,50,lang+' alert markers and bodies');
  assert.equal((book.match(/^> \[!WARNING\]/gm)||[]).length,6,lang+' cautions');
  assert(entries[51].includes('*m/z*'),lang+' mass-to-charge ratio');
  for(const hotkey of ['Ctrl+,','Ctrl+Shift+D','Ctrl+Shift+L','Ctrl+Shift+P'])
    assert(entries[40].includes(key(hotkey)),lang+' '+hotkey);
  for(const [i,term] of [[4,'历史与恢复'],[5,'首选项…'],[7,'结构检查'],[14,'改为反应箭头'],[17,'设为上方条件'],[17,'解除与箭头的关联'],[17,'反应条件'],[45,'骨架与聚类分析'],[67,'所选箭头对应的步骤'],[85,'光物理分析'],[102,'方法与适用范围'],[111,'任务'],[112,'复绘轨道'],[113,'能级分布'],[114,'几何与键级'],[115,'轨道剖面'],[116,'片段电荷'],[117,'原始三维 MOL'],[118,'强度类型'],[29,'实时分子性质'],[34,'插图检查'],[47,'随图稿保存'],[48,'导出 RXN…'],
    [78,'按选区边界添加'],[78,'按选区中心添加'],[78,'显示参考线'],[78,'锁定参考线'],[78,'清空参考线']])
    assert(entries[i-1].includes(lang==='zh-CN'?term:(await import('../frontend/dist/locales/'+lang+'.js')).default[term]),lang+' '+i+' '+term);
  for(const [index,entry] of entries.entries()){
    const original=masterEntries[index], which=lang+' section '+(index+1);
    assert.deepEqual(steps(entry),steps(original),which+' steps, headings and notes');
    assert.deepEqual(samples(entry),samples(original),which+' literal examples');
    assert(tableRows(entry)>=tableRows(original),which+' incomplete table');
    for(const word of sectionTerms.get(index+1)||[])assert(entry.includes(key(word)),which+' '+word);
    for(const block of entry.match(/(?:^\|.+\|\n?)+/gm)||[]){
      const columns=block.trim().split('\n').map(row=>row.split('|').length);
      assert.equal(new Set(columns).size,1,which+' inconsistent column count');
    }
  }
  const expected=masterEntries.map(part=>subfiles(part).map(f=>assets.fileFor(lang,f.slice(5,-5))));
  assert.deepEqual(entries.map(subfiles),expected,lang);
  assert.deepEqual(labels(book),labels(master),lang+' figure callouts');
  if(lang!=='zh-CN')assert.deepEqual(readdirSync(guide+'figs/'+lang).sort(),
    ids.filter(id=>!assets.shared.has(id)).map(id=>id+'.webp').sort(),lang);
  for(const id of ids){
    const fig=assets.fileFor(lang,id);
    if(figuresByLocale.has(fig)) {assert(assets.shared.has(id));continue;}
    figuresByLocale.add(fig);
    const img=readFileSync(guide+fig);
    assert.equal(img.subarray(0,4).toString(),'RIFF',fig);
    assert.equal(img.readUInt32LE(4)+8,img.length,fig);
    assert.equal(img.subarray(8,16).toString(),'WEBPVP8L',fig);
    assert.equal(img[20],0x2f,fig);
    const frame=img.readUInt32LE(21);
    assert((frame&0x3fff)+1>50&&((frame>>>14)&0x3fff)+1>50,fig);
    const hash=createHash('sha256').update(img).digest('hex');
    // Portuguese and Spanish can share visible vocabulary on the compact
    // spectrum toolbar. Check against the two most likely fallback sets.
    if(!assets.shared.has(id)){
      for(const code of ['zh-CN','en'])if(lang!==code){
        const fallback=assets.fileFor(code,id);
        if(!englishAndChinese.has(fallback))englishAndChinese.set(fallback,
          createHash('sha256').update(readFileSync(guide+fallback)).digest('hex'));
        assert.notEqual(hash,englishAndChinese.get(fallback),fig+' duplicates '+fallback);
      }
    }
  }
  const destinations=[...book.matchAll(/\]\(#guide-(\d+)\)/g)].map(m=>m[1]);
  assert(destinations.length>25&&destinations.every(n=>n===String(+n).padStart(2,'0')&&+n>=1&&+n<=assets.chapters),lang);
  for (const [i,part] of entries.entries()){
    assert(part.split('\n')[0].trim()&&part.trim().length>50,lang+' chapter '+(i+1));
    const tag='<a id="guide-'+String(i+1).padStart(2,'0')+'"></a>';
    assert.equal(book.split(tag).length,2,lang+' '+tag);
    assert(book.includes(tag+'\n\n### '+part.split('\n')[0]),lang+' '+tag);
  }
  for(const s of ['opendraw_name_batch','OPENDRAW_MULTICENTRE','DMSO-d₆','CDCl₃','spectra.chemdoc','esterification.chemdoc','474','Ctrl+Shift+L']){
    assert(book.includes(key(s)),lang+' '+s);
  }
  // Chemical results are invariant under a UI language change.
  for (const {zh,en} of refs){
    if(!['zh-CN','zh-TW'].includes(lang))assert(entries[41].includes(zh)&&entries[41].includes(en),lang+' '+zh);
  }
}
assert.equal(figuresByLocale.size,assets.screenshots*Object.keys(languages).length+assets.shared.size);
for(const path of ['README.md','README.en.md','QUICKSTART.md','docs/README.md','docs/drawing.md','docs/interchange.md','docs/aqueous.md','docs/naming-144.md','docs/naming-144-r22.md','docs/orbitals.md','docs/photophysics.md','docs/precision.md','docs/MCP.md','docs/nmr.md','docs/structure-cleanup.md','docs/updates.md','docs/analysis.md','docs/workflows.md','docs/3d-runtime.md','docs/naming-guide.md','examples/README.md','examples/naming/README.md']){
  // A bracketed chiral atom followed by a branch in a SMILES example
  // is not a link. Ignore literal code in documented examples.
  const content=read(path).replace(/^\x60{3}[^\n]*\n[\s\S]*?^\x60{3}[ \t]*$/gm,'')
    .replace(/\x60[^\x60\n]+\x60/g,'');
  for (const [,link] of content.matchAll(/\]\(([^)\s]+)\)/g)){
    if(/^(https?:|#)/.test(link))continue;
    const dest=new URL(decodeURI(link.split('#')[0]),new URL('../'+path,import.meta.url));
    assert(statSync(dest).isFile(),path+' '+link);
  }
}
assert.equal(createHash('sha256').update(readFileSync('frontend/dist/nmr/DATABASE-LICENSE.txt')).digest('hex'),
  '00322cc450c2e53e305c082e1ab7454f108b7df51c0dbee0a07932666b245516');
assert(readFileSync('frontend/dist/licenses.txt').equals(readFileSync('THIRD_PARTY_LICENSES.txt')));
for (const file of ['THIRD_PARTY_LICENSES.txt','frontend/dist/licenses.txt']){
  const text=read(file);
  for(const s of ['nmrshiftdb2 Database License','DATABASE-LICENSE.txt','10.5281/zenodo.17296666','CC BY 4.0','ChEBI release 258','10.25039/CIE.DS.xvudnb9b','OpenDraw-xTB','js/nmr-couplings.js'])assert(text.includes(s));
}
console.log('Ten guides, '+assets.chapters+' chapters each, '+(10*assets.screenshots)+' localized screenshots, '+assets.shared.size+' shared diagrams, document links and model notices verified.');
