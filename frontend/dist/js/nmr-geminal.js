// Wang & Zhu, NMRexp (CC BY 4.0) https://doi.org/10.5281/zenodo.17296666
// Estimated |J|, in Hz. See tools/nmr/geminal.py and docs/nmr.md.
export const geminalStats=Object.freeze({
  "chiral2": {"fit": 2082, "hz": 14.7, "mae": 2.121, "median": 1.7, "p90": 4.2, "test": 511},
  "chiral3a": {"fit": 2082, "hz": 8.0, "mae": 2.045, "median": 1.7, "p90": 4.25, "test": 511},
  "chiral3b": {"fit": 2082, "hz": 5.6, "mae": 1.98, "median": 1.7, "p90": 3.9, "test": 511},
  "isolated2": {"fit": 4513, "hz": 14.6, "mae": 2.148, "median": 1.9, "p90": 4.15, "test": 1088},
  "vinyl2": {"fit": 2194, "hz": 1.4, "mae": 0.459, "median": 0.35, "p90": 0.8, "test": 571},
  "vinyl3a": {"fit": 2194, "hz": 17.2, "mae": 1.662, "median": 0.4, "p90": 6.3, "test": 571},
  "vinyl3b": {"fit": 2194, "hz": 10.9, "mae": 2.108, "median": 0.4, "p90": 6.75, "test": 571}
});
