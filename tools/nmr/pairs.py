"""Build same-molecule solvent pairs from the pinned NMRexp release.
NMRexp, Wang & Zhu, DOI 10.5281/zenodo.17296666, CC BY 4.0.
The public software ships fitted parameters only, never the source spectra.
"""
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
import argparse
import hashlib
import json


def canonical(lines):
    from rdkit import Chem, RDLogger
    RDLogger.DisableLog('rdApp.*')
    out = []
    for line in lines:
        try:
            m = Chem.MolFromSmiles(line)
            if not m or m.GetNumAtoms() > 150 or any(a.GetAtomMapNum() or a.GetIsotope() or
                   a.GetNumRadicalElectrons() for a in m.GetAtoms()):
                continue
            # Keep all stereochemistry when pairing. Use connectivity only
            # when assigning whole families to the validation/test folds.
            out.append([line, Chem.MolToSmiles(m, isomericSmiles=True)])
        except (RuntimeError, ValueError, OverflowError):
            continue
    return ''.join(s+'\t'+v+'\n' for s, v in out if '\t' not in s and '\n' not in s)


def collect(path, out, jobs):
    import duckdb
    with path.open('rb') as f:
        assert hashlib.file_digest(f, 'sha256').hexdigest() == 'f438d0052f3b36594e35f7141257b1533be2ec5f1680019e62ee556964281b7d'
    out.mkdir(exist_ok=True, parents=True)
    db = duckdb.connect(config={'threads': 6, 'memory_limit': '2600MB', 'autoinstall_known_extensions': 'false'})
    db.read_parquet(str(path)).create_view('raw')
    db.execute("""create temp view d as
        select SMILES s,NMR_type k,NMR_solvent sol,NMR_processed peaks,
               Atom_number n,Atom_number_diff_env sites, Atom_number_abstract measured
        from raw where length(SMILES) between 2 and 260 and not contains(SMILES, '.')
          and not contains(SMILES, chr(9)) and not contains(SMILES,chr(10))
          and NMR_type in ('1H NMR','13C NMR','19F NMR','31P NMR')
          and NMR_solvent in ('CDCl3','DMSO-d6','CD3COCD3','CD2Cl2','C6D6','CD3OD','CD3CN',
                              'D2O','THF-d8','PhMe-d8','pyridine-d5','DMF-d7')
          and length(NMR_processed) between 4 and 8192""")
    names = out / 'canonical.tsv'
    if not names.exists():
        unique = [s for s, in db.execute("select distinct s from d order by 1").fetchall()]
        print('Unique strings', len(unique), flush=True)
        step = 2000
        chunks = (unique[i:i+step] for i in range(0, len(unique), step))
        temp = names.with_suffix('.part')
        with ProcessPoolExecutor(max_workers=jobs) as pool, temp.open('w', encoding='utf-8', newline='') as f:
            for j, block in enumerate(pool.map(canonical, chunks)):
                f.write(block)
                if j % 100 == 0:
                    print(j*step, flush=True)
        temp.replace(names)
    db.read_csv(str(names), delimiter='\t', quotechar='', header=False, columns={'s': 'VARCHAR', 'mol': 'VARCHAR'}).create_view('strings')
    db.execute("""create temp table paired as
        select mol, k from d join strings using(s)
        group by mol, k having bool_or(sol='CDCl3') and count(distinct sol)>1""")
    query = """select distinct mol,k,sol,peaks,n,sites,measured from d
                join strings using(s) join paired using(mol,k) order by mol,k,sol,peaks,n,sites,measured"""
    rows = db.execute(query).fetchall()
    with (out / 'pairs.jsonl').open('w', encoding='ascii', newline='') as f:
        for row in rows:
            f.write(json.dumps(row, separators=(',', ':'))+'\n')
    print('Paired spectra', len(rows), db.execute('select k,count(*) from paired group by k').fetchall())

    # Independent single-solvent set, capped by a deterministic hash per
    # spectrum class. Entire connectivity blocks are filtered again later.
    unseen = out / 'external'
    unseen.mkdir(exist_ok=True)
    candidates = """with t as (
          select mol,k,sol,peaks from d join strings using(s)
          anti join (select distinct mol from paired) c using(mol)
          where k in ('1H NMR','13C NMR') and sol in ('CDCl3','DMSO-d6','CD3OD',
              'CD3COCD3','CD2Cl2','CD3CN','C6D6','D2O')
          and ((k='1H NMR' and n=measured) or (k='13C NMR' and sites=measured))
          and (sol!='CDCl3' or left(md5(mol),2) in ('01','02','03'))
        ), pick as (select * from t qualify row_number() over
             (partition by k,sol order by md5(mol),mol,peaks) <= 6000)
        select distinct * from pick order by mol,k,sol,peaks"""
    test = db.execute(candidates).fetchall()
    with (unseen / 'pairs.jsonl').open('w', encoding='ascii', newline='') as f:
        for row in test:
            f.write(json.dumps(row, separators=(',', ':'))+'\n')
    print('Prospective spectrum checks', len(test))


if __name__ == '__main__':
    cli = argparse.ArgumentParser()
    cli.add_argument('data', type=Path)
    cli.add_argument('out', type=Path)
    cli.add_argument('--workers', type=int, default=8)
    args = cli.parse_args()
    collect(args.data, args.out, args.workers)
