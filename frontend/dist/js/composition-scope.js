// A page is not a molecule. A disconnected record is considered one
// formula unit only with a matched declaration or explicit balanced ions.
import { summarize, mergeCompositions, masses, elementalAnalysis, analyze, composition } from './chem.js';
import { recordSolvate, parseSolvate, conflictingSolvateRecord } from './solvate.js';
import { recordDeclaration } from './record-declarations.js';
import { namingInputGroup } from './namer.js';
import { nameStructure } from './naming.js';

export function recordUnit(doc,frags){
  if(!frags.length)return null;
  const rec=doc.fragmentRecord(frags[0]),record=doc.records.get(rec);
  if(frags.length===1 && !recordSolvate(record)&&!recordDeclaration(record))return {units:1};
  if(!record||frags.length>24 || frags.some(f=>doc.fragmentRecord(f)!==rec))return null;
  const ids=frags.flat();
  if(conflictingSolvateRecord(doc,ids)||ids.some(id=>doc.atoms.get(id)?.rec!=null&&doc.atoms.get(id).rec!==rec))return null;
  const claim=recordDeclaration(record),solvate=recordSolvate(record);
  if(claim?.invalid||claim?.field==='OPENDRAW_OCCUPANCY')return null;
  if(doc.recordFragments(rec).flat().length!==ids.length){
    return frags.length===1&&!solvate&&!claim?{units:1}:null;
  }
  if(solvate || claim?.field==='OPENDRAW_COCRYSTAL'){
    // Reuse the engine's exact component, isotope and ratio checks. Never
    // infer missing solvent copies. Fractional hydrates use an integer unit.
    if(ids.length>320 || frags.length<2)return null;
    try{
      const prepared=namingInputGroup(doc,{rec,frags});
      if(!prepared.input || !nameStructure(prepared.input,'en').ok)return null;
      return {units:solvate?parseSolvate(solvate).hosts:1,declared:true};
    }catch{return null;}
  }
  if(frags.length===1)return {units:1};
  const charges=frags.map(f=>composition(doc,f).charge);
  if(charges.some(q=>!q)||charges.reduce((a,b)=>a+b,0)!==0)return null;
  return {units:1,declared:true};
}

export function inspectorScope(doc,ids=null){
  const frags=doc.fragments(ids),nf=frags.length;
  const unit=recordUnit(doc,frags);
  if(!unit)return {nf,frags};
  return {nf,frags,unit,sum:summarize(doc,ids)};
}

// Standalone ratio worksheet. It does not mutate a record, its charge,
// its SDF fields, or the stoichiometry used for a reaction.
export function ratioComposition(doc,frags,coeffs){
  if(frags.length<2||frags.length>24||coeffs.length!==frags.length||
     coeffs.some(n=>!Number.isInteger(n)||n<1||n>99))return null;
  const an=analyze(doc);
  if(frags.flat().some(id=>!doc.atoms.has(id)||an.info.get(id)?.err))return null;
  const comps=frags.map(f=>composition(doc,f));
  if(comps.some(c=>c.unknown.length||c.isoMissing.length))return null;
  const total=mergeCompositions(comps.flatMap((c,i)=>Array(coeffs[i]).fill(c)));
  if(!Number.isFinite(masses(total).mw))return null;
  return {total,masses:masses(total),ea:elementalAnalysis(total)};
}
