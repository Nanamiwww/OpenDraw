package main

import (
	"context"
	"errors"
	"testing"
)

func TestNameLookupCancellationBelongsToDialog(t *testing.T) {
	var app App
	first := app.BeginNameLookup()
	previous := app.nameQueryCtx
	second := app.BeginNameLookup()
	if !errors.Is(previous.Err(), context.Canceled) {
		t.Fatal("replaced query stayed active")
	}
	app.CancelNameLookup(first)
	if app.nameQueryCtx.Err() != nil {
		t.Fatal("late cancellation interrupted the current query")
	}
	current := app.nameQueryCtx
	app.CancelNameLookup(second)
	if !errors.Is(current.Err(), context.Canceled) {
		t.Fatal("active request did not receive cancellation")
	}
	if _, err := app.FetchNameLookup(second, ""); !errors.Is(err, context.Canceled) {
		t.Fatal("closed dialog accepted another fetch")
	}
}
