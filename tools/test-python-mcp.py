"""Test the shipped Python interface and an actual MCP process from any cwd."""
from concurrent.futures import ThreadPoolExecutor
from math import isclose
from pathlib import Path
import sys

root = Path(sys.argv[1]).resolve() if len(sys.argv) > 1 else Path(__file__).resolve().parents[1]
sys.path.insert(0, str(root / "python"))
sys.dont_write_bytecode = True
from opendraw import OpenDraw, OpenDrawError  # noqa: E402


def rejects(f, exception=OpenDrawError):
    try:
        f()
    except exception:
        return
    raise AssertionError("Expected " + exception.__name__)


with OpenDraw() as app:
    assert len(app.tools) == 9 and app.server_info["version"] == "2.0.0"
    child = app._child
    if not (root / "package.json").exists():
        assert Path(child.args[0]).samefile(root / "runtime" / "node.exe")
    assert app.name("CCO")["names"]["zh"] == "乙醇"
    assert app.analyze("CCO")["formula"] == "C2H6O"
    assert len(app.create_document("CCO")["document"]["atoms"]) == 3
    assert app.structure_from_name("ethanol")["smiles"] == "CCO"
    inverse = app.structures_from_names(["(S)-2-羟基丙酸", "二氯苯", "benzoic acid", "硫酸铝钾十二水合物"], batch_size=2)
    assert [r["ok"] for r in inverse] == [True, False, True, True]
    assert inverse[0]["smiles"] == "C[C@H](O)C(=O)O"
    assert app.analyze(inverse[0]["mol"], format="mol")["smiles"] == inverse[0]["smiles"]
    assert app.analyze(inverse[3]["sdf"], format="sdf")["smiles"] is None
    rows = app.name_batch((s for s in ["C1", "CCO", "CC(=O)O"] * 13))
    assert [r["index"] for r in rows] == list(range(1, 40))
    assert sum(r["ok"] for r in rows) == 26
    values = app.analyze_batch(["CC(=O)O", "C1", "[Na+].[Cl-]", "[13CH3]CO", "CCO"],
                               tasks=["names", "properties", "hrms", "isotopes", "descriptors", "aqueous", "nmr", "svg"],
                               solvent="DMSO-d6", batch_size=2)
    assert values[0]["ok"] and not values[0]["partial"]
    acid = values[0]["results"]
    assert 2 < acid["aqueous"]["acidPka"]["value"] < 6
    assert acid["descriptors"]["NumHBD"] == 1
    assert not values[1]["ok"] and values[2]["partial"] and "nmr" in values[2]["errors"]
    assert values[3]["results"]["properties"]["formula"] == "C¹³CH6O"
    assert isclose(values[3]["results"]["hrms"][0]["mz"],
                   values[3]["results"]["isotopes"]["peaks"][0]["mz"], abs_tol=1e-8)
    ethanol = values[-1]["results"]
    assert "<svg " in ethanol["svg"] and ethanol["nmr"]["solvent"] == "DMSO-d6"
    assert sum(r["n"] for r in ethanol["nmr"]["1H"]) == 6
    assert len(ethanol["nmr"]["13C"]) == 2
    assert all(r["radius90"] > 0 for r in ethanol["nmr"]["13C"])
    assert [r["generic"] for r in ethanol["nmr"]["1H"] if r["exchange"]] == [True]
    assert isclose(ethanol["hrms"][0]["mz"], 47.049141264091, abs_tol=1e-8)
    sample = {"emission": [530, 0, 510, 2, 490, 0], "absorption": [400, 0, 410, 5, 420, 0]}
    traces = app.spectra_batch([sample, {"emission": [0, 1, 1, 2]}, {**sample, "unit": "photon"}])
    peak = traces[0]["emission"]
    assert peak["area"] == 40 and peak["centroid"] == 510 and peak["width"] == 20
    assert traces[0]["stokes"]["nm"] == 100 and not traces[1]["ok"]
    assert traces[0]["cie1931"] != traces[2]["cie1931"]
    reactions = app.reactions_batch(["[CH3:77][CH2:3][OH:8]>O>[CH3:77][CH:3]=[O:8]", "C>>CO>>COC", "CCO>>", "C=C.[H][H]>>CC"])
    assert [len(r.get("steps", [])) for r in reactions] == [1, 2, 0, 1]
    checked = reactions[0]["steps"][0]
    assert [p["role"] for p in checked["participants"]] == ["in", "agent", "out"]
    assert checked["mapping"]["changes"][0] == {"maps": [3, 8], "type": "order", "from": 1, "to": 2}
    assert checked["mapping"]["complete"] and not checked["balanced"] and reactions[3]["steps"][0]["balanced"]
    reloaded = app.reactions_batch([{"format": "rxn", "reaction": checked["rxn"]}])[0]["steps"][0]
    assert checked["mapping"] == reloaded["mapping"]
    rejects(lambda: app.name_batch("CCO"), ValueError)
    rejects(lambda: app.name_batch(["C" * 131073]), ValueError)
    rejects(lambda: app.call("opendraw_analyze_batch", records=[{"format": "smiles", "structure": "C", "path": "other"}]))
    rejects(lambda: app.call("opendraw_name_structure", format="smiles", structure="C1"))
    rejects(lambda: app.analyze_batch(["CCO"], tasks=["nmr"], solvent="bad"))
    rejects(lambda: app.spectra_batch([{"emission": [500, 0, 510, float("nan")]}]), ValueError)
    with ThreadPoolExecutor(max_workers=3) as pool:
        answers = list(pool.map(app.analyze, ["C", "CCO", "CC", "CO"]))
    assert [x["formula"] for x in answers] == ["CH4", "C2H6O", "C2H6", "CH4O"]
    assert child.poll() is None
assert child.poll() == 0 and not app._reader.is_alive()
app.close()
rejects(lambda: app.name("CO"))
rejects(lambda: OpenDraw(timeout=0), ValueError)
print("OpenDraw Python OK. Nine real stdio tools, one process, 39 names in order, cross-batch failures, "
      "four requests from a thread pool, isotope/aqueous/NMR estimates, spectra and RXN round-trip, clean exit.")
