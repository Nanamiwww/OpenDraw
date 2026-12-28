//go:build !windows

package main

import (
	"errors"
	"net/http"
	"net/url"
)

func setClipboard(png, emf, cdx []byte, fragment, text string) error {
	return errors.New("clipboard is only implemented on Windows")
}
func readClipboard() (string, string, []byte, error)       { return "", "", nil, nil }
func bootstrapDialogLanguage() string                      { return "zh-CN" }
func (a *App) notifyBrowserExit(bool)                      {}
func (a *App) stopComputations()                           {}
func (a *App) finishComputations()                         {}
func registerFileType() error                              { return errors.New("only available on Windows") }
func configureFileAssociations([]string) error             { return errors.New("only available on Windows") }
func fileAssociationStatus() (FileAssociationState, error) { return FileAssociationState{}, nil }
func openFileAssociationSettings(bool) error               { return errors.New("only available on Windows") }
func configureFileAssociationsAllUsers([]string) error {
	return errors.New("only available on Windows")
}
func installedFonts() []fontEntry                     { return nil }
func webviewVersion() string                          { return "" }
func decodeANSI(b []byte) (string, bool)              { return "", false }
func isTransientFSError(err error) bool               { return false }
func systemProxy(req *http.Request) (*url.URL, error) { return http.ProxyFromEnvironment(req) }
