# 1.0.25: time of the whole naming operation through the app (menu path:
# generateNames – input, RDKit, worker, names placed), and the UI staying
# responsive meanwhile (a timer keeps ticking while a large structure is named)
import json, os, sys, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from pw import run
out = []
CASES = [
    ('ethanol', ['CCO']),
    ('estradiol', ['C[C@]12CC[C@H]3[C@@H](CCc4cc(O)ccc34)[C@@H]1CC[C@@H]2O']),
    ('pinacol boronate', ['COc1ccc(cc1)B1OC(C)(C)C(C)(C)O1']),
    ('isotopes + stereo', ['C[C@@H]([2H])C[C@@H]([3H])C']),
    ('salt record', ['[Ca+2].C[C@H](O)C(=O)[O-].C[C@H](O)C(=O)[O-]']),
    ('coronene', ['c1cc2ccc3ccc4ccc5ccc6ccc1c1c2c3c4c5c61']),
    ('big polyether (137 heavy atoms)', ['O' + 'CCO' * 45 + 'C']),
    ('batch of 20', ['CCO', 'c1ccncc1', 'CC(=O)Oc1ccccc1C(=O)O', 'O=P(c1ccccc1)(c1ccccc1)c1ccccc1', 'CNN', 'CSSC', 'c1cc2ccc3cccc4ccc(c1)c2c34', 'C1CC2CC1C1CCCC21', 'OB(O)c1ccccc1', '[2H]C([2H])([2H])O', 'CC(C)Cc1ccc(cc1)[C@H](C)C(=O)O', 'Cn1cnc2c1c(=O)n(C)c(=O)n2C', 'O=C1CCCC12CCCCC2', 'N[C@@H](Cc1ccccc1)C(=O)O', 'C[N+](C)(C)C.[Cl-]', 'CCOP(=O)(OCC)OCC', 'c1ccc2c(c1)-c1cccc3cccc-2c13', 'CC1(C)OB(OC1(C)C)c1ccccc1', 'C1CCC2(CC1)CCC1(CC2)CCCC1', 'OC(=O)c1cccnc1']),
]
def t(P):
    for label, smis in CASES:
        for lang in ('en', 'zh'):
            P.fresh()
            for s in smis: P.put(s)
            P.selall(); P.clear_toasts()
            ms = P.ev("""async (lang) => {
                let ticks = 0, maxGap = 0, last = performance.now();
                const iv = setInterval(() => { const n = performance.now(); maxGap = Math.max(maxGap, n - last); last = n; ticks++; }, 20);
                const t0 = performance.now();
                await window.__app.generateNames(lang);
                const ms = performance.now() - t0;
                clearInterval(iv);
                return [ms, maxGap, window.__app.doc.texts.size];
            }""", lang)
            out.append({'case': label, 'lang': lang, 'structures': len(smis), 'ms': round(ms[0]), 'max main-thread gap ms': round(ms[1]), 'names': ms[2]})
run(t)
print(json.dumps(out, ensure_ascii=False, indent=1))
