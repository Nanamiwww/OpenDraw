// Expected boundary reasons are tied to the graph's specific unsupported
// information. A crash, timeout or arbitrary refusal is not a passing case.
export function boundaryReason(id){
 const n=+id.replace('BOUND-','');
 if([1,13,40].includes(n))return /^各组分的电荷之和不为零，无法作为一个盐命名$/;
 if(n===2)return /^含中性分子与离子共存的记录（加合物、溶剂合物），本阶段暂不支持$/;
 if([3,17].includes(n))return /^含结晶水等加合物，本阶段暂不支持$/;
 const els={4:'Se',5:'Se',26:'Se',27:'Te',28:'Ge',29:'Sn',30:'As',31:'Bi',32:'Al',33:'Hg'};
 if(els[n])return new RegExp('^含不支持的元素：'+els[n]+'$');
 if([6,7].includes(n))return /^该双稠环螺合组件组合暂不支持$/;
 if([8,39].includes(n))return /^螺原子是杂原子，本阶段暂不支持$/;
 if(n===9)return /^该闭环酚氧负离子盐暂支持配平的锂、钠、钾、镁、钙及两种反离子组合$/;
 if([10,38].includes(n))return /^含自由基$/;
 if(n===11)return /^含 R 基、未知标签或无法展开的缩写$/;
 if([12,21,22,23,24,25].includes(n))return /^含本阶段不认识的无机组分$/;
 if([14,15].includes(n))return /^该复合螺环的硫氧化态暂不支持$/;
 if([16,36,37].includes(n))return /^含烯酮、烯亚胺等累积双键结构（C=C=O、C=C=N），本阶段暂不支持$/;
 // This fixture contains an intact AND group: it is retained through the
 // V3000 permutation, and the naming boundary concerns its meaning.
 if(n===18)return /^该 AND \/ OR 立体分组暂不能给出完整的相对构型名称$/;
 if(n===19)return /^该碳正离子母体本批只支持呫吨9位$/;
 if(n===34)return /^含本阶段不支持的带电原子（如碳正离子、碳负离子、氧鎓、磷鎓）$/;
 if(n===35)return /^含本阶段不支持的磷（如磷叶立德 P=C、P=N、五配位磷或带电磷氧化物）$/;
 throw Error('Missing explicit refusal reference '+id);
}
export function classify(r,row,exactName){
 if(!r||typeof r.ok!=='boolean')return 'missing';
 if(r.error)return 'exception';if(r.cancelled)return 'cancelled';
 if(r.timeout||r.retry||/超时|时间预算/.test(r.reason||''))return 'timeout-or-retry';
 if(r.ok){if(!r.name||/undefined|\bNaN\b/.test(r.name))return 'invalid-name';return row.expected==='name'?(exactName&&r.name!==exactName?'different-name':'named'):'unexpected-name';}
 return row.expected==='refuse'&&boundaryReason(row.id).test(r.reason||'')?'expected-refusal':'unexpected-refusal';
}
