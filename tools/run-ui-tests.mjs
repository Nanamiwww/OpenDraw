// Runs the tests that drive the real interface in Chrome, one after another,
// and lists the failures at the end. A test that fails is run once more, since
// a browser on a busy machine can miss a step; the output says when that helped.
//   node tools/run-ui-tests.mjs [part of a name ...]
// Needs Chrome and the playwright package (npm install --ignore-scripts).
// Tests that are left out need other programs or arguments: see docs/TESTING.md.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url)), LIMIT = 10 * 60 * 1000;
const work = mkdtempSync(path.join(tmpdir(), 'opendraw-ui-')), manual = path.join(work, 'OpenDraw-Manual.html');
const tests = [
  // Drawing, inspector, chemical fidelity and exchange through the editor.
  'test_16f_chain-ui.cjs', 'test_16f_rings_ui.cjs', 'test_16f_workflow.cjs', 'test_16f_sweep_ui.cjs',
  'test_16f_join_ui.cjs', 'test_16f_scheme.cjs', 'test_16f_ink_ui.cjs', 'test_16f_exchange.cjs', 'test_16f_numeric_ui.cjs',
  'test_16f_labels_ui.cjs', 'test_16f_duplicate_ui.cjs', 'test_16f_notices_ui.cjs', 'test_16f_merge_ui.cjs',
  'test-sketch-16e-ui.mjs', 'test-direction-16e-ui.cjs', 'test-conditions-16e.cjs',
  'test-ring-axis-16e.cjs', 'test-vector-16e-ui.cjs', 'test-abbr-16e-ui.cjs',
  'test-ux-16e.cjs', 'test-ux-16e-cache.cjs', 'test-languages-16e.cjs',
  'test-exchange-16e-ui.cjs', 'test-exchange-16e-cases.cjs',
  // Editor regressions introduced with build 2301.
  'test-pdf-glyphs-16d-ui.cjs', 'test-stereo-candidates-16d-ui.cjs',
  'test-sketch-16d.cjs', 'test-move-16d.cjs', 'test-stereo-transform-16d-ui.cjs',
  'test-template-anchors-16d-ui.cjs', 'test-template-endpoints-16d-ui.cjs',
  'test-next-step-16d.cjs', 'test-reaction-drawing-16d.cjs',
  'test-drawing-tools-16d.cjs', 'test-command-labels-16d.cjs', 'test-caption-zoom-16d.cjs',
  'test-file-style-integrity-16d-ui.cjs', 'test-cdxml-fidelity-16d-ui.cjs',
  'test-clipboard-source-16d-ui.cjs', 'test-paste-integrity-16d-ui.cjs', 'test-save-recovery-16d-ui.cjs',
  'test-photo-units-16d-ui.cjs', 'test-nmr-hydrogen-16d-ui.cjs', 'test-orbital-selection-16d-ui.cjs',
  'test-export-picker-16c.cjs', 'test-identity-16c-ui.cjs', 'test-optical-units-16c-ui.cjs',
  ...(process.env.OPENDRAW_TEST_3D?['test-source-3d-16c-ui.cjs']:[]),
  ...(process.env.OPENDRAW_TEST_ORBITALS ? [
    'test-format-picker-16c.cjs', 'test-fragment-16c-ui.cjs',
    'test-quantum-16c-ui.cjs', 'test-dos-16d-ui.cjs',
  ] : []),
  // drawing, routes and files
  'test-interface-contrast.cjs', 'test-workflow-focus.cjs', 'test-transfer-integrity-ui.cjs', 'test-cut-integrity-ui.cjs', 'test-office-data-ui.cjs', 'test-committed-state-ui.cjs', 'test-image-ui.cjs', 'test-ink-roundtrip.cjs', 'test-labelled-ink.cjs', 'test-labelled-image-ui.cjs', 'test-ionization-ui.cjs', 'test-aqueous-ui.cjs', 'test-conformer-ui.cjs', 'test-library-ui.cjs', 'test-reaction-library-ui.cjs', 'test-local-history-ui.cjs', 'test-structure-difference-ui.cjs', 'test-mixed-document-ui.cjs', 'test-branch-ui.cjs', 'test-publication-ui.cjs', 'test-notebook-ui.cjs', 'test-uv-import-ui.cjs', 'test-calculations-ui.cjs', 'test-result-provenance.cjs', 'test-series-design-ui.cjs', 'test-series-desk-ui.cjs',
  'test-route-workflows-ui.cjs', 'test-route-ui.cjs', 'test-workspace-ui.cjs','test-workspaces.cjs', 'test-objects-ui.cjs', 'test-formats-ui.cjs', 'test-chemdraw-files.cjs', 'test-group-labels.cjs', 'test-names-ui.cjs', 'test-cdx-mapping-ui.cjs', 'test-reaction-exchange.cjs', 'test-cdxml-input.cjs',
  'test-smart-guides-ui.cjs', 'test-reaction-arrange-ui.cjs', 'test-reaction-layout.cjs', 'test-reaction-input.cjs', 'test-perspective-ui.cjs', 'test-structure-grid-ui.cjs',
  'test-cleanup-ui.cjs', 'test-desktop-editing.cjs', 'test-arrow-inspector.cjs', 'test-arrow-workflow.cjs', 'test-caption-editor.cjs', 'test-audit-editor.cjs', 'test-recovery-windows.cjs', 'test-recovery-queue.cjs', 'test-inspector-chemistry.cjs',
  'test-atom-data-ui.cjs', 'test-build-ui.cjs', 'test-cdx-details-ui.cjs', 'test-mdl-query-ui.cjs', 'test-rdfile-ui.cjs', 'test-svg-outline-ui.cjs',
  // names and analysis
  'test-workbench-r20.cjs', 'test-naming-languages.cjs', 'test-analysis-ui.cjs', 'test-property-filter.cjs', 'test-series-ui.cjs', 'test-reaction-ui.cjs', 'test-spectra-ui.cjs', 'test-advanced-nmr-ui.cjs', 'test-nmr-series-ui.cjs', 'test-isotope-profile-ui.cjs',
  'test-frequency-ui.cjs', 'test-spectrum-workflow.cjs', 'test_name_rule_migration.cjs', 'test_salt_order_migration.cjs', 'test_salt_name_migration.cjs', 'test_naming_async_budget.cjs',
  // Series, guides, structure records and analysis
  'test-action-notices.cjs','test-name-status-ui.cjs','test-caption-links-ui.cjs','test-enumeration-ui.cjs','test-markush-ui.cjs','test-exchange-ui.cjs','test-fixed-layout-ui.cjs',
  'test-metallocenes-ui.cjs','test-name-links.cjs','test-name-assignments.cjs','test-polymer-ui.cjs','test-polymer-chain-ui.cjs','test-route-plan-ui.cjs',
  'test-branches-ui.cjs','test-conditions-library.cjs','test-steps-ui.cjs','test-step-edit-ui.cjs','test-live-route-ui.cjs','test-object-guards.cjs',
  'test-axes-ui.cjs','test-materials-ui.cjs','test-clusters-ui.cjs','test-core-choices-ui.cjs','test-fine-edit-ui.cjs','test-journal-ui.cjs',
  'test-ruler-guides-ui.cjs','test-spin-ui.cjs','test-photo-ui.cjs','test-template-forms.cjs',
  'test-layout-r22.cjs','test-photo-layout.cjs',
  'test-calculation-archive-ui.cjs', ...(process.env.OPENDRAW_TEST_QC_PAIRS?['test-calculation-pair-ui.cjs']:[]), 'test-command-icons.cjs', 'test-file-scope-ui.cjs', 'test-drawing-budgets-ui.cjs', 'test-drawing-geometry-ui.cjs',
  'test-host-policy.cjs', 'test-parser-budgets-ui.cjs', 'test-science-ui.cjs',
  ...(process.env.OPENDRAW_TEST_ORBITALS?['test-orbital-ui.cjs','test-orbital-advanced-ui.cjs','test-orbital-series.cjs']:[]),
  // windows, documents, languages and the manual
  'test-documents-r21.cjs', 'test-notices-ui.cjs', 'test-updates-ui.cjs', 'test-control-focus.cjs', 'test-command-search.cjs', 'test-menu-layout.cjs', 'test-languages-ui.cjs', 'test-first-language.cjs', 'test-localized-workflows.cjs', 'test-stereo-groups-ui.cjs', 'test-rxn-ui.cjs', 'test-inchi-ui.cjs', 'test-preferences-ui.cjs', 'test-analysis-dock.cjs', 'test-worksheet-ui.cjs', 'test-live-inspector-ui.cjs', 'test-heavy-edit.cjs', 'test-large-drawing.cjs', 'test-preflight-ui.cjs', 'test-conditions-ui.cjs',
  'test_startup_file.cjs', 'test_save_revision.cjs', 'test_modal_toasts.cjs', 'test_clipboard_failure.cjs', 'test_embedded_approval_paste.cjs', 'test_embedded_write_guards.cjs',
  'test-manual.cjs', 'test-manual-ui.cjs', 'test-manual-single.cjs', ['test-portable-manual.cjs', manual],
];

const wanted = process.argv.slice(2), failed = [];
const list = tests.map((t) => [].concat(t)).filter(([name]) => !wanted.length || wanted.some((w) => name.includes(w)));
if (!list.length) throw new Error('No test has such a name.');
const run = (args) => spawnSync(process.execPath, args, { cwd: root, encoding: 'utf8', timeout: LIMIT, maxBuffer: 1 << 26 });
try {
  if (list.some(([, arg]) => arg === manual)) {
    const built = run(['tools/build-manual.mjs', manual]);
    if (built.status !== 0 || !existsSync(manual)) throw new Error('The manual could not be built.\n' + built.stderr);
  }
  for (const [name, ...args] of list) {
    for (let attempt = 1; attempt <= 2; attempt++) {
      const from = Date.now(), r = run(['tools/' + name, ...args]), seconds = Math.round((Date.now() - from) / 1000);
      const ok = r.status === 0;
      console.log(`${ok ? 'passed' : 'FAILED'}  ${name}  ${seconds} s${attempt === 2 ? '  (second run)' : ''}`);
      if (ok) break;
      if (attempt === 2) failed.push(name);
      console.log((r.error ? r.error.message + '\n' : '') + (r.stdout + r.stderr).slice(-6000).replace(/^/gm, '    '));
    }
  }
} finally { rmSync(work, { recursive: true, force: true }); }
console.log(failed.length ? `${failed.length} of ${list.length} failed: ${failed.join(', ')}` : `All ${list.length} window tests passed.`);
process.exitCode = failed.length ? 1 : 0;
