// The two bundled libraries have distinct jobs. RDKit writes the drawing
// identifier. The worker decodes a supplied Standard InChI and independently
// calculates its key. Never substitute the decoder's normalized structure
// or a matching key for an exact round trip of the complete identifier.
export const inchiEngines=Object.freeze({
  reader:'inchi-js 0.2.0',readerInchi:'1.07.5',
  writer:'RDKit.js',rdkit:'2026.09.3',writerInchi:'1.07.3',
});
export const standardInchi=value=>typeof value==='string'&&/^InChI=1S\/[\x21-\x7e]+$/.test(value);
export const standardKey=value=>typeof value==='string'&&/^[A-Z]{14}-[A-Z]{8}SA-[A-Z]$/.test(value);
