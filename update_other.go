//go:build !windows

package main

type updateSession struct{}

func (a *App) holdProgram() func()           { return func() {} }
func (a *App) finishUpdate(clean bool) error { return nil }
