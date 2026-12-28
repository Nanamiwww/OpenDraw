"""Generate ordinary 2D raster diagrams for test-labelled-ink.cjs.
Usage: python tools/ink-examples.py OUTPUT. No source metadata in PNG.
"""
import json, sys
from pathlib import Path
from rdkit import Chem
from rdkit.Chem import Draw

supported=["CC(=O)Oc1ccccc1C(=O)O",
"NC(=O)c1ccc(Cl)cc1Br",
"COc1ccncc1",
"CC(=O)Nc1ccc(O)cc1",
"CCO",
"CC(=O)O",
"O=Cc1ccc(CO)cc1",
"c1ccncc1",
"c1cccnc1Cl",
"c1ccccc1Br",
"Fc1ccccc1",
"OC(=O)c1ccccc1",
"CNC",
"CCN(CC)CC",
"OCCO",
"CNS(C)(=O)=O",
"NCC(=O)O",
"CCCC(=O)NC",
"NCCc1ccc(O)c(O)c1",
"N#Cc1ccccc1",
"O=C1NC(=O)c2ccccc21",
"COc1ccc(OC)cc1",
"CC(=O)Oc1ccc(Cl)cc1",
"c1ccoc1",
"c1ccsc1",
"c1cc[nH]c1",
"Nc1ccccc1",
"CN1CCOCC1",
"COC(=O)c1ccccc1",
"OC(=O)CC(=O)O",
"NC(=O)c1ccncc1",
"Cc1c(C)nc(C)c(C)n1",
"CCC(C)C(=O)O",
"CC(C)Oc1ccccc1",
"COc1ccc(C=O)cc1",
"c1ccc2ncccc2c1",
"CCC(=O)OC",
"CC(=O)C",
"COCOC",
"O=C(Nc1ccccc1)Nc1ccccc1",
"B(O)(O)c1ccccc1",
"CS(=O)(=O)O",
"NC(=O)N",
"c1ccc(-c2ccccc2)nc1",
"CN1C(=O)C2=C(N=CN2C)N(C)C1=O",
"CC(C)CC1=CC=C(C=C1)C(C)C(=O)O",
"COc1cc(C#N)cc(Cl)c1",
"OC(=O)c1ccccc1O",
"O=C1c2ccccc2C(=O)c2ccccc21",
"c1ccccc1C=Cc1ccc(O)cc1"]
negative=["C[C@H](O)C(=O)O",
"C[C@@H](O)C(=O)O",
"C[C@H](N)C(=O)O",
"C[C@@H](N)C(=O)O",
"C[C@H](F)c1ccccc1",
"C[C@@H](Cl)c1ccccc1",
"CC(=O)[O-]",
"[Na+].[O-]C(=O)C",
"[NH3+]CC(=O)[O-]",
"CC[N+](C)(C)C",
"[13CH3]C(=O)O",
"[18OH]c1ccccc1",
"CNC.CCO",
"NCC(=O)O.CC",
"CC(=O)Cl.CCO",
"N#C[C@H](C)O",
"CC[S-]",
"[H][C@@](N)(CC)C(=O)O",
"CC1=C([N+](=O)[O-])C=CC=C1",
"CCO[C@@H]1CCCO1"]
root=Path(sys.argv[1])
root.mkdir(exist_ok=True,parents=True)
cases=[]
for i,s in enumerate(supported+negative):
    m=Chem.MolFromSmiles(s)
    assert m is not None
    for w,h in [(320,225),(428,288),(620,410)]:
        im=Draw.MolToImage(m,size=(w,h)).convert('RGB')
        for suffix in ('png','jpg'):
            name=f'molecule-{i}-{w}.{suffix}'
            im.save(root/name,quality=90)
            cases.append(dict(name=name,smiles=Chem.MolToSmiles(m),negative=i>=len(supported)))
(root/'cases.json').write_text(json.dumps(cases))
print('RDKit diagrams:',len(cases),'from',len(supported),'ordinary and',len(negative),'unsupported SMILES.')
