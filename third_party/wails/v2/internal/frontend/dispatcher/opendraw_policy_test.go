package dispatcher

import (
	"testing"
	"time"

	"github.com/wailsapp/wails/v2/internal/frontend"
	"github.com/wailsapp/wails/v2/internal/frontend/utils"
)

type eventSpy struct {
	frontend.Events
	off chan string
}

func (e *eventSpy) Off(name string) { e.off <- name }
func TestOpenDrawPageBoundary(t *testing.T) {
	// No shell, OS clipboard or host logger is supplied to the dispatcher.
	events := &eventSpy{off: make(chan string, 1)}
	d := &Dispatcher{events: events}
	for _, msg := range []string{"BO", "BO:https://example.invalid", "B"} {
		if _, err := d.processBrowserMessage(msg, nil); err == nil {
			t.Fatal("page browser dispatch")
		}
	}
	for _, name := range []string{"ClipboardGetText", "ClipboardSetText"} {
		if _, err := d.processSystemCall(callMessage{Name: systemCallPrefix + name}, nil); err == nil {
			t.Fatal("page system clipboard")
		}
	}
	if _, err := d.processLogMessage("LFtest"); err == nil {
		t.Fatal("page fatal")
	}
	for _, name := range []string{"wails:file-drop", "opendraw:files-chosen"} {
		if _, err := d.processEventMessage("EX"+name, nil); err == nil {
			t.Fatal("removed a host subscription")
		}
		if _, err := d.processEventMessage("EE{\"name\":\""+name+"\"}", nil); err == nil {
			t.Fatal("notified a host-only event")
		}
	}
	if _, err := d.processEventMessage("EXexample:close", nil); err != nil {
		t.Fatal(err)
	}
	select {
	case v := <-events.off:
		if v != "example:close" {
			t.Fatal(v)
		}
	case <-time.After(time.Second):
		t.Fatal("normal unsubscribe")
	}
	release := "https://github.com/Nanamiwww/OpenDraw/releases"
	if s, e := utils.ValidateAndSanitizeURL(release); e != nil || s != release {
		t.Fatal("host release destination")
	}
	for _, s := range []string{"", "https://example.invalid", release + "?ref=preview", release + "/other", release + " ", "http://github.com/Nanamiwww/OpenDraw/releases"} {
		if _, e := utils.ValidateAndSanitizeURL(s); e == nil {
			t.Fatal("other destination accepted")
		}
	}
}
