"""Independent Open Babel reader/writer. Only synthetic fixtures, local files.
Usage: python openbabel-roundtrip.py oracle-dir input.json output-directory
The optional oracle directory is a separately installed openbabel-wheel, never shipped in the app.
"""
import sys,json,hashlib
from pathlib import Path
sys.path.insert(0,str(Path(sys.argv[1]).resolve()))
from openbabel import openbabel as ob
source=Path(sys.argv[2]);out=Path(sys.argv[3]);out.mkdir(exist_ok=False)
results=[]
for case in json.loads(source.read_text('utf-8')):
    mol=ob.OBMol();conv=ob.OBConversion();assert conv.SetInFormat('mol')
    accepted=conv.ReadString(mol,case['mol'])
    entry={'id':case['id'],'accepted':accepted,'inputSHA256':hashlib.sha256(case['mol'].encode()).hexdigest()}
    if accepted:
        entry.update({'atoms':mol.NumAtoms(),'bonds':mol.NumBonds(),'formula':mol.GetFormula(),'charge':mol.GetTotalCharge()})
        smiles=ob.OBConversion();assert smiles.SetOutFormat('can');entry['smiles']=smiles.WriteString(mol).strip().split()[0]
        for fmt,option in [('V2000',None),('V3000','3')]:
            writer=ob.OBConversion();assert writer.SetOutFormat('mol')
            if option:writer.AddOption(option,ob.OBConversion.OUTOPTIONS)
            mb=writer.WriteString(mol);entry[fmt]=mb
            (out/(case['id']+'-'+fmt+'.mol')).write_text(mb,encoding='utf-8')
    results.append(entry)
(out/'results.json').write_text(json.dumps({'implementation':'Open Babel','version':ob.OBReleaseVersion(),'results':results},ensure_ascii=False,indent=2),encoding='utf-8')
print(json.dumps({'version':ob.OBReleaseVersion(),'records':len(results),'rejected':sum(not r['accepted'] for r in results)}))
