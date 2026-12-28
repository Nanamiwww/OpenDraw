"""Run python -B python/example.py from the unpacked MCP edition."""
from opendraw import OpenDraw


def main():
    with OpenDraw() as app:
        rows = app.analyze_batch(["CCO", "CC(=O)Oc1ccccc1C(=O)O", "C1"])
        for row in rows:
            if not row["ok"] or row.get("partial"):
                print(row["index"], row.get("error") or row.get("errors"))
                continue
            p = row["results"]
            print(row["index"], p["names"]["names"]["zh"], p["properties"]["formula"],
                  p["hrms"][0]["label"], format(p["hrms"][0]["mz"], ".4f"))
        spectrum = {"emission": [490, 0, 500, 1, 510, 0], "absorption": [390, 0, 400, 1, 410, 0]}
        result = app.spectra_batch([spectrum])[0]
        if result["ok"] and result.get("stokes"):
            print("Stokes shift (nm)", result["stokes"]["nm"])
        else:
            print(result.get("error") or "Check for a single peak in each spectrum.")


if __name__ == "__main__":
    main()
