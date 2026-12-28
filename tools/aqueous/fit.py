"""Fixed scaffold splits. Hyperparameters are compared on fit folds only.
python tools/aqueous/fit.py DIR [--cv]
"""
import sys, json, gzip, hashlib
from pathlib import Path
import numpy as np
import lightgbm as lgb
root = Path(sys.argv[1])
domains = {
    'acid': dict(n=[3,35], lp=[-2.5,6.5], families=['carboxyl','phenol','sulfonamide','imide','hydroxamate','azole','thiol']),
    'base': dict(n=[2,35], lp=[-2.5,6.5], families=['amine','aniline','aza','amidine','imine']),
    'logS': dict(n=[3,50], lp=[-3,9]),
}
def load(split, task):
    rows = json.loads((root/(split+'.json')).read_text())
    meta = json.loads((root/(split+'.meta')).read_text())
    vectors = np.fromfile(root/(split+'.vectors'),dtype='<f4').reshape(-1,meta['width'])
    ix, y, h, names = [], [], [], []
    dom = domains[task]
    for (s,scaffold,values),r in zip(rows,meta['meta']):
        if r is None or task not in values or not dom['n'][0]<=r['n']<=dom['n'][1] or not dom['lp'][0]<=r['lp']<=dom['lp'][1]:
            continue
        if task!='logS' and (len(set(r[task]))!=1 or r[task][0] not in dom['families']):
            continue
        ix.append(r['i'])
        y.append(values[task])
        h.append(int(scaffold[10:14],16)%4)
        names.append(s)
    # Use a broad functional-class centre. Fit residuals instead of
    # requiring a small-data tree ensemble to reconstruct all offsets.
    kinds={s:r[task][0] for (s,_,v),r in zip(rows,meta['meta']) if r and r.get(task)}
    return vectors[ix], np.array(y), np.array(h), names, [kinds.get(s,'') for s in names]
def baseline(kinds,y):
    return {k:round(float(np.median([v for w,v in zip(kinds,y) if w==k])),6) if k else 0 for k in sorted(set(kinds))}
def offsets(kinds,centres):
    return np.array([centres.get(k,0.) for k in kinds])

def learn(x,y,count,seed,leaves,depth,min_leaf,fraction,rate,loss):
    ds=lgb.Dataset(x,label=y)
    opts={'objective':loss,'learning_rate':rate,'num_leaves':leaves,'max_depth':depth,
        'min_data_in_leaf':min_leaf,'feature_fraction':fraction,'bagging_fraction':0.9,'bagging_freq':1,
        'lambda_l2':1.0,'alpha':1.2,'max_bin':95,'seed':seed,'num_threads':4,'deterministic':True,
        'force_col_wise':True,'verbosity':-1}
    return lgb.train(opts,ds,num_boost_round=count)
def pack(tree):
    if 'leaf_value' in tree:
        return round(tree['leaf_value'],9)
    assert tree['decision_type']=='<='
    return [tree['split_feature'],tree['threshold'],pack(tree['left_child']),pack(tree['right_child'])]
def metrics(y,est):
    delta=est-y
    return np.array([np.abs(delta).mean(), (delta**2).mean()**.5,np.quantile(np.abs(delta),.9)])
configs=[
    [18,7,9,.82,.065,'regression'],
    [14,7,7,.65,.065,'regression_l1'],
    [22,8,7,.49,.06,'regression'],
    [22,7,6,.65,.06,'huber'],
]
def cv(task):
    X,y,h,names,kinds=load('fit',task)
    print(task, X.shape, np.bincount(h))
    steps=[150,240,340]
    all_est=[]
    for i,hp in enumerate(configs):
        est=np.zeros((len(steps),len(y)))
        for fold in range(4):
            keep=h!=fold
            centres=baseline([k for k,f in zip(kinds,keep) if f],y[keep])
            base=offsets(kinds,centres)
            model=learn(X[keep],(y-base)[keep],max(steps),123+fold,*hp)
            for j,nt in enumerate(steps):
                est[j,~keep]=base[~keep]+model.predict(X[~keep],num_iteration=nt,num_threads=3)
        all_est.append(est)
        print(i, [metrics(y,p).round(3).tolist() for p in est],flush=True)
    np.savez_compressed(root/('cv-'+task+'.npz'),pred=all_est,y=y,fold=h)
    print('ensemble', metrics(y,np.mean(all_est,axis=0)[1]).round(3))
def train(task,config):
    X,y,_,_,kinds=load('fit',task)
    Xc,yc,_,_,cal=load('calibration',task)
    centres=baseline(kinds,y)
    base=offsets(kinds,centres)
    outputs=[]
    trees=[]
    for j,(i,rounds) in enumerate(config):
        model=learn(X,y-base,rounds,412+j,*configs[i])
        trees.extend(pack(t['tree_structure']) for t in model.dump_model()['tree_info'])
        outputs.append(model.predict(Xc,num_threads=3))
    est=np.mean(outputs,axis=0)+offsets(cal,centres)
    d=np.abs(yc-est)
    # Finite held-out calibration order statistic, independent of the final test.
    rank=min(len(d),int(np.ceil(.9*(len(d)+1))))
    band=float(np.sort(d)[rank-1])
    print(task,'model',len(y),'calibration',len(yc),'MAE/RMSE/q90',metrics(yc,est).round(3),'interval',round(band,3))
    return dict(domain=domains[task],models=len(config),nfit=len(y),ncal=len(yc),interval=round(band,6),
        width=X.shape[1],trees=trees,offsets=centres)
if __name__=='__main__':
    if '--cv' in sys.argv:
        for task in domains:
            cv(task)
    else:
        selection={'acid':[(0,210),(2,260),(3,280)],'base':[(0,225),(2,300),(3,265)],'logS':[(0,260),(2,320),(3,260)]}
        package={task:train(task,c) for task,c in selection.items()}
        raw=json.dumps(dict(version=1,models=package),allow_nan=False,separators=(',',':')).encode('ascii')
        target=root/'aqueous.json.gz'
        target.write_bytes(gzip.compress(raw,compresslevel=9,mtime=0))
        print('Packed',len(raw),target.stat().st_size,hashlib.sha256(target.read_bytes()).hexdigest())
