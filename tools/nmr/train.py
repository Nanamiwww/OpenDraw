"""Build the offline OpenDraw predictors. Python 3.12 + LightGBM 4.6.
Derived data: nmrshiftdb2 Database License. Never mix model files with
MIT-licensed source in downstream catalogues. See docs/nmr.md for the split.
"""
from collections import defaultdict, Counter
import argparse
import gzip
import hashlib
import json
from pathlib import Path

import lightgbm as lgb
import numpy as np

NOTICE = ('Contains information from nmrshiftdb2 (www.nmrshiftdb.org), which is made '
          'available here under the nmrshiftdb2 Database License. '
          'https://svn.code.sf.net/p/nmrshiftdb2/code/trunk/snapshots/nmrshiftdb2datalicense.txt')


def metrics(y, z, selected):
    d = np.abs(y[selected] - z[selected])
    if not len(d):
        return None
    return dict(sites=int(len(d)), mae=round(float(np.mean(d)), 5),
                median=round(float(np.median(d)), 5), p80=round(float(np.quantile(d, .8)), 5),
                p95=round(float(np.quantile(d, .95)), 5))


def compact(tree):
    if 'leaf_value' in tree:
        return round(tree['leaf_value'], 7)
    assert tree['decision_type'] == '<='
    # Features are unsigned integers. Threshold comparison is exact.
    return [tree['split_feature'], int(np.floor(tree['threshold'])),
            compact(tree['left_child']), compact(tree['right_child'])]


def fit(src, out, k, objective):
    count = json.loads((src / 'features.json').read_bytes())
    x = np.fromfile(src / (k + '.bin'), dtype='u1').reshape(-1, count['width'])
    assert x.shape[0] == count['sites'][k]
    labels = (src / (k + '.tsv')).read_text(encoding='ascii').splitlines()
    splits, ids, y, coarse, fine = zip(*(r.split('\t') for r in labels))
    splits, ids, y = np.array(splits, dtype=int), np.array(ids), np.array(y, dtype=float)
    a, b, c = splits < 8, splits == 8, splits == 9
    groups = [set(ids[mask]) for mask in (a, b, c)]
    assert not (groups[0] & groups[1] or groups[1] & groups[2] or groups[0] & groups[2])
    size = [len(g) for g in groups]
    all_sites = Counter(ids[a])
    weights = np.array([1 / max(1, all_sites[s] / 24) for s in ids[a]])
    leaves, min_rows, rounds = {'1H': (96, 14, 650), '13C': (128, 22, 650),
                                '19F': (20, 7, 320), '31P': (35, 9, 440)}[k]
    params = dict(objective=objective, num_leaves=leaves, min_data_in_leaf=min_rows,
                  num_threads=8, learning_rate=.083, feature_fraction=.86, device='cpu',
                  verbosity=-1, deterministic=True, force_col_wise=True, max_bin=127,
                  seed=14421, metric='l1', lambda_l2=.15, max_depth=18)
    d = lgb.Dataset(x[a], label=y[a], weight=weights)
    val = lgb.Dataset(x[b], label=y[b], reference=d)
    model = lgb.train(params, d, num_boost_round=rounds, valid_sets=[val],
                      callbacks=[lgb.early_stopping(65, verbose=False)])
    pred = model.predict(x, num_threads=8)
    # A chemically distinct connectivity contributes at most one count.
    seen, near = defaultdict(set), defaultdict(set)
    for j in np.flatnonzero(a):
        seen[coarse[j]].add(ids[j])
        near[fine[j]].add(ids[j])
    reference = {key: len(v) for key, v in seen.items() if len(v) >= 5}
    familiar = {key: len(v) for key, v in near.items() if len(v) >= 12}
    supported = np.array([r in reference for r in coarse])
    same = np.array([r in familiar for r in fine])
    exchange = (x[:, 0] != 6) if k == '1H' else np.zeros_like(supported)
    bands = np.select([exchange, same], [2, 1], default=0)
    cal = [metrics(y, pred, b & supported & (bands == i)) for i in range(3)]
    result = dict(nucleus=k, trees=model.best_iteration, split=size,
                  train=int(a.sum()), valid=int(b.sum()), test=int(c.sum()),
                  testGroups=len(set(ids[c & supported])), covered=metrics(y, pred, c & supported),
                  all=metrics(y, pred, c), bands=cal, verified=[
                      metrics(y, pred, c & supported & (bands == i)) for i in range(3)])
    data = dict(notice=NOTICE, key=k, version=1, width=int(x.shape[1]),
                reference=reference, familiar=familiar, stats=result,
                trees=[compact(t['tree_structure']) for t in model.dump_model()['tree_info']])
    out.mkdir(parents=True, exist_ok=True)
    payload = json.dumps(data, ensure_ascii=True, separators=(',', ':'), sort_keys=True).encode('ascii')
    with (out / (k + '.json.gz')).open('wb') as f:
        with gzip.GzipFile(filename='', mode='wb', fileobj=f, mtime=0, compresslevel=9) as g:
            g.write(payload)
    result['sha256'] = hashlib.sha256((out / (k + '.json.gz')).read_bytes()).hexdigest()
    np.save(src / (k + '-pred.npy'), pred)
    print(json.dumps(result), flush=True)
    return result


if __name__ == '__main__':
    cli = argparse.ArgumentParser()
    cli.add_argument('data', type=Path)
    cli.add_argument('out', type=Path)
    cli.add_argument('--nuclei', nargs='+', default=['1H', '13C', '31P', '19F'])
    cli.add_argument('--objective', default='regression_l1')
    args = cli.parse_args()
    for nucleus in args.nuclei:
        fit(args.data, args.out, nucleus, args.objective)
