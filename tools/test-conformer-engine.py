"""Run from the project root with the optional OpenDraw-3D interpreter."""

import math
import pathlib
import runpy
import unittest

ENGINE = pathlib.Path(__file__).resolve().parents[1] / "internal/conformer/engine.py"
env = runpy.run_path(str(ENGINE), run_name="native_test")
generate = env["generate"]
Chem = env["Chem"]

# Expected number of potential stereogenic elements with no specified assignment.
MOLECULES = [
    ("C1CCCCC1", 0), ("c1ccccc1", 0), ("CCCCCCCC", 0),
    ("C/C=C/C", 0), ("C/C=C\\C", 0), ("CC=CC", 1),
    ("F[C@@](Cl)(Br)I", 0), ("F[C@](Cl)(Br)I", 0),
    ("F[C@H](Cl)C(O)CC", 1), ("CC(O)C(=O)O", 1),
    ("C[C@H](O)C(=O)O", 0), ("C[C@@H](O)C(=O)O", 0),
    ("C[C@H](O)[C@@H](O)CC", 0), ("[13CH3]CCO", 0),
    ("O=C(O)c1ccccc1", 0), ("C1CCCCCCCCCCC1", 0),
    ("O=S(=O)(O)c1ccccc1", 0), ("C[N+](C)(C)C", 0),
    ("Cn1c(=O)c2c(ncn2C)n(C)c1=O", 0), ("CCC(=O)O", 0),
    ("c1ccc(-c2ccccc2)cc1", 0), ("C1CC1", 0),
    ("NC(=O)c1ccc(O)cc1", 0), ("Clc1ccc(/C=C/c2ccccc2)cc1", 0),
]

REJECTED = [
    "CC.O", "[Zn]", "[Na+].[Cl-]", "[CH3]", "CCCC |test", "*C",
    "[Fe]O", "[CH3:7]CO", "CCC\nC", "C" * 161, "cc", "C", "C>>C",
]


class ConformerTests(unittest.TestCase):
    def test_geometries(self):
        for smiles, undefined in MOLECULES:
            with self.subTest(smiles=smiles):
                request = {"smiles": smiles, "count": 3}
                result = generate(request)
                self.assertNotIn("error", result)
                self.assertEqual(result["unassigned"], undefined)
                self.assertIn(result["method"], ("MMFF94s", "UFF"))
                energies = [c["energy"] for c in result["conformers"]]
                self.assertTrue(0 < len(energies) <= 3)
                self.assertEqual(energies, sorted(energies))
                self.assertTrue(all(math.isfinite(e) for e in energies))
                source = Chem.MolToSmiles(Chem.MolFromSmiles(smiles))
                self.assertEqual(result["smiles"], source)
                for c in result["conformers"]:
                    self.assertEqual(len(c["xyz"]), len(result["atoms"]))
                    for row in c["xyz"]:
                        self.assertEqual(len(row), 3)
                        self.assertTrue(all(math.isfinite(v) for v in row))
                    for i, j, _ in result["bonds"]:
                        distance = math.dist(c["xyz"][i], c["xyz"][j])
                        self.assertTrue(0.5 < distance < 3.5)
                    if undefined:
                        self.assertNotIn("block", c)
                    else:
                        read = Chem.MolFromMolBlock(c["block"], removeHs=False)
                        self.assertIsNotNone(read)
                        self.assertTrue(read.GetConformer().Is3D())
                        Chem.AssignStereochemistryFrom3D(read, replaceExistingTags=True)
                        self.assertEqual(Chem.MolToSmiles(Chem.RemoveHs(read)), source)
                        for row, point in zip(c["xyz"], read.GetConformer().GetPositions(), strict=True):
                            self.assertLess(math.dist(row, point), 0.0001)
                if smiles in ("CCCCCCCC", "CC=CC", "C[C@H](O)C(=O)O"):
                    self.assertEqual(generate(request), result)

    def test_scope(self):
        for smiles in REJECTED:
            with self.subTest(smiles=smiles):
                self.assertEqual(generate({"smiles": smiles, "count": 3}), {"error": "scope"})

    def test_input_types_and_limits(self):
        for count in [None, True, 1.0, "3", 2, -1, 99, []]:
            with self.subTest(count=count):
                self.assertEqual(generate({"smiles": "CCC", "count": count}), {"error": "scope"})
        for data in (None, {}, [], "CC", {"smiles": ["CC"], "count": 1}):
            self.assertEqual(generate(data), {"error": "scope"})
        for count in (1, 3, 6):
            result = generate({"smiles": "CCCCCCC", "count": count})
            self.assertTrue(0 < len(result["conformers"]) <= count)


if __name__ == "__main__":
    print(f"Checking {len(MOLECULES)} structures, {len(REJECTED)} unsupported inputs and request limits.")
    unittest.main(verbosity=2)
