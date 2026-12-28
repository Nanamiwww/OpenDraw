//go:build !windows

package main

import (
	"context"
	"errors"
	"time"
)

// Office objects need Windows (OLE); elsewhere these are inert.

func officeBindings(st OleState) []OfficeBinding { return nil }

var errOleWindowsOnly = errors.New("只有 Windows 版能复制为可编辑对象")

func copyOle(doc, emf, frag []byte) error                         { return errOleWindowsOnly }
func oleStatus() OleState                                         { return OleState{} }
func oleRegister() error                                          { return errOleWindowsOnly }
func oleRegisterCurrentUser() error                               { return errOleWindowsOnly }
func oleUnregister() error                                        { return errOleWindowsOnly }
func oleCheck() OleCheck                                          { return OleCheck{} }
func oleRemoveMachine() error                                     { return errOleWindowsOnly }
func embedState() EmbedInfo                                       { return EmbedInfo{} }
func embedDone()                                                  {}
func embedReady()                                                 {}
func embedStarted(ctx context.Context)                            {}
func embedActive() bool                                           { return false }
func embedAdvance(session string, seq uint64) error               { return errOleWindowsOnly }
func embedSync(doc, emf []byte, metadata ...EmbedPayload) error   { return errOleWindowsOnly }
func embedUpdate(doc, emf []byte, metadata ...EmbedPayload) error { return errOleWindowsOnly }
func embedClose(save bool) error                                  { return nil }
func runEmbedded(app *App) int                                    { return 1 }
func runOleCommand(args []string) (int, bool)                     { return 0, false }

func diagStart() (DiagState, error) {
	return DiagState{}, errors.New("只有 Windows 版能诊断 Word / PPT")
}
func diagSnapshot() DiagState    { return DiagState{Items: []DiagItem{}} }
func diagStop()                  {}
func diagShutdown(time.Duration) {}
func diagStartupCleanup()        {}
func diagOpenFolder() error      { return errors.New("只有 Windows 版可用") }
