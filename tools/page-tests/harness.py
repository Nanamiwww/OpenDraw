# Run page code in a timer task instead of inside Runtime.evaluate: Linux
# headless Chromium can stall in synchronous font IPC when layout is forced
# from code running inside a CDP evaluate.
import time
def tev(pg, fn_src, arg=None, timeout=90):
    pg.evaluate("""([src, arg]) => { window.__tev = { done: false }; setTimeout(async () => {
        try { const f = (0, eval)('(' + src + ')'); window.__tev.r = await f(arg); }
        catch (e) { window.__tev.e = String(e && e.stack || e); }
        window.__tev.done = true; }, 0); }""", [fn_src, arg])
    t0 = time.time()
    while time.time() - t0 < timeout:
        if pg.evaluate("window.__tev.done"): break
        time.sleep(0.05)
    else:
        raise TimeoutError('page code did not finish')
    e = pg.evaluate("window.__tev.e")
    if e: raise RuntimeError(e)
    return pg.evaluate("window.__tev.r")
