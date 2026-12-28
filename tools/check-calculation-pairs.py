"""Independent reference for the public ORCA pair. Standard library only.

Run with a directory containing the four byte-exact, externally obtained
inputs listed in calculation-paired-samples.json. Never executes a job.
"""
from decimal import Decimal as D
from hashlib import sha256
from math import acos, degrees, dist, hypot
from pathlib import Path
import json
import re
import sys


def check(condition, message):
    if not condition:
        raise ValueError(message)


def angle(a, b, c, d):
    def subtract(x, y):
        return [u - v for u, v in zip(x, y)]

    def normal(x, y):
        u, v, w = x
        i, j, k = y
        return v*k - w*j, w*i - u*k, u*j - v*i

    m = subtract(c, b)
    p, q = normal(subtract(b, a), m), normal(m, subtract(d, c))
    cosine = sum(x*y for x, y in zip(p, q)) / (hypot(*p) * hypot(*q))
    return degrees(acos(max(-1, min(1, cosine))))


def inspect(entry, directory):
    path = directory / entry["file"]
    check(path.stat().st_size == entry["bytes"], entry["id"] + " size")
    b = path.read_bytes()
    check(sha256(b).hexdigest() == entry["sha256"], entry["id"] + " digest")
    lines = b.decode("utf-8").splitlines()
    at = entry["lines"]
    point = lambda key: lines[at[key]-1].strip()
    check(point("geometry") == "CARTESIAN COORDINATES (ANGSTROEM)", "geometry")
    check(point("orbitals") == "ORBITAL ENERGIES", "eigenvalues")
    check(point("orbitalHeader").split() == ["NO", "OCC", "E(Eh)", "E(eV)"], "MO columns")
    check(point("energy").startswith("FINAL SINGLE POINT ENERGY "), "electronic energy")
    check(point("gibbs").startswith("Final Gibbs free energy "), "free energy")
    check(sum("ORCA TERMINATED NORMALLY" in l for l in lines) == 1, "termination")
    check(any("THE OPTIMIZATION HAS CONVERGED" in l for l in lines[:at["geometry"]]), "optimization")
    e = D(point("energy").split()[-1])
    g = D(point("gibbs").split()[-2])
    therm = lines[at["energy"]:]

    def value(prefix):
        found = [D(m.group(1)) for l in therm if
                 (m := re.match(r"^\s*" + re.escape(prefix) + r"\s+\.{3}\s+(-?\d+\.\d+) Eh\b", l))]
        check(len(found) == 1, prefix)
        return found[0]

    h = value("Total enthalpy")
    ts = value("Final entropy term")
    check(-ts == value("Total entropy correction"), "sign of T*S")
    check(abs(g - h + ts) <= D("0.000000015"), "H minus T*S")
    check(abs(g - e - value("G-E(el)")) <= D("0.000000011"), "G minus E")
    raw = {"id": entry["id"], "sourceSHA256": entry["sha256"], "E_Eh": str(e),
           "H_Eh": str(h), "TS_Eh": str(ts), "G_Eh": str(g)}
    if "pentane" not in entry["label"]:
        check(any(re.search(r"DFTD4 V[\d.]+$", l.strip()) for l in lines[at["orbitals"]:at["energy"]]), "D4")
        check(lines[-1].strip().startswith("Finished at "), "scheduler date")
        return raw

    check(lines[222].split("!")[1].strip() == "r2SCAN-3c OPT FREQ", "route")
    for pattern in (r"Temperature\s+\.{3}\s+298\.15 K", r"Pressure\s+\.{3}\s+1\.00 atm",
                    r"Total Mass\s+\.{3}\s+72\.15 AMU", r"Quasi RRHO\s+\.{3}\s+True",
                    r"Cut-Off Frequency\s+\.{3}\s+1\.00 cm\^-1",
                    r"Point Group:\s+C1, Symmetry Number:\s+1", r".+reference frequency of 100\.0 cm-1",
                    r"The total number of vibrations considered is 45"):
        check(sum(bool(re.fullmatch(pattern, line.strip())) for line in therm) == 1, pattern)
    rows = [l.split() for l in lines[at["geometry"]+1:at["geometry"]+18]]
    check([r[0] for r in rows] == ["C"]*5 + ["H"]*12, "C5H12")
    xyz = [list(map(float, r[1:])) for r in rows[:5]]
    check(all((1.3 < dist(a, b) < 1.7) == (i == j+1)
              for i, a in enumerate(xyz) for j, b in enumerate(xyz[:i])), "carbon order")
    torsions = [angle(*xyz[i:i+4]) for i in (0, 1)]
    modes = [(int(m[1]), D(m[2])) for line in therm if
             (m := re.fullmatch(r"\s*(\d+):\s+([-\d.]+) cm\*\*-1\s*", line))]
    check([n for n, _ in modes] == list(range(51)), "number and order of modes")
    check(all((v == 0 if n < 6 else v > 0) for n, v in modes), "signed frequencies")
    raw.update(absoluteTorsions_deg=[round(t, 5) for t in torsions],
               lowestVibration_cm_1=str(min(v for n, v in modes[6:])))
    return raw


def main():
    entries = json.loads(Path(__file__).with_name("calculation-paired-samples.json").read_text("utf-8"))
    results = [inspect(e, Path(sys.argv[1])) for e in entries]
    tt, gg = results[2:]
    check(min(tt["absoluteTorsions_deg"]) > 160, "trans/trans")
    check(all(35 < a < 90 for a in gg["absoluteTorsions_deg"]), "gauche/gauche")
    kcal = D("627.5094740631")
    delta = {k: str((D(gg[k+"_Eh"]) - D(tt[k+"_Eh"])) * kcal) for k in ("E", "G")}
    print(json.dumps({"inputs": results, "direction": "GG minus TT", "kcal_per_mol": delta}, indent=2))


if __name__ == "__main__":
    main()
