"""Cross-fitted secondary calibration for CDCl3 and D2O.
Uses only solvent-tagged assignments in nmrshiftdb2. See docs/nmr.md.
"""
import argparse
import gzip
import hashlib
import json
from collections import Counter
from pathlib import Path

import lightgbm as lgb
import numpy as np
from train import NOTICE, metrics, compact


def read(src, k):
    labels = (src / (k + '.tsv')).read_text(encoding='ascii').splitlines()
    splits, ids, y, coarse, _ = zip(*(r.split('\t') for r in labels))
    splits, ids, y = np.array(splits, dtype=int), np.array(ids), np.array(y, dtype=float)
    x = np.fromfile(src / (k + '.bin'), dtype='u1').reshape(-1, 335)
    assert x.shape[0] == len(y)
    sol = [s.split('\t') for s in (src / (k + '-solvents.tsv')).read_text(encoding='utf-8').splitlines()]
    return x, y, splits, ids, coarse, sol


def crossfit(src, k, x, y, splits, ids, sol, rounds):
    # Exclude the entire connectivity from its own prediction. Reserve folds
    # 8 and 9 for tuning and testing, just as in train.py.
    mask = np.zeros(len(x), dtype=bool)
    mask[[int(i) for i, _, _ in sol]] = True
    z = np.full(len(x), np.nan)
    for i in range(4):
        held = (splits < 8) & (splits % 4 == i)
        train = (splits < 8) & ~held
        selected = held & mask
        counts = Counter(ids[train])
        weights = np.array([1 / max(1, counts[s] / 24) for s in ids[train]])
        assert not set(ids[selected]) & set(ids[train])
        leaves, rows = (96, 14) if k == '1H' else (128, 22)
        params = dict(objective='regression_l1', num_leaves=leaves, min_data_in_leaf=rows,
                      num_threads=8, learning_rate=.083, feature_fraction=.86, device='cpu',
                      verbosity=-1, deterministic=True, force_col_wise=True, max_bin=127,
                      seed=14421, metric='l1', lambda_l2=.15, max_depth=18)
        model = lgb.train(params, lgb.Dataset(x[train], label=y[train], weight=weights), num_boost_round=rounds)
        z[selected] = model.predict(x[selected], num_threads=8)
        print(k, i, int(selected.sum()), flush=True)
    np.save(src / (k + '-cross.npy'), z)


def fit(src, out, k, medium):
    x, y, splits, ids, coarse, sol = read(src, k)
    base = json.loads(gzip.decompress((out / (k + '.json.gz')).read_bytes()))
    if not (src / (k + '-cross.npy')).exists():
        crossfit(src, k, x, y, splits, ids, sol, len(base['trees']))
    z = np.load(src / (k + '-cross.npy'))
    full = np.load(src / (k + '-pred.npy'))
    z[splits >= 8] = full[splits >= 8]
    records = [(int(i), float(v)) for i, solvent, v in sol
               if solvent == medium and coarse[int(i)] in base['reference']
               and (medium != 'Deuteriumoxide (D2O)' or k != '1H' or x[int(i), 0] == 6)]
    idx, delta = map(np.asarray, zip(*records))
    assert np.isfinite(z[idx]).all()
    a = splits[idx] < 8
    b = splits[idx] == 8
    c = splits[idx] == 9
    # Only fit the systematic part. No spectral features at inference.
    xx, ref = x[idx], z[idx]
    residual = delta - ref
    params = dict(objective='regression_l1', num_leaves=10, min_data_in_leaf=66,
                  num_threads=6, learning_rate=.095, feature_fraction=.92, verbosity=-1,
                  deterministic=True, force_col_wise=True, max_depth=5, seed=144, metric='l1')
    train = lgb.Dataset(xx[a], label=residual[a])
    valid = lgb.Dataset(xx[b], label=residual[b], reference=train)
    model = lgb.train(params, train, num_boost_round=80, valid_sets=[valid],
                      callbacks=[lgb.early_stopping(15, verbose=False)])
    correction = model.predict(xx, num_threads=6)
    before, after = metrics(delta, ref, b), metrics(delta, ref + correction, b)
    enabled = after['mae'] < before['mae']
    result = dict(key=k, medium=medium, split=[len(set(ids[idx[t]])) for t in (a, b, c)],
                  sites=[int(t.sum()) for t in (a, b, c)], enabled=enabled, trees=model.best_iteration,
                  valid=[before, after], test=[metrics(delta, ref, c), metrics(delta, ref + correction, c)])
    print(result, flush=True)
    return dict(trees=[compact(t['tree_structure']) for t in model.dump_model()['tree_info']]
                if enabled else [], stats=result, width=335)


def write(out, name, data):
    payload = json.dumps(data, separators=(',', ':'), sort_keys=True).encode('ascii')
    with (out / (name + '.json.gz')).open('wb') as f:
        with gzip.GzipFile(filename='', mode='wb', fileobj=f, mtime=0, compresslevel=9) as g:
            g.write(payload)
    print(name, hashlib.sha256((out / (name + '.json.gz')).read_bytes()).hexdigest())


if __name__ == '__main__':
    cli = argparse.ArgumentParser()
    cli.add_argument('data', type=Path)
    cli.add_argument('models', type=Path)
    cli.add_argument('--screen-all', action='store_true')
    args = cli.parse_args()
    choices = [('CDCl3', 'Chloroform-D1 (CDCl3)')]
    if args.screen_all:
        choices.append(('D2O', 'Deuteriumoxide (D2O)'))
    result = {k: {sol: fit(args.data, args.models, k, tag) for sol, tag in choices}
              for k in ['1H', '13C']}
    write(args.models, 'reference', dict(version=1, models=result, notice=NOTICE))
