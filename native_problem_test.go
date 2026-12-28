package main

import (
	"encoding/json"
	"errors"
	"fmt"
	"os"
	"strings"
	"testing"
)

func TestPageErrorProtocol(t *testing.T) {
	base := t.TempDir()
	t.Setenv("LOCALAPPDATA", base)
	t.Setenv("XDG_CACHE_HOME", base)
	app := new(App)
	check := func(err error, code string) nativeProblem {
		t.Helper()
		wire := app.formatPageError(err)
		p, ok := wire.(nativeProblem)
		if !ok || p.Code != code {
			t.Fatalf("wrong error %#v", wire)
		}
		data, err := json.Marshal(p)
		if err != nil || !strings.Contains(string(data), `"code"`) {
			t.Fatalf("invalid payload %q %v", data, err)
		}
		return p
	}
	check(fmt.Errorf("outer: %w", errDocumentChanged), "file.changed")
	check(os.ErrPermission, "file.denied")
	check(os.ErrNotExist, "file.missing")
	_, err := app.readUserFile("invalid.unknown", false)
	check(err, "file.type")
	_, err = app.readUserFile("example.rxn", false)
	check(err, "file.grant")
	p := check(pageErrorf("fileType.confirm", "无法确认默认应用（0x%08X）", uint32(5)), "fileType.confirm")
	if len(p.Args) != 1 || p.Args[0] != "0x00000005" {
		t.Fatalf("code arguments %#v", p)
	}
	p = check(pageErrorf("pubchem.connect", "无法连接 PubChem：%v", errors.New("private-query")), "pubchem.connect")
	if len(p.Args) != 0 {
		t.Fatal("query leaked to the page")
	}
	for _, machine := range []bool{true, false} {
		for _, failed := range []bool{true, false} {
			step := hiveChange{Machine: machine, Prefix: "Arbitrary: ", Read: func() (hiveSnapshot, error) { return nil, nil }, Change: func() error { return os.ErrPermission }, Restore: func(hiveSnapshot) error {
				if failed {
					return errors.New("restore")
				}
				return nil
			}}
			code := "office.register"
			if failed {
				code = "office.restore"
			}
			p = check(changeHives([]hiveChange{step}), code)
			if p.Unchanged == failed || (p.Scope == "machine") != machine || p.Cause == nil || p.Cause.Code != "file.denied" {
				t.Fatalf("transaction %#v", p)
			}
		}
	}
	log, err := app.ErrorLog()
	if err != nil || !strings.Contains(log, "磁盘上的文档已修改或删除") || !strings.Contains(log, "无法连接 PubChem") || strings.Contains(log, "private-query") {
		t.Fatalf("unexpected local log: %q %v", log, err)
	}
}
