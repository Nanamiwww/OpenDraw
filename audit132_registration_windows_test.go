//go:build windows

package main

import (
	"errors"
	"testing"

	"golang.org/x/sys/windows"
	"golang.org/x/sys/windows/registry"
)

// No registry access. A missing association is actionable absence; denied,
// malformed or unavailable data must survive as an unknown read result.
func TestAudit132RegistrationReadClassification(t *testing.T) {
	for _, err := range []error{nil, registry.ErrNotExist, windows.ERROR_PATH_NOT_FOUND} {
		if got := registrationReadError(err); got != nil {
			t.Fatalf("absence became failure: %v", got)
		}
	}
	for _, err := range []error{windows.ERROR_ACCESS_DENIED, registry.ErrUnexpectedType, windows.ERROR_INVALID_DATA} {
		if got := registrationReadError(err); !errors.Is(got, err) {
			t.Fatalf("read failure lost: %v => %v", err, got)
		}
	}
}
