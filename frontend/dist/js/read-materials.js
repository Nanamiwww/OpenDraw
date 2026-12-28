import {parseSmiles} from './smiles.js';
import {hasSingleOpenValence} from './naming-spin-r22.js';
// Common unambiguous whole names. These are not substring replacements.
const trichloro='c1c(Cl)cc(Cl)cc1Cl';
const pentachloro='c1c(Cl)c(Cl)c(Cl)c(Cl)c1Cl';
const aliases=new Map([
  ['DABNA-1','C1(=CC=CC=C1)N1C=2C=CC=CC2B2C3=C1C=CC=C3N(C=3C=CC=CC23)C2=CC=CC=C2'],
  ['DOBNA','C1=CC=CC=2OC=3C=CC=C4OC=5C=CC=CC5B(C34)C12'],
  ['4CZIPN','C1=CC=CC=2C3=CC=CC=C3N(C12)C1=C(C#N)C(=C(C(=C1C#N)N1C2=CC=CC=C2C=2C=CC=CC12)N1C2=CC=CC=C2C=2C=CC=CC12)N1C2=CC=CC=C2C=2C=CC=CC12'],
  ['TTM-1CZ','[C](c1c(Cl)cc(Cl)cc1Cl)(c1c(Cl)cc(Cl)cc1Cl)c1c(Cl)cc(-n2c3ccccc3c3ccccc32)cc1Cl'],
  ['TTM','[C]('+trichloro+')('+trichloro+')'+trichloro],
  ['PTM','[C]('+pentachloro+')('+pentachloro+')'+pentachloro],
  ['TEMPO','CC1(C)CCCC(C)(C)N1[O]'],
  ['4-OH-TEMPO','CC1(C)CC(O)CC(C)(C)N1[O]'],
  ['4-OXO-TEMPO','CC1(C)CC(=O)CC(C)(C)N1[O]'],
  ['PROXYL','CC1(C)CCC(C)(C)N1[O]']
]);
export async function materialStructure(name,parse){
  const word=name.trim(),s=aliases.get(word.toUpperCase());
  if(s)return {smiles:s,source:'material',ambiguous:false};
  const {spinStructure}=await import('./naming-radicals.js');
  const state=spinStructure(word);
  if(state)return {smiles:state,source:'radical',ambiguous:false};
  let en;
  if(word.endsWith('自由基')){
    const {translateSpin}=await import('./name-zh.js');
    try{en=translateSpin(word);}catch(e){if(!e.invalidName)throw e;}
  }else if(/yl(?: radical|\s*\(radical\))$/i.test(word))en=word.replace(/(?: radical|\s*\(radical\))$/i,'');
  if(!en)return null;
  const result=await parse(en);
  // Do not accept a neutral closed-shell homonym, disconnected salts or
  // warning-bearing parses as single-electron structures.
  if(!result?.smiles||result.ambiguous||result.smiles.includes('.'))return null;
  try{
    if(!hasSingleOpenValence(parseSmiles(result.smiles)))return null;
  }catch{return null;}
  return {...result,source:'radical'};
}
