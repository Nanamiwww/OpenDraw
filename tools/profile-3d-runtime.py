"""Offline measurement of projected dependencies. Never alter or package the supplied runtime."""
import argparse
import hashlib
import json
import math
import os
from pathlib import Path
import runpy
import statistics
import time
import zlib

TOOLS = Path(__file__).resolve().parent
ENGINE = TOOLS.parent / "internal" / "conformer" / "engine.py"
SUITE = TOOLS / "test-conformer-engine.py"
EXPECTED = "cfaebb4d1901287fcf3ff5726efef802db1cbed943054b05118b544ee37de6d1"
COUNT = 2052
MIB = 1 << 20
CASES = [
    ("rotatable", "CCCCCCCC", 3, False, 0),
    ("simple", "CCO", 1, False, 0),
    ("chiral", "C[C@H](O)C(=O)O", 3, False, 0),
    ("unspecified", "CC(O)C(=O)O", 3, False, 1),
    ("isotope", "[13CH3]CCO", 3, False, 0),
    ("aromatic", "c1ccc(-c2ccccc2)cc1", 6, False, 0),
    ("boron", "OB(O)O", 1, False, 0),
    ("orbital-radical", "[CH3]", 1, True, 0),
    ("orbital-selenium", "C[Se]C", 1, True, 0),
    ("no-mixture", "CC.O", 1, False, "scope"),
    ("no-radical-in-drawing", "[CH3]", 1, False, "scope"),
]
GROUPS = ("rdkit-type-stubs", "numpy-tests", "numpy-f2py-other", "pillow-code")
PROJECTIONS = [
    ("full", ()), ("no-type-or-test-files", GROUPS[:2]),
    ("no-type-test-or-f2py", GROUPS[:3]), ("without-pillow", GROUPS[3:]),
    ("combined", GROUPS),
]


def sha(data):
    return hashlib.sha256(data).hexdigest()


def inventory(rows):
    return "".join(f"{value[1]}  {name}\n" for name, value in sorted(rows.items())).encode()


def size(rows):
    return sum(value[0] for value in rows.values())


def group(name):
    # Disjoint sets. Count f2py/tests only under tests. Preserve all distribution
    # metadata and notices, plus the NumPy testing API and non-stub code.
    if any(s in name.lower() for s in ("license", "copying", "notice", "copyright", ".dist-info/")):
        return None
    if name.startswith("rdkit-stubs/") and name.endswith(".pyi"):
        return GROUPS[0]
    if name.startswith("numpy/") and "/tests/" in name:
        return GROUPS[1]
    if name.startswith("numpy/f2py/"):
        return GROUPS[2]
    if name.startswith("PIL/"):
        return GROUPS[3]
    return None


def checked_full(rows):
    if len(rows) != COUNT or sha(inventory(rows)) != EXPECTED:
        raise ValueError("source does not match the published full 3D runtime")


def checked_projection(rows, expected):
    if rows != expected:
        raise ValueError("runtime projection changed, refusing to start any worker")


def write(path, data):
    with path.open("xb") as f:
        f.write(data)
    if sha(path.read_bytes()) != sha(data):
        raise OSError("fixture readback mismatch")


def make_fixture(source, work, name, omission, original):
    folder = work / name / "OpenDraw-3D"
    folder.mkdir(parents=True)
    keep, omitted = {}, {}
    deflated = 0
    for rel, entry in original.items():
        content = (source / rel).read_bytes()
        if (len(content), sha(content)) != entry:
            raise ValueError("source changed while preparing fixtures")
        if group(rel) in omission:
            omitted[rel] = entry
            # Raw DEFLATE stream only. Excludes per-entry ZIP headers.
            compressor = zlib.compressobj(level=9, wbits=-15)
            deflated += len(compressor.compress(content)) + len(compressor.flush())
            continue
        keep[rel] = entry
        file = folder / rel
        file.parent.mkdir(exist_ok=True, parents=True)
        write(file, content)
    write(folder.parent / "included.sha256", inventory(keep))
    write(folder.parent / "omitted.sha256", inventory(omitted))
    return folder, keep, {"files": len(keep), "bytes": size(keep),
         "inventorySHA256": sha(inventory(keep)), "omittedFiles": len(omitted),
         "omittedBytes": size(omitted), "estimatedOmittedDeflateBytes": deflated,
         "omittedGroups": list(omission), "matchesProductionTree": not omitted}


def validate_result(obj, case):
    key, _, count, orbital, expected = case
    if isinstance(expected, str):
        if obj != {"error": expected}:
            raise ValueError("unexpected rejection result " + key)
        return
    if obj.get("error") or obj["unassigned"] != expected or obj["method"] not in {"MMFF94s", "UFF"}:
        raise ValueError(f"{key}: unexpected engine result {obj.get('error')}")
    if not 1 <= len(obj["conformers"]) <= count or not obj["atoms"]:
        raise ValueError("no conformers or missing atoms " + key)
    if orbital and len(obj.get("radicalSites", [])) != len(obj["atoms"]):
        raise ValueError("missing orbital-site metadata")
    if key == "orbital-radical" and sum(obj["radicalSites"]) != 1:
        raise ValueError("unexpected radical count")
    earlier = -math.inf
    for c in obj["conformers"]:
        points = c["xyz"]
        if len(points) != len(obj["atoms"]) or any(len(p) != 3 or not all(map(math.isfinite, p)) for p in points):
            raise ValueError("missing or non-finite positions " + key)
        if not math.isfinite(c["energy"]) or c["energy"] < earlier:
            raise ValueError("invalid conformer energy " + key)
        earlier = c["energy"]
        if bool(c.get("block")) == bool(expected):
            raise ValueError("unexpected export policy for undefined stereochemistry")
        for i, j, order in obj["bonds"]:
            if not order or not .5 < math.dist(points[i], points[j]) < 3.5:
                raise ValueError("invalid bond length " + key)


# An additional controlled run, separate from timed runs. Inspect imports in the
# actual interpreter and exercise a PNG image in memory to prove whether Pillow
# is usable outside the conformer path. No image file is written.
TRACE_HEAD = """
import sys
requested=[]
class Observe:
    @staticmethod
    def find_spec(name, path=None, target=None):
        if name == 'PIL' or name.startswith(('PIL.', 'numpy.f2py', 'numpy.tests', 'rdkit-stubs')):
            requested.append(name)
        return None
sys.meta_path.insert(0, Observe)
"""
TRACE_TAIL = """
import importlib.util
before=list(sys.modules)
attempted=list(requested)
f2py_available=importlib.util.find_spec('numpy.f2py') is not None
try:
    from PIL import Image
    image_usable=Image.new('RGB',(1,1)).size==(1,1)
except ImportError:
    image_usable=False
print(json.dumps(dict(imports=sorted(set(attempted)), loaded=sorted(n for n in before
      if n=='PIL' or n.startswith(('PIL.', 'numpy.f2py', 'numpy.tests', 'rdkit-stubs'))),
      importedModuleCount=len(before), imageControl=image_usable, f2pyControl=f2py_available,
      isolated=sys.flags.isolated, noSite=sys.flags.no_site, noBytecode=sys.flags.dont_write_bytecode,
      python=sys.version.split()[0])), file=sys.stderr)
"""


def summary(samples):
    result = {}
    for field in samples[0]:
        values = sorted(s[field] for s in samples)
        result[field] = {"median": round(statistics.median(values), 3),
                         "p95": values[math.ceil(.95 * len(values)) - 1], "max": values[-1]}
    return result


def worker_for(native, folder, expected, work):
    expected_digest = sha(inventory(expected))
    def run(script, case):
        key, smiles, count, orbital, _ = case
        payload = json.dumps({"smiles": smiles, "count": count, "orbital": orbital}).encode()
        start = time.perf_counter()
        with native["Pins"]() as pins:
            actual = pins.scan(folder)
            checked_projection(actual, expected)
            tree_digest = sha(inventory(actual))
            if tree_digest != expected_digest:
                raise ValueError("profile inventory digest drift")
            scan_ms = (time.perf_counter() - start) * 1000
            rc, stdout, stderr, elapsed, peak = native["run_engine"](folder, script, payload, work)
        measurements = {"treeMs": round(scan_ms, 3), "workerMs": round(elapsed, 3),
                        "totalMs": round((time.perf_counter() - start) * 1000, 3),
                        "workerPeakCommitMiB": round(peak / MIB, 3)}
        if rc != 0:
            if b"No module named 'PIL'" in stderr:
                raise ModuleNotFoundError("PIL")
            raise RuntimeError(f"worker failed for {key}, code={rc}, stderr digest={sha(stderr)}")
        return stdout, stderr, measurements

    return run


def measure(workers, records, runs, engine):
    # Rotate the first projection in each round to reduce order and load bias.
    active = list(workers)
    results = {key: [] for key in active}
    baseline = None
    for i in range(runs + 1):
        start = i % len(active)
        for key in active[start:] + active[:start]:
            try:
                out, _, sample = workers[key](engine, CASES[0])
            except ModuleNotFoundError as exc:
                if str(exc) != "PIL" or "pillow-code" not in records[key]["omittedGroups"]:
                    raise
                records[key]["outcome"] = "blocked-by-pillow-import"
                active.remove(key)
                continue
            validate_result(json.loads(out), CASES[0])
            if baseline is None:
                baseline = sha(out)
            if sha(out) != baseline:
                raise ValueError("fixed-seed repeatability check failed for " + key)
            results[key].append(sample)
    for key in active:
        samples = results[key]
        records[key].update(firstAfterCopy=samples[0], repeatSamples=samples[1:],
                            repeat=summary(samples[1:]))
    return baseline


def run_profile(run, expected, engine, baseline, first_digest):
    hashes, methods = {}, {}
    for case in CASES:
        out, _, _ = run(engine, case)
        obj = json.loads(out)
        validate_result(obj, case)
        hashes[case[0]] = sha(out)
        methods[case[0]] = obj.get("method", obj.get("error"))
        if case == CASES[0] and hashes[case[0]] != first_digest:
            raise ValueError("fixed-seed fixture mismatch")
    if baseline is not None and hashes != baseline:
        raise ValueError("projected fixture differs from full-runtime conformers")
    exercise = "\nfor _, smi, count, orbital, _ in " + repr(CASES) + ":\n"
    exercise += "    generate(dict(smiles=smi, count=count, orbital=orbital))\n"
    out, trace, _ = run(TRACE_HEAD + engine + exercise + TRACE_TAIL, CASES[0])
    if sha(out) != first_digest:
        raise ValueError("import observation affected results")
    imports = json.loads(trace)
    if not all(imports[k] == 1 for k in ("isolated", "noSite", "noBytecode")):
        raise ValueError("interpreter is not isolated")
    if imports["imageControl"] != ("PIL/Image.py" in expected):
        raise ValueError("Pillow dependency control failed")
    if imports["f2pyControl"] != ("numpy/f2py/__init__.py" in expected):
        raise ValueError("NumPy f2py dependency control failed")
    # The existing suite independently re-reads the generated MOL blocks.
    script = f"import runpy;runpy.run_path({str(SUITE)!r}, run_name='__main__')"
    out, log, _ = run(script, CASES[0])
    if b"Checking 24 structures, 13 unsupported inputs" not in out or not log.strip().endswith(b"OK"):
        raise ValueError("existing conformer suite did not complete")
    return {"responseSHA256": hashes, "methods": methods, "trace": imports, "conformerSuite": "passed"}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path, help="full original OpenDraw-3D directory")
    parser.add_argument("work", type=Path, help="new local scratch directory, outside the source")
    parser.add_argument("--runs", default=7, type=int, choices=range(3, 51), metavar="3..50")
    parser.add_argument("--compare", action="store_true", help="include experimental omission tests")
    args = parser.parse_args()
    source, work = [Path(os.path.abspath(p)) for p in (args.source, args.work)]
    if source.is_relative_to(work) or work.is_relative_to(source):
        raise ValueError("source and profiling area must be disjoint")
    native = runpy.run_path(str(TOOLS / "profile_runtime_windows.py"))
    engine_bytes, suite = ENGINE.read_bytes(), SUITE.read_bytes()
    engine = engine_bytes.decode("utf-8")
    report = {"engineSHA256": sha(engine_bytes), "suiteSHA256": sha(suite), "warmRuns": args.runs,
              "timer": "rotating order, new worker for each run, warm or unknown filesystem cache, nearest-rank p95",
              "groups": {}, "variants": {}}
    with native["Pins"]() as root_guard:
        root_guard.directory(work.parent)
        work.mkdir(exist_ok=False)
        root_guard.directory(work)
        with native["Pins"]() as pins:
            original = pins.scan(source)
            checked_full(original)
            for g in GROUPS:
                rows = {k: v for k, v in original.items() if group(k) == g}
                report["groups"][g] = {"files": len(rows), "bytes": size(rows)}
            projections = PROJECTIONS if args.compare else PROJECTIONS[:1]
            fixtures = [make_fixture(source, work, name, omission, original) for name, omission in projections]
        workers = {f.parent.name: worker_for(native, f, expected, work) for f, expected, _ in fixtures}
        records = {f.parent.name: row for f, _, row in fixtures}
        timed_digest = measure(workers, records, args.runs, engine)
        baseline = None
        for folder, expected, record in fixtures:
            name = folder.parent.name
            try:
                if not record.get("outcome"):
                    record.update(run_profile(workers[name], expected, engine, baseline, timed_digest))
                    if baseline is None:
                        baseline = record["responseSHA256"]
                    record["outcome"] = "matches-full"
            except ModuleNotFoundError as exc:
                if str(exc) != "PIL" or "pillow-code" not in record["omittedGroups"]:
                    raise
                record["outcome"] = "blocked-by-pillow-import"
            if ENGINE.read_bytes() != engine_bytes or SUITE.read_bytes() != suite:
                raise ValueError("test sources changed during profiling")
            report["variants"][name] = record
            write(folder.parent / "result.json", (json.dumps(record, indent=2) + "\n").encode())
            print(name, record["outcome"], record["omittedBytes"], record.get("repeat", {}), flush=True)
        with native["Pins"]() as pins:
            checked_projection(pins.scan(source), original)
    write(work / "report.json", (json.dumps(report, indent=2) + "\n").encode())


if __name__ == "__main__":
    main()
