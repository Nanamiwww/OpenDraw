# Atom data test files

The two structures are synthetic parser tests, generated locally with RDKit 2026.09.3. The text and shift values are illustrative. Regenerate in a scratch directory, then compare the original inputs before updating any test.

```python
from pathlib import Path
from rdkit import Chem

for name, smiles, groups, v3 in [
    ('phen', 'Oc1ccccc1', [('NMR Label', 'Ha-2 7.15 ppm', [3, 4]), ('ID', 'A'*69+'B'*69+'C'*62, [1])], False),
    ('ethyl', 'CC(=O)OCC', [('Ref', 'Ha (6H) 2.6 ppm', [4]), ('ID', 'R-B', [0])], True)
]:
    molecule = Chem.MolFromSmiles(smiles)
    molecule.SetProp('_Name', name)
    for key, text, atoms in groups:
        g = Chem.CreateMolDataSubstanceGroup(molecule, key, text)
        for i in atoms:
            g.AddAtomWithIdx(i)
    path = Path(name + ('3' if v3 else '2') + '.mol')
    path.write_bytes(Chem.MolToMolBlock(molecule, forceV3000=v3).encode('utf8'))
```
