package main

import (
	"bytes"
	"encoding/json"
	"testing"
)

func TestOLEFeatureBoundary(t *testing.T) {
	// The shape of the previous stream reader. A type error must happen
	// before it hands the payload off to an editor that lacks these fields.
	type priorHeader struct {
		App     string          `json:"app"`
		Version string          `json:"version"`
		Doc     json.RawMessage `json:"doc"`
	}
	var old priorHeader
	d := []byte("  " + `{"requires":["conditions"],"format":"OpenDraw.Document","drawing":{"format":"StructureStudio","version":2,"atoms":[],"bonds":[],"texts":[{"parts":{"above":"L < M"}}]}}` + "\n")
	env, err := makeEnvelope(d)
	if err != nil || !json.Valid(env) {
		t.Fatalf("envelope %s %v", env, err)
	}
	if err = json.Unmarshal(env, &old); err == nil {
		t.Fatal("an older OLE reader would present a blank drawing")
	}
	got, err := readEnvelope(env)
	if err != nil || !bytes.Equal(d, got) {
		t.Fatalf("protected round trip %q %v", got, err)
	}
	legacy := []byte(`{"format":"StructureStudio","texts":[{"text":"OpenDraw.Document"}]}`)
	plain, err := makeEnvelope(legacy)
	if err != nil || json.Unmarshal(plain, &old) != nil || old.Version != AppVersion || !bytes.Equal(old.Doc, legacy) {
		t.Fatal("ordinary object lost compatibility")
	}
	for _, data := range [][]byte{
		env[:len(env)-1],
		[]byte(featureStart + `{"app":"OpenDraw","doc":null}]`),
		[]byte(featureStart + string(plain) + "]"),
		[]byte(featureStart + string(env) + "]"),
		[]byte(`["unsupported",null]`),
		[]byte("[]"),
	} {
		if _, err := readEnvelope(data); err == nil {
			t.Fatalf("invalid tagged data accepted: %s", data)
		}
	}
}

func TestOLEProtectedInspection(t *testing.T) {
	// A guarded reaction worksheet stores the atoms one level below the
	// document header. Diagnostics must use the same stream as the editor.
	drawing := `{"format":"StructureStudio","atoms":[{"el":"O"},{},{"el":"C","label":"OMe"}],"bonds":[],"arrows":[],"texts":[],"records":[{"name":"Batch 4"}]}`
	wrapped := `{"format":"OpenDraw.Document","requires":["worksheet"],"drawing":` + drawing + `}`
	for _, doc := range []string{drawing, wrapped} {
		in := []byte("\n " + doc + "\t")
		env, err := makeEnvelope(in)
		if err != nil {
			t.Fatal(err)
		}
		if got := envelopeVersion(env); got != AppVersion {
			t.Errorf("writer version %q, want %q", got, AppVersion)
		}
		back, err := readEnvelope(env)
		if err != nil || !bytes.Equal(back, in) {
			t.Fatalf("changed embedded document: %v", err)
		}
		if got, err := docSummary(back); err != nil || got != "3 atoms (C1 O1 OMe1) · Batch 4" {
			t.Errorf("summary %q, %v", got, err)
		}
	}
	older := featureStart + `{"app":"OpenDraw","version":"1.0.44","doc":` + wrapped + `}]`
	if got := envelopeVersion([]byte(older)); got != "1.0.44" {
		t.Errorf("old writer version %q", got)
	}
	if got := envelopeVersion([]byte(older[:len(older)-1])); got != "" {
		t.Errorf("malformed stream reported writer %q", got)
	}
	for _, bad := range []string{
		`{"format":"OpenDraw.Document"}`,
		`{"format":"OpenDraw.Document","drawing":null}`,
		`{"format":"OpenDraw.Document","drawing":{"format":"StructureStudio"}}`,
		`{"format":"OpenDraw.Document","drawing":{"format":"Unknown","atoms":[]}}`,
	} {
		if s, err := docSummary([]byte(bad)); err == nil {
			t.Errorf("malformed drawing reported as %q", s)
		}
	}
}
