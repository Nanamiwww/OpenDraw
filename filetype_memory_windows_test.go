//go:build windows

package main

import (
	"bytes"
	"errors"
	"strings"
	"testing"

	"golang.org/x/sys/windows"
	"golang.org/x/sys/windows/registry"
)

// Handle numbers are opaque map keys only. No registry API or system hive
// is involved. Keep the original live fixtures in filetype_windows_test.go.
type memoryAssociationKey struct {
	root       registry.Key
	path, name string
}

type memoryAssociations map[memoryAssociationKey]regValue

func (m memoryAssociations) read(root registry.Key, path, name string) (*regValue, error) {
	v, found := m[memoryAssociationKey{root, path, name}]
	if !found {
		return nil, nil
	}
	v.Data = bytes.Clone(v.Data)
	return &v, nil
}

func (m memoryAssociations) set(w fileAssociationWrite) (bool, error) {
	p := w.Entry
	if _, err := windows.UTF16FromString(p.Value); err != nil {
		return true, err
	}
	m[memoryAssociationKey{w.Root, p.Path, p.Name}] = regValue{Name: p.Name, Type: registry.SZ, Data: utf16z(p.Value)}
	return true, nil
}

func (m memoryAssociations) restore(w fileAssociationWrite, old *regValue) error {
	key := memoryAssociationKey{w.Root, w.Entry.Path, w.Entry.Name}
	if old == nil {
		delete(m, key)
	} else {
		v := *old
		v.Data = bytes.Clone(v.Data)
		m[key] = v
	}
	return nil
}

func (m memoryAssociations) operations() associationValues {
	return associationValues{read: m.read, set: m.set, restore: m.restore}
}

func TestFileAssociationTransactionMemory(t *testing.T) {
	const user, machine registry.Key = 1, 2
	m := memoryAssociations{}
	kept := []fileAssociationEntry{
		{`Software\Classes\.chemdoc`, "", "Other.Document"},
		{`Software\Classes\.mol`, "", "ChemDraw.Molecule"},
		{`Software\RegisteredApplications`, "Other", "keep"},
	}
	prior := fileAssociationEntry{`Software\Classes\StructureStudio.Document\shell\open\command`, "", `"C:\old.exe" "%1"`}
	for _, p := range append(kept, prior) {
		if _, err := m.set(fileAssociationWrite{user, p}); err != nil {
			t.Fatal(err)
		}
	}
	plan, err := fileAssociationPlan(`C:\test space\OpenDraw.exe`, []string{".chemdoc", ".mol"})
	if err != nil || len(plan) == 0 {
		t.Fatal("test plan", err)
	}
	check := func(root registry.Key, entries []fileAssociationEntry) {
		t.Helper()
		for _, p := range entries {
			v, err := m.read(root, p.Path, p.Name)
			if err != nil || v == nil || v.Type != registry.SZ || v.Name != p.Name || !bytes.Equal(v.Data, utf16z(p.Value)) {
				t.Fatalf("missing or changed value %d %#v", root, p)
			}
		}
	}
	var writes []fileAssociationWrite
	for _, p := range plan {
		writes = append(writes, fileAssociationWrite{user, p})
	}
	if err := transactFileAssociations(writes, m.operations()); err != nil {
		t.Fatal(err)
	}
	check(user, plan)
	check(user, kept)
	if v, _ := m.read(user, prior.Path, prior.Name); v == nil || bytes.Equal(v.Data, utf16z(prior.Value)) {
		t.Fatal("old command did not change")
	}

	binary := regValue{Name: "original", Type: registry.BINARY, Data: []byte{0, 1, 2, 255}}
	m[memoryAssociationKey{user, "failure", "original"}] = binary
	writes = []fileAssociationWrite{
		{user, fileAssociationEntry{"failure", "original", "changed"}},
		{user, fileAssociationEntry{"failure", "new", "new"}},
		{user, fileAssociationEntry{"failure", "bad", "bad\x00value"}},
	}
	err = transactFileAssociations(writes, m.operations())
	if err == nil || !strings.Contains(err.Error(), "原有注册值已恢复") {
		t.Fatal("expected typed rollback", err)
	}
	if after, _ := m.read(user, "failure", "original"); !equalAssociationValue(&binary, after) {
		t.Fatal("original binary changed")
	}
	for _, n := range []string{"new", "bad"} {
		if got, _ := m.read(user, "failure", n); got != nil {
			t.Fatalf("%s not removed", n)
		}
	}

	m[memoryAssociationKey{user, "", "original"}] = regValue{Name: "original", Type: registry.BINARY, Data: []byte{7, 0, 255}}
	if _, err := m.set(fileAssociationWrite{machine, fileAssociationEntry{"", "original", "machine-old"}}); err != nil {
		t.Fatal(err)
	}
	u0, _ := m.read(user, "", "original")
	m0, _ := m.read(machine, "", "original")
	writes = scopedFileAssociationPlan(user, machine, []fileAssociationEntry{{"", "original", "changed"}})
	writes = append(writes, fileAssociationWrite{user, fileAssociationEntry{"", "failure", "invalid\x00value"}})
	if err := transactFileAssociations(writes, m.operations()); err == nil {
		t.Fatal("cross-scope failure expected")
	}
	u1, _ := m.read(user, "", "original")
	m1, _ := m.read(machine, "", "original")
	if !equalAssociationValue(u0, u1) || !equalAssociationValue(m0, m1) {
		t.Fatal("cross-scope typed rollback failed")
	}
	if err := transactFileAssociations(scopedFileAssociationPlan(user, machine, plan), m.operations()); err != nil {
		t.Fatal(err)
	}
	check(user, plan)
	check(machine, plan)
	check(user, kept)
}

func TestFileAssociationTransactionFailureModes(t *testing.T) {
	const root registry.Key = 3
	writes := []fileAssociationWrite{
		{root, fileAssociationEntry{"p", "first", "a"}},
		{root, fileAssociationEntry{"p", "second", "b"}},
	}
	stop := errors.New("fixture stop")
	for _, mode := range []string{"snapshot", "open", "readback", "restore", "verify"} {
		t.Run(mode, func(t *testing.T) {
			m := memoryAssociations{}
			ops := m.operations()
			var set int
			var reversed []string
			ops.read = func(h registry.Key, p, n string) (*regValue, error) {
				if mode == "snapshot" && n == "second" {
					return nil, stop
				}
				return m.read(h, p, n)
			}
			ops.set = func(w fileAssociationWrite) (bool, error) {
				set++
				if set == 2 && mode == "open" {
					return false, stop
				}
				touched, e := m.set(w)
				if set == 2 {
					return touched, stop
				}
				return touched, e
			}
			ops.restore = func(w fileAssociationWrite, v *regValue) error {
				reversed = append(reversed, w.Entry.Name)
				if w.Entry.Name == "second" {
					switch mode {
					case "restore":
						return stop
					case "verify":
						return nil // simulate a lying provider
					}
				}
				return m.restore(w, v)
			}
			err := transactFileAssociations(writes, ops)
			if err == nil {
				t.Fatal("unexpected success")
			}
			want := "second,first"
			switch mode {
			case "snapshot":
				want = ""
				if set != 0 {
					t.Fatal("wrote before the complete snapshot")
				}
			case "open":
				want = "first"
			case "restore", "verify":
				if !strings.Contains(err.Error(), "恢复部分注册值失败") || len(m) != 1 {
					t.Fatal("rollback mismatch or failure was hidden", err)
				}
			}
			if strings.Join(reversed, ",") != want {
				t.Fatalf("rollback order %v, want %q", reversed, want)
			}
			if mode != "restore" && mode != "verify" && len(m) != 0 {
				t.Fatal("unexpected leftovers")
			}
		})
	}
}
