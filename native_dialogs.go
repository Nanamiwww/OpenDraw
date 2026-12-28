package main

import (
	_ "embed"
	"encoding/json"
	"path/filepath"
	"strings"
	"sync/atomic"

	"github.com/wailsapp/wails/v2/pkg/options/windows"
	"github.com/wailsapp/wails/v2/pkg/runtime"
)

// These dialogs can outlive the browser. Only a supported language code can
// cross the bridge, never dialog content, buttons, file grants or paths.
//
//go:embed native_dialogs.json
var dialogData []byte

type nativeMessages struct {
	CloseDesktop, CloseEmbedded, WritebackFailed string
	ReplaceTitle, ReplacePrompt                  string
	ExitEmbedded, ExitDesktop, RestartFailed     string
	RestoreFailed, Untitled                      string
	WebView                                      windows.Messages
}

var dialogCatalog = func() map[string]*nativeMessages {
	var catalog map[string]*nativeMessages
	if err := json.Unmarshal(dialogData, &catalog); err != nil {
		panic("invalid built-in native dialogs")
	}
	return catalog
}()

// Native dialogs must not wait for a stalled UI or a document lock.
type dialogLocale struct {
	active atomic.Pointer[nativeMessages]
}

func (a *App) SetDialogLanguage(code string) {
	if m := dialogCatalog[code]; m != nil {
		a.dialogs.active.Store(m)
	}
}

func (a *App) dialogText() *nativeMessages {
	if m := a.dialogs.active.Load(); m != nil {
		return m
	}
	return dialogCatalog["zh-CN"]
}

// Localizing a question never changes what pressing Enter will do.
func nativeQuestion(title, message string) runtime.MessageDialogOptions {
	return runtime.MessageDialogOptions{Type: runtime.QuestionDialog, Title: title, Message: message, DefaultButton: "No"}
}

func (m *nativeMessages) replaceFile(path string) string {
	return strings.Replace(m.ReplacePrompt, "{file}", filepath.Base(path), 1)
}

// The bootstrapper may run before WebView2 or the editor's local storage
// exists. After startup the editor sends the language selected in this window.
func preferredDialogLanguage(tags []string) string {
	for _, tag := range tags {
		parts := strings.Split(strings.ToLower(strings.ReplaceAll(tag, "_", "-")), "-")
		if parts[0] == "zh" {
			for _, region := range parts[1:] {
				switch region {
				case "hant", "tw", "hk", "mo":
					return "zh-TW"
				case "hans", "cn", "sg":
					return "zh-CN"
				}
			}
			return "zh-CN"
		}
		if dialogCatalog[parts[0]] != nil {
			return parts[0]
		}
	}
	return "en"
}
