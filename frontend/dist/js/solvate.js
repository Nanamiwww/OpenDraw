// An SDF field is an explicit claim about the whole record. The engine
// checks the declared solvent and stoichiometry against the actual graphs.
export const SOLVATE_FIELD = 'OPENDRAW_SOLVATE';
const chain = (atoms, orders = []) => ({
  atoms: atoms.map(([element, h]) => [element, h, 0]),
  bonds: orders.map((order, i) => [i, i + 1, order]),
});
export const SOLVENTS = new Map([
  ['water', { zh: '水', graph: chain([['O', 2]]) }],
  ['methanol', { zh: '甲醇', graph: chain([['C', 3], ['O', 1]], [1]) }],
  ['ethanol', { zh: '乙醇', graph: chain([['C', 3], ['C', 2], ['O', 1]], [1, 1]) }],
  ['acetonitrile', { zh: '乙腈', graph: chain([['C', 3], ['C', 0], ['N', 0]], [1, 3]) }],
  ['acetone', { zh: '丙酮', graph: { atoms: [['C', 3, 0], ['C', 0, 0], ['C', 3, 0], ['O', 0, 0]], bonds: [[0, 1, 1], [1, 2, 1], [1, 3, 2]] } }],
]);

export const isSolvateField = key => String(key).trim().toUpperCase() === SOLVATE_FIELD;

export function parseSolvate(value) {
  if (typeof value !== 'string') return null;
  const match = /^([a-z]+) (1[01]|[1-9])$/.exec(value);
  return match && SOLVENTS.has(match[1]) ? { solvent: match[1], count: Number(match[2]) } : null;
}

export function recordSolvate(record) {
  const entries = record?.props?.filter(([key]) => isSolvateField(key)) || [];
  if (!entries.length) return null;
  if (entries.length !== 1) return 'invalid';
  const value = entries[0][1].trim().toLowerCase().replace(/\s+/g, ' ');
  return parseSolvate(value) ? value : 'invalid';
}
