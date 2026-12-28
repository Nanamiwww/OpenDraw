"""Empirical |J| from identifiable spin patterns in NMRexp (Wang & Zhu).
DOI 10.5281/zenodo.17296666, CC BY 4.0. No source spectra in the product.
Match entire neutral molecules, using chemical shifts only to exclude
unassignable patterns. A preselected test split is by connectivity.
"""
from __future__ import annotations
import argparse
import ast
from collections import defaultdict
from concurrent.futures import ProcessPoolExecutor
from hashlib import file_digest, sha256
from pathlib import Path
import json
import math
import re
from statistics import median
from rdkit import Chem, RDLogger

RDLogger.DisableLog("rdApp.*")
SOURCE = 'f438d0052f3b36594e35f7141257b1533be2ec5f1680019e62ee556964281b7d'


def spin_rows(path):
    import duckdb
    with path.open('rb') as f:
        if file_digest(f, 'sha256').hexdigest() != SOURCE:
            raise ValueError('Unexpected NMRexp release')
    db = duckdb.connect(config={'threads': 3, 'memory_limit': '1700MB', 'autoinstall_known_extensions': 'false'})
    db.read_parquet(str(path)).create_view('raw')
    data = db.execute("""
        SELECT SMILES,NMR_type,NMR_solvent,NMR_processed FROM raw
        WHERE NMR_type IN ('1H NMR','13C NMR') AND NMR_solvent IN ('CDCl3','DMSO-d6')
          AND Atom_number<=22 AND length(SMILES) BETWEEN 3 AND 100
          AND length(NMR_processed) BETWEEN 4 AND 1600
          AND NOT regexp_matches(SMILES,'[.P:]')
          AND CASE WHEN NMR_type='13C NMR'
            THEN contains(SMILES,'F') AND regexp_matches(NMR_processed, '''(d|q|t)''')
            ELSE NOT contains(SMILES,'F') AND contains(NMR_processed,'Hz')
              AND regexp_matches(NMR_processed, '''(d|dd|t|sept|q)''') END""")
    while rows := data.fetchmany(1800):
        yield rows
    db.close()


def consistent(j1, j2):
    return abs(j1-j2) <= .45


def signal(rows, kind, n, low, high):
    return [(d, js) for k, js, count, d in rows if k == kind and n == count and low <= d <= high]


def proton_pairs(m, peaks):
    atoms = list(m.GetAtoms())
    h = [a.GetTotalNumHs() for a in atoms]
    if not all(len(v) == 5 and re.fullmatch('[0-9]+H', str(v[2])) for v in peaks):
        return {}
    if sum(h) != sum(int(v[2][:-1]) for v in peaks):
        return {}
    rows = []
    for k, js, count, hi, lo in peaks:
        if k not in ('t', 'd', 'dd', 'q', 'sept', 'hept', 'septet') or hi != lo:
            continue
        if len(js) != (2 if k == 'dd' else 1) or not all(re.fullmatch(r'\d+(\.\d+)?Hz', j) for j in js):
            continue
        values = sorted(float(j[:-2]) for j in js)
        if all(.1 <= v <= 35 for v in values):
            rows.append((k, values, int(count[:-1]), float(hi)))
    if not rows:
        return {}
    c = {i for i, a in enumerate(atoms) if a.GetAtomicNum() == 6}
    ar = {i for i in c if atoms[i].GetIsAromatic()}
    sp3 = {i for i in c if atoms[i].GetHybridization() == Chem.HybridizationType.SP3 and not atoms[i].IsInRing()}
    nb = [{b.GetIdx() for b in a.GetNeighbors()} for a in atoms]
    vic = [set(j for j in r & c if h[j]) for r in nb]
    methyl = {i for i in sp3 if h[i] == 3}
    pairs = {}
    # A unique CH3–CH2–Y, with no other vicinal proton on the methylene.
    ethyl = [(i, j) for i in methyl for j in nb[i] & sp3 if h[j] == 2]
    if len(ethyl) == 1:
        i, j = ethyl[0]
        a, b = signal(rows, 't', 3, -.2, 2.2), signal(rows, 'q', 2, .4, 5.4)
        if vic[j] == {i} and len(a) == len(b) == 1:
            x, y = a[0][1][0], b[0][1][0]
            if consistent(x, y) and b[0][0]-a[0][0] >= .35:
                k = next(iter(nb[j] - {i}))
                pairs['ethyl'+str(atoms[k].GetAtomicNum())] = (x+y)/2
    # One methine next to either one methyl or two equivalent methyls.
    branches = [j for j in sp3 if h[j] == 1 and nb[j] & methyl]
    if len(branches) == 1:
        j = branches[0]
        n = len(nb[j] & methyl)
        a = signal(rows, 'd', 3*n, -.2, 2.3)
        if n in (1, 2) and len(a) == 1:
            if n == 2:
                b = sum((signal(rows, k, 1, .4, 5.4) for k in ('sept', 'septet', 'hept')), [])
                if len(b)==1 and consistent(b[0][1][0], a[0][1][0]):
                    pairs['isopropyl'] = (a[0][1][0]+b[0][1][0])/2
            elif len(methyl) == 1:
                pairs['methylCH'] = a[0][1][0]
    methylene = [(i, j) for i in sp3 if h[i] == 2 for j in nb[i] & sp3 if i < j and h[j] == 2]
    t = signal(rows, 't', 2, .5, 5.3)
    if len(methylene)==1 and len(t)==2 and abs(t[0][0]-t[1][0]) >= .35:
        i, j = methylene[0]
        if len(vic[i])==len(vic[j])==1 and consistent(t[0][1][0], t[1][1][0]):
            pairs['methylene'] = (t[0][1][0]+t[1][1][0])/2
    olefin = [b for b in m.GetBonds() if b.GetBondType() == Chem.BondType.DOUBLE
              and b.GetBeginAtomIdx() in c and b.GetEndAtomIdx() in c]
    if len(olefin)==1:
        bond = olefin[0]
        p, q = bond.GetBeginAtomIdx(), bond.GetEndAtomIdx()
        d = signal(rows, 'd', 1, 4.5, 8.8)
        if h[p]==h[q]==1 and len(vic[p])==len(vic[q])==1 and len(d)==2:
            if abs(d[0][0]-d[1][0])>.35 and consistent(d[0][1][0], d[1][1][0]):
                code = {Chem.BondStereo.STEREOE:'trans', Chem.BondStereo.STEREOZ:'cis'}.get(bond.GetStereo())
                if code:
                    pairs[code] = (d[0][1][0]+d[1][1][0])/2
    if olefin or len(ar)!=6 or not any(set(r)==ar for r in m.GetRingInfo().AtomRings()):
        return pairs
    sites = [i for i in ar if h[i]==1]
    d = signal(rows, 'd', 1, 5.7, 8.8)
    if len(sites)==2 and len(d)==2 and consistent(d[0][1][0], d[1][1][0]):
        i, j = sites
        if j in nb[i] or nb[i] & nb[j] & ar:
            pairs['ortho' if j in nb[i] else 'meta'] = (d[0][1][0]+d[1][1][0])/2
    if len(sites)==3 and len(d)==2:
        # 1,2,4 array of aromatic H: one ortho, one meta neighbour.
        ds = sorted(len(nb[i] & set(sites)) for i in sites)
        dd = signal(rows, 'dd', 1, 5.7, 8.8)
        if ds==[0, 1, 1] and len(dd)==1:
            js = sorted(x[1][0] for x in d)
            if all(consistent(j, k) for j, k in zip(js, dd[0][1])):
                pairs['meta'], pairs['ortho'] = [(j+k)/2 for j,k in zip(js,dd[0][1])]
    if len(sites)==4 and all(len(nb[i]&set(sites))==1 for i in sites):
        d2=signal(rows,'d',2,5.7,8.8)
        if len(d2)==2 and consistent(d2[0][1][0],d2[1][1][0]):
            pairs['paraRing']=(d2[0][1][0]+d2[1][1][0])/2
    return pairs


def fluoro_pairs(m, peaks):
    # One F-bearing carbon. The multiplicity fixes the number of equivalent F.
    fs = [a for a in m.GetAtoms() if a.GetAtomicNum()==9]
    if not 1<=len(fs)<=3 or any(a.GetDegree()!=1 for a in fs):
        return {}
    c = fs[0].GetNeighbors()[0]
    if c.GetAtomicNum()!=6 or any(f.GetNeighbors()[0].GetIdx()!=c.GetIdx() for f in fs):
        return {}
    if any(len(p)!=3 for p in peaks):
        return {}
    js=sorted((float(j) for _,k,j in peaks if k==' dtq'[len(fs)] and isinstance(j,(float,int)) and 0<j<500), reverse=True)
    if not js or js[0]<100:
        return {}
    code='arylF' if c.GetIsAromatic() else 'CF'+str(len(fs))
    if not c.GetIsAromatic() and c.GetHybridization()!=Chem.HybridizationType.SP3:
        return {}
    # Separate aryl–CF3, acyl–CF3, alkyl–CF3 and heteroatom-bound CF3.
    # CF and CF2 also depend on carbon substitution and H count.
    neighbours=[n for n in c.GetNeighbors() if n.GetAtomicNum()!=9]
    def group(n):
        if n.GetAtomicNum()!=6:
            return n.GetSymbol()
        return 'Ar' if n.GetIsAromatic() else 'C' if n.GetHybridization()==Chem.HybridizationType.SP3 else 'pi'
    env=''.join(sorted(group(n) for n in neighbours))
    if code!='arylF':
        code+='_'+str(c.GetTotalNumHs())+env
    result={code:js[0]}
    if len(fs)==3 and len(js)>=2 and c.GetDegree()==4 and js[1]<100 and neighbours[0].GetAtomicNum()==6:
        result['nearCF3_'+env]=js[1]
    if code=='arylF' and len(js)==6 and len(m.GetRingInfo().AtomRings())==1:
        ring=m.GetRingInfo().AtomRings()[0]
        if len(ring)==6 and all(m.GetAtomWithIdx(j).GetAtomicNum()==6 for j in ring):
            result.update(orthoCF=median(js[1:3]),metaCF=median(js[3:5]),paraCF=js[5])
    return result


def collect(block):
    data=[]
    for smiles,key,solvent,raw in block:
        try:
            m=Chem.MolFromSmiles(smiles)
            if m is None or any(a.GetIsotope() or a.GetNumRadicalElectrons() or a.GetFormalCharge()
                               for a in m.GetAtoms()):
                continue
            peaks=ast.literal_eval(raw)
            pairs=proton_pairs(m,peaks) if key=='1H NMR' else fluoro_pairs(m,peaks)
            if pairs:
                code=Chem.MolToSmiles(m,isomericSmiles=False)
                data.append((sha256(code.encode()).hexdigest(),solvent,pairs))
        except (ValueError,TypeError,IndexError,SyntaxError,StopIteration):
            continue
    return data


def fit(rows):
    values=defaultdict(lambda:defaultdict(list))
    for key,sol,pairs in rows:
        for kind,j in pairs.items():
            values[kind][key].append(j)
    results={}
    for kind in sorted(values):
        train,test=[],[]
        for key,obs in values[kind].items():
            (test if int(key[:8],16)%5==0 else train).append(median(obs))
        if len(train)<80 or len(test)<20:
            continue
        j=round(median(train),1)
        err=sorted(abs(x-j) for x in test)
        results[kind]={'hz':j,'fit':len(train),'test':len(test),
                       'mae':round(math.fsum(err)/len(test),3),
                       'median':round(median(err),3),'p90':round(err[math.ceil(len(err)*.9)-1],3)}
    return results


def coefficients(result):
    """Use only the more repeatable carbon environments in the interactive view."""
    selected={}
    for kind,stats in result.items():
        if kind.startswith('CF') and (stats['fit']<300 or stats['test']<80 or
                                       stats['mae']>7 or stats['p90']>13):
            continue
        selected[kind]=stats
    entries=[json.dumps(k)+': '+json.dumps(v,sort_keys=True) for k,v in selected.items()]
    return ("// Wang & Zhu, NMRexp (CC BY 4.0) https://doi.org/10.5281/zenodo.17296666\n"
            "// Estimated |J|, in Hz. See tools/nmr/couplings.py and docs/nmr.md.\n"
            "export const couplingStats=Object.freeze({\n  "+',\n  '.join(entries)+"\n});\n")


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('parquet',type=Path)
    parser.add_argument('output',type=Path)
    parser.add_argument('--jobs',type=int,default=4)
    parser.add_argument('--runtime',type=Path)
    args=parser.parse_args()
    rows=[]
    with ProcessPoolExecutor(max_workers=args.jobs) as pool:
        pending=[]
        for i,block in enumerate(spin_rows(args.parquet)):
            pending.append(pool.submit(collect,block))
            if len(pending)>args.jobs*2:
                rows.extend(pending.pop(0).result())
            if i%50==0:
                print('Batches',i,'qualified',len(rows),flush=True)
        for r in pending:
            rows.extend(r.result())
    result=fit(rows)
    args.output.write_text(json.dumps(result,indent=2,sort_keys=True)+'\n',encoding='utf-8')
    if args.runtime:
        args.runtime.write_text(coefficients(result),encoding='utf-8',newline='\n')
    print(result)
