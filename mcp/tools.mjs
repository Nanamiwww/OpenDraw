export const MAX_TEXT = 131072;
export const BATCH = 'opendraw_name_batch', MAX_RECORDS = 16;
export const NAME = 'opendraw_name_structure', ANALYZE = 'opendraw_analyze_structure', CREATE = 'opendraw_create_document';
export const sharedProperties = {
  format: { type: 'string', enum: ['smiles', 'mol', 'sdf'], description: 'Inline single-record format. An SDF ends with $$$$.' },
  structure: { type: 'string', minLength: 1, maxLength: MAX_TEXT, description: 'Chemical data itself. SMILES must be a single plain SMILES without a title or CXSMILES extension.' },
};
const nameProperties = {
  ...sharedProperties, mode: { type: 'string', enum: ['systematic', 'biochemical'], default: 'systematic' },
};
export const toolDefinitions = [
  [NAME, 'Name one chemical record in Chinese and English using the desktop naming rules. Biochemical mode covers selected sugars, amino acids, peptides, nucleosides and nucleotides. Unavailable names have individual reasons.', nameProperties],
  [ANALYZE, 'Calculate the total composition, molecular masses and available structure identifiers for the atoms as drawn. The formula is isotope-aware; charge is reported separately. A null identifier means it cannot represent the record faithfully.', sharedProperties],
  [CREATE, 'Create an editable OpenDraw drawing. Returns the native document JSON including imported SDF data fields; serialize the document object as a .chemdoc file to open it in OpenDraw.', sharedProperties],
  [BATCH, 'Name up to 16 inline records locally in one call (131072 characters total). Each item accepts its own mode. Returns one-based indexes in input order, bilingual names or a reason for each failure. Check each row before using the results.', {
    records:{type:'array',minItems:1,maxItems:MAX_RECORDS,items:{
      type:'object',properties:nameProperties,required:['format','structure'],additionalProperties:false,
    }},
  }],
].map(([name, description, properties]) => ({
  name, description,
  inputSchema: { type: 'object', properties, required: name===BATCH?['records']:['format','structure'], additionalProperties: false },
  annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
}));
