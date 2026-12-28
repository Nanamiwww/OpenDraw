// Shared desktop / MCP result. Preparation (including RDKit stereochemistry)
// is done once per structure; neither language stands in for the other.
import { namePreparedStructure, NAMING_ENGINE, NAMING_VERSION } from './naming.js';
import {enrichLinks} from './name-ranges.js';
import { biochemicalName } from './naming-biochemical.js';
import { summarize, siFormulaText } from './chem.js';

export function bilingualName(prepared,biochemical=false,withAssignments=false) {
  const names={zh:null,en:null}, reasons={}, warnings=new Set();
  const result={names,reasons,engine:NAMING_ENGINE,ruleVersion:NAMING_VERSION};
  if (biochemical) {
    const r=biochemicalName(prepared);
    if (r.ok) { names.zh=r.zh; names.en=r.en; if(r.common&&withAssignments)result.common=r.common; }
    else reasons.zh=reasons.en=r.reason;
  } else {
    for (const lang of ['zh','en']) {
      const r=namePreparedStructure(prepared,lang,withAssignments);
      if (!r.ok) {
        reasons[lang]=r.error?'命名计算失败，请重试':r.reason;
        if (r.error) result.error=true;
        continue;
      }
      names[lang]=r.name;
      if(withAssignments && r.meta?.assignment)(result.assignments??={})[lang]=r.meta.assignment;
      for (const note of r.notes||[]) warnings.add(note);
      // Internal terminology annotations stay in the rule tests. Only report
      // actionable issues with this structure to the workbench and MCP.
    }
  }
  if(withAssignments&&!biochemical)enrichLinks(prepared.input,result,names);
  return {...result,warnings:[...warnings]};
}

export function formulaAndMass(doc) {
  const summary=summarize(doc), comp=summary?.total;
  if (!comp || summary.errors.length || comp.unknown.length) return {};
  const isotopes=[...comp.isoMass];
  for (const tag of comp.isoMissing) {
    const m=/^(\d+)([A-Za-z]+)$/.exec(tag);
    if (!m) return {};
    isotopes.push({iso:Number(m[1]),el:m[2]});
  }
  return {
    formula:siFormulaText(comp.counts,isotopes), charge:comp.charge,
    monoisotopicMass:Number.isFinite(summary.masses.exact)?summary.masses.exact:null,
  };
}
