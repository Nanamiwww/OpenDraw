export const FROM_NAME = 'opendraw_structure_from_name';
export const MAX_TEXT = 131072;
export const BATCH = 'opendraw_name_batch', MAX_RECORDS = 16;
export const NAME = 'opendraw_name_structure', ANALYZE = 'opendraw_analyze_structure', CREATE = 'opendraw_create_document';
export const sharedProperties = {
  format: { type: 'string', enum: ['smiles', 'mol', 'sdf'], description: 'Inline single-record format. An SDF ends with $$$$.' },
  structure: { type: 'string', minLength: 1, maxLength: MAX_TEXT, description: 'Up to 131072 UTF-16 code units for MOL or SDF and 4096 for SMILES. SMILES must be a single plain SMILES without a title or CXSMILES extension.' },
};
const nameProperties = {
  ...sharedProperties, mode: { type: 'string', enum: ['systematic', 'biochemical'], default: 'systematic' },
};
const output = {type:'string',enum:['document','chemdoc'],default:'document',
  description:'Use chemdoc for saving. It returns validated native file text in chemdoc instead of a bare document. The default preserves the existing API.'};
export const ANALYSIS_BATCH = 'opendraw_analyze_batch', INVERSE_BATCH = 'opendraw_structures_from_names';
export const PHOTO_BATCH = 'opendraw_spectra_batch', RXN_BATCH = 'opendraw_reactions_batch';
export const tasks = ['names','properties','hrms','isotopes','descriptors','aqueous','nmr','svg'];
const records = (properties, required) => ({
  type:'array', minItems:1, maxItems:MAX_RECORDS, items:{type:'object',properties,required,additionalProperties:false},
});
const spectrum = {
  type:'array', minItems:4, maxItems:40000, items:{type:'number'},
  description:'Flat alternating wavelength (nm), signal pairs. Use 2 to 20000 pairs with strictly increasing or decreasing wavelength.',
};
export const toolDefinitions = [
  [NAME, 'Name one chemical record in Chinese and English using the desktop naming rules. Biochemical mode covers selected sugars, amino acids, peptides, lipids, nucleosides and nucleotides. Unavailable names have individual reasons.', nameProperties],
  [ANALYZE, 'Calculate the total composition, molecular masses and available structure identifiers for the atoms as drawn. The formula is isotope-aware; charge is reported separately. A null identifier means it cannot represent the record faithfully.', sharedProperties],
  [CREATE, 'Create an editable OpenDraw drawing with imported SDF fields. For a file, request output=chemdoc and save the returned chemdoc string verbatim as UTF-8. The default document object is for inspection.', {...sharedProperties,output}],
  [BATCH, 'Name up to 16 inline records locally in one call (131072 UTF-16 code units total). Each item accepts its own mode. Returns one-based indexes in input order, bilingual names or a reason for each failure. Check each row before using the results.', {
    records:{type:'array',minItems:1,maxItems:MAX_RECORDS,items:{
      type:'object',properties:nameProperties,required:['format','structure'],additionalProperties:false,
    }},
  }],
  [FROM_NAME, 'Draw one unambiguous Chinese or English chemical name offline. Returns a 2D MOL block or SDF with mol=null for record fields, composition and available identifiers. Enhanced stereo groups use V3000 without plain SMILES or InChI. No external lookup or CAS registry. Unresolved or ambiguous names return an error.', {
    output,
    name: {type:'string',minLength:1,maxLength:512,description:'One chemical name of at most 512 UTF-16 code units including locants and stereodescriptors, e.g. 2-(乙酰氧基)苯甲酸.'},
  }],
  [ANALYSIS_BATCH, 'Analyze inline chemical records. Select tasks for bilingual names, composition, calculated HRMS ions, resolved isotope peaks, RDKit descriptors, aqueous estimates, predicted 1H/13C shifts or SVG. Check svgStatus and partial rows. Rendering does not establish valid composition. Up to 16 records and 131072 UTF-16 code units in total.', {
    records:records(nameProperties,['format','structure']),
    tasks:{type:'array',items:{type:'string',enum:tasks},minItems:1,maxItems:tasks.length,uniqueItems:true,default:['names','properties','hrms']},
    solvent:{type:'string',enum:['CDCl3','DMSO-d6'],description:'Optional solvent for both nuclei. Omit for unadjusted shifts.'},
    resolvingPower:{type:'number',minimum:1000,maximum:5000000,default:60000},
    isotopeIon:{type:'string',enum:['default','[M-H]-'],default:'default',
      description:'For isotopes only. Default uses the given charge or [M+H]+. Request [M-H]- for a neutral composition with an unlabelled H or explicit 1H.'},
  }],
  [INVERSE_BATCH, 'Resolve up to 16 inline Chinese or English names (up to 512 UTF-16 code units each) offline into editable MOL, SDF or OpenDraw structures. Returns a success or a reason at each one-based index.', {
    output,
    names:{type:'array',minItems:1,maxItems:MAX_RECORDS,items:{type:'string',minLength:1,maxLength:512}},
  }],
  [PHOTO_BATCH, 'Analyze emission spectra in air wavelength (nm), optionally paired with absorption spectra. Returns peaks, FWHM, area, centroid, CIE 1931 x,y and Stokes shift for unambiguous maxima. Use one consistent signal unit per emission spectrum. A negative corrected signal suppresses centroid and chromaticity. See negativeDetails. Maximum 40000 pairs per call.', {
    records:records({emission:spectrum,absorption:spectrum,unit:{type:'string',enum:['energy','photon'],default:'energy'},
      baseline:{type:'number',description:'Constant subtracted from the emission signal only.',default:0}},['emission']),
  }],
  [RXN_BATCH, 'Check up to 16 single RXN records or reaction SMILES, 131072 UTF-16 code units in total (A>agents>B; multiple steps allowed). Returns participants, normalized RXN, 1:1 element and charge balance and changes at supplied atom maps only. Check mappingStatus for missing comparisons. No mechanism inference or database access.', {
    records:records({format:{type:'string',enum:['rsmi','rxn']},
      reaction:{type:'string',minLength:1,maxLength:MAX_TEXT}},['format','reaction']),
  }],
].map(([name, description, properties]) => ({
  name, description,
  inputSchema: { type: 'object', properties, required: properties.name?['name']:properties.names?['names']:properties.records?['records']:['format','structure'], additionalProperties: false },
  annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
}));
