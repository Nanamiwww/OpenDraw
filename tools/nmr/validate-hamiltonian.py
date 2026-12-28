"""Independent dense Kronecker-product check of the bundled JS spin solver.

Only local synthetic offsets and couplings. Run from the source root.
"""
from functools import reduce
import json
import subprocess
import numpy as np

eyes = np.eye(2)
z = np.diag([.5, -.5])
x = np.array([[0, .5], [.5, 0]])
y = np.array([[0, -.5j], [.5j, 0]])


def dense(offsets, links):
    n = len(offsets)
    def op(matrix, i):
        return reduce(np.kron, [matrix if i == j else eyes for j in range(n)])
    # A large, common shift separates adjacent magnetisation manifolds.
    carrier = 64000.
    H = sum((carrier+o)*op(z, i) for i,o in enumerate(offsets))
    for i,j,v in links:
        H += v*sum((op(t,i) @ op(t,j)).real for t in (x,y,z))
    evals, U = np.linalg.eigh(H)
    intensity = np.abs(U.T @ sum(op(x+1j*y,i) for i in range(n)) @ U)**2 / (2**(n-1))
    peaks = sorted((evals[i]-evals[j]-carrier, intensity[i,j])
                   for i,j in np.argwhere(intensity>1e-13))
    merged = []
    for shift, area in peaks:
        if merged and shift-merged[-1][0] <= 1e-7:
            a,b = merged.pop()
            merged.append(((a*b+shift*area)/(b+area),b+area))
        else:
            merged.append((shift,area))
    return np.array([(a,b) for a,b in merged if b>1.e-8])


def examples():
    for mhz in [60,400,800]:
        for ppm,links in [
            ([3.60,3.49],[[0,1,-14.6]]),
            ([3.25,3.02,3.70],[[0,1,-14.7],[0,2,8.0],[1,2,5.6]]),
            ([5.70,5.29,6.71],[[0,1,1.4],[0,2,17.2],[1,2,10.9]]),
            ([3.8,3.8,3.72,3.72],[[i,j,6.5] for i in (0,1) for j in (2,3)]),
            ([6.9,6.9,6.99,6.99],[[0,1,2.3],[2,3,2.3],[0,2,8.4],[1,3,8.4]])
        ]:
            yield [[p*mhz for p in ppm],links]
    rng = np.random.default_rng(325)
    for n in range(2,8):
        for _ in range(3):
            yield [rng.uniform(-50,50,n).tolist(),[[i,i+1,rng.uniform(-14,15)] for i in range(n-1)]]


if __name__=='__main__':
    tests = list(examples())
    script = """import fs from 'node:fs';
import {spinTransitions} from './frontend/dist/js/spin-system.js';
console.log(JSON.stringify(JSON.parse(fs.readFileSync(0,'utf8')).map(
  ([x,v])=>spinTransitions(x,v).filter(l=>l.y>1e-8).map(l=>[l.x,l.y]))));"""
    js = json.loads(subprocess.check_output(['node','--input-type=module','-e',script],input=json.dumps(tests).encode()))
    deviations, total = [], 0
    for case, spectrum in zip(tests,js,strict=True):
        ref = dense(*case)
        test = np.array(spectrum)
        assert ref.shape==test.shape
        deviations.append(np.max(np.abs(ref-test),axis=0))
        total += len(ref)
    peak, weight = np.max(deviations,axis=0)
    assert max(peak,weight)<2.e-7
    print(len(tests),'spectra',total,'lines, max deviations',peak,'Hz and',weight,'relative intensity')
