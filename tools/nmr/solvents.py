"""Predict a change from CDCl3 using paired NMRexp measurements alone.
Observation units are matched resonances, not atom-assigned shifts.
NMRexp, Wang & Zhu, DOI 10.5281/zenodo.17296666 (CC BY 4.0).
"""
import argparse
import ast
from collections import Counter, defaultdict
from itertools import groupby
import json
from pathlib import Path
import re
import statistics

import lightgbm as lgb
import numpy as np
from scipy.optimize import linear_sum_assignment
from reference import write
from train import metrics, compact

NOTICE = ('Solvent shifts fitted from NMRexp, J.-J. Wang & R. Zhu, '
          'https://doi.org/10.5281/zenodo.17296666 (CC BY 4.0).')
LICENSE = 'https://creativecommons.org/licenses/by/4.0/'
CANDIDATES = ('CDCl3', 'DMSO-d6', 'C6D6', 'CD2Cl2', 'CD3OD', 'CD3COCD3', 'CD3CN', 'D2O')


def clean(data, k, info):
    try:
        # A single NMRexp string encodes a list of tuples. Reject anything
        # but the intended literal grammar. The input file hash is pinned.
        values = ast.literal_eval(data)
        if not isinstance(values, list) or not 1 <= len(values) <= 120:
            return
        row = []
        if k == '1H':
            for mult, _, count, high, low in values:
                if not re.fullmatch('[1-9][0-9]?H', count) or not -2 < low < 19 or not -2 < high < 19:
                    return
                if abs(high-low) > .65:
                    return
                row.append(((high+low)/2, int(count[:-1]), str(mult or '').lower()))
            total = sum(n for _, n, _ in row)
            if not info['hydrogens'] - info['exchange'] <= total <= info['hydrogens']:
                return
        else:
            if not info['sites']-1 <= len(values) <= info['sites']:
                return
            for shift, _, _ in values:
                if not -25 < shift < 255:
                    return
                row.append((float(shift), 1, ''))
        return tuple(sorted(row))
    except (ValueError, AttributeError, SyntaxError, TypeError, IndexError, RecursionError):
        return


def consensus(records):
    # Repeated publications never multiply a molecule's weight.
    histogram = Counter(tuple(n for _, n, _ in r) for r in records)
    signature = max(histogram, key=lambda sig: (histogram[sig], len(sig), sig))
    matching = [r for r in records if tuple(n for _, n, _ in r) == signature]
    return [(statistics.median(p[0] for p in col), col[0][1],
             Counter(p[2] for p in col).most_common(1)[0][0]) for col in zip(*matching)]


def align(proton, a, b, info):
    if not proton:
        if len(a) != len(b):
            return []
        # One-to-one order alignment. Crossings remain an ambiguity.
        return [(u[0], v[0], 1) for u, v in zip(a, b) if abs(u[0]-v[0]) < 12]
    # Match integrations exactly. Allow missing or differently split lines.
    costs = np.full((len(a), len(b)+len(a)), 1.1)
    for i, (x, n, p) in enumerate(a):
        for j, (y, m, q) in enumerate(b):
            if n != m:
                costs[i, j] = 10
                continue
            penalty = 0 if p == q else .08 if 'm' in (p, q) else .22
            costs[i, j] = abs(x-y) + penalty
    pairs = []
    for i, j in zip(*linear_sum_assignment(costs)):
        if j >= len(b) or costs[i, j] >= 1.1:
            continue
        x, n, p = a[i]
        y, _, q = b[j]
        # The model is for carbon-bound H. Suppress labile-looking singlets
        # in molecules carrying an exchangeable hydrogen. No assignment claim.
        if info['exchange'] and n <= info['exchange'] and any('s' in r or 'br' in r for r in (p, q)):
            continue
        pairs.append((x, y, n))
    return pairs


def records(src):
    info = {d['smiles']: d for d in map(json.loads, (src / 'context.jsonl').read_text().splitlines())}
    groups = defaultdict(list)
    check = (src / 'held.jsonl').open('w', encoding='ascii', newline='')
    with check, (src / 'pairs.jsonl').open(encoding='ascii') as f:
        for (s, nucleus), group in groupby(map(json.loads, f), key=lambda r: (r[0], r[1])):
            k = nucleus.split()[0]
            if s not in info or k not in ('1H', '13C'):
                continue
            obj = info[s]
            spectra = defaultdict(list)
            for _, _, sol, peaks, *_ in group:
                if sol in CANDIDATES and (r := clean(peaks, k, obj)):
                    spectra[sol].append(r)
            if 'CDCl3' not in spectra or len(spectra) < 2:
                continue
            a = consensus(spectra.pop('CDCl3'))
            for sol, values in spectra.items():
                b = consensus(values)
                if obj['fold'] == 9:
                    # No reference measurements in the input to the JS predictor.
                    # Require all C-H integrals and no exchangeable sites, or a
                    # complete list of distinct carbon signals. No matching
                    # cost filter is applied to these independent spectrum scores.
                    if (k == '1H' and not obj['exchange']) or (k == '13C' and len(b) == obj['sites']):
                        actual = [v for v, n, _ in b for _ in range(n)]
                        check.write(json.dumps([s, obj['id'], k, sol, actual])+'\n')
                pairs = align(k == '1H', a, b, obj)
                for ref, target, count in pairs:
                    # Store integer thresholds, also used by the JS runtime.
                    values = [int(np.floor(ref*100+.5)), count, *obj['values']]
                    groups[k, sol].append((obj['fold'], obj['id'], target-ref, values))
    return groups


def fit(rec, sol, k, out):
    splits, ids, y, x = map(np.asarray, zip(*rec))
    a, b, c = splits < 8, splits == 8, splits == 9
    counts = [len(set(ids[m])) for m in (a, b, c)]
    if counts[0] < 100 or min(counts[1:]) < 15:
        print('Sparse', k, sol, counts, flush=True)
        return
    assert not (set(ids[a]) & set(ids[b]) or set(ids[a]) & set(ids[c]) or set(ids[b]) & set(ids[c]))
    ct = Counter(ids[a])
    weights = np.array([1 / max(1, ct[s]/12) for s in ids[a]])
    params = dict(objective='regression_l1', learning_rate=.08, num_leaves=13,
                  min_data_in_leaf=max(18, min(80, int(a.sum() / 55))),
                  max_depth=6, deterministic=True, force_col_wise=True, num_threads=5,
                  seed=144, metric='l1', verbosity=-1, feature_fraction=.93)
    train = lgb.Dataset(x[a], label=y[a], weight=weights)
    valid = lgb.Dataset(x[b], label=y[b], reference=train)
    model = lgb.train(params, train, num_boost_round=140, valid_sets=[valid],
                      callbacks=[lgb.early_stopping(20, verbose=False)])
    z = model.predict(x, num_threads=5)
    zero = np.zeros_like(y)
    mean = np.full_like(y, np.median(y[a]))
    def compare(mask):
        return [metrics(y, p, mask) for p in (zero, mean, z)]
    validation, test = compare(b), compare(c)
    enabled = model.best_iteration > 0 and all(r[2]['mae'] < r[0]['mae'] for r in (validation, test))
    stats = dict(groups=counts, sites=[int(m.sum()) for m in (a,b,c)],
                 validation=validation, test=test, rounds=model.best_iteration)
    print(k, sol, counts, stats['sites'], [[r['mae'] for r in m] for m in (validation, test)], enabled, flush=True)
    if not enabled:
        return
    # Export test-only feature rows privately to check the JavaScript scorer.
    with (out / f'{k}-{sol}.jsonl').open('w', encoding='ascii', newline='') as f:
        for j in np.flatnonzero(c):
            f.write(json.dumps([x[j].tolist(), y[j], z[j]])+'\n')
    return dict(width=x.shape[1], stats=stats,
                trees=[compact(t['tree_structure']) for t in model.dump_model()['tree_info']])


if __name__ == '__main__':
    cli = argparse.ArgumentParser()
    cli.add_argument('data', type=Path)
    cli.add_argument('out', type=Path)
    cli.add_argument('--screen-all', action='store_true')
    args = cli.parse_args()
    args.out.mkdir(exist_ok=True, parents=True)
    blocks = records(args.data)
    models = {'1H': {}, '13C': {}}
    for (k, sol), rec in sorted(blocks.items()):
        value = fit(rec, sol, k, args.data)
        if value and (args.screen_all or sol == 'DMSO-d6'):
            models[k][sol] = value
    write(args.out, 'solvents', dict(models=models, notice=NOTICE, license=LICENSE, version=1))
