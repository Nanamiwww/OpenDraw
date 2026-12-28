// Use the forward readers' stereo templates in both directions. Each
// parser consumes the complete word. Bare sugar/peptide abbreviations
// alone do not determine a molecular structure.
import { steroidStructure } from './naming-steroids.js';
import { peptideStructure } from './naming-biochemical.js';
import { sugarStructure } from './naming-carbohydrates.js';
import { nucleotideStructure } from './naming-nucleosides.js';

export function simpleBiochemicalStructure(raw) {
  if(/甾|酮|雌|胆|孕|皮质醇|可的松|泼尼松|麦角固醇/.test(raw)){
    const s=steroidStructure(raw);if(s)return s;
  }
  if(/糖|环糊精/.test(raw)){
    const sugar=sugarStructure(raw);if(sugar)return sugar;
  }
  if(/苷/.test(raw)){
    const name=raw.replace(/'/g,'′').replace(/N([246])(?=[,-])/g,(_,n)=>'N'+'⁰¹²³⁴⁵⁶'[+n]);
    const nucleotide=nucleotideStructure(name);if(nucleotide)return nucleotide;
  }
  if(/氨|脯|酰胺|酪|甲硫/.test(raw))return peptideStructure(raw.replaceAll('天冬','门冬'));
  return null;
}
