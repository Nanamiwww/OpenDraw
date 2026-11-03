// A stand-in for the Wails host: records calls, answers like the Go side.
(() => {
  const cfg = JSON.parse(sessionStorage.getItem('fakecfg') || '{}');
  const calls = [];
  const listeners = {};
  const st = {
    ole: cfg.ole || { Supported: true, Registered: false, Path: '', Current: false, Missing: false },
    embed: cfg.embed || { Active: false },
    failUpdate: cfg.failUpdate || '',
    delayUpdate: cfg.delayUpdate || 0,
    delaySave: cfg.delaySave || 0,
    clipText: cfg.clipText || '',
    delayPaste: cfg.delayPaste || 0,
    delayCopy: cfg.delayCopy || 0, // CopyToClipboard takes this long (ms)
    // what OleCheck reports (a double-click really starts …), before and after OleRegister
    probes: cfg.probes || [{ Bits: 64, OK: true, Exe: 'C:\\x\\OpenDraw.exe', Version: '1.0.12', Current: true }, { Bits: 32, OK: true, Exe: 'C:\\x\\OpenDraw.exe', Version: '1.0.12', Current: true }],
    probesAfterRegister: cfg.probesAfterRegister || null,
    checkDelay: cfg.checkDelay || 0,
    elevateResult: cfg.elevateResult || '',
    elevateProbes: cfg.elevateProbes || null,
    // OleRegister / OleUnregister fail with this message (as Go returns errors: a string)
    failRegister: cfg.failRegister || '',
    failUnregister: cfg.failUnregister || '',
    checkError: cfg.checkError || '', // OleCheck itself fails
    delayRegister: cfg.delayRegister || 0, // OleRegister takes this long (ms)
    // FetchText: url substring → text (or { error }); the first match answers
    fetch: cfg.fetch || [],
    // the Word / PPT diagnosis: the states OfficeDiagState returns, one per call after OfficeDiagStart
    diag: cfg.diag || null,
    diagAt: -1,
    diagNotice: cfg.diagNotice || '',
  };
  window.__fake = { calls, st, emit: (name, ...a) => (listeners[name] || []).forEach((f) => f(...a)), titles: [] };
  const rec = (name, args, ret) => { calls.push({ name, args: JSON.parse(JSON.stringify(args)) }); return Promise.resolve(ret); };
  window.go = { main: { App: {
    GetStartupFile: () => rec('GetStartupFile', [], null),
    AppInfo: () => rec('AppInfo', [], { Version: '1.0.9', Exe: 'C:\\x\\OpenDraw.exe', WebView: '1' }),
    SetDirty: (d) => rec('SetDirty', [d]),
    AckClose: () => rec('AckClose', []),
    ForceQuit: () => rec('ForceQuit', []),
    ReadClipboard: () => { const v = rec('ReadClipboard', [], { Fragment: '', Text: st.clipText }); return st.delayPaste ? new Promise((res) => setTimeout(() => res(v), st.delayPaste)) : v; },
    CopyToClipboard: (p) => { window.__fake.lastFrag = p.Fragment || ''; window.__fake.lastText = p.Text || ''; const v = rec('CopyToClipboard', [{ hasPNG: !!p.PNG, hasEMF: !!p.EMF, Fragment: !!p.Fragment }], ''); return st.delayCopy ? new Promise((res) => setTimeout(() => res(v), st.delayCopy)) : v; },
    SaveFile: (r) => { const v = rec('SaveFile', [{ DefaultName: r.DefaultName, Data: r.Data }], 'C:\\docs\\' + r.DefaultName); return st.delaySave ? new Promise((res) => setTimeout(() => res(v), st.delaySave)) : v; },
    RegisterFileType: () => rec('RegisterFileType', []),
    OleStatus: () => rec('OleStatus', [], { ...st.ole }),
    OleRegister: () => {
      if (st.failRegister) { calls.push({ name: 'OleRegister', args: [], failed: true }); return Promise.reject(st.failRegister); }
      st.ole = { ...st.ole, Supported: true, Registered: true, Path: 'C:\\x\\OpenDraw.exe', Current: true, Missing: false };
      if (st.probesAfterRegister) st.probes = st.probesAfterRegister;
      const v = rec('OleRegister', []);
      return st.delayRegister ? new Promise((res) => setTimeout(() => res(v), st.delayRegister)) : v;
    },
    OleUnregister: () => {
      if (st.failUnregister) { calls.push({ name: 'OleUnregister', args: [], failed: true }); return Promise.reject(st.failUnregister); }
      const machine = (st.ole.Regs || []).filter((r) => r.Machine && !st.ole.Elevated);
      st.ole = { ...st.ole, Registered: machine.length > 0, Path: machine[0]?.Path || '', Current: false, Missing: false, Regs: machine };
      return rec('OleUnregister', []);
    },
    OleCheck: () => { if (st.checkError) { calls.push({ name: 'OleCheck', args: [], failed: true }); return Promise.reject(st.checkError); } const v = rec('OleCheck', [], { State: { ...st.ole }, Probes: st.probes }); return st.checkDelay ? new Promise((res) => setTimeout(() => res(v), st.checkDelay)) : v; },
    OleRemoveMachine: () => {
      calls.push({ name: 'OleRemoveMachine', args: [] });
      if (st.elevateResult) return Promise.reject(st.elevateResult);
      const regs = (st.ole.Regs || []).filter((r) => !r.Machine);
      st.ole = { ...st.ole, MachineOther: false, MachinePath: '', Regs: regs, Registered: st.ole.Registered && (regs.length > 0 || !st.ole.Regs) };
      return Promise.resolve();
    },
    CopyOle: (p) => rec('CopyOle', [p]),
    EmbedState: () => rec('EmbedState', [], { ...st.embed }),
    EmbedReady: () => rec('EmbedReady', []),
    EmbedSync: (p) => rec('EmbedSync', [p]),
    EmbedUpdate: (p) => {
      if (st.failUpdate) { calls.push({ name: 'EmbedUpdate', args: [p], failed: true }); return Promise.reject(st.failUpdate); }
      const r = rec('EmbedUpdate', [p]);
      return st.delayUpdate ? new Promise((res) => setTimeout(() => res(r), st.delayUpdate)) : r;
    },
    EmbedClose: (save) => rec('EmbedClose', [save]),
    EmbedDone: () => rec('EmbedDone', []),
    FetchText: (url) => {
      calls.push({ name: 'FetchText', args: [url] });
      const m = st.fetch.find(([k]) => url.includes(k));
      if (!m) return Promise.reject('HTTP 404 PUGREST.NotFound');
      return m[1] && m[1].error ? Promise.reject(m[1].error) : Promise.resolve(m[1]);
    },
    OfficeDiagStart: () => { st.diagAt = 0; return rec('OfficeDiagStart', [], st.diag ? st.diag[0] : { Running: true }); },
    OfficeDiagState: () => {
      calls.push({ name: 'OfficeDiagState', args: [] });
      if (!st.diag || st.diagAt < 0) return Promise.resolve({ Running: false, Done: false, Items: [], Notice: st.diagNotice });
      const v = st.diag[Math.min(st.diagAt, st.diag.length - 1)];
      st.diagAt++;
      return Promise.resolve({ Notice: st.diagNotice, ...v });
    },
    OfficeDiagStop: () => rec('OfficeDiagStop', []),
    OfficeDiagOpenFolder: () => rec('OfficeDiagOpenFolder', []),
  } } };
  window.runtime = {
    EventsOn: (name, cb) => { (listeners[name] = listeners[name] || []).push(cb); },
    WindowSetTitle: (t) => window.__fake.titles.push(t),
    BrowserOpenURL: () => {},
    OnFileDrop: () => {},
  };
})();
