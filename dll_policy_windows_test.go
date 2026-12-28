//go:build windows

package main

import (
	"go/ast"
	"go/parser"
	"go/token"
	"io/fs"
	"path/filepath"
	"strconv"
	"strings"
	"testing"
)

// Force review of a new dynamic dependency when rebasing Wails. The
// WebView2 client belongs to go-webview2, not to this system DLL list.
func TestDLLWailsSystemInventory(t *testing.T) {
	const expected = "comctl32.dll comdlg32.dll dwmapi.dll gdi32.dll gdiplus.dll kernel32.dll ole32.dll oleaut32.dll shcore.dll shell32.dll shlwapi.dll user32.dll uxtheme.dll winbrand.dll"
	seen := map[string]bool{}
	for _, name := range strings.Fields(expected) {
		seen[name] = false
	}
	base := filepath.Join("third_party", "wails", "v2")
	set := token.NewFileSet()
	err := filepath.WalkDir(base, func(path string, entry fs.DirEntry, err error) error {
		if err != nil {
			return err
		}
		if entry.IsDir() || !strings.HasSuffix(path, ".go") || strings.HasSuffix(path, "_test.go") {
			return nil
		}
		file, err := parser.ParseFile(set, path, nil, parser.SkipObjectResolution)
		if err != nil {
			return err
		}
		ast.Inspect(file, func(n ast.Node) bool {
			call, ok := n.(*ast.CallExpr)
			if !ok {
				return true
			}
			sel, ok := call.Fun.(*ast.SelectorExpr)
			if !ok {
				return true
			}
			switch sel.Sel.Name {
			case "LoadLibrary", "LoadLibraryEx", "NewLazyDLL", "MustLoadDLL", "LoadDLL":
				t.Errorf("review unrestricted loader at %s", set.Position(sel.Pos()))
			case "NewLazySystemDLL":
				name := ""
				if len(call.Args) == 1 {
					if lit, ok := call.Args[0].(*ast.BasicLit); ok && lit.Kind == token.STRING {
						name, _ = strconv.Unquote(lit.Value)
					}
				}
				if _, ok := seen[name]; !ok {
					t.Errorf("unreviewed system module %q at %s", name, set.Position(sel.Pos()))
				} else {
					seen[name] = true
				}
			}
			return true
		})
		return nil
	})
	if err != nil {
		t.Fatal(err)
	}
	for name, present := range seen {
		if !present {
			t.Errorf("system module inventory drift: %s", name)
		}
	}
}
