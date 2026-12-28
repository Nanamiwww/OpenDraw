package main

import (
	"context"
	"errors"
	"fmt"
	"io/fs"
	"strings"
	"syscall"
)

// nativeProblem is the public error contract. The page translates the code;
// arguments are data and are never looked up as translated messages.
type nativeProblem struct {
	Code      string         `json:"code"`
	Args      []string       `json:"args,omitempty"`
	Scope     string         `json:"scope,omitempty"`
	Unchanged bool           `json:"unchanged,omitempty"`
	Cause     *nativeProblem `json:"cause,omitempty"`
}

type pageFailure struct {
	error
	problem nativeProblem
}

func (e *pageFailure) Unwrap() error              { return e.error }
func (e *pageFailure) pageProblem() nativeProblem { return e.problem }

// Keep the original error (including %w and sentinel identity) available
// to native diagnostics. Never serialize Go error strings as arguments.
func pageErrorf(code, format string, args ...any) error {
	p := nativeProblem{Code: code}
	for _, arg := range args {
		if cause, ok := arg.(error); ok {
			if detail, known := asNativeProblem(cause); known {
				p.Cause = &detail
			}
			continue
		}
		if code == "office.verify" {
			continue // detailed registry paths belong in the local log
		}
		if strings.Contains(format, "%08X") {
			p.Args = append(p.Args, fmt.Sprintf("0x%08X", arg))
		} else {
			p.Args = append(p.Args, fmt.Sprint(arg))
		}
	}
	return &pageFailure{fmt.Errorf(format, args...), p}
}

func asNativeProblem(err error) (nativeProblem, bool) {
	var local interface{ pageProblem() nativeProblem }
	var status syscall.Errno
	switch {
	case errors.As(err, &local):
		return local.pageProblem(), true
	case errors.Is(err, context.Canceled):
		return nativeProblem{Code: "action.cancelled"}, true
	case errors.Is(err, context.DeadlineExceeded):
		return nativeProblem{Code: "action.timeout"}, true
	case errors.Is(err, fs.ErrNotExist):
		return nativeProblem{Code: "file.missing"}, true
	case errors.Is(err, fs.ErrPermission):
		return nativeProblem{Code: "file.denied"}, true
	case errors.As(err, &status):
		return nativeProblem{Code: "system.error", Args: []string{fmt.Sprint(uint32(status))}}, true
	}
	return nativeProblem{}, false
}

func (a *App) formatPageError(err error) any {
	p, ok := asNativeProblem(err)
	if !ok {
		// Diagnostic reports and self-tests keep their original protocol.
		return err.Error()
	}
	var local interface{ pageProblem() nativeProblem }
	if errors.As(err, &local) {
		// Avoid recording a query, clipboard data or document contents.
		message := err.Error()
		if p.Code == "pubchem.connect" {
			message = "无法连接 PubChem"
		}
		_ = a.LogError("[" + p.Code + "] " + message)
	}
	return p
}

func registryFailure(h hiveChange, original, cause error, read, unchanged bool) error {
	p := nativeProblem{Code: "office.register", Scope: "user", Unchanged: unchanged}
	if h.Machine {
		p.Scope = "machine"
	}
	if read {
		p.Code = "office.readPrevious"
	}
	if !unchanged {
		p.Code = "office.restore"
	}
	if detail, ok := asNativeProblem(cause); ok {
		p.Cause = &detail
	}
	return &pageFailure{original, p}
}

func (a *App) pageFileTypes(st FileAssociationState, err error) (FileAssociationState, error) {
	for i := range st.Types {
		row := &st.Types[i]
		if row.Problem != nil {
			if row.Problem.Code != "fileType.unknown" {
				_ = a.LogError("[" + row.Problem.Code + "] " + row.Error)
			}
			row.Error = ""
		}
	}
	return st, err
}

func (a *App) pageOleState(st OleState) OleState {
	if st.ReadError != "" {
		_ = a.LogError("[office.read] " + st.ReadError)
		st.ReadProblem = &nativeProblem{Code: "office.read"}
		st.ReadError = ""
	}
	return st
}
