"""Prepare neutral records and immutable molecular scaffold groups.
Usage: python tools/aqueous/prepare.py DIR
DIR contains pka.zip and aq.zip. Published source URLs are in docs/aqueous.md.
No molecule name, dataset ID, measured result or split is a model feature.
"""
import csv, hashlib, io, json, math, statistics, sys, zipfile
from pathlib import Path
from collections import defaultdict, Counter
from rdkit import Chem, RDLogger
from rdkit.Chem.Scaffolds import MurckoScaffold
from rdkit.Chem.MolStandardize import rdMolStandardize

RDLogger.DisableLog('rdApp.*')
root = Path(sys.argv[1])
expected = {
    'pka': '4ce033c4d7e3d07e7090bd3db007b406161435edfd1cf262b95fe3e19f78bb67',
    'aq': 'fd6201caad9fd83b38de0a7ea9c3d6b62455681f94e76470f9cce2a8586aa0e6',
}
rows = defaultdict(lambda: defaultdict(list))
scaffolds = {}
raw = Counter()
def key(m):
    core = MurckoScaffold.GetScaffoldForMol(m)
    return ('ring:' + Chem.MolToSmiles(core, isomericSmiles=False) if core.GetNumAtoms() else
            'tree:' + Chem.MolToSmiles(MurckoScaffold.MakeScaffoldGeneric(m), isomericSmiles=False))

def fold(scaffold):
    h = hashlib.sha256(('OpenDraw-aqueous-1/' + scaffold).encode()).hexdigest()
    bucket = int(h[:8], 16) % 100
    return ('fit' if scaffold == 'ring:c1ccccc1' or bucket < 66 else 'calibration' if bucket < 81 else 'holdout'), h

neutralize = rdMolStandardize.Uncharger()
def ingest(smiles, task, value, old=None):
    raw[task] += 1
    if not smiles or '.' in smiles:
        return
    m = Chem.MolFromSmiles(smiles)
    if m and old:
        if Chem.GetFormalCharge(m):
            m = neutralize.uncharge(m)
        prior = Chem.MolFromSmiles(old)
        # Preserve the split of every molecule encountered in the initial
        # tautomer screening, even if the corresponding scaffold changed.
        if not prior or fold(key(prior))[0] != fold(key(m))[0]:
            return
    if not m or not 2 <= m.GetNumHeavyAtoms() <= 58 or Chem.GetFormalCharge(m):
        return
    if not any(a.GetAtomicNum() == 6 for a in m.GetAtoms()):
        return
    for a in m.GetAtoms():
        if (a.GetAtomicNum() not in [1, 6, 7, 8, 9, 15, 16, 17, 35, 53]
                or a.GetIsotope() or a.GetNumRadicalElectrons() or a.GetAtomMapNum()):
            return
    # Collapse configurations and proton-free duplicates before any split.
    Chem.RemoveStereochemistry(m)
    s = Chem.MolToSmiles(m, isomericSmiles=False)
    if s not in scaffolds:
        scaffolds[s] = key(m)
    v = float(value)
    if math.isfinite(v):
        rows[s][task].append(v)

for name in ['pka', 'aq']:
    path = root / (name + '.zip')
    if hashlib.sha256(path.read_bytes()).hexdigest() != expected[name]:
        raise ValueError('Unexpected source checksum ' + name)
    with zipfile.ZipFile(path) as z:
        if name == 'pka':
            for task in ['acid', 'base']:
                for part in ['tr','tst']:
                    entry = 'Opt2_' + ('acidic' if task == 'acid' else 'basic') + '_' + part + '.csv'
                    for row in csv.DictReader(io.TextIOWrapper(z.open(entry), encoding='latin-1')):
                        ingest(row['OriginalSmiles'], task, row['pKa'], row['Canonical_QSARr'])
        else:
            entry = 'curated-solubility-dataset.csv'
            for row in csv.DictReader(io.TextIOWrapper(z.open(entry), encoding='latin-1')):
                ingest(row['SMILES'], 'logS', row['Solubility'])

data = {'fit': [], 'calibration': [], 'holdout': []}
scopes = {k:set() for k in data}
for smiles in sorted(rows):
    scaffold = scaffolds[smiles]
    split,h = fold(scaffold)
    y = {task:statistics.median(v) for task, v in rows[smiles].items() if max(v)-min(v) <= 2}
    if y:
        data[split].append([smiles, h, y])
        scopes[split].add(h)
assert not any(scopes[a] & scopes[b] for a in data for b in data if a != b)
print('Input rows', dict(raw))
for k, samples in data.items():
    f = root / (k + '.json')
    f.write_bytes(json.dumps(samples, separators=(',', ':')).encode())
    print(k, len(samples), 'scaffolds', len(scopes[k]), dict(Counter(t for s,h,y in samples for t in y)), hashlib.sha256(f.read_bytes()).hexdigest())
