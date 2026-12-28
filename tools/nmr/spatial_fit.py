"""Spatial estimation on the same scaffold split as scaffold_fit.py.
Calibrate mixture weight only on development data, separately by nucleus.
The spatial contribution is optional and must be explicitly enabled.
"""
import argparse
from pathlib import Path
import numpy as np
from scaffold_fit import NOTICE, load, save, regression, metrics


def fit(folder, k):
    x, meta = load(folder, k)
    extra = np.fromfile(folder/(k+'-space.bin'), dtype='u1').reshape(-1, 85)
    y = meta['shift']
    a = np.hstack([x, extra])
    # Retain the training examples with missing coordinates, identified by
    # an explicit feature. No unavailable 3D data is imputed at prediction.
    p, trees = regression(a, y, meta, np.ones(len(x), bool),
                          *((96,14) if k == '1H' else (128,22)), seed=14422)
    ref = np.load(folder/(k+'-environment.npy'))
    b = extra[:,0].astype(bool) & (meta['split']==1)
    curve = [(weight, metrics(y, p*weight+ref*(1-weight), b)) for weight in (0,.15,.3,.5,.7,.85,1)]
    print(k, len(trees), curve, flush=True)
    weight, _ = min(curve, key=lambda z:z[1]['mae'])
    np.save(folder/(k+'-spatial.npy'), p)
    save(folder, k+'-spatial', dict(notice=NOTICE, width=a.shape[1], version=2, key=k,
         trees=trees, mix=weight))


if __name__=='__main__':
    cli = argparse.ArgumentParser()
    cli.add_argument('folder', type=Path)
    args = cli.parse_args()
    for k in ('1H','13C'):
        fit(args.folder, k)
