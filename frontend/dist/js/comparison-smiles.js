// Comparison only. Call with a disposable, sanitized RDKit molecule
// already read with removeHs. Never change the editor or an export graph.
export const explicitH=s=>s.includes('[H]');
const options='{"removeDefiningBondStereo":true,"removeIsotopes":false,"removeHydrides":false}';
export function comparisonSmiles(m){
  const s=m.get_smiles();
  // A terminal CH2 can retain a stereo-defining [H] even with equivalent
  // substituents, sometimes without a slash. Ask RDKit to reassign stereo:
  // removing slashes in text would lose E/Z in adjacent double bonds.
  if(!explicitH(s))return s;
  m.remove_hs_in_place(options);
  return m.get_smiles();
}
