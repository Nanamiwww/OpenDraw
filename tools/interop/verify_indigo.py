"""Re-read actual application exports with the independent EPAM Indigo library.

Pass the folder written by chemsets.py and rewrite.cjs. Optional RDfile
arguments are checked in V2000 / V3000 pairs from the UI tests.
"""
import json
import sys
from pathlib import Path
from indigo import Indigo

ind=Indigo()
fixture=Path(__file__).resolve().parents[1]/'fixtures'/'chemdraw'
folder=Path(sys.argv[1])
out=folder/'outgoing'
observations={'indigo':ind.version(),'graphs':{},'reactions':{},'groups':{},'limitations':[]}

def load(path):
    return ind.loadMoleculeFromFile(str(path))

def key(m):
    return [m.countAtoms(),m.countBonds(),m.canonicalSmiles()]

def roles(r):
    return [sorted(key(m) for m in it()) for it in
            (r.iterateReactants,r.iterateCatalysts,r.iterateProducts)]

def mapped(r):
    return [roles(r),[[sorted([r.atomMappingNumber(a),a.symbol(),a.isotope()]
           for a in m.iterateAtoms() if r.atomMappingNumber(a)) for m in it()]
           for it in (r.iterateReactants,r.iterateCatalysts,r.iterateProducts)]]

def rdfile(path):
    return [mapped(s) for s in ind.iterateRDFile(str(path))]

reference=json.loads((folder/'reference.json').read_text(encoding='utf8'))
assert reference
for name,row in reference.items():
    # Some CDXML fixtures from the other writer have a blank BondLength.
    # Use the independent binary twin as a stable baseline for both inputs.
    ref=key(load(folder/'incoming'/Path(name).with_suffix('.cdx')))
    for ext in ('cdx','cdxml'):
        path=out/(name+'.'+ext)
        observed=key(load(path))
        if name.startswith('nitroxide.'):
            # Indigo 1.32 ignores the doublet flag on reading its own CDX.
            # Check the explicit radical, rather than accepting a false agreement.
            original=ind.loadMolecule(row['smiles'])
            expected=key(original)
            if expected!=observed:
                assert ext=='cdx'
                original.layout()
                probe=folder/'indigo-radical.cdx'
                original.saveCdx(str(probe))
                assert key(load(probe))==observed and ref==observed
                observations['limitations'].append(path.name+' binary radical')
        else:
            assert observed==ref,(name,ext,ref,observed)
        observations['graphs'][path.name]=observed

for n in ('rxn1.cdxml','2333-EnhancedStereochemistry.cdxml',
          'Esterification_Rxn2.cdxml','reactions_with_brackets_2801.cdxml'):
    expected=roles(ind.loadReactionFromFile(str(fixture/n)))
    assert [len(x) for x in expected]==[2,0,1]
    for ext in ('cdx','cdxml'):
        actual=roles(ind.loadReactionFromFile(str(out/(n+'.'+ext))))
        assert actual==expected,(n,ext)
    observations['reactions'][n]=expected

for n in ('chemdraw-nested-units.cdx','sgroups_and_remove_atoms_5.cdxml','rectangle.cdxml','qbond_hydrogen.cdxml'):
    def counts(m):
        return [m.countAtoms(),m.countBonds(),m.countRepeatingUnits()]
    expected=counts(load(fixture/n))
    for ext in ('cdx','cdxml'):
        assert counts(load(out/(n+'.'+ext)))==expected,(n,ext)
    observations['groups'][n]=expected

for n in ('element-list.cdxml',):
    for ext in ('cdx','cdxml'):
        try:
            m=load(out/(n+'.'+ext))
        except Exception as err:
            if ext=='cdx' and 'undefined property type' in str(err):
                observations['limitations'].append(n+'.'+ext+' unsupported element-list property')
                continue
            raise
        assert m.countAtoms()==3 and m.countBonds()==2

paths=sys.argv[2:]
assert len(paths)%2==0
observations['rdfile']=[]
for p,q in zip(paths[::2],paths[1::2]):
    x=rdfile(p)
    assert x and x==rdfile(q),(Path(p).name,Path(q).name)
    observations['rdfile'].append([Path(p).name,Path(q).name,x])
(folder/'indigo-check.json').write_text(json.dumps(observations,indent=2),encoding='utf8')
print(ind.version(),len(observations['graphs']),'outputs checked,',len(observations['reactions']),'reactions,',
      len(observations['groups']),'object counts,',len(observations['rdfile']),'RDfile pairs.')
print('External reader limitations:',observations['limitations'])
