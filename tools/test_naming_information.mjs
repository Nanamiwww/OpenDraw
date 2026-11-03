import assert from 'node:assert/strict';
import { atomInformation, foldHydrogenInformation, createAtomOwnership, numericLocant, elementLocant, renderLocant, ChemicalInformationError } from '../frontend/dist/js/naming-contract.js';
import { nameStructure } from '../frontend/dist/js/naming.js';

let checks = 0;
function check(fn) { fn(); checks++; }
const methane = { atoms: [{ el: 'C', h: 4 }], bonds: [] };
check(() => assert.equal(nameStructure(methane).name, 'methane'));
check(() => assert.equal(nameStructure({ atoms: [{ el: 'C', h: 4, hiso: { 2: 0, 3: 0 } }], bonds: [] }).name, 'methane'));
for (const [field, values] of Object.entries({ h: [-1, 0.5, NaN, Infinity, 2 ** 32], charge: [0.5, NaN, 2 ** 32], iso: [-1, 13.5, 2 ** 32], rad: [0.5, 3] })) {
  for (const value of values) check(() => {
    const r = nameStructure({ ...methane, atoms: [{ ...methane.atoms[0], [field]: value }] });
    assert.equal(r.ok, false, `${field}=${value} must refuse rather than coerce`);
    assert.equal(r.error, undefined);
  });
}
check(() => assert.throws(() => atomInformation({ el: 'C', h: 1, hiso: { 2: 2 } }, 0), ChemicalInformationError));
check(() => assert.throws(() => atomInformation({ el: 'C', h: 1, hiso: { 1: 1 } }, 0), ChemicalInformationError));
check(() => assert.equal(nameStructure({ ...methane, cip: { atoms: [[0, 'E']] } }).ok, false));
check(() => assert.equal(nameStructure({ ...methane, cip: { atoms: [[0, 'R'], [0, 'S']] } }).ok, false));
check(() => assert.equal(nameStructure({ atoms: [{ el: 'C', h: 2 }, { el: 'C', h: 2 }], bonds: [{ a: 0, b: 1, order: 1 }, { a: 1, b: 0, order: 1 }] }).ok, false));
check(() => assert.equal(nameStructure({ atoms: [{ el: 'C', h: 2 }, { el: 'C', h: 2 }], bonds: [{ a: 0, b: 1, order: 2 }], cip: { bonds: [[0, 1, 'R']] } }).ok, false));
check(() => assert.equal(nameStructure({ atoms: [{ el: 'C', h: 2 }, { el: 'C', h: 2 }], bonds: [{ a: 0, b: 1, order: 2 }], cip: { bonds: [[0, 1, 'E'], [1, 0, 'Z']] } }).ok, false));
check(() => {
  const c = atomInformation({ el: 'C', h: 2, origin: { docId: 42 } }, 0);
  foldHydrogenInformation(c, atomInformation({ el: 'H', iso: 2, origin: { docId: 51 } }, 1));
  foldHydrogenInformation(c, atomInformation({ el: 'H', iso: 3, origin: { docId: 52 } }, 2));
  assert.equal(c.h, 4);
  assert.deepEqual(c.hiso, { 2: 1, 3: 1 });
  assert.deepEqual(c.foldedHydrogenOrigins.map((o) => [o.inputIndex, o.docId]), [[1, 51], [2, 52]]);
  assert.equal(c.origin.docId, 42);
});
check(() => {
  const r = nameStructure({ atoms: [{ el: 'C', h: 3 }, { el: 'H', iso: 2 }], bonds: [{ a: 0, b: 1, order: 1 }] });
  assert.equal(r.ok, true); assert.match(r.name, /²H/);
});
check(() => {
  const o = createAtomOwnership(3);
  o.claim(1, 'phosphorus-bridge-oxygen', [0, 2], true);
  o.claim(1, 'phosphorus-bridge-oxygen', [2, 0], true);
  assert.throws(() => o.claim(1, 'ester-oxygen', [0]), ChemicalInformationError);
  assert.throws(() => o.claim(2, 'bridge', [0], true), ChemicalInformationError);
});
check(() => {
  const locants = [elementLocant('N'), elementLocant('N', { primes: 1 }), elementLocant('N', { superscript: 2 }), numericLocant(2)];
  assert.deepEqual(locants.map(renderLocant), ['N', 'N′', 'N²', '2']);
  assert.equal(new Set(locants.map(renderLocant)).size, 4);
  assert.equal(renderLocant(elementLocant('N', { primes: 1, superscript: 1 })), 'N′¹');
});
console.log(JSON.stringify({ suite: 'chemical-information-contract', checks, failures: 0 }));
