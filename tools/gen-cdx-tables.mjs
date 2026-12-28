// Build frontend/dist/js/cdx-tables.js, the numbers and names that ChemDraw's
// binary (CDX) and XML (CDXML) forms use for the same objects and properties.
// They are read from Revvity's own file library, published under the BSD
// 3-Clause licence at https://github.com/Glysade/chemdraw.
// Usage: node tools/gen-cdx-tables.mjs <checkout of that repository>
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const root = process.argv[2], dir = path.join(root, 'chemdraw'), read = (f) => fs.readFileSync(path.join(dir, f), 'utf8');
const revision = execFileSync('git', ['-C', root, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
const header = read('CDXConstants.h'), sources = fs.readdirSync(dir).filter((f) => f.endsWith('.cpp')).map(read).join('\n');

// ---- values of every enum
const values = new Map();
for (const [, name, value] of header.matchAll(/(?:#define|const\s+\w+)\s+(kCDXTag_\w+)\s*=?\s*(?:\(\w+\))?\s*(0x[\da-fA-F]+)/g)) values.set(name, Number(value));
for (const [, body] of header.matchAll(/enum\s+\w+\s*\{([\s\S]*?)\n\s*\};/g)) {
  let next = 0;
  for (let item of body.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '').split(',')) {
    item = item.replace(/^\s*#.*$/gm, '').trim();
    if (!item) continue;
    const [, name, expr] = /^(\w+)\s*(?:=\s*([\s\S]+))?$/.exec(item) || [];
    if (!name) throw new Error('Cannot read ' + item);
    if (expr) next = Function(...values.keys(), 'return (' + expr.replace(/\b(0[xX][\da-fA-F]+|\d+)[uUlL]+\b/g, '$1') + ')')(...values.values());
    values.set(name, next++);
  }
}

// ---- names of enum values in CDXML
const ENUMS = {};
for (const [, type, body] of sources.matchAll(/XMLPutEnum<(\w+)>::Value\s+\w+\[\]\s*=\s*\{([\s\S]*?)\n\};/g)) {
  ENUMS[type.replace(/^CDX/, '')] = [...body.replace(/\/\/.*$/gm, '').matchAll(/\{\s*(\w+)\s*,\s*"([^"]*)"\s*\}/g)].map(([, k, s]) => { if (!values.has(k)) throw new Error('No value for ' + k); return [values.get(k), s]; });
}
const CHARSETS = ENUMS.CharSet;
delete ENUMS.CharSet;
const FLAGS = new Set(['BondOrder', 'RectangleType', 'OvalType', 'FrameType', 'LineType', 'AminoAcidTermini', 'RxnAutonumberStyle']);

// ---- which property holds which enum, and how many bytes ChemDraw writes
const TYPE = {
  Node_Type: 'u2 NodeType', Node_LabelDisplay: 'i1 LabelDisplay', Atom_Radical: 'u1 Radical', Atom_RestrictRingBondCount: 'i1 RingBondCount',
  Atom_RestrictUnsaturatedBonds: 'i1 Unsaturation', Atom_RestrictRxnStereo: 'i1 ReactionStereo', Atom_Translation: 'i1 Translation',
  Atom_IsotopicAbundance: 'i1 Abundance', Atom_ExternalConnectionType: 'i1 ExternalConnectionType', Atom_Geometry: 'i1 AtomGeometry',
  Atom_CIPStereochemistry: 'i1 AtomCIPType', Atom_EnhancedStereoType: 'i1 EnhancedStereoType', Bond_Order: 'u2 BondOrder', Bond_Display: 'u2 BondDisplay',
  Bond_Display2: 'u2 BondDisplay', Bond_DoublePosition: 'u2 BondDoublePosition', Bond_RestrictTopology: 'u1 BondTopology',
  Bond_RestrictRxnParticipation: 'u1 BondReactionParticipation', Bond_CIPStereochemistry: 'i1 BondCIPType', Bond_Connectivity: 'u2 Connectivity',
  Justification: 'i1 TextJustification', LabelAlignment: 'u1 LabelDisplay', LabelJustification: 'i1 TextJustification', CaptionJustification: 'i1 TextJustification',
  AminoAcidTermini: 'u1 AminoAcidTermini', Graphic_Type: 'i2 GraphicType', Line_Type: 'i2 LineType', Arrow_Type: 'i2 ArrowType', Rectangle_Type: 'i2 RectangleType',
  Oval_Type: 'i2 OvalType', Orbital_Type: 'i2 OrbitalType', Bracket_Type: 'i2 BracketType', Symbol_Type: 'i2 SymbolType', Frame_Type: 'i2 FrameType', Fill_Type: 'i2 FillType',
  Arrowhead_Type: 'i2 ArrowHeadType', Arrowhead_Head: 'i2 ArrowHeadPosition', Arrowhead_Tail: 'i2 ArrowHeadPosition', Arrow_NoGo: 'i1 NoGoType',
  Bracket_Usage: 'i1 BracketUsage', Polymer_RepeatPattern: 'i1 PolymerRepeatPattern', Polymer_FlipType: 'i1 PolymerFlipType', Frag_SequenceType: 'i1 SeqType',
  ObjectTag_Type: 'u2 ObjectTagType', Positioning: 'u1 PositioningType', PageDefinition: 'u1 PageDefinition', Side: 'i2 SideType',
  Spectrum_XType: 'i2 SpectrumXType', Spectrum_YType: 'i2 SpectrumYType', Spectrum_Class: 'i2 SpectrumClass', BioShape_Type: 'i2 BioShapeType',
  GeometricFeature: 'i1 GeometricFeature', ConstraintType: 'i1 ConstraintType', RxnAutonumber_Style: 'u1 RxnAutonumberStyle',
  // numbers with a unit of their own
  RotationAngle: 'i4', ChainAngle: 'angle', PositioningAngle: 'angle', BondSpacing: 'tenth', Arc_AngularSize: 'tenth', ForegroundAlpha: 'alpha', BackgroundAlpha: 'alpha',
  LineHeight: 'height', LabelLineHeight: 'height', CaptionLineHeight: 'height', WordWrapWidth: 'width', Atom_Charge: 'charge', Bracket_RepeatCount: 'f8', RelationValue: 'f8',
  HighlightColor: 'u2', Arrow_SourceID: 'u4', Arrow_TargetID: 'u4', Curve_Type: 'i2', Uncompressed: 'i4', MajorAxis: '', LabelStyle: 'font Label', CaptionStyle: 'font Caption',
  DrawingSpaceType: 'space', Window_Position: 'pixels', Window_Size: 'pixels', ObjectTag_Value: 'tag', ChemicalPropertyType: 'types', Arrow_EquilibriumRatio: 'u2',
  // written as a plain string, without the count of formatted ranges
  Atom_GenericNickname: 'loose', Atom_AtomNumber: 'loose', Atom_ResidueID: 'loose', Name: 'loose', Sequence_Identifier: 'plain', CrossReference_Container: 'plain',
  CrossReference_Document: 'plain', CrossReference_Identifier: 'plain', CrossReference_Sequence: 'plain', LabelStyleFontName: 'str', CaptionStyleFontName: 'str',
  RepresentsProperty: 'rep', Atom_HDot: 'yes', Atom_HDash: 'yes', ChemicalPropertyIsActive: 'yes', ChemicalPropertyIsChemicallySignificant: 'yes',
  // present means yes, whatever its value
  Closed: 'has', Arrow_Dipole: 'has', Node_NeedsClean: 'has', Atom_RestrictImplicitHydrogens: 'has', Atom_AbnormalValence: 'has', Atom_RestrictRxnChange: 'has',
  SplitterPositions: 'ids', FadePercent: 'u2',
};
const COMMENT = [[/CDXStringDate|CDXDate/, 'date'], [/CDXString/, 'str'], [/CDXPoint2D/, 'p2'], [/CDXPoint3D/, 'p3'], [/CDXRectangle/, 'rect'], [/CDXObjectIDArrayWithCounts/, 'counted'],
  [/CDXObjectIDArray/, 'ids'], [/CDXObjectID/, 'u4'], [/CDXBooleanImplied/, 'yes'], [/CDXBoolean/, 'bool'], [/CDXElementList/, 'elements'], [/CDXGenericList/, 'generics'], [/CDXFormula/, 'hex'],
  [/CDXCoordinate/, 'c'], [/CDXCurvePoints3D/, 'curve3'], [/CDXCurvePoints/, 'curve'], [/CDXFontTable/, 'fonts'], [/CDXColorTable/, 'colors'], [/INT16ListWithCounts/, 'list'],
  [/FLOAT64/, 'f8'], [/UINT32/, 'u4'], [/UINT16/, 'u2'], [/UINT8/, 'u1'], [/INT32/, 'i4'], [/INT16/, 'i2'], [/INT8/, 'i1'], [/Unformatted|GZIP/, 'hex']];
const names = new Map([...sources.matchAll(/sCDXMLAttributeNames\[kCDXProp_(\w+)\]\s*=\s*"([^"]+)"/g)].map(([, k, s]) => [k, s]));
const comments = new Map([...header.matchAll(/^\s*kCDXProp_(\w+)[^\n]*?\/\/([^\n]*)$/gm)].map(([, k, s]) => [k, s]));
const PROPS = [];
for (const [k, tag] of values) {
  if (!k.startsWith('kCDXProp_')) continue;
  const key = k.slice(9), name = names.get(key);
  if (!name) { if (!TYPE[key] && !/Text|Table|RepresentsProperty/.test(key)) continue; }
  const type = TYPE[key] || (/ChemicalProperty[A-Z]/.test(key) && !comments.get(key)?.match(/\(/) ? 'str' : COMMENT.find(([re]) => re.test(/\(([^()]*)\)\s*$/.exec(comments.get(key) || '')?.[1] || ''))?.[1]);
  if (!type) { if (!/GEP|BioShape|Enzyme|Receptor|Protein|Membrane|DNA|Property_|SG_|RLogic/.test(key)) console.warn('no type:', key, comments.get(key)); continue; }
  if (type.includes(' ') && !type.startsWith('font') && !ENUMS[type.split(' ')[1]]) throw new Error('No enum ' + type);
  PROPS.push([tag, name || key, type]);
}

// ---- element names of objects
const xmlNames = new Map([...read('CDXMLNames.h').matchAll(/#define\s+(kCDXML_\w+)\s+"([^"]*)"/g)].map(([, k, s]) => [k, s]));
const ELEMENT = { Document: 'CDXML', Node: 'n', Bond: 'b', Text: 't', ReactionScheme: 'scheme', ReactionStep: 'step', NamedAlternativeGroup: 'altgroup', RegistryNumber: 'regnum' };
const OBJECTS = [];
for (const [k, tag] of values) {
  if (!k.startsWith('kCDXObj_') || k === 'kCDXObj_UnknownObject') continue;
  const key = k.slice(8), name = ELEMENT[key] || [...xmlNames.values()].find((s) => s.toLowerCase() === key.toLowerCase()) || { DocumentProperties: 'documentproperties', Property: 'property' }[key];
  if (name) OBJECTS.push([tag, name]); else console.warn('no element name:', key);
}

const js = (v) => JSON.stringify(v).replaceAll('"', "'"), rows = (list, n = 8) => { const out = []; for (let i = 0; i < list.length; i += n) out.push('  ' + list.slice(i, i + n).map((x) => js(x)).join(',') + ','); return out.join('\n'); };
const used = new Set(PROPS.map(([, , t]) => t.split(' ')[1]));
fs.writeFileSync(new URL('../frontend/dist/js/cdx-tables.js', import.meta.url), `// Generated by tools/gen-cdx-tables.mjs; do not edit.
// Object and property numbers of ChemDraw's CDX format with their CDXML names,
// taken from Revvity's ChemDraw file library (BSD 3-Clause, see THIRD_PARTY_LICENSES.txt)
// https://github.com/Glysade/chemdraw, revision ${revision}
export const OBJECTS = [
${rows(OBJECTS)}
];
// [number, name, form]: an enum is named after its size in the file
export const PROPS = [
${rows(PROPS, 5)}
];
// values that are sums of their parts
export const FLAGS = new Set(${js([...FLAGS])});
export const ENUMS = {
${Object.entries(ENUMS).filter(([k]) => used.has(k)).map(([k, list]) => `  ${k}: ${js(list)},`).join('\n')}
};
// code pages of the fonts
export const CHARSETS = [
${rows(CHARSETS, 6)}
];
`);
console.log(OBJECTS.length, 'objects,', PROPS.length, 'properties,', used.size - 1, 'enums');
