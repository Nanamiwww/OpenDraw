package main

import (
	"bytes"
	"debug/buildinfo"
	_ "embed"
	"encoding/json"
	"fmt"
	"os"
	"path/filepath"
	"regexp"
	"slices"
	"strings"

	"opendraw/internal/distribution"
)

//go:embed components.tsv
var components string

type component struct{ ID, Scope, Version, Source, Changes, Distribution, Notice, Terms, Review, Marker string }
type module struct {
	Name, Version, Source, Sum                         string
	Terms, Notice, NoticeSHA256, Changes, Distribution string
}
type sourceEvidence struct {
	Version           string
	Build             int
	Toolchain         string
	Components        []component
	Modules           []module
	Actions           []string
	SourceFilesSHA256 string
	SelectedFiles     inventory
	ExpectedInputs    map[string]string
	CatalogSHA256     string
	FrontendFiles     int
	FrontendSHA256    string
	frontend          inventory
}

const wails = "github.com/wailsapp/wails/v2"
const wailsDir = "./third_party/wails/v2"

// These digests record the expected inputs from the reviewed builders.
// Matching source declarations is distinct from verifying an upstream ZIP.
const xtbBinary = "9e825df458f43e2bb4b48a58a269cc6c40d2228ecc127eb23bd7b87373c8c0a1"

var expectedInputs = map[string]map[string]string{
	"tools/windows-setup/build.ps1": {"nsis-3.13.zip": "ba63dffc4410ee89193e1cb5a41989991bd77c61068da17e3156d136b7b0b3d8"},
	"tools/build-3d-runtime.py": {
		"python-3.14.11-embed-amd64.zip":           "52b9775fe08eb7344068fb2ea161482cd78fdccbbe921603271cd60aaaec5964",
		"rdkit-2026.9.3-cp314-cp314-win_amd64.whl": "6741ffa134d2b7b43bda3ce56d42bb70dfca4583ba535757c7922da43e597713",
		"numpy-2.5.5-cp314-cp314-win_amd64.whl":    "20145b11776d2f7570cd61351b156a51d3a341822282095baa819d87272bc710",
		"pillow-13.0.0-cp314-cp314-win_amd64.whl":  "f7cbb7a64e7ec664775195e4f81923bc8a93d9451b963f844e59118f63147a7a",
		"OpenDraw-3D tree":                         pythonTree,
	},
	"tools/prepare-mcp-runtime.ps1": {"node-v24.23.0-win-x64.zip": "7f8cb5585b380e593928948c25f94dedea987f5f5a8d51fbbf3b2a1511cc8772"},
	"tools/package-mcp-windows.ps1": {
		"runtime/node.exe":         "1a86b01b32f129527aaf4226c334a8f75a0d318fd021c9f05112f3b8bac08c25",
		"runtime/LICENSE-node.txt": "64baf6633cdbe45fcb8c0cabcb9c278b325b1ff1f828b51481d4e4e2b4c8c7c6",
	},
	"tools/package-lab/main.go": {
		"xTB 6.8.0 Windows x86_64 OpenBLAS ZIP": "abd7f74d60908925a7e88a030f83d448253ff4e087451f9b13aeda755eb7b98d",
		xtbExe:                                  xtbBinary, "OpenDraw-3D tree": pythonTree,
	},
	"quantum_windows.go":   {xtbExe: xtbBinary},
	"conformer_windows.go": {"OpenDraw-3D tree": pythonTree},
}

var pins = map[string]string{
	"frontend/dist/lib/RDKit_minimal.js":                            "e6ba26be4e7c14935fade921d7576cb9a4f81741ad7575cc3e69435bf9330ed8",
	"frontend/dist/lib/RDKit_minimal.wasm":                          "64836395649f16aa1247341f0ec6b2fabb023fd86f2e6a70744559c472e38dfb",
	"frontend/dist/lib/inchi/inchi-js.min.js":                       "db0388c6fa51fb5068ffaa480465ba962448562cf3c35bd975a159de8389eff3",
	"frontend/dist/lib/opsin/opsin.js":                              "ed99988198af64c5dc12b0aebe053ff6f17be9583a8b2a6deef7b66489014581",
	"frontend/dist/lib/opsin/opsin.dat":                             "34217cbaf4d3709168daf0c4c399c9dfaf0b56c8311261b34d645c6371c79021",
	"frontend/dist/lib/cie1931/CIE_xyz_1931_2deg.csv":               "fa663e3535a7e0763a745993a1f0a192eb0275ac46ad2d1befd7626841e713c1",
	"frontend/dist/lib/cie1931/CIE_xyz_1931_2deg.csv_metadata.json": "03abcaecf4e63d77045ef57c4514b52c8bb1a46dd18e1f93a50044a0f4f481c8",
	"frontend/dist/nmr/DATABASE-LICENSE.txt":                        "00322cc450c2e53e305c082e1ab7454f108b7df51c0dbee0a07932666b245516",
	"frontend/dist/js/cdx-tables.js":                                "15952e8d181e715c465f8cd90159c0cef3e0419a8330921466dcff40b62808a3",
	"frontend/dist/js/natural-records.js":                           "dd2509cd341a7ecb817e0da3af55a0cfbb8be1163ba20017554a0a0581f6ca7c",
	"frontend/dist/models/aqueous.json.gz":                          "55f47a0b58dcaabc165bde0cd915fa378d514aa7ef0ee7e256c8a3602f305f01",
	"internal/distribution/key.pub":                                 "3c3508d4761674b00670333a4f3d4001edb396fcab2c6c745c7b7b42ea4892e3",
}

func applicable(scope, edition string) bool {
	return edition == "source" || scope == "base" || scope == "mcp" && edition != "desktop" || scope == "lab" && edition == "lab"
}

// Validate the complete supplementary upstream license, not just a heading.
// Its bytes are kept separate from the unmodified xTB release tree.
func quadmathNotice(data []byte) bool {
	const header = "License file: libquadmath/COPYING.LIB (GNU LGPL 2.1)\n\n"
	const upstream = "32434afcc8666ba060e111d715bfdb6c2d5dd8a35fa4d3ab8ad67d8f850d2f2b"
	normalized := bytes.ReplaceAll(data, []byte("\r\n"), []byte("\n"))
	_, text, found := bytes.Cut(normalized, []byte(header))
	return found && len(text) >= 26440 && hashBytes(text[:26440]) == upstream
}

func catalog(text, edition string) ([]component, error) {
	var rows []component
	ids := map[string]bool{}
	lines := strings.Split(strings.TrimSpace(strings.ReplaceAll(text, "\r\n", "\n")), "\n")
	for _, line := range lines[1:] {
		f := strings.Split(line, "\t")
		if len(f) != 10 || slices.Contains(f, "") || ids[f[0]] || !slices.Contains([]string{"base", "mcp", "lab"}, f[1]) || !strings.HasPrefix(f[3], "https://") {
			return nil, fmt.Errorf("invalid or duplicate component row")
		}
		ids[f[0]] = true
		if applicable(f[1], edition) {
			rows = append(rows, component{f[0], f[1], f[2], f[3], f[4], f[5], f[6], f[7], f[8], f[9]})
		}
	}
	if len(ids) != 47 || !ids["xtb-libquadmath"] {
		return nil, fmt.Errorf("component inventory changed, review all rows")
	}
	return rows, nil
}

// This deliberately accepts the block form used by this checkout. Reject
// unfamiliar directives instead of silently omitting an indirect module.
func moduleEvidence(mod, sums, notices string) (string, []module, error) {
	var toolchain, mode string
	var out []module
	replacements := map[string][]string{}
	seen := map[string]bool{}
	for _, raw := range strings.Split(mod, "\n") {
		line, _, _ := strings.Cut(raw, "//")
		parts := strings.Fields(line)
		if len(parts) == 0 {
			continue
		}
		invalid := fmt.Errorf("unrecognized or duplicate go.mod entry: %s", line)
		if mode != "" {
			if parts[0] == ")" && len(parts) == 1 {
				mode = ""
				continue
			}
			parts = append([]string{mode}, parts...)
		} else if len(parts) == 2 && parts[1] == "(" && (parts[0] == "require" || parts[0] == "replace") {
			mode = parts[0]
			continue
		}
		switch parts[0] {
		case "module", "go":
			if len(parts) != 2 || parts[0] == "module" && parts[1] != "opendraw" {
				return "", nil, invalid
			}
		case "toolchain":
			if len(parts) != 2 || toolchain != "" {
				return "", nil, invalid
			}
			toolchain = parts[1]
		case "require":
			if len(parts) != 3 || seen[parts[1]] {
				return "", nil, invalid
			}
			seen[parts[1]] = true
			out = append(out, module{Name: parts[1], Version: parts[2], Source: parts[1]})
		case "replace":
			if (len(parts) != 4 && len(parts) != 5) || parts[2] != "=>" || replacements[parts[1]] != nil {
				return "", nil, invalid
			}
			replacements[parts[1]] = parts[3:]
		default:
			return "", nil, invalid
		}
	}
	if mode != "" || toolchain != "go1.27.3" || !seen[wails] || len(seen) < 2 {
		return "", nil, fmt.Errorf("incomplete Go dependency declarations")
	}
	hashes := map[string]string{}
	for _, raw := range strings.Split(sums, "\n") {
		f := strings.Fields(raw)
		if len(f) == 0 {
			continue
		}
		if len(f) != 3 || !strings.HasPrefix(f[2], "h1:") || hashes[f[0]+"@"+f[1]] != "" {
			return "", nil, fmt.Errorf("invalid go.sum entry")
		}
		hashes[f[0]+"@"+f[1]] = f[2]
	}
	for i, m := range out {
		if err := out[i].notice(notices); err != nil {
			return "", nil, err
		}
		replace := replacements[m.Name]
		if m.Name == wails {
			if m.Version != "v2.12.0" || len(replace) != 1 || replace[0] != wailsDir {
				return "", nil, fmt.Errorf("unexpected Wails replacement")
			}
			out[i].Source = wailsDir
			continue
		}
		if replace != nil {
			if len(replace) != 2 || !strings.HasPrefix(m.Name, "golang.org/x/") || replace[0] != "github.com/golang/"+strings.TrimPrefix(m.Name, "golang.org/x/") || replace[1] != m.Version {
				return "", nil, fmt.Errorf("unreviewed module replacement %s", m.Name)
			}
			out[i].Source = replace[0]
		}
		key := out[i].Source + "@" + m.Version
		out[i].Sum = hashes[key]
		if out[i].Sum == "" || hashes[key+"/go.mod"] == "" {
			return "", nil, fmt.Errorf("missing or stale checksum or notice for %s", m.Name)
		}
	}
	return toolchain, out, nil
}

func (m *module) notice(text string) error {
	header := m.Name + "@" + m.Version
	m.Changes = "selected Go module; see go.mod replacement and go.sum"
	m.Distribution = "linked into OpenDraw.exe"
	if m.Name == wails {
		header = "Wails v2.12.0 (third_party/wails/v2) — https://github.com/wailsapp/wails"
		m.Changes = "local patch set, see third_party/wails"
	}
	marker := "\n" + header + "\n" + strings.Repeat("=", 80) + "\n"
	_, after, found := strings.Cut(text, marker)
	block, _, _ := strings.Cut(after, "\n"+strings.Repeat("=", 80))
	block = strings.TrimSpace(block)
	if !found || strings.Count(text, marker) != 1 || len(block) < 600 {
		return fmt.Errorf("missing or incomplete notice for %s", header)
	}
	switch {
	case strings.Contains(block, "Permission is hereby granted, free of charge") && strings.Contains(block, "MIT License"):
		m.Terms = "MIT"
	case strings.Contains(block, "Apache License") && strings.Contains(block, "Version 2.0, January 2004"):
		m.Terms = "Apache-2.0"
	case strings.Contains(block, "Redistribution and use in source and binary forms"):
		m.Terms = "BSD-2-Clause"
		if strings.Contains(block, "Neither the name") || strings.Contains(block, "neither the name") {
			m.Terms = "BSD-3-Clause"
		}
	default:
		return fmt.Errorf("unreviewed license notice for %s", header)
	}
	m.Notice = "THIRD_PARTY_LICENSES.txt / " + header
	m.NoticeSHA256 = hashBytes([]byte(block))
	return nil
}

func (s sourceEvidence) binary(f *os.File) error {
	info, err := buildinfo.Read(f)
	if err != nil || info.Path != "opendraw" || info.Main.Path != "opendraw" || info.GoVersion != s.Toolchain || len(info.Deps) != len(s.Modules) {
		return fmt.Errorf("unexpected toolchain, module path or dependency count")
	}
	flags := map[string]string{}
	for _, pair := range info.Settings {
		flags[pair.Key] = pair.Value
	}
	for key, want := range map[string]string{"-tags": "desktop,production", "-trimpath": "true", "-buildmode": "exe", "CGO_ENABLED": "0", "GOOS": "windows", "GOARCH": "amd64", "GOAMD64": "v1"} {
		if flags[key] != want {
			return fmt.Errorf("unexpected build setting %s", key)
		}
	}
	expected := map[string]module{}
	for _, m := range s.Modules {
		expected[m.Name] = m
	}
	for _, d := range info.Deps {
		want, ok := expected[d.Path]
		if !ok || d.Version != want.Version {
			return fmt.Errorf("unexpected binary dependency %s", d.Path)
		}
		delete(expected, d.Path)
		source := d
		if d.Replace != nil {
			source = d.Replace
		}
		if source.Path != want.Source || source.Sum != want.Sum || (d.Path != wails && source.Version != want.Version) || (d.Path == wails && source.Version != "(devel)") {
			return fmt.Errorf("binary dependency does not match go.sum or local replacement %s", d.Path)
		}
	}
	return nil
}

var uses = regexp.MustCompile("^[ \t]*(?:-[ \t]+)?uses:[ \t]+([A-Za-z0-9_./-]+@[0-9a-f]{40})[ \t]*(?:#.*)?$")
var mentionsUses = regexp.MustCompile("(?i)(?:^|[ \t,{])['\"]?uses['\"]?[ \t]*:")

func workflow(text string) ([]string, error) {
	var actions []string
	for _, line := range strings.Split(strings.ReplaceAll(text, "\r\n", "\n"), "\n") {
		if strings.HasPrefix(strings.TrimSpace(line), "#") || !mentionsUses.MatchString(line) {
			continue
		}
		m := uses.FindStringSubmatch(line)
		if m == nil {
			return nil, fmt.Errorf("unrecognized workflow uses entry or unpinned action")
		}
		actions = append(actions, m[1])
	}
	return actions, nil
}

func source(root, edition string) (s sourceEvidence, err error) {
	evidence := inventory{}
	read := func(name string) []byte {
		if err != nil {
			return nil
		}
		var data []byte
		data, err = readSmall(filepath.Join(root, name), 16<<20)
		if err != nil {
			err = fmt.Errorf("%s: %w", name, err)
			return nil
		}
		evidence[name] = distribution.File{Name: name, Size: int64(len(data)), SHA256: hashBytes(data)}
		return data
	}
	for name, want := range pins {
		if hashBytes(read(name)) != want {
			return s, fmt.Errorf("pinned source drift: %s", name)
		}
	}
	var pkg struct{ Version string }
	if json.Unmarshal(read("package.json"), &pkg) != nil || pkg.Version != "2.0.0" {
		return s, fmt.Errorf("unexpected package version")
	}
	app := string(read("app.go"))
	if !regexp.MustCompile("(?m)^const AppBuild = 2301\\s*$").MatchString(app) ||
		!regexp.MustCompile("(?m)^const AppVersion = \"2\\.0\\.0\"\\s*$").MatchString(app) {
		return s, fmt.Errorf("unexpected source version or build")
	}
	s.Version, s.Build = pkg.Version, 2301
	s.ExpectedInputs = map[string]string{}
	for file, inputs := range expectedInputs {
		data := string(read(file))
		if err != nil {
			return s, err
		}
		for userFacingName, digest := range inputs {
			if !strings.Contains(data, digest) {
				return s, fmt.Errorf("source pin drift for %s in %s", userFacingName, file)
			}
			if prior := s.ExpectedInputs[userFacingName]; prior != "" && prior != digest {
				return s, fmt.Errorf("conflicting runtime pins")
			}
			s.ExpectedInputs[userFacingName] = digest
		}
	}
	notices := read("THIRD_PARTY_LICENSES.txt")
	if !bytes.Equal(notices, read("frontend/dist/licenses.txt")) || len(notices) == 0 {
		return s, fmt.Errorf("embedded and external notices differ")
	}
	if !quadmathNotice(notices) {
		return s, fmt.Errorf("missing or modified libquadmath notice")
	}
	s.Components, err = catalog(components, edition)
	if err != nil {
		return s, err
	}
	for _, item := range s.Components {
		if item.Scope != "base" {
			continue
		}
		name := item.Notice
		if strings.HasPrefix(name, "nmr/") {
			name = "frontend/dist/" + name
		}
		if !bytes.Contains(read(name), []byte(item.Marker)) {
			return s, fmt.Errorf("missing license marker: %s", item.ID)
		}
	}
	mod, sum := read("go.mod"), read("go.sum")
	if err != nil {
		return s, err
	}
	s.Toolchain, s.Modules, err = moduleEvidence(string(mod), string(sum), strings.ReplaceAll(string(notices), "\r\n", "\n"))
	if err != nil {
		return s, err
	}
	workflows := filepath.Join(root, ".github", "workflows")
	if _, e := localPath(filepath.Join(workflows, "inventory")); e != nil {
		return s, e
	}
	entries, err := os.ReadDir(workflows)
	if err != nil {
		return s, err
	}
	for _, entry := range entries {
		ext := strings.ToLower(filepath.Ext(entry.Name()))
		if ext != ".yml" && ext != ".yaml" {
			continue
		}
		lines := read(".github/workflows/" + entry.Name())
		if err != nil {
			return s, err
		}
		actions, e := workflow(string(lines))
		if e != nil {
			return s, e
		}
		s.Actions = append(s.Actions, actions...)
	}
	if len(s.Actions) != 15 || !slices.Contains(s.Actions, "actions/upload-pages-artifact@184611a949513b20f61dfa428290541c8711cfdf") ||
		!slices.Contains(s.Actions, "actions/deploy-pages@368f82528645a54fb793d4d04e342629a3f51346") {
		return s, fmt.Errorf("workflow inventory changed, review use of actions")
	}
	s.SelectedFiles = evidence
	s.SourceFilesSHA256 = evidence.digest()
	s.CatalogSHA256 = hashBytes([]byte(components))
	s.frontend, err = frontendSource(root)
	if err != nil {
		return s, err
	}
	s.FrontendFiles = len(s.frontend)
	s.FrontendSHA256 = s.frontend.digest()
	for name, entry := range s.frontend {
		if earlier, ok := evidence[name]; ok && earlier != entry {
			return s, fmt.Errorf("source changed during verification: %s", name)
		}
	}
	return s, err
}
