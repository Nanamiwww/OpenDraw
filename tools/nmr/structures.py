"""Reproducible whole-scaffold split and deterministic local geometries.

Only used when rebuilding from the pinned nmrshiftdb2 export. Run with
OpenDraw-3D's interpreter. Generated records are private training inputs;
do not include them in the program. See docs/nmr.md for attribution.
"""
from pathlib import Path
import argparse
import collections
import hashlib
import json
import re
import sys
import time
from rdkit import Chem, RDLogger, rdBase
from rdkit.Chem.Scaffolds import MurckoScaffold as murcko

RDLogger.DisableLog('rdApp.*')
PIN = '0e86688360e23c88ccf0eb82a1251315fa57ec6f5b376dc8886f3311793a0afe'


def hash_id(s):
    return hashlib.sha256(s.encode('ascii')).hexdigest()


def extract(record):
    key = re.search(r'<INChI key>\n([A-Z]{14})-', record)
    if not key or 'M  END' not in record:
        return None
    block = record[:record.index('M  END')+6] + '\n'
    if len(block) > 32768:
        return None
    full = Chem.MolFromMolBlock(block, removeHs=False)
    if not full or not 1 <= full.GetNumAtoms() <= 256:
        return None
    for i, atom in enumerate(full.GetAtoms()):
        atom.SetIntProp('_od_idx', i)
        atom.SetAtomMapNum(0)
    m = Chem.RemoveHs(full)
    if len(Chem.GetMolFrags(m)) != 1:
        return None
    s = Chem.MolToSmiles(m)
    # The order of heavy atoms in a freshly parsed SMILES. Atom ids from
    # the database are never used for inference or for the scaffold split.
    order = json.loads(m.GetProp('_smilesAtomOutputOrder'))
    indices = [m.GetAtomWithIdx(i).GetIntProp('_od_idx') for i in order]
    if len(indices) != len(set(indices)):
        return None
    x = Chem.MolFromSmiles(s)
    if not x or len(indices) != x.GetNumAtoms():
        return None
    for i, j in enumerate(indices):
        if full.GetAtomWithIdx(j).GetAtomicNum() != x.GetAtomWithIdx(i).GetAtomicNum():
            return None
    geometry = (2 <= x.GetNumAtoms() <= 48 and
                all(a.GetAtomicNum() in (5, 6, 7, 8, 9, 14, 15, 16, 17, 35, 53)
                    and not a.GetIsotope() and not a.GetNumRadicalElectrons()
                    for a in x.GetAtoms()) and
                not any(s.specified != Chem.StereoSpecified.Specified
                        for s in Chem.FindPotentialStereo(x)))
    for atom in m.GetAtoms():
        atom.SetIsotope(0)
    Chem.RemoveStereochemistry(m)
    core = murcko.GetScaffoldForMol(m)
    # Acyclic molecules otherwise all have the same empty core. Keep an
    # entire heavy-atom tree together regardless of elements or bond orders.
    if core.GetNumAtoms():
        group = 'ring/' + Chem.MolToSmiles(core)
    else:
        group = 'tree/' + Chem.MolToSmiles(murcko.MakeScaffoldGeneric(m))
    return dict(key=key[1], smiles=s, group=group, atoms=indices, geometry=geometry)


def prepare(source, folder):
    data = source.read_bytes()
    if hashlib.sha256(data).hexdigest() != PIN:
        raise ValueError('Expected the 2026-03-15 SDF export')
    rows, parent = [], {}

    def root(k):
        while k != parent.setdefault(k, k):
            parent[k] = parent[parent[k]]
            k = parent[k]
        return k

    first = {}
    for i, record in enumerate(data.decode('latin1').replace('\r', '').split('$$$$\n')):
        if 'V2000' not in record or not re.search(r'<Spectrum (1H|13C) \d+>', record):
            continue
        try:
            row = extract(record)
        except (ValueError, RuntimeError, KeyError):
            continue
        if not row:
            continue
        row['index'] = i
        a = root(first.setdefault(row['key'], row['group']))
        b = root(row['group'])
        parent[max(a, b)] = min(a, b)
        rows.append(row)
        if len(rows) % 5000 == 0:
            print('index', i, len(rows), flush=True)
    for row in rows:
        row['group'] = hash_id(root(row['group']))
    size = collections.Counter(r['group'] for r in rows)
    groups = {}
    for k, n in size.items():
        pct = int(hash_id('nmr44/' + k)[:8], 16) % 100
        groups[k] = (0 if n*50 > len(rows) or pct < 67 else
                     1 if pct < 75 else 2 if pct < 85 else 3)
    with (folder / 'scaffolds.jsonl').open('w', encoding='ascii', newline='\n') as f:
        for row in rows:
            row['split'] = groups[row['group']]
            f.write(json.dumps(row, separators=(',', ':'))+'\n')
    print(rdBase.rdkitVersion, 'scaffolds', collections.Counter(groups.values()),
          'records', collections.Counter(r['split'] for r in rows),
          '3D', sum(r['geometry'] for r in rows))


def embed(folder, shard, parts):
    sys.path.insert(0, str(Path(__file__).resolve().parents[2] / 'internal' / 'conformer'))
    from engine import generate
    path = folder / ('conformers-%d-%d.jsonl' % (parts, shard))
    done = set()
    if path.is_file():
        with path.open('r', encoding='ascii') as f:
            done = {json.loads(line)['index'] for line in f}
    stats = collections.Counter()
    start = time.monotonic()
    with path.open('a', encoding='ascii', newline='\n') as stream:
        for line in (folder / 'scaffolds.jsonl').read_text(encoding='ascii').splitlines():
            row = json.loads(line)
            i = row['index']
            if not row['geometry'] or i in done or i % parts != shard:
                continue
            try:
                result = generate(dict(smiles=row['smiles'], count=3))
            except (RuntimeError, ValueError):
                result = {'error': 'engine'}
            if result.get('smiles') and (result['smiles'] != row['smiles'] or result['unassigned']):
                result = {'error': 'stereo'}
            for conf in result.get('conformers', []):
                conf.pop('block', None)
            stats[result.get('error', 'ok')] += 1
            stream.write(json.dumps(dict(index=i, **result), separators=(',', ':'))+'\n')
            if sum(stats.values()) % 100 == 0:
                stream.flush()
                print(shard, i, round(time.monotonic()-start, 1), dict(stats), flush=True)
    print('finished', shard, dict(stats), flush=True)


if __name__ == '__main__':
    cli = argparse.ArgumentParser()
    cli.add_argument('folder', type=Path)
    cli.add_argument('--source', type=Path)
    cli.add_argument('--shard', type=int)
    cli.add_argument('--parts', type=int, default=6)
    args = cli.parse_args()
    args.folder.mkdir(parents=True, exist_ok=True)
    if args.source:
        prepare(args.source, args.folder)
    else:
        assert 0 <= args.shard < args.parts
        embed(args.folder, args.shard, args.parts)
