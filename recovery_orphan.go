package main

import (
	"bytes"
	"encoding/json"
	"math"
	"os"
)

// Count without materializing a second copy of each object. The page still
// applies the full native reader (including protected feature checks).
type recoveryOutline struct {
	Format, Version                       json.RawMessage
	Atoms, Bonds, Texts, Arrows, Graphics []struct{}
}

func (o *recoveryOutline) knownVersion() bool {
	if o.Version == nil {
		return true
	}
	var version float64
	return string(o.Version) != "null" && json.Unmarshal(o.Version, &version) == nil &&
		version >= 0 && version <= 2 && math.Trunc(version) == version
}

func (o *recoveryOutline) native() bool {
	var format string
	return o != nil && json.Unmarshal(o.Format, &format) == nil && format == "StructureStudio" &&
		o.Atoms != nil && o.knownVersion()
}

// A recovery directory can contain arbitrary JSON. Keep only the exact
// fields used below, so an object with many unrelated keys cannot create
// a correspondingly large Go map. Do not fold e.g. "X" into "x".
func recoveryGeometryFields(dec *json.Decoder) (map[string]json.RawMessage, bool) {
	start, err := dec.Token()
	if err != nil || start != json.Delim('{') {
		return nil, false
	}
	fields := make(map[string]json.RawMessage)
	for dec.More() {
		key, err := dec.Token()
		if err != nil {
			return nil, false
		}
		var data json.RawMessage
		if dec.Decode(&data) != nil {
			return nil, false
		}
		switch key {
		case "format", "drawing", "requires", "minimumReader", "atoms", "texts", "arrows", "graphics", "bonds",
			"x", "y", "x1", "x2", "y1", "y2", "w", "h", "text", "kind", "size", "type", "pts":
			fields[key.(string)] = data
		}
	}
	end, err := dec.Token()
	return fields, err == nil && end == json.Delim('}')
}

// graph-limits.js: one starting point and between 1 and 1,000 cubic
// segments. Do not allocate a slice proportional to untrusted input or
// let JSON null turn into a zero coordinate.
func legacyRecoveryPath(raw []byte) bool {
	if len(raw) == 0 || raw[0] != '[' {
		return false
	}
	dec := json.NewDecoder(bytes.NewReader(raw))
	if _, err := dec.Token(); err != nil {
		return false
	}
	n := 0
	for dec.More() {
		if n == 6002 {
			return false
		}
		token, err := dec.Token()
		value, number := token.(float64)
		if err != nil || !number || math.Abs(value) >= 1e7 {
			return false
		}
		n++
	}
	end, err := dec.Token()
	return err == nil && end == json.Delim(']') && n >= 8 && (n-2)%6 == 0
}

// graphics.js cleanGraphic requires an explicit recognized symbol.
// Orbital types, in contrast, have a native fallback to p.
func legacyRecoverySymbol(raw []byte) bool {
	var name string
	if json.Unmarshal(raw, &name) == nil {
		switch name {
		case "circle-plus", "circle-minus", "lone-pair", "electron", "radical-cation",
			"radical-anion", "ddagger", "dagger", "delta-plus", "delta-minus":
			return true
		}
	}
	return false
}

// Pre-1.0.6 local-storage migrations can lack both format and version.
// Require an object the native model can actually display. Do not turn
// an arbitrary JSON file or an empty array of discarded records into a
// drawing. Only inspect candidate geometry, never rebuild the document.
func legacyRecoveryGeometry(raw []byte) bool {
	fields, ok := recoveryGeometryFields(json.NewDecoder(bytes.NewReader(raw)))
	if !ok || fields["format"] != nil || fields["drawing"] != nil || fields["requires"] != nil || fields["minimumReader"] != nil {
		return false
	}
	found := false
	for _, key := range []string{"atoms", "texts", "arrows", "graphics", "bonds"} {
		arr := fields[key]
		if arr == nil {
			continue
		}
		if len(arr) == 0 || arr[0] != '[' {
			return false
		}
		if found || key == "bonds" {
			continue
		}
		dec := json.NewDecoder(bytes.NewReader(arr))
		if _, err := dec.Token(); err != nil {
			return false
		}
		for dec.More() {
			item, ok := recoveryGeometryFields(dec)
			if !ok {
				return false
			}
			numbers := func(names ...string) bool {
				for _, name := range names {
					var value float64
					if json.Unmarshal(item[name], &value) != nil || string(item[name]) == "null" || math.Abs(value) >= 1e7 {
						return false
					}
				}
				return true
			}
			switch key {
			case "atoms":
				found = numbers("x", "y")
			case "texts":
				var text string
				found = numbers("x", "y") && json.Unmarshal(item["text"], &text) == nil && text != ""
			case "arrows":
				found = numbers("x1", "y1", "x2", "y2")
			case "graphics":
				var kind string
				if json.Unmarshal(item["kind"], &kind) == nil {
					switch kind {
					case "line":
						found = numbers("x1", "y1", "x2", "y2")
					case "path":
						found = legacyRecoveryPath(item["pts"])
					case "rect", "ellipse", "bracket":
						found = numbers("x", "y", "w", "h")
					case "orbital":
						found = numbers("x", "y", "size")
					case "symbol":
						found = numbers("x", "y", "size") && legacyRecoverySymbol(item["type"])
					case "ring", "link":
						// ring and link need live atom references. Their
						// atoms already qualify, orphaned references do not.
						continue
					}
				}
			}
			if found {
				break
			}
		}
	}
	return found
}

func recoveryOrphan(id string, info os.FileInfo, body []byte, hash string) string {
	var doc struct {
		recoveryOutline
		Drawing *recoveryOutline
	}
	if json.Unmarshal(body, &doc) != nil {
		return ""
	}
	o := &doc.recoveryOutline
	var format string
	if o.Format == nil {
		// Respect the native reader's work limits before examining records.
		n := len(o.Atoms) + len(o.Texts) + len(o.Arrows) + len(o.Graphics)
		if n == 0 || n+len(o.Bonds) > 1000000 || len(o.Atoms) > 300000 || len(o.Bonds) > 600000 || len(o.Graphics) > 20000 || !o.knownVersion() || !legacyRecoveryGeometry(body) {
			return ""
		}
	} else {
		if json.Unmarshal(o.Format, &format) != nil {
			return ""
		}
		if format == "OpenDraw.Document" {
			o = doc.Drawing
		}
		if !o.native() {
			return ""
		}
	}
	modified := info.ModTime().UnixMilli()
	recovered, _ := json.Marshal(map[string]any{
		"id": id, "session": "unindexed-" + id, "unindexed": true, "state": "unknown",
		"t": modified, "t0": modified, "size": info.Size(), "atoms": len(o.Atoms),
		"bodySHA256": hash, "texts": len(o.Texts), "arrows": len(o.Arrows) + len(o.Graphics),
	})
	return string(recovered)
}
