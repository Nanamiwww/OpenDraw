"""Protocol, process lifetime and batching regressions. Python 3.10+, standard library.

Usage: python -B tools/test-python-boundaries.py [source-or-package-root] [node]
All child processes are owned by this test. Synthetic peers run inline.
"""
from concurrent.futures import ThreadPoolExecutor
import gc
from io import BytesIO
import json
import os
from pathlib import Path
import subprocess
import sys
from threading import RLock
import time
from unittest.mock import patch
import weakref

root = Path(sys.argv[1]).resolve() if len(sys.argv) > 1 else Path(__file__).resolve().parents[1]
sys.path.insert(0, str(root / "python"))
sys.dont_write_bytecode = True
import opendraw as sdk  # noqa: E402

node = Path(sys.argv[2]).resolve() if len(sys.argv) > 2 else None
maximum = 2 * 1024 * 1024


def rejects(fn, code, kind=sdk.OpenDrawError):
    try:
        fn()
    except kind as e:
        assert e.code == code, (e.code, code)
        return e
    raise AssertionError(f"Expected {code}")


# A terminal state must be observed even with a full queue and no sentinel.
for suffix in (b"\n", b"\r\n"):
    for delta in (-1, 0, 1):
        channel = sdk._Channel()
        chunk = b"{}" + b" " * (maximum + delta - 2)
        channel.read(BytesIO(chunk + suffix))
        if delta > 0:
            rejects(lambda: channel.receive(time.monotonic() + 1), "response_too_large")
        else:
            assert channel.receive(time.monotonic() + 1) == chunk
            rejects(lambda: channel.receive(time.monotonic() + 1), "disconnected")
for raw, expected in [(b"{}", "truncated"), (b"{}\n{}\n{}\n", "queue_full"), (b"", "disconnected")]:
    channel = sdk._Channel()
    channel.read(BytesIO(raw))
    rejects(lambda: channel.receive(time.monotonic() + 1), expected)

# Use an actual Node pipe to exercise startup, backpressure, cancellation, EOF
# and version negotiation. Do not add a test-only switch to the product.
peer = r"""
import {createInterface} from 'node:readline';
const [mode, names]=process.argv.slice(1);
const info={name:'opendraw',version:/^v\d/.test(mode)?mode.slice(1):'2.0.1'};
const list=JSON.parse(names).map(name=>({name}));
if(mode==='missing-tool')list.pop();
if(mode==='bad-start'){
  process.stderr.write('ERR_MODULE_NOT_FOUND private-test-content\n');
  process.exitCode=1;
}else{
  const input=createInterface({input:process.stdin});
  const out=(id,result)=>process.stdout.write(JSON.stringify({id,jsonrpc:'2.0',result})+'\r\n');
  input.on('line',s=>{
    const {id,method,params}=JSON.parse(s);
    if(method==='initialize'){
      out(id,{protocolVersion:params.protocolVersion,capabilities:{tools:{}},serverInfo:info});
    }else if(method==='tools/list'){
      out(id,{tools:list});
      if(mode==='slow-write'){
        input.pause();
        setInterval(()=>{},5000);
      }
    }else if(method==='notifications/cancelled'&&params.requestId===4){
      process.exit(47);
    }else if(method==='tools/call'){
      if(mode==='bad-id')out(true,{});
      if(['NaN','-Infinity','1e999','1,"mass":13'].includes(mode))
        process.stdout.write('{"id":'+id+',"jsonrpc":"2.0","result":{"structuredContent":{"mass":'+mode+'}}}\n');
      if(mode==='bad-json')process.stdout.write('{\n');
      if(mode==='eof')process.exit(0);
      if(mode==='truncated')process.stdout.write('{}',()=>process.exit(0));
      if(mode==='large')process.stdout.write('x'.repeat(2097153)+'\n');
      if(mode==='empty')out(id,{isError:true,content:[]});
      if(mode==='no-content')out(id,{isError:true});
      if(mode==='bad-shape')out(id,[]);
      if(mode==='valid')out(id,{structuredContent:{ok:true}});
    }
  });
}
"""
original = subprocess.Popen
spawned = []


def start(mode, **kwargs):
    def create(command, **options):
        env = options["env"]
        assert not any(k.upper().startswith("NODE_") or k.upper() in
                       {"OPENSSL_CONF", "OPENSSL_MODULES", "SSLKEYLOGFILE"} for k in env)
        child = original([command[0], "--input-type=module", "-e", peer, "--", mode,
                          json.dumps(sorted(sdk._REQUIRED_TOOLS))], **options)
        spawned.append(child)
        return child

    with patch.object(sdk.subprocess, "Popen", side_effect=create):
        return sdk.OpenDraw(node=node, **kwargs)


with patch.dict(os.environ, {"NODE_OPTIONS": "test", "NODE_EXTRA_CA_CERTS": "test", "OPENSSL_CONF": "test"}):
    with start("valid") as good:
        assert good.name("C")["ok"] and good.server_info["version"] == "2.0.1"
        child = good._child
    assert child.poll() == 0 and not any(t.is_alive() for t in (good._writer, good._reader, good._diagnostics))
    good.close()
for invalid in ("v2.1.0", "v2.0.1-rc.1", "v3.0.0", "missing-tool"):
    rejects(lambda: start(invalid), "version_mismatch")
    assert spawned[-1].poll() is not None
failure = rejects(lambda: start("bad-start"), "disconnected")
assert "ERR_MODULE_NOT_FOUND" in str(failure) and "private-test-content" not in str(failure)

for wanted in ("OpenDraw-write", "OpenDraw-read", "OpenDraw-diagnostics"):
    real_start = sdk.Thread.start

    def broken(t):
        if t.name == wanted:
            raise RuntimeError("thread startup failed")
        return real_start(t)

    with patch.object(sdk.Thread, "start", broken):
        try:
            start("valid")
        except RuntimeError as error:
            assert str(error) == "thread startup failed"
        else:
            raise AssertionError("Thread fault did not fire")
    assert spawned[-1].poll() is not None
    assert all(p.closed for p in (spawned[-1].stdin, spawned[-1].stdout, spawned[-1].stderr))

with patch.object(sdk.subprocess, "Popen", side_effect=AssertionError("invalid timeout launched a server")):
    try:
        sdk.OpenDraw(node=node, timeout=sdk.TIMEOUT_MAX * 2)
    except ValueError:
        pass
    else:
        raise AssertionError("platform timeout limit ignored")

for mode, code in (("NaN", "bad_json"), ("-Infinity", "bad_json"), ("1e999", "bad_json"),
                   ('1,"mass":13', "bad_json"), ("bad-id", "bad_id"), ("bad-json", "bad_json"), ("eof", "disconnected"),
                   ("large", "response_too_large"), ("truncated", "truncated"),
                   ("empty", "tool_error"), ("no-content", "tool_error"), ("bad-shape", "invalid_reply")):
    with start(mode) as app:
        rejects(lambda: app.name("CCO"), code)
    assert spawned[-1].poll() is not None

for mode in ("slow-write", "silent", "interrupt"):
    with start(mode) as app:
        begin = time.monotonic()
        app._timeout = 0.3
        if mode == "interrupt":
            with patch.object(app._channel, "receive", side_effect=KeyboardInterrupt()):
                try:
                    app.name("C")
                except KeyboardInterrupt:
                    pass
                else:
                    raise AssertionError("Interrupt did not fire")
        elif mode == "slow-write":
            rejects(lambda: app.name("X" * 1900000), "write_timeout")
        else:
            rejects(lambda: app.name("C"), "read_timeout")
        assert time.monotonic() - begin < 4
        assert not app._writer.is_alive() and not app._reader.is_alive()
    if mode != "slow-write":
        assert spawned[-1].poll() == 47, "peer did not receive the cancellation"

with start("silent", timeout=10) as app, ThreadPoolExecutor(max_workers=1) as workers:
    future = workers.submit(app.name, "C")
    time.sleep(0.12)
    app.close()
    rejects(lambda: future.result(timeout=1), "closed")
    assert spawned[-1].poll() is not None
temporary = start("valid")
reference = weakref.ref(temporary)
del temporary
gc.collect()
assert reference() is None and spawned[-1].poll() is not None


class Recorder:
    """Observe batch sizing and index handling independently of RDKit."""
    _batch = sdk.OpenDraw._batch
    spectra_batch = sdk.OpenDraw.spectra_batch
    structures_from_names = sdk.OpenDraw.structures_from_names
    name_batch = sdk.OpenDraw.name_batch

    def __init__(self, fail=None):
        self._lock = RLock()
        self._seq = 0
        self.fail = fail
        self.sizes = []

    def call(self, tool, **arguments):
        self._seq += 1
        size = len(sdk._message("tools/call", {"name": tool, "arguments": arguments}, self._seq))
        assert size <= maximum
        if self._seq == self.fail:
            raise sdk.OpenDrawError("synthetic failure", "test_error")
        items = arguments.get("records", arguments.get("names"))
        self.sizes.append(len(items))
        if tool == "opendraw_spectra_batch":
            assert all(record.get("absorption", ()) is not None for record in items)
        return {"rows": [{"index": n + 1, "ok": True} for n, _ in enumerate(items)]}


curve = [500, 0] * 20000
fake = Recorder()
fake.spectra_batch([{"emission": curve, "absorption": None}, {"emission": curve},
                    {"emission": [400, 0, 500, 1]}])
assert fake.sizes == [2, 1]
fake = Recorder()
long_curve = [10 ** 35] * 40000
fake.spectra_batch([{"emission": long_curve}, {"emission": long_curve}])
assert fake.sizes == [1, 1]  # number count fits, UTF-8 JSON does not
for invalid in (None, [], [1, 2, 3, 4, 5], [1, 2, 3, None], [1, 2, True, 4],
                [1, float("inf"), 3, 4], [1, 2, 3, float("nan")], curve + [1, 2]):
    rejects(lambda: fake.spectra_batch([{"emission": invalid}]), "invalid_record", sdk.OpenDrawInputError)
rows = fake.structures_from_names(["a" * 512, "a" * 513, "𠮷" * 256, "𠮷" * 257, "乙醇"], on_invalid="row")
assert [r["ok"] for r in rows] == [True, False, True, False, True]
assert [r["index"] for r in rows] == [1, 2, 3, 4, 5]
for blank in ("\ufeff", " \ufeff \t", "\u00a0\u1680\u200a\u2028\u2029\u202f\u205f\u3000"):
    rows = Recorder().name_batch(["CCO", blank, "CO"], on_invalid="row")
    assert [r["ok"] for r in rows] == [True, False, True]
    assert rows[1]["index"] == 2 and rows[1]["code"] == "invalid_record"
text = "\n  sample\n\n   M  END\n$$$$\n"
item, _ = sdk._prepare("opendraw_name_batch", {"structure": text, "format": "sdf"})
assert item["structure"] == text
later = rejects(lambda: Recorder(fail=2).name_batch(["CCO", "C", "CO", "N"], batch_size=2),
                "test_error", sdk.OpenDrawBatchError)
assert later.index == 3 and [r["index"] for r in later.completed] == [1, 2]
dirty = rejects(lambda: fake.structures_from_names(["乙醇", "C" * 513, "甲醇"]),
                "invalid_record", sdk.OpenDrawInputError)
assert isinstance(dirty, ValueError) and dirty.index == 2 and len(dirty.completed) == 1

with sdk.OpenDraw(node=node) as app:
    assert json.loads(app.document_text("CCO"))["format"] == "StructureStudio"
    polymer = app.structure_from_name("poly(styrene)", output="chemdoc")
    assert "polymers" in json.loads(polymer["chemdoc"])["requires"]
    again = app.document_text(polymer["mol"], format="mol")
    assert json.loads(again)["format"] == "OpenDraw.Document"
    assert app.spectra_batch([{"emission": [490, 0, 500, 1, 510, 0], "absorption": None}])[0]["ok"]
    acids = ["OC(=O)C(F)(F)F", "[1H]OC(=O)C(F)(F)F", "[2H]OC(=O)C(F)(F)F"]
    negative = app.analyze_batch(acids, tasks=["hrms", "isotopes"], isotope_ion="[M-H]-", batch_size=2)
    assert negative[0]["results"]["isotopes"] == negative[1]["results"]["isotopes"]
    assert negative[0]["results"]["isotopes"]["ion"] == "[M − H]⁻"
    assert negative[2]["partial"] and negative[2]["errors"]["isotopes"]
    assert app.analyze_batch(acids[:1], tasks=["isotopes"])[0]["results"]["isotopes"]["ion"] == "[M + H]⁺"
    assert app.spectra_batch([{"emission": [490, -1e-12, 500, 1, 510, 0]}])[0]["emission"]["negativeDetails"]["count"] == 1
    rows = app.structures_from_names(["乙醇", "𠮷" * 257, "ethanol"], on_invalid="row")
    mixed = app.name_batch(["CCO", "\ufeff", "CO", " \ufeff ", "C"], on_invalid="row")
    assert [r["ok"] for r in mixed] == [True, False, True, False, True]
    assert [r["index"] for r in mixed] == list(range(1, 6))
    assert [r["ok"] for r in rows] == [True, False, True]
assert all(child.poll() is not None for child in spawned)
print(f"Python boundaries OK. {len(spawned)} isolated peers, EOF, queue, timeout, cancel, close, "
      "thread startup, GC, version pairing, byte-aware splitting, row recovery and real documents.")
