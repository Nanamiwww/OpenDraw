//go:build windows

package main

import (
	"fmt"
	"golang.org/x/sys/windows/registry"
	"os"
	"strings"
	"testing"
	"time"
)

func TestFileAssociationPlan135(t *testing.T) {
	exe := `C:\test space\测试\OpenDraw.exe`
	for _, ext := range []string{".txt", ".json", ".exe", ".mdl", ".CHEMDOC", `..\other`, ""} {
		if _, err := fileAssociationPlan(exe, []string{ext}); err == nil {
			t.Fatalf("accepted %q", ext)
		}
	}
	if _, err := fileAssociationPlan("relative.exe", []string{".chemdoc"}); err == nil {
		t.Fatal("relative exe accepted")
	}
	plan, err := fileAssociationPlan(exe, []string{".chemdoc", ".mol"})
	if err != nil {
		t.Fatal(err)
	}
	commands := 0
	for _, p := range plan {
		if strings.Contains(p.Path, "UserChoice") || strings.Contains(p.Path, "CLSID") || strings.Contains(p.Path, `.txt`) {
			t.Fatal(p)
		}
		if strings.HasPrefix(p.Path, `Software\Classes\.`) && !strings.HasSuffix(p.Path, `\OpenWithProgids`) {
			t.Fatal("extension default write", p)
		}
		if strings.HasSuffix(p.Path, `\shell\open\command`) {
			commands++
			if p.Value != `"`+exe+`" "%1"` {
				t.Fatal("quoting", p)
			}
		}
	}
	if commands != 2 {
		t.Fatal(commands)
	}
}

func TestFileAssociationRegistration135(t *testing.T) {
	if os.Getenv("OPENDRAW_SYSTEM_REGISTRY_TEST") != "I_ACCEPT_ISOLATED_VM_ONLY" {
		t.Skip("writes a real HKCU test key, see docs/native-test-safety.md")
	}
	// All paths, even Software/Classes, live UNDER a unique test key.
	name := fmt.Sprintf("pid%d-%d", os.Getpid(), time.Now().UnixNano())
	parent := `Software\OpenDrawFileAssociationTests`
	root, _, err := registry.CreateKey(registry.CURRENT_USER, parent+`\`+name, registry.ALL_ACCESS)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() {
		root.Close()
		if e := deleteTree(registry.CURRENT_USER, parent, name, 0); e != nil {
			t.Error(e)
		}
	})
	put := func(path, name, value string) {
		t.Helper()
		k, _, e := registry.CreateKey(root, path, registry.ALL_ACCESS)
		if e != nil {
			t.Fatal(e)
		}
		defer k.Close()
		if e = k.SetStringValue(name, value); e != nil {
			t.Fatal(e)
		}
	}
	put(`Software\Classes\.chemdoc`, "", "Other.Document")
	put(`Software\Classes\.mol`, "", "ChemDraw.Molecule")
	put(`Software\RegisteredApplications`, "Other", "keep")
	put(`Software\Classes\StructureStudio.Document\shell\open\command`, "", `"C:\old.exe" "%1"`)
	plan, _ := fileAssociationPlan(`C:\test space\OpenDraw.exe`, []string{".chemdoc", ".mol"})
	if err := applyFileAssociationPlan(root, plan); err != nil {
		t.Fatal(err)
	}
	for _, p := range plan {
		k, e := registry.OpenKey(root, p.Path, registry.QUERY_VALUE)
		if e != nil {
			t.Fatal(e)
		}
		v, _, e := k.GetStringValue(p.Name)
		k.Close()
		if e != nil || v != p.Value {
			t.Fatal(p, e, v)
		}
	}
	for _, p := range []fileAssociationEntry{{`Software\Classes\.chemdoc`, "", "Other.Document"}, {`Software\Classes\.mol`, "", "ChemDraw.Molecule"}, {`Software\RegisteredApplications`, "Other", "keep"}} {
		k, e := registry.OpenKey(root, p.Path, registry.QUERY_VALUE)
		if e != nil {
			t.Fatal(e)
		}
		v, _, e := k.GetStringValue(p.Name)
		k.Close()
		if e != nil || v != p.Value {
			t.Fatal("unrelated default changed", p, e, v)
		}
	}
	// Roll back a later write failure, preserving a non-string prior value.
	k, _, e := registry.CreateKey(root, `failure`, registry.ALL_ACCESS)
	if e != nil {
		t.Fatal(e)
	}
	if e = k.SetBinaryValue("original", []byte{0, 1, 2, 255}); e != nil {
		t.Fatal(e)
	}
	k.Close()
	before, e := readAssociationValue(root, `failure`, "original")
	if e != nil {
		t.Fatal(e)
	}
	err = applyFileAssociationPlan(root, []fileAssociationEntry{{`failure`, "original", "changed"}, {`failure`, "new", "new"}, {`failure`, "bad", "bad\x00value"}})
	if err == nil || !strings.Contains(err.Error(), "原有注册值已恢复") {
		t.Fatal("expected rollback", err)
	}
	after, e := readAssociationValue(root, `failure`, "original")
	if e != nil || !equalAssociationValue(before, after) {
		t.Fatal("typed rollback", e)
	}
	for _, n := range []string{"new", "bad"} {
		v, e := readAssociationValue(root, `failure`, n)
		if e != nil || v != nil {
			t.Fatal("new value not removed", n, e)
		}
	}
	// Two hive handles simulated beneath the isolated test root. A failure
	// in the user scope must restore earlier writes in the machine scope too.
	user, _, e := registry.CreateKey(root, `scope-user`, registry.ALL_ACCESS)
	if e != nil {
		t.Fatal(e)
	}
	defer user.Close()
	machine, _, e := registry.CreateKey(root, `scope-machine`, registry.ALL_ACCESS)
	if e != nil {
		t.Fatal(e)
	}
	defer machine.Close()
	if e = user.SetBinaryValue("original", []byte{7, 0, 255}); e != nil {
		t.Fatal(e)
	}
	if e = machine.SetStringValue("original", "machine-old"); e != nil {
		t.Fatal(e)
	}
	u0, e := readAssociationValue(user, "", "original")
	if e != nil {
		t.Fatal(e)
	}
	m0, e := readAssociationValue(machine, "", "original")
	if e != nil {
		t.Fatal(e)
	}
	writes := scopedFileAssociationPlan(user, machine, []fileAssociationEntry{{"", "original", "changed"}})
	writes = append(writes, fileAssociationWrite{user, fileAssociationEntry{"", "failure", "invalid\x00value"}})
	if e = applyFileAssociationWrites(writes); e == nil {
		t.Fatal("cross-scope failure expected")
	}
	u1, e := readAssociationValue(user, "", "original")
	if e != nil {
		t.Fatal(e)
	}
	m1, e := readAssociationValue(machine, "", "original")
	if e != nil {
		t.Fatal(e)
	}
	if !equalAssociationValue(u0, u1) || !equalAssociationValue(m0, m1) {
		t.Fatal("cross-scope typed rollback failed")
	}
	if e = applyFileAssociationWrites(scopedFileAssociationPlan(user, machine, plan)); e != nil {
		t.Fatal(e)
	}
	for _, hive := range []registry.Key{user, machine} {
		for _, p := range plan {
			v, e := readAssociationValue(hive, p.Path, p.Name)
			if e != nil || v == nil {
				t.Fatal("scoped write missing", e, p)
			}
		}
	}
}

func TestFileAssociationsEmbeddedGuard135(t *testing.T) {
	if os.Getenv("OPENDRAW_SYSTEM_ASSOCIATION_GUARD_TEST") != "I_ACCEPT_ISOLATED_VM_ONLY" {
		t.Skip("a failed guard could register a real handler or open Settings, see docs/native-test-safety.md")
	}
	a := &App{embedded: true}
	if _, e := a.ConfigureFileAssociations([]string{".chemdoc"}, false); e == nil {
		t.Fatal("embedded registration")
	}
	if e := a.RegisterFileType(); e == nil {
		t.Fatal("legacy embedded registration")
	}
	if e := a.OpenFileAssociationSettings(false); e == nil {
		t.Fatal("embedded settings")
	}
	if _, e := a.ConfigureFileAssociations([]string{".chemdoc"}, true); e == nil {
		t.Fatal("embedded machine registration")
	}
	if e := a.OpenFileAssociationSettings(true); e == nil {
		t.Fatal("embedded machine settings")
	}
}

func TestConfirmedFileDefault135(t *testing.T) {
	current := `C:\current\OpenDraw.exe`
	for _, tc := range []struct {
		name, resolved, effective, user string
		want                            bool
	}{
		{"registered-eligible-only", current, "StructureStudio.Document", "", false},
		{"another-version", `C:\old\OpenDraw.exe`, "StructureStudio.Document", "StructureStudio.Document", false},
		{"overridden-choice", current, "Other.Document", "StructureStudio.Document", false},
		{"unresolved-command", "", "StructureStudio.Document", "StructureStudio.Document", false},
		{"confirmed", current, "StructureStudio.Document", "StructureStudio.Document", true},
		{"case-insensitive", `c:\CURRENT\OpenDraw.exe`, "structurestudio.document", "StructureStudio.Document", true},
	} {
		t.Run(tc.name, func(t *testing.T) {
			if got := confirmedFileDefault(current, tc.resolved, tc.effective, tc.user); got != tc.want {
				t.Fatalf("got %v want %v", got, tc.want)
			}
		})
	}
}
