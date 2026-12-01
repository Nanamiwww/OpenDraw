import assert from 'node:assert/strict';
import test from 'node:test';
import { Doc, History, definiteWedge } from '../frontend/dist/js/model.js';
import { Editor } from '../frontend/dist/js/editor.js';
import { addMolToDoc, identifiers, smilesToMol } from '../frontend/dist/js/io.js';
import { makeCdxml, makeMol, makeSmiles } from '../frontend/dist/js/exporter.js';
import { parseMolfile } from '../frontend/dist/js/molfile.js';
import { createRuntime } from './naming-major-acceptance/runtime.mjs';

await createRuntime();
const source = 'Br[C@@H](F)Cl';

function relativeDoc(origin = 'V2000') {
  const doc = new Doc();
  if (origin === 'V2000') {
    const absolute = new Doc();
    addMolToDoc(absolute, smilesToMol(source));
    const lines = makeMol(absolute).split('\n');
    lines[3] = lines[3].slice(0, 12) + '  0' + lines[3].slice(15);
    addMolToDoc(doc, parseMolfile(lines.join('\n')));
  } else {
    addMolToDoc(doc, smilesToMol(source + ' |' + origin + '1:1|'));
  }
  return doc;
}

function editor(doc) {
  const app = { doc, replaceDoc(next) { this.doc = next; } };
  app.history = new History(app);
  return Object.assign(Object.create(Editor.prototype), {
    app, requestRender() {}, selectionChanged() {}, tool: { variant: 'single' },
  });
}
const wedgeOf = doc => [...doc.bonds.values()].find(definiteWedge);

for (const origin of ['V2000', '&', 'o']) {
  test(origin + ' relative group follows an actual bond-tool edit, undo and redo', () => {
    const ed = editor(relativeDoc(origin));
    const wedge = wedgeOf(ed.doc), center = wedge.a;
    const group = ed.doc.atoms.get(center).mdlRelative;
    assert.equal(Math.sign(group), origin === 'o' ? -1 : 1);
    assert.throws(() => makeSmiles(ed.doc), /立体信息/);
    ed.begin();
    ed.modifyBond(wedge);
    ed.commit();
    assert.equal(ed.doc.atoms.get(center).mdlRelative, undefined);
    assert.equal(makeSmiles(ed.doc), 'FC(Cl)Br');
    assert.ok(!identifiers(ed.doc).relativeStereo);
    assert.doesNotMatch(makeMol(ed.doc, null, { version: 'V3000' }), /COLLECTION/);
    ed.history.undo();
    assert.equal(Math.sign(ed.doc.atoms.get(center).mdlRelative), Math.sign(group));
    assert.throws(() => makeSmiles(ed.doc), /立体信息/);
    ed.history.redo();
    assert.equal(makeSmiles(ed.doc), 'FC(Cl)Br');
  });
}

test('keyboard, eraser, endpoint deletion and merge retire only the former narrow end', () => {
  for (const edit of ['reverse', 'double', 'wavy', 'erase', 'delete-atom', 'merge']) {
    const ed = editor(relativeDoc()), b = wedgeOf(ed.doc);
    const center = b.a, end = b.b;
    ed.hover = { type: 'bond', id: b.id };
    if (edit === 'reverse') {
      ed.hoverKey({ key: b.stereo === 'wedge' ? 'w' : 'h' });
      assert.equal(b.a, end);
      assert.equal(ed.doc.atoms.get(end).mdlRelative, undefined);
    } else if (edit === 'double' || edit === 'wavy') {
      ed.hoverKey({ key: edit === 'double' ? '2' : 'y' });
    } else if (edit === 'merge') {
      assert.equal(ed.doc.mergeAtom(end, center).ok, true);
    } else {
      ed.eraseHit(edit === 'erase' ? ed.hover : { type: 'atom', id: end });
    }
    assert.equal(ed.doc.atoms.get(center)?.mdlRelative, undefined, edit);
  }
});

test('another outgoing wedge and an independently encoded group survive unrelated edits', () => {
  const ed = editor(relativeDoc()), doc = ed.doc, b = wedgeOf(doc), center = doc.atoms.get(b.a);
  const group = center.mdlRelative;
  const other = doc.neighbors(center.id).find(n => n.bond !== b).bond;
  if (other.a !== center.id) [other.a, other.b] = [other.b, other.a];
  other.stereo = 'wedge';
  // An explicit COLLECTION whose member has no drawn wedge must survive a
  // native save/reopen and edits to its ordinary bonds.
  const unwedged = doc.atoms.get(b.b);
  unwedged.mdlRelative = -unwedged.id;
  doc.touch();
  ed.modifyBond(b);
  assert.equal(center.mdlRelative, group);
  assert.equal(unwedged.mdlRelative, -unwedged.id);
  const loaded = doc.clone();
  assert.ok(loaded.atoms.get(unwedged.id).mdlRelative < 0);
  doc.removeBond(other.id);
  assert.equal(center.mdlRelative, undefined);
  assert.equal(unwedged.mdlRelative, -unwedged.id);
});

test('removing one member preserves the rest of a multi-centre OR group', () => {
  const doc = new Doc();
  addMolToDoc(doc, smilesToMol('F[C@H](Cl)[C@@H](Br)I |o1:1,3|'));
  const centers = [...doc.atoms.values()].filter(a => a.mdlRelative);
  assert.equal(centers.length, 2);
  const [first, second] = centers;
  const group = second.mdlRelative;
  assert.equal(first.mdlRelative, group);
  const ed = editor(doc);
  for (const b of doc.outgoingWedges(first.id)) ed.modifyBond(b);
  assert.equal(first.mdlRelative, undefined);
  assert.equal(second.mdlRelative, group);
  assert.match(makeMol(doc, null, { version: 'V3000' }), /STEREL\d+ ATOMS=\(1 \d+\)/);
  assert.throws(() => makeSmiles(doc), /立体信息/);
});

test('partial clipboard and chemical exports omit a group if the defining bond is cut', () => {
  const doc = relativeDoc(), b = wedgeOf(doc), center = doc.atoms.get(b.a);
  const atoms = new Set([...doc.atoms.keys()].filter(id => id !== b.b));
  const scope = { atoms, bonds: new Set(doc.bondsWithin(atoms).map(b => b.id)), arrows: new Set(), texts: new Set() };
  const fragment = doc.extract({ atoms: [...atoms] });
  assert.equal(fragment.atoms.find(a => a.id === center.id).mdlRelative, undefined);
  assert.doesNotMatch(makeMol(doc, scope, { version: 'V3000' }), /COLLECTION/);
  assert.doesNotMatch(makeCdxml(doc, scope), /EnhancedStereoType/);
  assert.ok(makeSmiles(doc, scope));
  assert.ok(center.mdlRelative);
  assert.throws(() => makeSmiles(doc), /立体信息/);
});
