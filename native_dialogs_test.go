package main

import (
	"bytes"
	"encoding/json"
	"path/filepath"
	"reflect"
	"strings"
	"sync"
	"testing"

	"github.com/wailsapp/wails/v2/pkg/runtime"
)

func TestDialogLocaleFallbacks(t *testing.T) {
	for _, tt := range []struct {
		tags []string
		want string
	}{
		{[]string{"zh-Hant-HK"}, "zh-TW"}, {[]string{"zh_MO"}, "zh-TW"},
		{[]string{"zh-Hans-HK"}, "zh-CN"}, {[]string{"zh-SG"}, "zh-CN"},
		{[]string{"pl-PL", "pt-BR"}, "pt"}, {[]string{"fr-CA", "es-ES"}, "fr"},
		{[]string{"DE-at"}, "de"}, {[]string{"uk-UA"}, "en"},
	} {
		if got := preferredDialogLanguage(tt.tags); got != tt.want {
			t.Errorf("%v: got %q", tt.tags, got)
		}
	}
	a, b := new(App), new(App)
	if a.dialogText() != dialogCatalog["zh-CN"] {
		t.Fatal("zero value")
	}
	a.SetDialogLanguage("de")
	for _, code := range []string{"", "../en", "toString", "ru-RU", "en\x00", "fr-FR"} {
		a.SetDialogLanguage(code)
		if a.dialogText() != dialogCatalog["de"] || b.dialogText() != dialogCatalog["zh-CN"] {
			t.Fatal("invalid language changed a prompt")
		}
	}
}

func TestNativeDialogCatalog(t *testing.T) {
	var tables map[string]nativeMessages
	decoder := json.NewDecoder(bytes.NewReader(dialogData))
	decoder.DisallowUnknownFields()
	if err := decoder.Decode(&tables); err != nil {
		t.Fatal(err)
	}
	if len(tables) != 10 {
		t.Fatalf("have %d native languages", len(tables))
	}
	for _, lang := range strings.Fields("zh-CN zh-TW en ja ko de fr es pt ru") {
		a := new(App)
		a.SetDialogLanguage(lang)
		m := a.dialogText()
		if m == nil || m != dialogCatalog[lang] || *m != tables[lang] {
			t.Fatal("missing native messages", lang)
		}
		for _, obj := range []any{*m, m.WebView} {
			v := reflect.ValueOf(obj)
			for i := 0; i < v.NumField(); i++ {
				if v.Field(i).Kind() != reflect.String {
					continue
				}
				s := v.Field(i).String()
				if strings.TrimSpace(s) == "" || strings.ContainsAny(s, "\x00\uFFFD") {
					t.Errorf("%s: invalid %s", lang, v.Type().Field(i).Name)
				}
			}
		}
		defaultName := m.Untitled + ".chemdoc"
		if filepath.Base(defaultName) != defaultName || filepath.Ext(defaultName) != ".chemdoc" || validateSaveName(defaultName) != nil {
			t.Error(lang, "invalid localized document name")
		}
		const filename = "probe_{file}_%s_化合物.chemdoc"
		q := nativeQuestion(m.ReplaceTitle, m.replaceFile(filepath.Join("private", filename)))
		if q.Type != runtime.QuestionDialog || q.DefaultButton != "No" || q.Title != m.ReplaceTitle ||
			strings.Contains(q.Message, "private") || strings.Count(q.Message, filename) != 1 {
			t.Error(lang, "unsafe overwrite dialog")
		}
		if m.CloseDesktop == m.CloseEmbedded || !strings.Contains(m.ExitEmbedded, "PowerPoint") ||
			!strings.Contains(m.ExitDesktop, "→") || !strings.Contains(m.RestartFailed, "OpenDraw.exe") {
			t.Error(lang, "missing or wrong recovery context")
		}
	}
}

func TestIndependentNativePrompts(t *testing.T) {
	a := new(App)
	var wg sync.WaitGroup
	for lang := range dialogCatalog {
		wg.Add(1)
		go func() {
			defer wg.Done()
			for i := 0; i < 100; i++ {
				a.SetDialogLanguage(lang)
				if a.dialogText().CloseDesktop == "" {
					t.Error("uninitialized prompt")
				}
			}
		}()
	}
	wg.Wait()
}
