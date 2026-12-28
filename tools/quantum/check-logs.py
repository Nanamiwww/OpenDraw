"""Independent numeric reference for local copies of cclib-data example outputs."""
import json
import hashlib
import pathlib
import sys

import cclib

folder = pathlib.Path(sys.argv[1])
out = {}
for f in sorted(folder.iterdir()):
    if f.suffix not in (".out", ".log"):
        continue
    result = out[f.name] = {"sha256": hashlib.sha256(f.read_bytes()).hexdigest()}
    try:
        data = cclib.io.ccread(str(f))
        result.update(charge=getattr(data, "charge", None), mult=getattr(data, "mult", None),
                      terminated=bool(data.metadata.get("success")))
        if hasattr(data, "atomcoords"):
            result.update(elements=data.atomnos.tolist(), xyz=data.atomcoords[-1].tolist())
        if hasattr(data, "moenergies") and hasattr(data, "homos"):
            result.update(frontiers=[[int(h) + 1, float(en[h]), float(en[h + 1])]
                                     for h, en in zip(data.homos, data.moenergies)])
    except Exception as e:
        result["unavailable"] = type(e).__name__
    print(f.name, result.get("charge"), result.get("mult"), len(result.get("xyz", [])),
          len(result.get("frontiers", [])), result.get("unavailable", ""))
(folder / "reference.json").write_text(json.dumps(out, indent=2, allow_nan=False), encoding="utf-8")
