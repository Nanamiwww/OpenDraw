// Valence electrons actually used in the pinned GFN2 basis, not the
// atomic number or a proposed oxidation state. Coordinate-only examples
// have a separate experimental path and never enter ETKDG or the archive.
export const mainGroup=Object.freeze({H:1,B:3,C:4,N:5,O:6,F:7,Si:4,P:5,S:6,Cl:7,Ge:4,As:5,Se:6,Br:7,Sn:4,Te:6,I:7});
export const coordinateMetals=Object.freeze({Fe:8,Co:9,Ni:10,Cu:11,Zn:2,Ru:8,Pd:10,Ag:11,Ir:9,Pt:10,Au:11});
export const hasMetal=model=>!!model?.atoms?.some(a=>Object.hasOwn(coordinateMetals,a[0]));
export const orbitalValence=Object.freeze({...mainGroup,...coordinateMetals});
