"""Read back profiler evidence. No component is executed by these tests."""
import hashlib
import json
import os
from pathlib import Path
import runpy
import tempfile
import unittest

TOOLS = Path(__file__).resolve().parent
P = runpy.run_path(str(TOOLS / "profile-3d-runtime.py"))


class ProfileChecks(unittest.TestCase):
    def test_disjoint_projection_and_notices(self):
        group = P["group"]
        self.assertEqual(group("numpy/f2py/tests/test_a.py"), "numpy-tests")
        self.assertEqual(group("numpy/f2py/__init__.py"), "numpy-f2py-other")
        self.assertEqual(group("rdkit-stubs/test.pyi"), "rdkit-type-stubs")
        self.assertEqual(group("PIL/Image.py"), "pillow-code")
        for name in ("numpy/testing/_utils.py", "numpy/tests/LICENSE.txt", "PIL/COPYING",
                     "rdkit-stubs/examples.py", "pillow-13.0.0.dist-info/licenses/LICENSE"):
            self.assertIsNone(group(name))

    def test_missing_extra_or_changed(self):
        rows = {"test": (4, P["sha"](b"data"))}
        for mutated in ({}, dict(rows, unexpected=(0, P["sha"](b""))),
                        {"test": (4, P["sha"](b"edit"))}):
            with self.assertRaises(ValueError):
                P["checked_projection"](mutated, rows)
        with self.assertRaises(ValueError):
            P["checked_full"](rows)

    def test_median_and_nearest_rank(self):
        s = P["summary"]([{"ms": i} for i in range(1, 21)])
        self.assertEqual(s["ms"], {"median": 10.5, "p95": 19, "max": 20})

    @unittest.skipUnless(os.name == "nt", "requires Windows file sharing")
    def test_exclusive_read_in_disposable_tree(self):
        win = runpy.run_path(str(TOOLS / "profile_runtime_windows.py"))
        with tempfile.TemporaryDirectory() as path:
            folder = Path(path)
            f = folder / "fixture.txt"
            f.write_bytes(b"data")
            with win["Pins"]() as pins:
                self.assertEqual(pins.scan(folder), {"fixture.txt": (4, P["sha"](b"data"))})
                with self.assertRaises(PermissionError):
                    with f.open("r+b"):
                        self.fail("writer permitted while verified bytes are pinned")
            with f.open("r+b") as stream:
                self.assertEqual(stream.read(), b"data")

    @unittest.skipUnless(os.getenv("OPENDRAW_PROFILE_EVIDENCE"), "optional local measurement directory")
    def test_saved_results(self):
        root = Path(os.environ["OPENDRAW_PROFILE_EVIDENCE"])
        data = json.loads((root / "report.json").read_bytes())
        self.assertEqual(data["engineSHA256"], P["sha"](P["ENGINE"].read_bytes()))
        self.assertEqual(data["suiteSHA256"], P["sha"](P["SUITE"].read_bytes()))
        variants = data["variants"]
        self.assertEqual(set(variants), {n for n, _ in P["PROJECTIONS"]})
        full = (root / "full/included.sha256").read_bytes()
        self.assertEqual(hashlib.sha256(full).hexdigest(), P["EXPECTED"])
        lines = {line[66:]: line for line in full.decode().splitlines()}
        self.assertEqual(len(lines), P["COUNT"])
        for name, groups in P["PROJECTIONS"]:
            with self.subTest(variant=name):
                row = variants[name]
                self.assertEqual(row, json.loads((root / name / "result.json").read_bytes()))
                omitted = {n for n in lines if P["group"](n) in groups}
                self.assertEqual(row["omittedFiles"], len(omitted))
                self.assertEqual(row["matchesProductionTree"], name == "full")
                self.assertEqual(row["omittedBytes"] + row["bytes"], variants["full"]["bytes"])
                for label, names in (("omitted", omitted), ("included", lines.keys() - omitted)):
                    expected = "".join(lines[n] + "\n" for n in sorted(names)).encode()
                    self.assertEqual(expected, (root / name / (label + ".sha256")).read_bytes())
                    if label == "included":
                        self.assertEqual(P["sha"](expected), row["inventorySHA256"])
                if row["outcome"] == "blocked-by-pillow-import":
                    self.assertIn("pillow-code", groups)
                    continue
                self.assertEqual(row["outcome"], "matches-full")
                self.assertEqual(row["responseSHA256"], variants["full"]["responseSHA256"])
                self.assertEqual(len(row["responseSHA256"]), len(P["CASES"]))
                self.assertEqual(row["conformerSuite"], "passed")
                self.assertEqual(row["trace"]["imageControl"], "pillow-code" not in groups)
                self.assertEqual(row["trace"]["f2pyControl"], "numpy-f2py-other" not in groups)
                self.assertEqual(row["repeat"], P["summary"](row["repeatSamples"]))
                self.assertEqual(len(row["repeatSamples"]), data["warmRuns"])
                for sample in [row["firstAfterCopy"], *row["repeatSamples"]]:
                    self.assertTrue(all(v > 0 for v in sample.values()))
                    self.assertGreaterEqual(sample["totalMs"] + .01, sample["treeMs"] + sample["workerMs"])


if __name__ == "__main__":
    unittest.main(verbosity=2)
