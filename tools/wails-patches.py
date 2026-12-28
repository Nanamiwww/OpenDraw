"""Check or replay the local Wails fork. All inputs are local, no code runs from the ZIP."""

import argparse
import base64
import difflib
import hashlib
import json
import os
from pathlib import Path, PureWindowsPath
import stat
import zipfile


ROOT = Path(__file__).resolve().parents[1] / "third_party" / "wails"
TREE = ROOT / "v2"
PATCH = ROOT / "patches.json"
MODULE = "github.com/wailsapp/wails/v2@v2.12.0"
UPSTREAM = {
    "module": MODULE,
    "revision": "ebe9d32e170905ff726a3bbb3d0076282e4edc41",
    "sum": "h1:BHO/kLNWFHYjCzucxbzAYZWUjub1Tvb4cSguQozHn5c=",
    "goModSum": "h1:mo1bzK1DEJrobt7YrBjgxvb5Sihb1mhAY09hppbibQg=",
    "zipSHA256": "180adf48c80ff08a23a30964fd69f6fe205d7915e5903237b46236f605c0dfd6",
    "files": 949,
}


def require(ok, message):
    if not ok:
        raise ValueError(message)


def digest(data):
    return hashlib.sha256(data).hexdigest()


def inventory(files):
    h = hashlib.sha256()
    for name in sorted(files):
        h.update(f"{digest(files[name])}  {name}\n".encode())
    return h


def summary(files):
    return {"files": len(files), "sha256": inventory(files).hexdigest()}


def validated(name):
    require(isinstance(name, str) and name and not any(c in name for c in "\\:\r\n\0"),
            "invalid patch path")
    require(not PureWindowsPath(name).anchor and
            all(s and s.rstrip(" .") == s and not reserved(s)
                for s in name.split("/")), f"unsafe path {name!r}")
    return name


def reserved(name):
    if hasattr(os.path, "isreserved"):
        return os.path.isreserved(name)
    return name.split(".", 1)[0].upper() in (
        {"CON", "PRN", "NUL", "AUX"} | {f"{k}{i}" for k in ("LPT", "COM") for i in range(10)}
    )


def ensure_distinct(files):
    require(len({k.casefold() for k in files}) == len(files), "case collision")


def local(folder):
    files = {}
    for path in folder.rglob("*"):
        info = path.lstat()
        require(not stat.S_ISLNK(info.st_mode) and
                not getattr(info, "st_file_attributes", 0) & stat.FILE_ATTRIBUTE_REPARSE_POINT,
                f"unexpected link: {path.name}")
        if stat.S_ISDIR(info.st_mode):
            continue
        require(stat.S_ISREG(info.st_mode), "unexpected non-file")
        files[validated(path.relative_to(folder).as_posix())] = path.read_bytes()
    ensure_distinct(files)
    return files


def upstream(path):
    require(path.stat().st_size < 32 << 20, "unexpected upstream size")
    with path.open("rb") as stream:
        require(digest(stream.read()) == UPSTREAM["zipSHA256"], "unexpected upstream archive")
        stream.seek(0)
        with zipfile.ZipFile(stream) as z:
            names = z.namelist()
            require(len(names) == len(set(names)) == UPSTREAM["files"], "unexpected ZIP entries")
            full = {name: z.read(name) for name in names}
    h1 = "h1:" + base64.b64encode(inventory(full).digest()).decode()
    require(h1 == UPSTREAM["sum"], "Go module checksum mismatch")
    prefix = MODULE + "/"
    require(all(k.startswith(prefix) for k in full), "unexpected ZIP root")
    files = {validated(k[len(prefix):]): v for k, v in full.items()}
    mod_sum = "h1:" + base64.b64encode(inventory({"go.mod": files["go.mod"]}).digest()).decode()
    require(mod_sum == UPSTREAM["goModSum"], "Go module metadata checksum mismatch")
    ensure_distinct(files)
    return files


def lines(data):
    return data.decode("utf-8").splitlines(keepends=True)


def diff(original, current):
    edits = {}
    for name in sorted(current):
        if current[name] == original.get(name):
            continue
        old, new = lines(original.get(name, b"")), lines(current[name])
        # Zero-based half-open spans refer to the unchanged upstream file.
        matcher = difflib.SequenceMatcher(None, old, new, autojunk=False)
        edits[name] = {
            "before": digest(original[name]) if name in original else None,
            "after": digest(current[name]),
            "edits": [[i, j, new[u:v]] for op, i, j, u, v in matcher.get_opcodes()
                      if op != "equal"],
        }
    return {
        "format": 1,
        "upstream": UPSTREAM,
        "result": summary(current),
        "removed": sorted(original.keys() - current.keys()),
        "overlay": edits,
    }


def read_patch():
    patch = json.loads(PATCH.read_text(encoding="utf-8"))
    require(patch.get("format") == 1 and patch.get("upstream") == UPSTREAM,
            "patch does not match the reviewed baseline")
    return patch


def apply(original, patch):
    result = dict(original)
    for name in patch["removed"]:
        del result[validated(name)]
    for name, item in patch["overlay"].items():
        validated(name)
        require(name not in patch["removed"], "ambiguous deletion")
        require(item["before"] == (digest(result[name]) if name in result else None),
                f"incorrect preimage: {name}")
        old = lines(result.get(name, b""))
        cursor, new = 0, []
        for i, j, add in item["edits"]:
            require(cursor <= i <= j <= len(old) and isinstance(add, list),
                    f"invalid splice: {name}")
            new.extend(old[cursor:i])
            new.extend(add)
            cursor = j
        new.extend(old[cursor:])
        result[name] = "".join(new).encode("utf-8")
        require(digest(result[name]) == item["after"], f"incorrect postimage: {name}")
    ensure_distinct(result)
    require(summary(result) == patch["result"], "replayed tree digest mismatch")
    return result


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("action", choices=("check", "refresh", "replay"))
    parser.add_argument("--upstream", type=Path, help="Go module v2.12.0.zip from the pinned proxy")
    parser.add_argument("--out", type=Path, help="new directory for replay only")
    args = parser.parse_args()
    require((args.action == "replay") == bool(args.out), "--out is required for replay only")
    require(args.action == "check" or args.upstream, "missing --upstream")
    base = upstream(args.upstream) if args.upstream else None
    current = local(TREE) if args.action != "replay" else None
    if args.action == "refresh":
        patch = diff(base, current)
        require(apply(base, patch) == current, "generated patch failed to reproduce the working tree")
        PATCH.write_bytes((json.dumps(patch, ensure_ascii=False, indent=2) + "\n").encode())
        require(read_patch() == patch, "patch write failed")
    else:
        patch = read_patch()
        if args.action == "check":
            require(summary(current) == patch["result"], "vendor inventory changed")
            for name, item in patch["overlay"].items():
                require(digest(current[validated(name)]) == item["after"], f"overlay drift: {name}")
            if base is not None:
                require(apply(base, patch) == current, "replay differs from checkout")
        else:
            files = apply(base, patch)
            out = args.out.resolve()
            require(not out.is_relative_to(ROOT), "replay must stay outside the vendor tree")
            out.mkdir(exist_ok=False)
            for name, data in files.items():
                target = out / name
                target.parent.mkdir(parents=True, exist_ok=True)
                with target.open("xb") as stream:
                    stream.write(data)
            require(local(out) == files, "replay readback mismatch")
    added = sum(item["before"] is None for item in patch["overlay"].values())
    print(json.dumps({"action": args.action, "upstreamChecked": base is not None,
                      "removed": len(patch["removed"]), "added": added,
                      "changed": len(patch["overlay"]) - added, **patch["result"]}))


if __name__ == "__main__":
    main()
