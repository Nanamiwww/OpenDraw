"""One local job. No network, files, shell, or evaluation of user input."""
import json
import math
import sys

from rdkit import Chem, RDLogger, rdBase
from rdkit.Chem import AllChem
from rdkit.Chem import rdMolAlign

RDLogger.DisableLog("rdApp.*")


def generate(request):
    if not isinstance(request, dict):
        return {"error": "scope"}
    text = request.get("smiles")
    wanted = request.get("count")
    if (not isinstance(text, str) or not text or len(text) > 2500 or
            not text.isascii() or any(ch.isspace() for ch in text) or
            any(ch in text for ch in ".|>*") or
            type(wanted) is not int or wanted not in (1, 3, 6)):
        return {"error": "scope"}
    orbital = request.get("orbital") is True
    elements = (1, 5, 6, 7, 8, 9, 14, 15, 16, 17, 35, 53)
    if orbital:
        elements += (32, 33, 34, 50, 52)
    params = Chem.SmilesParserParams()
    params.allowCXSMILES = False
    params.parseName = False
    mol = Chem.MolFromSmiles(text, params)
    if (mol is None or not (1 if orbital else 2) <= mol.GetNumAtoms() <= 160 or
            any(a.GetAtomicNum() not in elements
                or (not orbital and a.GetNumRadicalElectrons()) or a.GetAtomMapNum() for a in mol.GetAtoms())):
        return {"error": "scope"}
    original = Chem.MolToSmiles(mol)
    undefined = sum(s.specified != Chem.StereoSpecified.Specified for s in Chem.FindPotentialStereo(mol))
    mol = Chem.AddHs(mol)
    if not 2 <= mol.GetNumAtoms() <= (320 if orbital else 420):
        return {"error": "scope"}
    method = ("MMFF94s" if AllChem.MMFFHasAllMoleculeParams(mol)
              else "UFF" if AllChem.UFFHasAllMoleculeParams(mol) else None)
    if method is None:
        return {"error": "params"}
    opts = AllChem.ETKDGv3()
    opts.randomSeed = 120449
    opts.enforceChirality = True
    opts.maxIterations = 75
    opts.numThreads = 1
    opts.pruneRmsThresh = 0.25
    opts.timeout = 8
    result = AllChem.EmbedMultipleConfs(mol, numConfs=min(18, 3 * wanted), params=opts)
    if not result:
        return {"error": "geometry"}
    kwargs = {"numThreads": 1, "maxIters": 600}
    if method == "UFF":
        scores = AllChem.UFFOptimizeMoleculeConfs(mol, **kwargs)
    else:
        scores = AllChem.MMFFOptimizeMoleculeConfs(mol, mmffVariant=method, **kwargs)
    accepted, conformers, rejected = [], [], 0
    heavy = [a.GetIdx() for a in mol.GetAtoms() if a.GetAtomicNum() != 1]
    alignment = [(idx, idx) for idx in heavy]
    for idx, (status, energy) in sorted(enumerate(scores), key=lambda s: s[1][1]):
        if status != 0 or not math.isfinite(energy):
            continue
        if any(rdMolAlign.GetAlignmentTransform(mol, mol, prbCid=idx, refCid=k, atomMap=alignment)[0] < .20
               for k in accepted):
            continue
        if accepted:
            rdMolAlign.AlignMol(mol, mol, prbCid=idx, refCid=accepted[0], atomMap=alignment)
        # Re-read the exported geometry independently. Unspecified centres
        # may illustrate one configuration but must not become assignments.
        block = Chem.MolToMolBlock(mol, confId=idx)
        check = Chem.MolFromMolBlock(block, removeHs=False)
        if check is None:
            rejected += 1
            continue
        Chem.AssignStereochemistryFrom3D(check, replaceExistingTags=True)
        base = Chem.RemoveHs(check)
        if (not undefined and Chem.MolToSmiles(base) != original) or (
                undefined and not base.HasSubstructMatch(Chem.RemoveHs(mol), useChirality=True)):
            rejected += 1
            continue
        xyz = [[round(v, 6) for v in point] for point in mol.GetConformer(idx).GetPositions().tolist()]
        if not all(math.isfinite(v) for pt in xyz for v in pt):
            continue
        entry = {"xyz": xyz, "energy": round(energy, 6)}
        if not undefined:
            entry["block"] = block
        conformers.append(entry)
        accepted.append(idx)
        if len(accepted) >= wanted:
            break
    if not conformers:
        return {"error": "stereo" if rejected else "optimize"}
    drawn = Chem.Mol(mol)
    Chem.Kekulize(drawn, clearAromaticFlags=True)
    return {**({"radicalSites": [a.GetNumRadicalElectrons() for a in drawn.GetAtoms()]} if orbital else {}),
            "engine": rdBase.rdkitVersion, "method": method, "smiles": original,
            "unassigned": undefined, "attempted": len(scores),
            "atoms": [[a.GetSymbol(), a.GetIsotope(), a.GetFormalCharge()] for a in drawn.GetAtoms()],
            "bonds": [[b.GetBeginAtomIdx(), b.GetEndAtomIdx(), int(b.GetBondTypeAsDouble())] for b in drawn.GetBonds()],
            "conformers": conformers}


if __name__ == "__main__":
    try:
        output = generate(json.loads(sys.stdin.buffer.read(16384)))
        print(json.dumps(output, allow_nan=False, separators=(",", ":")))
    except Exception:
        print('{"error":"engine"}')
