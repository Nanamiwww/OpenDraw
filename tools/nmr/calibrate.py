"""Reference distributions, separate scaffold calibration and locked tests.

Conditions, interval widths and reference summaries are based on training,
early stopping and calibration data. No parameters are chosen on test data.
"""
import argparse
from collections import defaultdict
from pathlib import Path
import gzip
import json
import math
import numpy as np
from scaffold_fit import load, save, metrics


def read(folder, name):
    return json.loads(gzip.decompress((folder/(name+'.json.gz')).read_bytes()))


def info(meta, levels, minimum):
    # A molecule contributes one median per neighbourhood, even when many
    # similar sites or multiple measurements have been reported for it.
    group=defaultdict(lambda:defaultdict(list))
    for j in np.flatnonzero(meta['split']==0):
        group[meta[levels][j]][meta['id'][j]].append(meta['shift'][j])
    return {key:[len(g)]+[round(float(p),4) for p in
             np.quantile([np.median(x) for x in g.values()],[.1,.5,.9])]
            for key,g in group.items() if len(g)>=minimum}


def bucket(k, x, near):
    # Numerically equivalent to neighbourhoodBand in nmr-advanced.js.
    aromatic=x[:,0]==6
    aromatic&=x[:,335+7].astype(bool)
    types=np.select([x[:,0]!=6, aromatic, x[:,1]==1, x[:,1]==2, x[:,2]==3, x[:,2]==2, x[:,2]==1],
                    [0,1,2,3,4,5,6],default=7)
    return types*2 + near.astype(int)


def interval(delta, group, mask, test):
    # A finite-sample order statistic from a separate calibration fold.
    # This is an empirical interval for typical centre errors, not an
    # uncertainty of a spectrometer or simultaneous interval for all peaks.
    fitted={}
    c=np.zeros_like(delta)
    for j in range(16):
        selected=mask & (group==j)
        if selected.sum()<80:
            selected=mask & (group//2==j//2)
        if selected.sum()<80:
            selected=mask
        r=np.sort(delta[selected])
        if len(r)<80:
            raise ValueError('insufficient calibration')
        rank=min(len(r)-1,math.ceil((len(r)+1)*.90)-1)
        width=math.ceil(float(r[rank])*10000)/10000
        c[group==j]=width
        fitted[str(j)]=[int(len(r)),width,round(float(r.mean()),5)]
    return fitted,round(float((delta[test]<=c[test]).mean()),5)


def profile(folder,out,k,include):
    x,meta=load(folder,k)
    data=read(folder,k+'-environment')
    known=np.array([s in data['reference'] for s in meta['coarse']])
    near=np.array([s in data['familiar'] for s in meta['fine']])
    group=bucket(k,x,near)
    y=meta['shift']
    def values(name):
        return np.load(folder/(k+'-'+name+'.npy'))
    env=values('environment')
    base=values('base')
    data['profiles']={key:info(meta,key,minimum) for key,minimum in [('coarse',5),('fine',12)]}
    final={}
    modes=['environment','spatial'] if include else ['environment']
    for mode in modes:
        g=known.copy()
        prediction=env
        current=data
        if mode=='spatial':
            current=read(folder,k+'-spatial')
            space=np.memmap(folder/(k+'-space.bin'), mode='r', dtype='u1').reshape(-1,85)
            g&=space[:,0]==1
            mix=current['mix']
            prediction=env*(1-mix)+values(mode)*mix
        train,dev,cal,test=[g & (meta['split']==i) for i in range(4)]
        details={'sites':[int(m.sum()) for m in [train,dev,cal,test]],
                 'available':int((meta['split']==3).sum()),
                 'scaffolds':[len(set(meta['scaffold'][m])) for m in [train,dev,cal,test]],
                 'molecules':len(set(meta['id'][test])),
                 'baseline':metrics(y,base,test), 'topology':metrics(y,env,test),
                 'covered':metrics(y,prediction,test)}
        current['intervals'],details['coverage90']=interval(abs(y-prediction),group,cal,test)
        current['stats']=details
        if mode=='spatial':
            details['weight']=current['mix']
        if mode=='environment' and k=='1H':
            gap_model=read(folder,'gap')
            gaps=np.load(folder/'gap.npy')
            current['gapTrees']=gap_model['trees']
            details['gaps']={}
            for c in ('vinyl','chiral'):
                mask=(meta['pair']==c) & test & np.isfinite(meta['gap'])
                details['gaps'][c]=dict(distance=metrics(meta['gap'],gaps,mask),
                    merged=metrics(meta['gap'],gaps*0,mask))
        checksum=save(out,mode+'-'+k,current)
        print(k,mode,json.dumps(details),checksum,flush=True)
        final[mode]={'stats':details,'sha256':checksum}
    return final


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('folder',type=Path)
    parser.add_argument('out',type=Path)
    parser.add_argument('--without-space',action='store_true')
    args=parser.parse_args()
    args.out.mkdir(parents=True,exist_ok=True)
    results={k:profile(args.folder,args.out,k,not args.without_space) for k in ['1H','13C']}
    (args.out/'scaffold-results.json').write_text(json.dumps(results,indent=2)+'\n',encoding='ascii')
