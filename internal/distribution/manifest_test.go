package distribution

import "testing"

func TestBundledDrawingSamples(t *testing.T) {
	for _, edition := range []string{Desktop, MCP} {
		for _, file := range []string{"aspirin.cdxml", "esterification.rsmi", "perspective-before.chemdoc", "perspective-after.chemdoc",
			"name-links.chemdoc", "nbn-series.chemdoc", "docs/perspective-comparison.png", "docs/route-layout.png",
			"docs/objects.webp", "docs/rx-arrange.webp", "docs/snap-reaction.webp",
			"reaction-worksheet.rxn", "series-sites.chemdoc", "linked-yield.chemdoc", "synthetic-record.chemdoc",
			"lactic-acid-3d.sdf", "carbon-skeleton.png", "simulated-abs.tsv", "simulated-em.tsv", "simulated-titration.tsv",
		} {
			if !allowed(file, edition) {
				t.Errorf("%s: missing sample %q", edition, file)
			}
		}
		for _, file := range []string{"additional.cdxml", "extra.rsmi", "docs/aspirin.cdxml", "esterification.rsmi.txt",
			"extra.rxn", "extra.sdf", "extra.png", "simulated-unknown.tsv", "simulated-abs.tsv.txt", "docs/carbon-skeleton.png", "OpenDraw-3D/python.exe",
			"docs/other.webp", "docs/objects.png", "docs/objects.webp.exe", "docs/route-layout.png.txt",
		} {
			if allowed(file, edition) {
				t.Errorf("%s: unexpected sample %q", edition, file)
			}
		}
	}
}

func TestMCPResearchFiles(t *testing.T) {
	for _, file := range []string{"mcp/research.mjs", "python/opendraw.py", "python/example.py",
		"frontend/dist/models/aqueous.json.gz", "frontend/dist/lib/cie1931/CIE_xyz_1931_2deg.csv",
		"frontend/dist/lib/cie1931/CIE_xyz_1931_2deg.csv_metadata.json"} {
		if !allowed(file, MCP) || allowed(file, Desktop) {
			t.Errorf("incorrect distribution for %q", file)
		}
	}
	for _, file := range []string{"python/script.py", "python/example.pyc", "python/opendraw.py.exe",
		"frontend/dist/models/other.json.gz", "frontend/dist/lib/cie1931/unknown.csv", "mcp/helper.py"} {
		if allowed(file, MCP) || allowed(file, Desktop) {
			t.Errorf("accepted unrelated file %q", file)
		}
	}
}
