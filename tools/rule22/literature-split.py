"""Draw a deterministic scaffold-disjoint structure panel. No OpenDraw imports.
Source: Wang JJ & Zhu R, NMRexp, Zenodo 17296666, CC BY 4.0.
Run with NMRexp_10to24_1_1004.parquet, literature-excluded.sha256 (or prior.smi) and a new output directory.
"""
import hashlib,json,re,sys
from collections import defaultdict
from pathlib import Path
from rdkit import Chem,RDLogger
from rdkit.Chem.Scaffolds import MurckoScaffold
from rdkit.Chem.rdMolDescriptors import CalcMolFormula
import duckdb

def digest(s):
    return hashlib.sha256(s.encode('utf8')).hexdigest()

def scaffold(m):
    if m.GetRingInfo().NumRings()==0:return ''
    return MurckoScaffold.MurckoScaffoldSmiles(mol=m,includeChirality=False)

def main(source,prior,out,offset=0):
    if offset<0:raise ValueError('negative paper offset')
    out.mkdir(exist_ok=True,parents=True)
    RDLogger.DisableLog('rdApp.*')
    db=duckdb.connect()
    db.execute("set threads=2")
    db.read_parquet(str(source)).create_view("entries")
    query="""WITH samples AS (
        SELECT SMILES, Filename, Page_in_file_mol::INTEGER AS page
        FROM entries WHERE SMILES NOT LIKE '%.%' AND Filename LIKE '10.%'
        AND Page_in_file_mol=Page_in_file_para AND NMR_type IN ('1H NMR','13C NMR')
        GROUP BY ALL HAVING count(DISTINCT NMR_type)=2
    ), papers AS (SELECT DISTINCT Filename FROM samples ORDER BY sha256(Filename),Filename LIMIT 6000 OFFSET ?)
    SELECT s.* FROM samples s JOIN papers USING(Filename) ORDER BY sha256(SMILES),Filename,page"""
    rows=db.execute(query,[offset]).fetchall()
    print('Literature entries',len(rows),flush=True)
    prior_cores=set()
    for s in prior.read_text(encoding='utf8').splitlines():
        if prior.suffix=='.sha256':break
        if not re.search(r'\d',s):continue
        for part in s.split('.'):
            try:
                m=Chem.MolFromSmiles(part)
                if m:prior_cores.add(scaffold(m))
            except Exception:continue
    prior_cores.discard('')
    if prior.suffix!='.sha256':(out/'prior-cores.txt').write_text('\n'.join(sorted(prior_cores))+'\n',encoding='utf8')
    excluded={digest(core) for core in prior_cores}
    if prior.suffix=='.sha256':
        excluded=set(prior.read_text(encoding='ascii').splitlines())
        assert all(re.fullmatch('[a-f0-9]{64}',i) for i in excluded)
    print('Prior scaffolds excluded',len(excluded),flush=True)
    seen=set()
    def groups():return defaultdict(list)
    dev,eligible=groups(),groups()
    for s,file,page in rows:
        if len(s)>320 or not re.search(r'\d',s):continue
        m=Chem.MolFromSmiles(s)
        if not m or not 8<=m.GetNumHeavyAtoms()<=48 or not any(a.GetAtomicNum()==6 for a in m.GetAtoms()):continue
        if any(a.GetNumRadicalElectrons() or a.GetAtomicNum() not in (1,5,6,7,8,9,14,15,16,17,34,35,53) for a in m.GetAtoms()):continue
        core=scaffold(m)
        if not core or digest(core) in excluded:continue
        cs=Chem.MolToSmiles(m)
        if cs in seen:continue
        seen.add(cs)
        stereo=Chem.Mol(m)
        Chem.RemoveStereochemistry(stereo)
        graph=Chem.MolToSmiles(stereo)
        pool=dev if int(digest(core)[-1],16)<3 else eligible
        pool[core].append(dict(smiles=cs,graph=graph,formula=CalcMolFormula(m),doi=file.replace('_','/',1),page=page,raw=s))
    print('Eligible cores',len(eligible),'development cores',len(dev),flush=True)
    def ordered(s):return sorted(s,key=lambda k:(digest(k),k))
    used=set()
    def take(group,n,data,criterion=None):
        result=[]
        for core in ordered(data):
            if core in used:continue
            pool=sorted(data[core],key=lambda row:digest(row['smiles']))
            if not criterion:chosen=pool[:1]
            else:
                chosen=None
                by=groups()
                for row in pool:
                    if criterion=='graph':
                        if row['graph']==row['smiles']:continue
                        if any(str(t.specified)!='Specified' for t in Chem.FindPotentialStereo(Chem.MolFromSmiles(row['smiles']))):continue
                    members=by[row[criterion]]
                    if members and (criterion=='graph' or row['graph']!=members[0]['graph']):
                        chosen=[members[0],row];break
                    members.append(row)
                if not chosen:continue
            index=len(result)+1
            used.add(core)
            result.append([dict(id=f'{group}{index:04}{chr(97+i)}',core=core,**row) for i,row in enumerate(chosen)])
            if index==n:break
        print(group,len(result),'groups',sum(map(len,result)),'structures',flush=True)
        return [row for group in result for row in group]
    panel=take('S',64,eligible,'graph')+take('I',128,eligible,'formula')+take('L',1024,eligible)
    training=take('D',256,dev)
    assert len(panel)==len({r['smiles']for r in panel})
    assert {r['core'] for r in panel}.isdisjoint(prior_cores|set(dev))
    assert all(digest(r['core']) not in excluded for r in panel)
    for name,data in [('test',panel),('development',training)]:
        with (out/(name+'.json')).open('x',encoding='utf8',newline='\n') as f:
            f.write('[\n'+',\n'.join(json.dumps(r,separators=(',',':'))for r in data)+'\n]\n')
        print(name,hashlib.sha256((out/(name+'.json')).read_bytes()).hexdigest(),flush=True)
if __name__=='__main__':
    if len(sys.argv) not in (4,5):raise SystemExit('source.parquet excluded.sha256 output_dir [paper_offset]')
    main(*map(Path,sys.argv[1:4]),int(sys.argv[4]) if len(sys.argv)==5 else 0)
