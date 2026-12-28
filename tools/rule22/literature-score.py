"""Compare parser products to fixed molecular graphs, with explicit unknowns.
A correct round trip is not an independent terminology assessment.
"""
import csv,json,sys
from collections import Counter,defaultdict
from pathlib import Path
from rdkit import Chem,RDLogger
RDLogger.DisableLog('rdApp.*')

def status(smiles,expected):
    if not smiles:return 'unparsed'
    try:
        m=Chem.MolFromSmiles(smiles)
        if m is None:return 'invalid'
        source=Chem.MolFromSmiles(expected)
        if Chem.MolToSmiles(m)==Chem.MolToSmiles(source):return 'exact'
        original=Chem.MolToInchiKey(source)
        if original and original==Chem.MolToInchiKey(m):return 'same-key'
        Chem.RemoveStereochemistry(m)
        Chem.RemoveStereochemistry(source)
        return 'stereo' if Chem.MolToSmiles(m)==Chem.MolToSmiles(source) else 'different'
    except Exception:return 'invalid'

def assess(sample,results):
    assert len(sample)==len(results)
    seen=set()
    for reference,item in zip(sample,results):
        assert item['id']==reference['id'] and item['id'] not in seen
        assert item['smiles']==reference['smiles']
        seen.add(item['id'])
        def check(lang):
            if not item.get(lang):return 'missing'
            return status(item.get(lang+'Reverse'),item['smiles'])
        zh,en=check('zh'),check('en')
        ext=status(item.get('external'),item['smiles']) if item.get('en') else 'missing'
        values={zh,en,ext}
        if item.get('bug') or item.get('failure'):label='exception'
        elif 'missing' in values:label='partial' if zh!=en else 'unnamed'
        elif item.get('enPermutation') or item.get('zhPermutation'):label='permutation'
        elif item.get('enAmbiguous') or item.get('zhAmbiguous'):label='ambiguous'
        elif values=={'exact'}:label='exact'
        elif values&{'stereo','different'}:label='conflict'
        elif 'same-key' in values:label='same-key'
        else:label='unparsed'
        yield {**item,**dict(zhStatus=zh,enStatus=en,externalStatus=ext,judgement=label)}

def summary(rows):
    print('total',len(rows),'bilingual',sum(bool(row.get('zh') and row.get('en')) for row in rows))
    for k in ['judgement','zhStatus','enStatus','externalStatus']:
        print(k,dict(Counter(row[k] for row in rows)))
    pairs=defaultdict(list)
    for row in rows:
        if row['id'][0] in 'SI':pairs[row['id'][:-1]].append(row)
    for k in 'IS':
        counts=Counter()
        for pair,values in pairs.items():
            if pair[0]!=k:continue
            a,b=values
            if any(a.get(lang) and a[lang]==b.get(lang) for lang in ['zh','en']):counts['identical']+=1
            elif all(x['judgement']=='exact' for x in values):counts['both exact']+=1
            elif not all(x.get('zh') and x.get('en') for x in values):counts['incomplete']+=1
            else:counts['other']+=1
        print(k,dict(counts))

if __name__=='__main__':
    sample,results,output=map(Path,sys.argv[1:])
    rows=list(assess(*(json.loads(f.read_text(encoding='utf8')) for f in (sample,results))))
    summary(rows)
    with output.open('x',encoding='utf8',newline='\n') as fp:json.dump(rows,fp,ensure_ascii=False,indent=1)
