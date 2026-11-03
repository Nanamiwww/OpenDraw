# Shared page setup for the browser tests: the app (frontend/dist) served
# over HTTP, a stand-in for the Wails host (fake.js), helpers that drive the
# app through window.__app. The URL: OPENDRAW_URL, by default
# http://127.0.0.1:8765/index.html (see README.txt here).
import json, os, sys, time
here = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, here)
from harness import tev
from playwright.sync_api import sync_playwright
FAKE = open(os.path.join(here, 'fake.js'), encoding='utf-8').read()
URL = os.environ.get('OPENDRAW_URL', 'http://127.0.0.1:8765/index.html')

class Page:
    def __init__(self, p, extra_init=None, viewport=(1360, 860), url=None):
        self.br = p.chromium.launch()
        self.ctx = self.br.new_context(viewport={'width': viewport[0], 'height': viewport[1]})
        self.pg = self.ctx.new_page()
        self.errs = []
        self.pg.on('pageerror', lambda e: self.errs.append('pageerror: ' + str(e)))
        self.pg.on('console', lambda m: m.type == 'error' and self.errs.append('console: ' + m.text))
        self.url = url or URL
        self.pg.goto(self.url)
        self.pg.evaluate("() => { localStorage.clear(); sessionStorage.setItem('fakecfg', '{}'); }")
        self.pg.add_init_script(FAKE)
        if extra_init: self.pg.add_init_script(extra_init)
        self.pg.goto(self.url)
        self.pg.wait_for_timeout(1500)
        for _ in range(150):
            if self.pg.evaluate("(async () => (await import('./js/rdkit.js')).rdkitReady())()"): break
            self.pg.wait_for_timeout(100)
    def ev(self, src, arg=None, timeout=90): return tev(self.pg, src, arg, timeout)
    def ex(self, src, arg=None): return self.pg.evaluate(src, arg)
    def wait(self, ms): self.pg.wait_for_timeout(ms)
    def fresh(self):
        self.ev("async () => { const app = window.__app; app.replaceDoc(app.freshDoc()); app.editor.setTool({ kind: 'select' }); app.ui.syncTool(); app.ui.refresh(); document.querySelectorAll('#toasts .toast').forEach((t) => t.remove()); }")
        self.wait(150)
    def put(self, s):
        self.ev("""async (s) => { const app = window.__app, ed = app.editor; app.history.begin(); app.insertChemText(app.doc, s, ed.viewCenterDoc(), {}); app.history.commit(); ed.clearSelection(); ed.fit(); ed.requestRender(); app.ui.refresh(); }""", s)
        self.wait(250)
    def selfrag(self, i=0):
        self.ev("async (i) => { const app = window.__app, ed = app.editor; ed.clearSelection(); app.doc.fragments()[i].forEach((id) => ed.sel.atoms.add(id)); for (const b of app.doc.bonds.values()) if (ed.sel.atoms.has(b.a) && ed.sel.atoms.has(b.b)) ed.sel.bonds.add(b.id); ed.selectionChanged(); app.ui.refresh(); }", i)
        self.wait(250)
    def selall(self, texts=False):
        self.ev("async (texts) => { const app = window.__app, ed = app.editor; ed.clearSelection(); for (const a of app.doc.atoms.keys()) ed.sel.atoms.add(a); for (const b of app.doc.bonds.keys()) ed.sel.bonds.add(b); if (texts) for (const t of app.doc.texts.keys()) ed.sel.texts.add(t); ed.selectionChanged(); app.ui.refresh(); }", texts)
        self.wait(250)
    def texts(self):
        return self.ex("[...window.__app.doc.texts.values()].map((t) => ({ id: t.id, text: t.text, lang: t.gen?.lang || null, n: t.gen?.atoms.length || 0, x: +t.x.toFixed(2), y: +t.y.toFixed(2) }))")
    def toasts(self): return self.ex("[...document.querySelectorAll('#toasts .toast')].map((t) => t.textContent)")
    def clear_toasts(self): self.ex("document.querySelectorAll('#toasts .toast').forEach((t) => t.remove())")
    def stale(self): return self.ev("async () => { const { nameStale } = await import('./js/identity.js'); const d = window.__app.doc; return [...d.texts.values()].filter((t) => t.gen).map((t) => [t.text, nameStale(d, t)]); }")
    def dashes(self): return self.ex("document.querySelectorAll('.name-stale').length")
    def name(self, lang, frags=None):
        # run generateNames to completion
        return self.ev("async ([lang, frags]) => { await window.__app.generateNames(lang, frags); return true; }", [lang, frags])
    def close(self): self.br.close()

def run(fn, **kw):
    with sync_playwright() as p:
        P = Page(p, **kw)
        try:
            fn(P)
        finally:
            if P.errs: print('PAGE ERRORS:', json.dumps(P.errs[:20], ensure_ascii=False))
            P.close()
