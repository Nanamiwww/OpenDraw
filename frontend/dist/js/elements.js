// Element data. Average weights from RDKit's table; monoisotopic masses from
// NIST atomic-mass evaluation for common elements (RDKit values otherwise).
import { ISOTOPES } from './isotopes.js';
const RAW = [
  ['H',1,1.008,1.00782503207],
  ['He',2,4.003,4.00260325415],
  ['Li',3,6.941,7.01600455],
  ['Be',4,9.012,9.0121822],
  ['B',5,10.812,11.0093054],
  ['C',6,12.011,12.0],
  ['N',7,14.007,14.0030740048],
  ['O',8,15.999,15.99491461956],
  ['F',9,18.998,18.99840322],
  ['Ne',10,20.18,19.9924401754],
  ['Na',11,22.99,22.9897692809],
  ['Mg',12,24.305,23.9850417],
  ['Al',13,26.982,26.98153863],
  ['Si',14,28.086,27.9769265325],
  ['P',15,30.974,30.97376163],
  ['S',16,32.067,31.972071],
  ['Cl',17,35.453,34.96885268],
  ['Ar',18,39.948,39.9623831225],
  ['K',19,39.098,38.96370668],
  ['Ca',20,40.078,39.96259098],
  ['Sc',21,44.956,44.9559119],
  ['Ti',22,47.867,47.9479463],
  ['V',23,50.944,50.9439595],
  ['Cr',24,51.996,51.9405075],
  ['Mn',25,54.938,54.9380451],
  ['Fe',26,55.845,55.9349375],
  ['Co',27,58.933,58.933195],
  ['Ni',28,58.693,57.9353429],
  ['Cu',29,63.546,62.9295975],
  ['Zn',30,65.39,63.9291422],
  ['Ga',31,69.723,68.9255736],
  ['Ge',32,72.61,73.9211778],
  ['As',33,74.922,74.9215965],
  ['Se',34,78.96,79.9165213],
  ['Br',35,79.904,78.9183371],
  ['Kr',36,83.8,83.911507],
  ['Rb',37,85.468,84.911789738],
  ['Sr',38,87.62,87.9056121],
  ['Y',39,88.906,88.9058483],
  ['Zr',40,91.224,89.9047044],
  ['Nb',41,92.906,92.9063781],
  ['Mo',42,95.94,97.9054082],
  ['Tc',43,98,96.90636],
  ['Ru',44,101.07,101.9043493],
  ['Rh',45,102.906,102.905504],
  ['Pd',46,106.42,105.903486],
  ['Ag',47,107.868,106.905097],
  ['Cd',48,112.412,113.9033585],
  ['In',49,114.818,114.903878],
  ['Sn',50,118.711,119.9021947],
  ['Sb',51,121.76,120.9038157],
  ['Te',52,127.6,129.9062244],
  ['I',53,126.904,126.904473],
  ['Xe',54,131.29,131.9041535],
  ['Cs',55,132.905,132.905451933],
  ['Ba',56,137.328,137.9052472],
  ['La',57,138.906,138.9063533],
  ['Ce',58,140.116,139.90543],
  ['Pr',59,140.908,140.90765],
  ['Nd',60,144.24,141.90772],
  ['Pm',61,145,144.91274],
  ['Sm',62,150.36,151.91973],
  ['Eu',63,151.964,152.9212303],
  ['Gd',64,157.25,157.9241039],
  ['Tb',65,158.925,158.9253468],
  ['Dy',66,162.5,163.92917],
  ['Ho',67,164.93,164.93032],
  ['Er',68,167.26,165.93029],
  ['Tm',69,168.934,168.93421],
  ['Yb',70,173.04,173.93886],
  ['Lu',71,174.967,174.9407718],
  ['Hf',72,178.49,179.94655],
  ['Ta',73,180.948,180.9479958],
  ['W',74,183.84,183.9509312],
  ['Re',75,186.207,186.9557531],
  ['Os',76,190.23,191.9614807],
  ['Ir',77,192.217,192.9629264],
  ['Pt',78,195.078,194.9647911],
  ['Au',79,196.967,196.9665687],
  ['Hg',80,200.59,201.970643],
  ['Tl',81,204.383,204.9744275],
  ['Pb',82,207.2,207.9766521],
  ['Bi',83,208.98,208.9803987],
  ['Po',84,209,208.98243],
  ['At',85,210,209.98714],
  ['Rn',86,222,210.9906],
  ['Fr',87,223,223.01973],
  ['Ra',88,226,223.0185],
  ['Ac',89,227,227.02775],
  ['Th',90,232.038,232.03805],
  ['Pa',91,231.036,231.03588],
  ['U',92,238.029,238.05078],
  ['Np',93,237,236.04657],
  ['Pu',94,244,238.04955],
  ['Am',95,243,241.05682],
  ['Cm',96,247,243.06138],
  ['Bk',97,247,247.0703],
  ['Cf',98,251,249.07485],
  ['Es',99,252,252.08298],
  ['Fm',100,257,257.0951],
  ['Md',101,258,258.09843],
  ['No',102,259,259.10103],
  ['Lr',103,262,262.10963],
  // Superheavy elements have no natural average. These representative
  // masses use the same convention and data as the bundled RDKit.
  ['Rf',104,267,267.12153], ['Db',105,268,268.12545],
  ['Sg',106,269,271.13347], ['Bh',107,270,270.13362],
  ['Hs',108,269,269.13406], ['Mt',109,278,278.15481],
  ['Ds',110,281,281.16206], ['Rg',111,281,281.16537],
  ['Cn',112,285,285.17411], ['Nh',113,284,284.17873],
  ['Fl',114,289,289.19042], ['Mc',115,288,288.19274],
  ['Lv',116,293,293.20449], ['Ts',117,292,292.20746], ['Og',118,294,294.21392]
];

// isotope masses: the NIST table RDKit carries (isotopes.js, generated)

const VALENCES = {"H": [1], "B": [3], "C": [4], "N": [3], "O": [2], "F": [1], "Si": [4], "P": [3, 5], "S": [2, 4, 6], "Cl": [1, 3, 5, 7], "Br": [1, 3, 5, 7], "I": [1, 3, 5, 7], "Se": [2, 4, 6], "Te": [2, 4, 6], "As": [3, 5], "Ge": [4], "Sn": [4], "Li": [1], "Na": [1], "K": [1], "Mg": [2], "Al": [3], "Ga": [3], "Sb": [3, 5], "At": [1], "Xe": [0]};
const GROUPS = {"H": 1, "Li": 1, "Na": 1, "K": 1, "Rb": 1, "Cs": 1, "Be": 2, "Mg": 2, "Ca": 2, "Sr": 2, "Ba": 2, "B": 13, "Al": 13, "Ga": 13, "In": 13, "Tl": 13, "C": 14, "Si": 14, "Ge": 14, "Sn": 14, "Pb": 14, "N": 15, "P": 15, "As": 15, "Sb": 15, "Bi": 15, "O": 16, "S": 16, "Se": 16, "Te": 16, "F": 17, "Cl": 17, "Br": 17, "I": 17, "At": 17, "He": 18, "Ne": 18, "Ar": 18, "Kr": 18, "Xe": 18};
const COLORS = {"H": "#555555", "C": "#1a1a1a", "N": "#2347d6", "O": "#d8231d", "F": "#2b9a3a", "Cl": "#1f9437", "Br": "#9a3412", "I": "#7e22ce", "S": "#b08900", "P": "#d26a00", "B": "#c05b5b", "Si": "#80683f", "Se": "#b45309", "Li": "#7c3aed", "Na": "#7c3aed", "K": "#7c3aed", "Mg": "#15803d", "Fe": "#b45309", "Cu": "#b45309", "Zn": "#64748b", "Pd": "#0f766e", "Pt": "#0f766e", "Au": "#a16207", "Ag": "#64748b", "Sn": "#64748b", "Ir": "#0f766e", "Ru": "#0f766e", "Rh": "#0f766e", "Ni": "#15803d", "Co": "#1d4ed8", "Gd": "#0e7490", "Eu": "#0e7490", "Tb": "#0e7490", "Lu": "#0e7490"};

export const ELEMENTS = {};
export const SYMBOLS = [];
for (const [sym, z, avg, mono0] of RAW) {
  // monoisotopic mass: the most abundant isotope's mass from the isotope table
  // where the element has natural isotopes (the list above for the others)
  let mono = mono0, best = 0;
  for (const t of Object.values(ISOTOPES[sym] || {})) if (t.abundance > best) { best = t.abundance; mono = t.mass; }
  ELEMENTS[sym] = { sym, z, avg, mono, valences: VALENCES[sym] || null, group: GROUPS[sym] || 0, color: COLORS[sym] || '#3f3f46' };
  SYMBOLS.push(sym);
}
// Deuterium / tritium are handled as hydrogen isotopes.
export const PSEUDO = { D: { el: 'H', iso: 2 }, T: { el: 'H', iso: 3 } };

// The largest mass number an atom can hold. Every way in (MOL / SDF, SMILES,
// a typed label, a document or clipboard) takes 1–MAX_ISO as written and
// keeps it through saving, copying and export; a mass number with no isotope
// data (e.g. 500C) stays as written and only the mass calculations refuse it.
// A larger one is not read as an isotope at all (see molfile.js, abbrev.js,
// model.js) – never cut down to another number.
export const MAX_ISO = 999;
// All input paths must agree with the native document's lossless limits.
export const MAX_ATOM_CHARGE = 8, MAX_ATOM_H = 12;

export function isElement(sym) { return Object.prototype.hasOwnProperty.call(ELEMENTS, sym); }
export function elementColor(sym) { return (ELEMENTS[sym] && ELEMENTS[sym].color) || '#3f3f46'; }
export function atomicNumber(sym) { return ELEMENTS[sym] ? ELEMENTS[sym].z : 0; }
export function symbolOf(z) { return SYMBOLS[z - 1] || '*'; }
// the mass of one isotope, or null when there is no such isotope in the table
// (never the mass number in its place)
export function isotopeMass(sym, iso) {
  const t = ISOTOPES[sym]?.[iso];
  return t ? t.mass : null;
}
// Periodic table layout (period, group) for the element picker.
export const PERIODIC_LAYOUT = [
  ['H',1,1],['He',1,18],
  ['Li',2,1],['Be',2,2],['B',2,13],['C',2,14],['N',2,15],['O',2,16],['F',2,17],['Ne',2,18],
  ['Na',3,1],['Mg',3,2],['Al',3,13],['Si',3,14],['P',3,15],['S',3,16],['Cl',3,17],['Ar',3,18],
  ['K',4,1],['Ca',4,2],['Sc',4,3],['Ti',4,4],['V',4,5],['Cr',4,6],['Mn',4,7],['Fe',4,8],['Co',4,9],['Ni',4,10],['Cu',4,11],['Zn',4,12],['Ga',4,13],['Ge',4,14],['As',4,15],['Se',4,16],['Br',4,17],['Kr',4,18],
  ['Rb',5,1],['Sr',5,2],['Y',5,3],['Zr',5,4],['Nb',5,5],['Mo',5,6],['Tc',5,7],['Ru',5,8],['Rh',5,9],['Pd',5,10],['Ag',5,11],['Cd',5,12],['In',5,13],['Sn',5,14],['Sb',5,15],['Te',5,16],['I',5,17],['Xe',5,18],
  ['Cs',6,1],['Ba',6,2],['La',6,3],['Hf',6,4],['Ta',6,5],['W',6,6],['Re',6,7],['Os',6,8],['Ir',6,9],['Pt',6,10],['Au',6,11],['Hg',6,12],['Tl',6,13],['Pb',6,14],['Bi',6,15],['Po',6,16],['At',6,17],['Rn',6,18],
  ['Fr',7,1],['Ra',7,2],['Ac',7,3],
  ['Rf',7,4],['Db',7,5],['Sg',7,6],['Bh',7,7],['Hs',7,8],['Mt',7,9],['Ds',7,10],['Rg',7,11],['Cn',7,12],['Nh',7,13],['Fl',7,14],['Mc',7,15],['Lv',7,16],['Ts',7,17],['Og',7,18],
  ['Ce',9,4],['Pr',9,5],['Nd',9,6],['Pm',9,7],['Sm',9,8],['Eu',9,9],['Gd',9,10],['Tb',9,11],['Dy',9,12],['Ho',9,13],['Er',9,14],['Tm',9,15],['Yb',9,16],['Lu',9,17],
  ['Th',10,4],['Pa',10,5],['U',10,6],['Np',10,7],['Pu',10,8],['Am',10,9],['Cm',10,10],['Bk',10,11],['Cf',10,12],['Es',10,13],['Fm',10,14],['Md',10,15],['No',10,16],['Lr',10,17],
];
