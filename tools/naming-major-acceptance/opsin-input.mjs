import { executionState } from './result-contract.mjs';
const own = (o, k) => !!o && Object.hasOwn(o, k);
const nameOf = value => typeof value === 'string' ? value : value?.name;

// Supported: actual unified run rows (languages.en.result), legacy direct
// run rows (languages.en.ok), oracle manifests, or the explicit v1 schema.
// observed is always labelled baseline, never silently called candidate.
export function selectOpsinEntries(source) {
  const rows = Array.isArray(source) ? source : source?.rows || source?.cases;
  if (!Array.isArray(rows) || !rows.length) throw Error('OPSIN input needs nonempty rows/cases');
  const entries = [], selection = [], ids = new Set();
  for (const row of rows) {
    if (!row || typeof row !== 'object' || typeof row.id !== 'string' || !row.id || ids.has(row.id)) throw Error('OPSIN row id is missing or duplicated');
    ids.add(row.id);
    if (row.split === 'holdout') throw Error('Must not expose sealed holdout ' + row.id);
    const smiles = row.input?.smiles || row.smiles || row.input?.canonical || row.canonical;
    if (typeof smiles !== 'string' || !smiles.trim()) throw Error(row.id + ': missing concrete target structure');
    const en = row.languages?.en;
    const explicit = source?.schemaVersion === 'opendraw.opsin-input.v1';
    let actual, actualProvided = false, schema, notExecuted = false;
    if (en && own(en, 'result')) { schema = 'unified-run'; actual = en.result; actualProvided = true; }
    else if (en && own(en, 'ok')) { schema = 'legacy-direct-run'; actual = en; actualProvided = true; }
    else if (explicit && own(row, 'actual')) { schema = 'explicit-v1'; actual = row.actual; actualProvided = true; }
    else if (en?.executed === false) { schema = 'unified-not-executed'; notExecuted = true; }
    else if (!en && row.languagePlan?.en) schema = 'oracle-manifest';
    else throw Error(row.id + ': unknown result schema; candidate output was not extracted');
    if (explicit && own(row, 'actual') && en) throw Error(row.id + ': ambiguous candidate fields');
    const candidates = [row.languagePlan?.en?.normativeExpected?.name, explicit ? nameOf(row.independentExpected) : undefined, en?.expected, row.en?.name].filter(x => x != null);
    if (candidates.some(x => typeof x !== 'string' || !x.trim()) || new Set(candidates).size > 1) throw Error(row.id + ': ambiguous/invalid expected name');
    const expected = candidates[0] || null;
    const baseline = row.baseline?.en || row.observed?.en || (explicit ? row.baseline : null);
    const note = { id: row.id, schema, actualProvided, notExecuted, actualState: null, hasExpected: !!expected, baselineNamed: false, actualNamed: false };
    if (expected) entries.push({ id: row.id, kind: 'independent-expected', name: expected, smiles });
    if (actualProvided) {
      const state = executionState(actual); note.actualState = state;
      if (state !== 'complete') throw Error(row.id + ': incomplete candidate result: ' + state);
      if (en?.executed === false) throw Error(row.id + ': not-executed row contains a candidate result');
      if (actual.ok) { entries.push({ id: row.id, kind: 'candidate-output', name: actual.name, smiles }); note.actualNamed = true; }
      else note.actualRefusal = actual.reason;
    }
    if (baseline != null) {
      if (executionState(baseline) !== 'complete') throw Error(row.id + ': incomplete baseline result');
      if (baseline.ok) { entries.push({ id: row.id, kind: 'baseline-output', name: baseline.name, smiles }); note.baselineNamed = true; }
      else note.baselineRefusal = baseline.reason;
    }
    selection.push(note);
  }
  return { entries, selection, schemaVersion: 'opendraw.opsin-selection.v2', counts: {
    rows: rows.length, expectedNames: entries.filter(x => x.kind === 'independent-expected').length,
    candidateNames: entries.filter(x => x.kind === 'candidate-output').length,
    baselineNames: entries.filter(x => x.kind === 'baseline-output').length,
    candidateResults: selection.filter(x => x.actualProvided).length,
    candidateRefusals: selection.filter(x => x.actualRefusal).length,
    explicitlyNotExecuted: selection.filter(x => x.notExecuted).length,
    oracleOnlyRows: selection.filter(x => x.schema === 'oracle-manifest').length,
  }};
}
