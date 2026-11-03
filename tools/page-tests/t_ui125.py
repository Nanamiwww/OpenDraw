# 1.0.25: UI-24-03 (clicks and the wheel on a notice do not reach the canvas),
# UI-24-01 (notices centred on the visible canvas as the sidebar opens and
# closes and the window resizes), names of a salt record, of isotopes, P/B
import json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from pw import run
checks = []
def ck(name, ok, got=None): checks.append({'name': name, 'ok': bool(ok), 'got': got})
def t(P):
    def centre():
        return P.ex("(() => { const w = document.getElementById('canvasWrap').getBoundingClientRect(); const t = document.querySelector('#toasts .toast'); const r = t.getBoundingClientRect(); return [Math.round(w.left + w.width / 2), Math.round(r.left + r.width / 2), Math.round(w.width), Math.round(r.width)]; })()")
    P.fresh(); P.put('CCO'); P.selall(); P.clear_toasts(); P.name('en')
    P.ex("window.__app.ui.toast('一条较长的测试提示，用来检查点击和滚轮不会落到画布上', 'info', null, 0)")
    P.wait(200)
    # click on the message text: selection and atoms unchanged
    nAtoms = P.ex("window.__app.doc.atoms.size"); nSel = P.ex("window.__app.editor.sel.atoms.size")
    tool = P.ex("window.__app.editor.setTool({ kind: 'atom', el: 'N' }) || 0")
    box = P.ex("(() => { const r = document.querySelector('#toasts .toast:last-child .toast-msg').getBoundingClientRect(); return [r.x + 10, r.y + r.height / 2]; })()")
    P.pg.mouse.click(box[0], box[1]); P.wait(200)
    ck('C1 click on a notice adds no atom (atom tool active)', P.ex("window.__app.doc.atoms.size") == nAtoms, [nAtoms, P.ex("window.__app.doc.atoms.size")])
    P.ex("window.__app.editor.setTool({ kind: 'select' })"); P.selall(); nSel = P.ex("window.__app.editor.sel.atoms.size")
    P.pg.mouse.click(box[0], box[1]); P.wait(200)
    ck('C2 click on a notice keeps the selection', P.ex("window.__app.editor.sel.atoms.size") == nSel, [nSel, P.ex("window.__app.editor.sel.atoms.size")])
    v0 = P.ex("[window.__app.editor.zoom, window.__app.editor.pan.x, window.__app.editor.pan.y]")
    P.pg.mouse.move(box[0], box[1]); P.pg.mouse.wheel(0, -400); P.wait(300)
    v1 = P.ex("[window.__app.editor.zoom, window.__app.editor.pan.x, window.__app.editor.pan.y]")
    ck('W1 wheel over a notice neither pans nor zooms the canvas', v1 == v0, [v0, v1])
    cv = P.ex("(() => { const r = document.getElementById('canvasWrap').getBoundingClientRect(); return [r.left + r.width / 2, r.top + 60]; })()")
    P.pg.mouse.move(cv[0], cv[1]); P.pg.mouse.wheel(0, -400); P.wait(300)
    v2 = P.ex("[window.__app.editor.zoom, window.__app.editor.pan.x, window.__app.editor.pan.y]")
    ck('W2 wheel over the canvas still pans it', v2 != v0, [v0, v2])
    pe = P.ex("(() => { const t = document.querySelector('#toasts .toast'); return [getComputedStyle(t).pointerEvents, getComputedStyle(document.getElementById('toasts')).pointerEvents]; })()")
    ck('P1 the notice takes the pointer, the column around it does not', pe == ['auto', 'none'], pe)
    # centring on the canvas
    c = centre(); ck('M1 centred on the canvas', abs(c[0] - c[1]) <= 2 and c[3] <= c[2], c)
    P.ex("window.__app.ui.insToggle?.click()"); P.wait(400)
    c2 = centre(); ck('M2 centred after the sidebar is toggled', abs(c2[0] - c2[1]) <= 2 and c2[0] != c[0], [c, c2])
    P.ex("window.__app.ui.insToggle?.click()"); P.wait(400)
    P.pg.set_viewport_size({ 'width': 900, 'height': 700 }); P.wait(400)
    c3 = centre(); ck('M3 centred after the window is resized (narrow)', abs(c3[0] - c3[1]) <= 2 and c3[3] <= c3[2], c3)
    P.pg.set_viewport_size({ 'width': 1400, 'height': 900 }); P.wait(400)
    # names: a salt record as one compound, isotopes, phosphorus, boron
    P.fresh(); P.put('[Na+]'); P.put('CC(=O)[O-]'); P.selall(); P.clear_toasts(); P.name('en'); P.wait(300)
    t1 = [x['text'] for x in P.texts()]
    P.fresh(); P.put('[Na+].CC(=O)[O-]'); P.selall(); P.clear_toasts(); P.name('en'); P.wait(300)
    recs = P.ex("[...new Set([...window.__app.doc.atoms.values()].map((a) => a.rec ?? null))]")
    ck('N0 one SMILES entry with two ions is one record, named as one salt', len(recs) == 1 and recs[0] is not None and [x['text'] for x in P.texts()] == ['sodium acetate'], [recs, P.texts()])
    ck('N1 two ions without a record: not one salt name (no grouping by distance)', not any(x == 'sodium acetate' for x in t1) and any(x == 'acetate' for x in t1), t1)
    P.fresh(); P.put('[Na+].CC(=O)[O-]')
    P.ev("async () => { const app = window.__app, d = app.doc; app.history.begin(); const r = d.addRecord('NaOAc'); for (const a of d.atoms.values()) a.rec = r.id; d.touch(); app.history.commit(); }")
    P.selall(); P.clear_toasts(); P.name('en'); P.name('zh'); P.wait(300)
    t2 = sorted(x['text'] for x in P.texts())
    ck('N1b the same ions as one record: one salt name', t2 == ['sodium acetate', '乙酸钠'], t2)
    P.fresh(); P.put('[2H]C([2H])([2H])O'); P.selall(); P.name('en'); P.name('zh')
    ck('N2 isotopes: (²H₃)methanol / (²H₃)甲醇', sorted(x['text'] for x in P.texts()) == ['(²H₃)methanol', '(²H₃)甲醇'], P.texts())
    P.fresh(); P.put('O=P(c1ccccc1)(c1ccccc1)c1ccccc1'); P.selall(); P.name('en'); P.name('zh')
    ck('N3 triphenyl-λ⁵-phosphanone / 三苯基-λ⁵-磷烷酮', sorted(x['text'] for x in P.texts()) == ['triphenyl-λ⁵-phosphanone', '三苯基-λ⁵-磷烷酮'], P.texts())
    P.fresh(); P.put('CC1(C)OB(OC1(C)C)c1ccccc1'); P.selall(); P.name('en')
    ck('N4 pinacol boronate', [x['text'] for x in P.texts()] == ['4,4,5,5-tetramethyl-2-phenyl-1,3,2-dioxaborolane'], P.texts())
    P.fresh(); P.put('c1cc2ccc3cccc4ccc(c1)c2c34'); P.selall(); P.name('zh')
    ck('N5 pyrene / 芘', [x['text'] for x in P.texts()] == ['芘'], P.texts())
    # 停止 while a naming runs: a worker that never answers stands in for a
    # slow structure; 停止 ends the request at once, nothing is put, and the
    # next naming gets a new worker
    P.fresh(); P.put('CCO'); P.selall(); P.clear_toasts()
    P.ex("() => { const n = window.__app.namer; n.stop(); n.worker = { postMessage() {}, terminate() {} }; }")
    P.ex("() => { window.__p = window.__app.generateNames('en'); window.__p.then((r) => { window.__pr = r; }); return 1; }")
    P.wait(900)
    tt = P.toasts()
    ck('S1 a naming under way shows 正在生成英文名称… with 停止', any(x.startswith('正在生成英文名称') and '停止' in x for x in tt), tt)
    P.ex("() => { const t = [...document.querySelectorAll('#toasts .toast')].find((x) => x.textContent.startsWith('正在生成')); t?.querySelector('.toast-btn')?.click(); return 1; }")
    P.wait(400)
    pr = P.ex("window.__pr ?? null")
    ck('S2 停止 ends it at once: nothing put, a notice says so', pr == 'stopped' and P.texts() == [] and any(x.startswith('已停止生成英文名称') for x in P.toasts()), [pr, P.texts(), P.toasts()])
    P.name('en')
    ck('S3 the next naming works (a new worker)', [x['text'] for x in P.texts()] == ['ethanol'], P.texts())
    # a multiplied Chinese name that begins with a numeral goes in parentheses
    P.fresh(); P.put('CCCCCCCCCCCCN(CCCCCCCCCCCC)CCCCCCCCCCCC'); P.selall(); P.name('zh')
    ck('Z1 N,N-二(十二基)十二-1-胺 (not 二十二基)', [x['text'] for x in P.texts()] == ['N,N-二(十二基)十二-1-胺'], P.texts())
try:
    run(t)
except Exception as e:
    print('EXC', e)
print(json.dumps({'checks': checks, 'pass': sum(c['ok'] for c in checks), 'total': len(checks)}, ensure_ascii=False, indent=1))
