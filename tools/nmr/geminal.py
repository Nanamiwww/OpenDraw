"""Empirical geminal and vicinal |J| summaries of isolated AB/ABX patterns.
NMRexp (Wang & Zhu) CC BY 4.0 https://doi.org/10.5281/zenodo.17296666
This estimates observed coupling magnitudes. The signs in the spin
Hamiltonian are a separate stated convention, not measured here.
"""
import ast
import argparse
import json
import re
from collections import Counter
from hashlib import sha256, file_digest
from pathlib import Path
from itertools import combinations
from rdkit import Chem, RDLogger
import duckdb
from couplings import SOURCE, fit

RDLogger.DisableLog('rdApp.*')


def identify(m, peaks):
    if not all(len(v)==5 and re.fullmatch(r'[0-9]+H',str(v[2])) for v in peaks):
        return {}
    atoms = list(m.GetAtoms())
    h = [a.GetTotalNumHs() for a in atoms]
    if sum(h) != sum(int(v[2][:-1]) for v in peaks):
        return {}
    singles, doubles = [], []
    for kind, raw, n, hi, lo in peaks:
        if n != '1H' or hi != lo or kind not in ('d','dd'):
            continue
        js = ast.literal_eval(raw) if isinstance(raw,str) else raw
        if not isinstance(js,list) or not all(re.fullmatch(r'\d+(\.\d+)?Hz',s) for s in js):
            continue
        values = sorted([float(s[:-2]) for s in js])
        if kind == 'dd' and len(values)==2:
            doubles.append((float(hi),*values))
        if kind == 'd' and len(values)==1:
            singles.append((float(hi),values[0]))
    if not doubles and len(singles)<2:
        return {}
    c = {a.GetIdx() for a in atoms if a.GetAtomicNum()==6}
    nb = [{a.GetIdx() for a in atom.GetNeighbors()} for atom in atoms]
    vic = [{k for k in ns & c if h[k]} for ns in nb]
    aliphatic = {i for i in c if h[i]==2 and atoms[i].GetHybridization()==Chem.HybridizationType.SP3}
    terminal = [i for i in c if h[i]==2 and atoms[i].GetHybridization()==Chem.HybridizationType.SP2]
    marked = {a.GetIdx() for a in atoms if a.HasProp('_CIPCode')}
    result = {}
    if len(terminal)==1 and len(vic[terminal[0]])==1 and len(doubles)>=3:
        i = terminal[0]
        j = next(iter(vic[i]))
        if h[j]==1 and vic[j]=={i}:
            a = [(x,y) for x,y in combinations(doubles,2)
                 if all(3.8<=p[0]<=7.8 and .2<=p[1]<=4 and 5<=p[2]<=21 for p in (x,y))
                 and abs(x[1]-y[1])<=.6 and abs(x[2]-y[2])>=3
                 and any(4.2<=z[0]<=8.5 and abs(z[1]-min(x[2],y[2]))<=.6 and
                         abs(z[2]-max(x[2],y[2]))<=.6 for z in doubles)]
            if len(a)==1:
                x,y=sorted(a[0],reverse=True)
                result.update(vinyl2=(x[1]+y[1])/2, vinyl3a=x[2], vinyl3b=y[2])
    if marked and len(aliphatic)==1:
        i = next(iter(aliphatic))
        if not vic[i]:
            a = [v for v in singles if 1<=v[0]<=5.9 and 8<=v[1]<=21]
            if len(a)==2 and abs(a[0][1]-a[1][1])<=.6:
                result.update(isolated2=(a[0][1]+a[1][1])/2)
        elif len(vic[i])==1:
            j = next(iter(vic[i]))
            if j in marked and h[j]==1 and vic[j]=={i}:
                a=[(x,y) for x,y in combinations(doubles,2)
                    if all(.3<=p[0]<=6.4 and .5<=p[1]<=12.5 and 9<=p[2]<=20 for p in (x,y))
                    and abs(x[2]-y[2])<=.6 and abs(x[1]-y[1])>.6
                    and any(z not in (x,y) and .4<=z[0]<=6.8 and abs(z[1]-min(x[1],y[1]))<=.6 and
                        abs(z[2]-max(x[1],y[1]))<=.6 for z in doubles)]
                if len(a)==1:
                    x,y=sorted(a[0],reverse=True)
                    result.update(chiral2=(x[2]+y[2])/2, chiral3a=x[1], chiral3b=y[1])
    return result


def collect(source):
    with source.open('rb') as f:
        assert file_digest(f,'sha256').hexdigest()==SOURCE
    db=duckdb.connect(config={'threads':3,'memory_limit':'1200MB','autoinstall_known_extensions':'false'})
    db.read_parquet(str(source)).create_view('raw')
    rec=db.execute("""SELECT SMILES, NMR_solvent, NMR_processed FROM raw
     WHERE NMR_type='1H NMR' AND NMR_solvent IN ('CDCl3','DMSO-d6')
     AND Atom_number<=44 AND length(SMILES) BETWEEN 3 AND 156
     AND NOT regexp_matches(SMILES,'[.PF:]')
     AND length(NMR_processed) BETWEEN 4 AND 3000 AND contains(NMR_processed,'Hz')
     AND ((contains(SMILES,'@') AND contains(NMR_processed,'''d'''))
       OR (contains(NMR_processed,'''dd''') AND (contains(SMILES,'@') OR contains(SMILES,'C=C'))))""")
    while rows:=rec.fetchmany(5000):
        for s,sol,raw in rows:
            try:
                m=Chem.MolFromSmiles(s)
                if not m or any(a.GetIsotope() or a.GetNumRadicalElectrons() or a.GetFormalCharge()
                                for a in m.GetAtoms()):
                    continue
                values=identify(m,ast.literal_eval(raw))
                if not values:
                    continue
                code=Chem.MolToSmiles(m,isomericSmiles=False)
                yield sha256(code.encode()).hexdigest(),sol,values
            except (ValueError,TypeError,IndexError,SyntaxError,StopIteration):
                continue
    db.close()


if __name__=='__main__':
    cli=argparse.ArgumentParser()
    cli.add_argument('file',type=Path)
    cli.add_argument('out',type=Path)
    args=cli.parse_args()
    examples=list(collect(args.file))
    print(Counter(name for _,_,v in examples for name in v))
    result=fit(examples)
    args.out.write_text(json.dumps(result,indent=2,sort_keys=True)+'\n',encoding='utf-8')
    print(result)
