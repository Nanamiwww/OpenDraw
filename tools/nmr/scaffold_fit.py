"""Head-to-head shift validation. Test labels are not used for fitting,
early stopping, choosing descriptors, grouping references, or calibration.
Input files are produced by structures.py and site-table.mjs.
"""
from collections import Counter, defaultdict
from pathlib import Path
import argparse
import gzip
import hashlib
import json
import numpy as np
import lightgbm as lgb
from train import NOTICE, compact, metrics


def save(folder, name, data):
    b = json.dumps(data, ensure_ascii=True, separators=(',', ':'), sort_keys=True).encode('ascii')
    output = folder / (name + '.json.gz')
    with output.open('wb') as f, gzip.GzipFile(filename='', mode='wb', fileobj=f, mtime=0) as z:
        z.write(b)
    return hashlib.sha256(output.read_bytes()).hexdigest()


def load(folder, k):
    width = json.loads((folder/'features.json').read_bytes())['width']
    x = np.memmap(folder / (k+'.bin'), mode='r', dtype='u1').reshape(-1, width)
    table = (folder/(k+'.tsv')).read_text(encoding='ascii').splitlines()
    cols = list(zip(*(line.split('\t') for line in table), strict=True))
    assert len(x) == len(table) and len(cols) == 13 and width == 853
    data = {}
    for name, col in zip(('split','id','scaffold','record','site','shift','coarse','fine','ctx',
                          'pair','gap','cd','dmso'), cols):
        if name in ('shift','gap','cd','dmso'):
            data[name] = np.array([float(t) if t else np.nan for t in col])
        elif name in ('split','record','site'):
            data[name] = np.array(col, dtype=int)
        else:
            data[name] = np.array(col, dtype=object)
    for name in ('id','scaffold','record'):
        splits = [set(data[name][data['split'] == i]) for i in range(4)]
        assert len(set.union(*splits)) == sum(len(z) for z in splits)
    return x, data


def regression(x, y, meta, mask, size, leaf, rounds=650, seed=14421, objective='regression_l1',
               rate=.083, fraction=.86, l2=.15):
    a, b = (mask & (meta['split'] == j) for j in (0, 1))
    ids = Counter(meta['id'][a])
    w = np.array([1/max(1, ids[k]/24) for k in meta['id'][a]])
    params = dict(objective=objective, num_leaves=size, min_data_in_leaf=leaf,
                  num_threads=5, learning_rate=rate, feature_fraction=fraction,
                  device='cpu', verbosity=-1, deterministic=True, force_col_wise=True,
                  max_bin=127, seed=seed, metric='l1', lambda_l2=l2, max_depth=18)
    d = lgb.Dataset(np.ascontiguousarray(x[a]), label=y[a], weight=w)
    val = lgb.Dataset(np.ascontiguousarray(x[b]), label=y[b], reference=d)
    model = lgb.train(params, d, num_boost_round=rounds, valid_sets=[val],
                      callbacks=[lgb.early_stopping(65, verbose=False)])
    pred = model.predict(x, num_threads=5)
    trees = [compact(t['tree_structure']) for t in model.dump_model()['tree_info']]
    return pred, trees


def ref_counts(meta):
    train = np.flatnonzero(meta['split'] == 0)
    def counts(attr, threshold):
        groups = defaultdict(set)
        for i in train:
            groups[meta[attr][i]].add(meta['id'][i])
        return {s:len(v) for s,v in groups.items() if len(v) >= threshold}
    return counts('coarse', 5), counts('fine', 12)


def baseline(k, x, meta):
    out = dict()
    for size in [335, x.shape[1]]:
        key = 'base' if size == 335 else 'environment'
        params = (96,14) if k == '1H' else (128,22)
        p, trees = regression(x[:, :size], meta['shift'], meta, np.ones(len(x), bool), *params)
        out[key] = (p, trees)
        print(k, key, size, len(trees), metrics(meta['shift'], p, meta['split']==1), flush=True)
    return out


def fit(folder, k):
    x, meta = load(folder, k)
    coarse, fine = ref_counts(meta)
    fit = baseline(k, x, meta)
    for name, (pred, trees) in fit.items():
        np.save(folder / (k+'-'+name+'.npy'), pred)
        save(folder, k+'-'+name, dict(key=k, notice=NOTICE, width=335 if name=='base' else x.shape[1],
             trees=trees, version=2, reference=coarse, familiar=fine))
    if k == '1H':
        gaps = meta['gap']
        selected = np.isfinite(gaps)
        for code in ('vinyl','chiral'):
            for i in (0,1,2,3):
                subset = selected & (meta['pair']==code) & (meta['split']==i)
                print(code, i, int(subset.sum()), flush=True)
        pred, trees = regression(x, gaps, meta, selected, 12, 14, rounds=170, rate=.06, l2=.5)
        print('gap', len(trees), metrics(gaps,pred,selected&(meta['split']==1)), flush=True)
        np.save(folder / 'gap.npy', pred)
        save(folder, 'gap', dict(key='1H', notice=NOTICE, width=x.shape[1], version=2, trees=trees))


if __name__ == '__main__':
    cli = argparse.ArgumentParser()
    cli.add_argument('folder', type=Path)
    cli.add_argument('--nuclei', nargs='+', default=['1H','13C'])
    args = cli.parse_args()
    for k in args.nuclei:
        fit(args.folder, k)
