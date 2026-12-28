"""Capture actual bilingual drawings, exercise Go IStorage and reload the result.

Run on Windows with Python 3.11+, Node/Playwright/Edge and an offline Go 1.27.3
toolchain. Pass a fresh work directory outside the source. Only --write-c14 can
replace the C14 test fixture, with its old bytes preserved in the work area.
"""

import argparse
import hashlib
import json
import os
from pathlib import Path
import shutil
import stat
import subprocess
import sys
import tempfile

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "testdata/ole"
C14 = DATA / "naming-workspace-payload-c14.json"
OLD = {
    "naming-workspace-payload.json": "659ff3c9cd98759754dd182cba2089ba222e5272fcbd2e6f0491867d655fdc7a",
    "naming-major-payload.json": "918498db1e717de8c108d9d0dff43333a9ce0283e2ac674dabdd68ca5af22ac9",
}


def require(ok, label):
    if not ok:
        raise ValueError(label)


def digest(data):
    return hashlib.sha256(data).hexdigest()


def preserved():
    for name, expected in OLD.items():
        require(digest((DATA / name).read_bytes()) == expected, "historical fixture changed: " + name)


def modules():
    return {p.name: digest(p.read_bytes()) for p in sorted((ROOT / "frontend/dist/js").glob("*.js"))}


def local(path):
    import ctypes
    drive = ctypes.windll.kernel32.GetDriveTypeW
    drive.argtypes = [ctypes.c_wchar_p]
    drive.restype = ctypes.c_uint
    path = Path(os.path.abspath(path))
    require(len(path.drive) == 2 and drive(path.anchor) == 3, "use a local fixed volume")
    for item in [*reversed(path.parents), path]:
        if item.lstat().st_file_attributes & stat.FILE_ATTRIBUTE_REPARSE_POINT:
            raise ValueError("unexpected reparse point: " + str(item))
    return path


def run(work, label, cmd, env):
    log = work / (label + ".log")
    with log.open("xb") as f:
        result = subprocess.run(cmd, cwd=ROOT, env=env, stdin=subprocess.DEVNULL,
                                stdout=f, stderr=subprocess.STDOUT, timeout=300,
                                creationflags=subprocess.CREATE_NO_WINDOW)
    if result.returncode:
        print(log.read_text("utf-8", errors="replace")[-2400:])
        raise RuntimeError(f"{label} failed with exit {result.returncode}, see {log}")
    print(label, "OK", flush=True)


def verify(work, before, ids):
    src = work / "capture/frontend-payload.json"
    native = work / "go-roundtrip.json"
    reload = work / "reload/frontend-reload-results.json"
    a, b, c = [json.loads(p.read_bytes()) for p in (src, native, reload)]
    require(len(ids) == 63 and len(set(ids)) == 63, "incomplete reference set")
    for report in (a, b, c):
        require([r["id"] for r in report["rows"]] == ids, "case list changed")
        require(report["sourceHashes"] == before, "source provenance mismatch")
    for report in (a, c):
        require(report["sourceHashesAfter"] == before and not report["sourceChanged"], "source changed")
        require(report["errors"] == [] and report["expectedProduct"] == {"version": "2.0.0", "rule": 22},
                "unexpected browser result")
    require(b["inputSHA256"] == digest(src.read_bytes()), "Go input is not the captured file")
    for orig, got, live in zip(a["rows"], b["rows"], c["rows"], strict=True):
        require(orig["json"] == got["json"] and orig["jsonSHA256"] == got["jsonSHA256"],
                "document changed: " + got["id"])
        require(got["exactJSON"] and got["exactPreview"] and got["physicalFramePreserved"],
                "native proof incomplete: " + got["id"])
        require(live["sameSanitizedDocument"] and len(live["names"]) == 2
                and all(not n["stale"] for n in live["names"]), "stale names: " + got["id"])
    require(before == modules(), "recapture after frontend changes")
    preserved()
    return {
        "cases": len(ids), "modules": len(before), "scope": "headless browser, Go memory storage, browser reload",
        "smoothed": sum(r["smoothed"] for r in b["rows"]),
        "classicFallback": sum(not r["smoothed"] for r in b["rows"]),
        "sha256": {p.name: digest(p.read_bytes()) for p in (src, native, reload)},
    }


def main():
    sys.stdout.reconfigure(errors="backslashreplace")
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--work", required=True, type=Path)
    ap.add_argument("--write-c14", action="store_true", help="update only the C14 fixture after all checks pass")
    args = ap.parse_args()
    require(os.name == "nt", "Windows host required")
    work = Path(os.path.abspath(args.work))
    local(work.parent)
    local(DATA)
    require(not work.is_relative_to(ROOT), "choose a work location outside the source tree")
    preserved()
    ids = [r["id"] for r in json.loads((DATA / "naming-workspace-payload.json").read_bytes())["rows"]]
    before = modules()
    prior = local(C14).read_bytes() if C14.exists() else None
    require(not os.path.lexists(work), "existing output protected")
    work.mkdir()
    local(work)
    env = {k: v for k, v in os.environ.items()
           if not k.upper().startswith(("OPENDRAW_", "WEBVIEW2_"))
           and k.upper() not in {"NODE_OPTIONS", "GOFLAGS", "GOEXPERIMENT", "GODEBUG"}}
    # Edge looks up the signed-in profile via Windows. Leave its identity
    # intact. Playwright creates an empty browser profile inside TEMP.
    for key in ("TEMP", "TMP", "APPDATA", "LOCALAPPDATA"):
        path = work / key
        path.mkdir()
        env[key] = str(path)
    env.update(GOOS="windows", GOARCH="amd64", GOAMD64="v1", CGO_ENABLED="0",
               GOENV="off", GOPROXY="off", GOWORK="off", GOTOOLCHAIN="local")
    if not env.get("GOCACHE"):
        env["GOCACHE"] = str(work / "gocache")
    go, node = shutil.which("go.exe"), shutil.which("node.exe")
    require(go and node, "go.exe and node.exe must be on PATH")
    tool = "tools/test_naming_native_payload.cjs"
    src, result = work / "capture/frontend-payload.json", work / "go-roundtrip.json"
    run(work, "capture", [node, tool, "capture", str(work / "capture")], env)
    env["OPENDRAW_NAMING_PAYLOAD_INPUT"] = str(src)
    env["OPENDRAW_NAMING_PAYLOAD_OUTPUT"] = str(result)
    run(work, "native", [go, "test", "-buildvcs=false", "-mod=readonly", "-p=4", "-count=1",
                         "-tags", "desktop,production", "-run", "^TestNamingFrontendPayloadInMemory$", "-v", "."], env)
    run(work, "reload", [node, tool, "reload", str(work / "reload"), str(result)], env)
    proof = verify(work, before, ids)
    require((local(C14).read_bytes() if C14.exists() else None) == prior, "C14 was updated concurrently")
    proof["updated"] = False
    if args.write_c14 and prior != src.read_bytes():
        if prior is not None:
            with (work / "previous-c14.json").open("xb") as backup:
                backup.write(prior)
            require((work / "previous-c14.json").read_bytes() == prior, "backup mismatch")
        # Same-directory staging avoids partially written test fixtures.
        with tempfile.NamedTemporaryFile(dir=DATA, delete=False) as f:
            staged = Path(f.name)
            f.write(src.read_bytes())
        try:
            require(digest(staged.read_bytes()) == proof["sha256"][src.name], "staging mismatch")
            require(modules() == before, "source changed while staging")
            require((local(C14).read_bytes() if C14.exists() else None) == prior, "C14 changed while staging")
            if prior is None:
                staged.rename(C14)  # Windows refuses an existing destination.
            else:
                staged.replace(C14)
        finally:
            staged.unlink(missing_ok=True)
        proof["updated"] = True
    if args.write_c14:
        require(digest(C14.read_bytes()) == proof["sha256"][src.name], "C14 readback failed")
    preserved()
    with (work / "proof.json").open("x", encoding="utf-8") as f:
        json.dump(proof, f, indent=2)
    print(json.dumps(proof))


if __name__ == "__main__":
    main()
