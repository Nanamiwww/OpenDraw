"""Recheck downloads produced by test-atom-data-ui.cjs with external RDKit.

Use a fresh OD_GUIDE_PROOF directory and pass its path as the only argument.
"""
from pathlib import Path
import sys
from rdkit import Chem, rdBase


def sites(mol):
    assert Chem.MolToSmiles(mol) == "Oc1ccccc1"
    conf = mol.GetConformer()
    oxygen, = [a.GetIdx() for a in mol.GetAtoms() if a.GetSymbol() == "O"]
    out = {}
    for g in Chem.GetMolSubstanceGroups(mol):
        name = g.GetProp("FIELDNAME")
        assert name not in out
        value, = g.GetStringVectProp("DATAFIELDS")
        relative = [tuple(round(x, 3) for x in conf.GetAtomPosition(i) - conf.GetAtomPosition(oxygen))
                    for i in g.GetAtoms()]
        out[name] = (value, relative)
    return out


if __name__ == "__main__":
    folder = Path(sys.argv[1])
    source = Path(__file__).resolve().parents[1] / 'fixtures/atom-data/phen2.mol'
    before = sites(Chem.MolFromMolFile(str(source)))
    assert before["ID"][0] == 'A' * 69 + 'B' * 69 + 'C' * 62
    mol = Chem.MolFromMolFile(str(folder / 'atom-data-edited.mol'))
    sdf, = Chem.SDMolSupplier(str(folder / 'atom-data-edited.sdf'))
    edited = {**before, "NMR Label": ('H-2 "A" 7.16 ppm', before["NMR Label"][1])}
    assert sites(mol) == edited
    assert sites(sdf) == {**edited, "核磁归属": ("芳氢 7.16 ppm", before["NMR Label"][1])}
    print("RDKit", rdBase.rdkitVersion, "MOL and SDF: graph, atom sites, Unicode, quotes and 200-byte text OK")
