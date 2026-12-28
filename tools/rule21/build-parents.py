"""Rebuild the numbered parent graphs with a local OPSIN 2.10 CLI jar.

Pass the jar path. No lookup, registry dump or web connection is used.
The inputs are authored names; only atom connectivity and locants come
from CML. Use test-naming-r21.mjs for independent derivative checks.
"""
import json
from pathlib import Path
import re
import subprocess
import sys
from xml.etree import ElementTree as ET

HERE = Path(__file__).resolve().parent
out = HERE.parent.parent / 'frontend/dist/js/naming-chromophores-r21.js'
lines = [s.split('|') for s in (HERE/'parents.txt').read_text('utf-8').splitlines() if s and not s.startswith('#')]
assert len({s[0] for s in lines}) == len(lines)

def run(fmt):
    names = ''.join(row[0]+'\n' for row in lines)
    proc = subprocess.run(['java', '-Dfile.encoding=UTF-8', '-jar', sys.argv[1], '-o', fmt],
                          input=names, text=True, capture_output=True, check=True, encoding='utf-8')
    if fmt=='smi' and proc.stderr.strip():
        print(proc.stderr.strip())
    return proc.stdout

def parent(g):
    atoms = [a for a in g.findall('atomArray/atom') if a.get('elementType')!='H']
    nums = {a.get('id'):i for i,a in enumerate(atoms)}
    if not atoms:
        raise ValueError('unreadable parent')
    hs, pi, degrees = [[0]*len(atoms) for _ in range(3)]
    edges = []
    for b in g.findall('bondArray/bond'):
        x, y = (nums.get(i) for i in b.get('atomRefs2').split())
        if x is None or y is None:
            hs[y if x is None else x]+=1
            continue
        op = {'D':'=', 'S':'-', 'T':'#'}[b.get('order')]
        x,y=sorted((x,y))
        edges.append((x,y,op))
        for k in [x,y]:
            degrees[k]+=1
            pi[k]+=int(op=='=')
    # Only permit a Kekule rearrangement among internal pi sites. Carbonyl
    # and other terminal double bonds can never shift. Every node has a
    # fixed required double-bond count within the delocalised component.
    def variable(i):
        return pi[i]==1 and degrees[i]>=2 and atoms[i].get('elementType') in ['C','N']
    marks = [0]*len(atoms)
    links = []
    for x,y,op in sorted(edges):
        if variable(x) and variable(y) and op!='#':
            if op=='=':
                marks[x]+=1
                marks[y]+=1
            op='~'
        links.append(f'{x}{op}{y}')
    nodes=[]
    used=set()
    for i,a in enumerate(atoms):
        el, q=a.get('elementType'),int(a.get('formalCharge',0))
        labels = [e.get('value') for e in a.findall('label') if re.fullmatch(r"[0-9]+[a-z]?'*",e.get('value',''))]
        loc = labels[0] if labels else '-'
        if hs[i] and (loc=='-' or loc in used):
            raise ValueError(f'nonunique H position {el} at {loc}')
        if loc!='-':
            used.add(loc)
        nodes.append(f'{el}/{hs[i]}/{q}/{loc}'+('/1' if marks[i] else ''))
    return ' '.join(nodes),' '.join(links)

def encode(value):
    return json.dumps(value,ensure_ascii=False,separators=(', ',': '))

mols = ET.fromstring(run('cml'))
for e in mols.iter():
    e.tag=e.tag.split('}')[-1]
smiles=run('smi').splitlines()
assert len(smiles)==len(lines)==len(mols)
parents, reference=[], []
for g, values, s in zip(mols,lines,smiles):
    en,zh=values
    try:
        graph=parent(g)
    except ValueError as exc:
        print(en,exc)
        continue
    parents.append('  ['+encode(en)+', '+encode(zh)+", 'optoelectronic',\n    "+encode(graph[0])+',\n    '+encode(graph[1])+']')
    reference.append([s,en,zh])
if len(parents)!=len(lines):
    raise SystemExit('Incomplete set of parents')
out.write_text('// Generated from tools/rule21/parents.txt by build-parents.py.\n'
               '// Element / H / formal charge / locant / pi requirement.\n'
               'export const chromophores=[\n'+',\n'.join(parents)+'\n];\n',encoding='utf-8',newline='\n')
(HERE/'chromophore-refs.json').write_text('[\n'+',\n'.join('  '+encode(row) for row in reference)+'\n]\n',
                                         encoding='utf-8',newline='\n')
print(len(parents),'numbered systems')
