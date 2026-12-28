"""Independent CDX and CDXML writers and readers for a local interchange run.

Run with a disposable evidence directory. Python RDKit with Revvity support
is required. Indigo can optionally read the outputs in a separate process.
This program never looks for, reads or publishes a user's own drawings.
"""
from pathlib import Path
import json
import sys
from rdkit import Chem, rdBase
from rdkit.Chem import rdDepictor

SAMPLES = {
    'aspirin': 'CC(=O)Oc1ccccc1C(=O)O',
    'azulene': 'c1ccc2cccc-2cc1',
    'cubane': 'C12C3C4C1C5C2C3C45',
    'adamantane': 'C1C2CC3CC1CC(C2)C3',
    'deuterium': '[2H]OC([2H])([2H])C',
    'labelled': '[13CH3][C@@H](O)C(=O)O',
    'chiral': 'F[C@H](Cl)[C@@H](Br)I',
    'chiral-amine': 'N[C@H](F)c1ccccc1',
    'ammonium': '[NH4+].[O-]C(=O)C',
    'phenolate': '[Na+].[O-]c1ccccc1',
    'zwitterion': 'C[N+](C)(C)CC(=O)[O-]',
    'nitro': 'O=[N+]([O-])c1ccccc1',
    'nitroxide': 'CC1(C)CCCC(C)(C)N1[O]',
    'enone': 'C/C=C/C(=O)C',
    'cis': 'F/C=C\\Cl',
    'trans': 'F/C=C/Cl',
    'hcl': 'C[NH2+]C.[Cl-]',
    'bpin': 'CC1(C)OB(c2ccc(Br)cc2)OC1(C)C',
    'ndi': 'CCN1C(=O)c2ccc3c4ccc5c(c4c(c2C1=O)3)C(=O)N(CC)C5=O',
    'anthracene': 'c1ccc2cc3ccccc3cc2c1',
    'macrocycle': 'O1CCOCCOCCOCCOCCOCC1',
    'dative': 'N->[Pt+2](<-N)(Cl)Cl',
    'helical': 'c1ccc2c(c1)ccc1c3ccccc3ccc21',
    'stereo-or': 'N[C@H](Cl)[C@@H](Br)I |o1:1,3|',
    'stereo-and': 'C[C@H](F)[C@H](Br)Cl |&1:1,3|',
    'polyol': 'O[C@H]1[C@H](O)[C@H](O)[C@@H](O)[C@H](O)[C@H]1O',
    'silicon': 'CC[Si](C)(C)Oc1ccccc1',
    'boron-fluoride': 'F[B-](F)(F)F.[K+]',
    'phosphine': 'O=P(c1ccccc1)(c1ccccc1)c1ccccc1',
    'selenophene': 'c1cc[se]c1',
    'alkyne': 'C#Cc1ccc(C#N)cc1',
    'ferrocene-salt': '[Fe+2].c1cc[cH-]c1.c1cc[cH-]c1',
}

def identity(molecules):
    if not molecules:
        return None
    result = []
    for mol in molecules:
        for part in Chem.GetMolFrags(mol, asMols=True):
            Chem.AssignStereochemistry(part, force=True, cleanIt=True)
            flags=Chem.CXSmilesFields.CX_ENHANCEDSTEREO|Chem.CXSmilesFields.CX_RADICALS
            result.append(Chem.MolToCXSmiles(part,Chem.SmilesWriteParams(),flags))
    return sorted(result)

def read(p):
    try:
        return identity(Chem.MolsFromCDXMLFile(str(p)))
    except Exception:
        return None

def roles(path):
    # Include assignment to a particular fragment and mapped atom, not
    # only the number of reagents/products or the number of mapped atoms.
    pairs=[]
    for mol in Chem.MolsFromCDXMLFile(str(path)):
        props=mol.GetPropsAsDict()
        role=next((key for key in ('CDX_PRODUCT_ID','CDX_REAGENT_ID','CDX_AGENT_ID') if key in props),None)
        if role:
            pairs.append([role,props[role],identity([mol]),sum(a.GetAtomMapNum()>0 for a in mol.GetAtoms())])
    return sorted(pairs)

def generate(folder):
    target=folder/'incoming'
    target.mkdir(exist_ok=True,parents=True)
    manifest={}
    for key,smiles in SAMPLES.items():
        mol=Chem.MolFromSmiles(smiles)
        assert mol, key
        rdDepictor.Compute2DCoords(mol)
        for ext,kind in (('cdxml',Chem.CDXMLFormat.CDXML),('cdx',Chem.CDXMLFormat.CDX)):
            raw=Chem.MolToCDXMLBlock(mol,kind)
            f=target/(key+'.'+ext)
            f.write_bytes(raw if isinstance(raw,bytes) else raw.encode())
            manifest[f.name]={'input':identity([mol]),'external':read(f),'smiles':smiles}
    (folder/'reference.json').write_text(json.dumps(manifest,indent=2),encoding='utf8')
    print(rdBase.rdkitVersion,len(manifest),'generated,',sum(v['input']==v['external'] for v in manifest.values()),'original writer/reader matches')

def check(folder):
    manifest=json.loads((folder/'reference.json').read_text(encoding='utf8'))
    info=json.loads((folder/'opendraw.json').read_text(encoding='utf8'))
    result=[]
    fixture=Path(__file__).resolve().parents[1]/'fixtures'/'chemdraw'
    reactions={'rxn1.cdxml','Esterification_Rxn2.cdxml','2333-EnhancedStereochemistry.cdxml','reactions_with_brackets_2801.cdxml'}
    assert set(manifest)=={k+'.'+ext for k in SAMPLES for ext in ['cdx','cdxml']}
    assert set(info)==set(manifest)|{p.name for p in fixture.glob('*.cdx*')}
    for name,item in info.items():
        original=manifest.get(name)
        if original is None:
            original={'external':read(fixture/name)}
        row={'name':name,**original,**item}
        for ext in ('cdx','cdxml'):
            dest=folder/'outgoing'/(name+'.'+ext)
            row[ext]=read(dest) if item.get('written') else None
            if name in reactions and item.get('written'):
                row.setdefault('roles',{'input':roles(fixture/name)})[ext]=roles(dest)
        result.append(row)
    (folder/'checked.json').write_text(json.dumps(result,ensure_ascii=False,indent=2),encoding='utf8')
    for generated in (True,False):
        rec=[r for r in result if ('input' in r)==generated]
        readable=[r for r in rec if r['external'] is not None]
        same=[r for r in readable if r['cdx']==r['external']==r['cdxml']]
        print('Writer samples' if generated else 'Fixtures',len(rec),'readable original',len(readable),'both graph matches',len(same))
        for s in readable:
            if s not in same:print(s['name'],str(s.get('error',''))[:60],str(s['external'])[:95],str(s['cdx'])[:90],str(s['cdxml'])[:90])

    failures=[]
    for row in result:
        n=row['name']
        if n in ('bad-header.cdx','malformed.cdxml'):
            if row['written']:failures.append(n+' accepted damaged file')
            continue
        if not row.get('written') or not row.get('unchanged'):failures.append(n+' read/write')
        if n in manifest and not row['input']==row['external']!=None:failures.append(n+' reference')
        if n in reactions:
            observed=row.get('roles',{})
            if not observed.get('input') or any(observed['input']!=observed.get(k) for k in ('cdx','cdxml')):
                failures.append(n+' reaction')
        if row['external'] is not None and not row['external']==row['cdx']==row['cdxml']:
            failures.append(n+' molecular graph')
    assert len([r for r in result if 'input' not in r and r['external'] is not None])>=15
    assert not failures,failures
    print('Checks passed, including roles and maps of',len(reactions),'reactions.')

if __name__=='__main__':
    assert Chem.HasChemDrawCDXSupport()
    action,path=sys.argv[1:]
    {'generate':generate,'check':check}[action](Path(path))
