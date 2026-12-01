//go:build !windows

package main

// The desktop application ships on Windows. Other builds share the
// in-process save queue for browser development and tests.
func lockDocumentTarget(string) (func(), error) { return func() {}, nil }
