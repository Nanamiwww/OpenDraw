export const MAX_TEXT = 131072;
export const NAME = 'opendraw_name_structure', ANALYZE = 'opendraw_analyze_structure', CREATE = 'opendraw_create_document';
export const sharedProperties = {
  format: { type: 'string', enum: ['smiles', 'mol', 'sdf'], description: 'Inline single-record format. An SDF ends with $$$$.' },
  structure: { type: 'string', minLength: 1, maxLength: MAX_TEXT, description: 'Chemical data itself. SMILES must be a single plain SMILES without a title or CXSMILES extension.' },
};
export const toolDefinitions = [
  [NAME, 'Name one chemical record in Chinese and English using the desktop naming rules. Biochemical mode uses the sugar, amino acid, peptide, nucleoside and nucleotide nomenclature. Unavailable names have individual reasons.', {
    ...sharedProperties, mode: { type: 'string', enum: ['systematic', 'biochemical'], default: 'systematic' },
  }],
  [ANALYZE, 'Calculate the total composition, molecular masses and available structure identifiers for the atoms as drawn. The formula is isotope-aware; charge is reported separately. A null identifier means it cannot represent the record faithfully.', sharedProperties],
  [CREATE, 'Create an editable OpenDraw drawing. Returns the native document JSON including imported SDF data fields; serialize the document object as a .chemdoc file to open it in OpenDraw.', sharedProperties],
].map(([name, description, properties]) => ({
  name, description,
  inputSchema: { type: 'object', properties, required: ['format', 'structure'], additionalProperties: false },
  annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
}));
