"""An additional molecularly independent check of predicted peak positions."""
import argparse
from collections import defaultdict
from itertools import groupby
import json
from pathlib import Path
from solvents import clean, consensus


def external(paired, assigned):
    root = paired / 'external'
    blocked = set()
    for k in ['1H', '13C', '19F', '31P']:
        with (assigned / (k + '.tsv')).open(encoding='ascii') as f:
            blocked.update(line.split('\t')[1] for line in f)
    with (paired / 'context.jsonl').open(encoding='ascii') as f:
        blocked.update(json.loads(line)['id'] for line in f)
    with (root / 'context.jsonl').open(encoding='ascii') as f:
        info = {v['smiles']: v for v in map(json.loads, f) if v['id'] not in blocked}
    checked = defaultdict(dict)
    with (root / 'pairs.jsonl').open(encoding='ascii') as f:
        for (s, nucleus, sol), values in groupby(map(json.loads, f), lambda row: tuple(row[:3])):
            k = nucleus.split()[0]
            if s not in info or (k == '1H' and info[s]['exchange']):
                continue
            records = [r for _, _, _, data in values if (r := clean(data, k, info[s]))]
            if not records:
                continue
            peaks = consensus(records)
            if k == '13C' and len(peaks) != info[s]['sites']:
                continue
            actual = [v for v, n, _ in peaks for _ in range(n)]
            idx = info[s]['id']
            checked[k, sol].setdefault(idx, [s, idx, k, sol, actual])
    with (root / 'external.jsonl').open('w', encoding='ascii', newline='') as f:
        for key in sorted(checked):
            import hashlib
            selected = sorted(checked[key], key=lambda v: hashlib.sha256(v.encode()).hexdigest())[:1500]
            print(key, len(selected))
            for idx in selected:
                f.write(json.dumps(checked[key][idx])+'\n')


if __name__ == '__main__':
    cli = argparse.ArgumentParser()
    cli.add_argument('pairs', type=Path)
    cli.add_argument('assigned', type=Path)
    args = cli.parse_args()
    external(args.pairs, args.assigned)
