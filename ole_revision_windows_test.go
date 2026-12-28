//go:build windows

package main

import (
	"bytes"
	"testing"
	"unsafe"
)

// The page can announce undo before it can publish a new, checked payload.
// Exercise the real IOleObject and IPersistStorage entries against a private
// in-memory storage. Neither path may commit the revoked working copy.
func TestOLEPendingRevisionPreventsStaleSaveAndClose(t *testing.T) {
	for _, first := range []string{"working copy", "host saved", "explicit update"} {
		t.Run(first, func(t *testing.T) {
			repair129STA(t)
			e, site, stg, host := repair129Object(t)
			prevServer := oleSrv
			oleSrv = e.srv
			t.Cleanup(func() { oleSrv = prevServer })
			app := &App{}
			session := e.sessionToken()
			initialDoc, initialEMF := e.doc, e.emf
			firstDoc, firstEMF := []byte(`{"marker":"REVOKED"}`), testEMF("revoked", 1300, 700)
			p := repair129Payload(e, 1)
			if err := app.EmbedAdvance(session, 1); err != nil || repair129Dirty(e) != sOK {
				t.Fatalf("missing initial notice: %v", err)
			}
			snap, err := e.acceptWorking(firstDoc, firstEMF, &p)
			if err != nil {
				t.Fatal(err)
			}
			switch first {
			case "explicit update":
				if err := e.writeBackSnapshot(&snap); err != nil {
					t.Fatal(err)
				}
			case "host saved":
				if failed(repair129Save(e, stg, true)) || failed(repair129Completed(e, 0)) {
					t.Fatal("host initial save failed")
				}
			}
			before, picture, err := readObjectStorage(stg)
			if err != nil {
				t.Fatal(err)
			}
			saves := site.saves
			// Undo with a dialog holding up sync, followed by a late notice
			// for the old drawing. The latter must not lower the pending seq.
			for _, seq := range []uint64{2, 2, 1} {
				if err := app.EmbedAdvance(session, seq); err != nil {
					t.Fatal(err)
				}
			}
			if _, err := e.acceptWorking(firstDoc, firstEMF, &p); err == nil {
				t.Fatal("late payload revived a superseded working copy")
			}
			if repair129Dirty(e) != sOK || !e.hasEdits() {
				t.Fatal("stale copy was clean")
			}
			if !failed(repair129Save(e, stg, true)) || !failed(repair129Save(e, stg, false)) || e.saveOK {
				t.Fatal("direct host save published a stale revision")
			}
			obj := e.o.faces[0]
			for _, opt := range []uintptr{0, 2} {
				if !failed(comInvoke(comMethod(obj, 6), obj, opt)) {
					t.Fatal("host close succeeded during pending revision")
				}
			}
			if e.finishFromWindow(true) == nil || e.writeBack() == nil || e.closed || e.ended || e.closing ||
				site.saves != saves || host.reason != "" {
				t.Fatal("stale handoff or closed editor")
			}
			got, emf, err := readObjectStorage(stg)
			if err != nil || !bytes.Equal(got, before) || !bytes.Equal(emf, picture) {
				t.Fatal("pending revision altered the container")
			}
			p = repair129Payload(e, 2)
			if _, err = e.acceptWorking(initialDoc, initialEMF, &p); err != nil {
				t.Fatal(err)
			}
			wantEMF := e.wemf
			if first == "host saved" {
				if failed(repair129Save(e, stg, true)) || failed(repair129Completed(e, 0)) {
					t.Fatal("direct retry failed")
				}
			}
			if hr := comInvoke(comMethod(obj, 6), obj, 0); failed(hr) || !e.closed || host.reason != closeSaved {
				t.Fatalf("retry did not save and close: %s, %q", hrText(hr), host.reason)
			}
			got, emf, err = readObjectStorage(stg)
			if err != nil || !bytes.Equal(got, initialDoc) || !bytes.Equal(emf, wantEMF) {
				t.Fatal("revoked content or picture survived undo")
			}
			if err := app.EmbedAdvance(session, 3); err == nil {
				t.Fatal("closed object accepted a notice")
			}
		})
	}
}

func TestOLERevisionNoticeScopeAndDiscard(t *testing.T) {
	repair129STA(t)
	e, site, stg, host := repair129Object(t)
	session := e.sessionToken()
	if e.advance("", 1) == nil || e.advance("different", 1) == nil || e.advance(session, 0) == nil ||
		e.advance(session, 1<<53) == nil || repair129Dirty(e) != sFALSE {
		t.Fatal("unrelated or invalid revision affected the editor")
	}
	p := repair129Payload(e, 5)
	if _, err := e.acceptWorking(e.doc, e.emf, &p); err != nil {
		t.Fatal(err)
	}
	for _, seq := range []uint64{5, 4, 3} {
		if err := e.advance(session, seq); err != nil || e.pendingLocked() {
			t.Fatal("delayed notice invalidated an accepted payload")
		}
	}
	if err := e.advance(session, 6); err != nil {
		t.Fatal(err)
	}
	obj := e.o.faces[0]
	if hr := comInvoke(comMethod(obj, 6), obj, oleCloseNoSave); failed(hr) || host.reason != closeDiscarded || site.saves != 0 {
		t.Fatalf("explicit discard incorrectly reported saved: %q", host.reason)
	}
	got, _, err := readObjectStorage(stg)
	if err != nil || string(got) != `{"marker":"INITIAL"}` {
		t.Fatal("discard changed storage")
	}
}

// Word may copy the display image before its storage-save callback. Observe
// the data-change notification, GetData, GetExtent and storage separately.
func TestOLEApprovedWorkingPictureIsReversible(t *testing.T) {
	for _, end := range []string{"save", "discard", "host discard", "blank", "rollback"} {
		t.Run(end, func(t *testing.T) {
			repair129STA(t)
			e, site, stg, _ := repair129Object(t)
			e.shown = true
			e.cx, e.cy, _ = emfFrame(e.emf)
			origin, image := e.doc, e.emf
			var conn uint32
			fe := pictureFormats[0]
			data := e.o.faces[1]
			if hr := comInvoke(comMethod(data, 9), data, uintptr(unsafe.Pointer(&fe)), 0, site.sink(), uintptr(unsafe.Pointer(&conn))); failed(hr) || conn == 0 {
				t.Fatal("advise failed", hrText(hr))
			}
			checkView := func(want []byte) {
				t.Helper()
				obj := e.o.faces[1]
				var med stgMedium
				if hr := comInvoke(comMethod(obj, 3), obj, uintptr(unsafe.Pointer(&fe)), uintptr(unsafe.Pointer(&med))); failed(hr) {
					t.Fatal("get display image", hrText(hr))
				}
				defer procReleaseStgMedium.Call(uintptr(unsafe.Pointer(&med)))
				n, _, _ := procGetEnhMetaFileBits.Call(med.data, 0, 0)
				if n == 0 || n > 1<<20 {
					t.Fatal("invalid image length", n)
				}
				b := make([]byte, n)
				procGetEnhMetaFileBits.Call(med.data, n, uintptr(unsafe.Pointer(&b[0])))
				if !bytes.Equal(want, b) {
					t.Fatal("GetData returned another revision")
				}
				x, y, _ := emfFrame(want)
				if cx, cy, hr := objExtent(e.o.faces[0]); failed(hr) || cx != x || cy != y {
					t.Fatal("extent disagrees with image")
				}
			}
			checkPersisted := func(doc, pic []byte) {
				t.Helper()
				got, im, err := readObjectStorage(stg)
				if err != nil || !bytes.Equal(got, doc) || !bytes.Equal(im, pic) {
					t.Fatal("stored native/preview pair changed unexpectedly", err)
				}
			}
			checkView(image)
			emf := testEMF("reversible", 2200, 900)
			if end == "blank" {
				emf = nil
			}
			p := repair129Payload(e, 11)
			next, err := e.acceptWorking([]byte("{\"marker\":\"NEW\"}"), emf, &p)
			if err != nil {
				t.Fatal(err)
			}
			e.showWorkingPicture(next)
			e.showWorkingPicture(next)
			if site.changes != 1 || site.saves != 0 {
				t.Fatalf("changes=%d saves=%d", site.changes, site.saves)
			}
			visible := next.emf
			if len(visible) == 0 {
				visible = placeholderEMF
			}
			checkView(visible)
			checkPersisted(origin, image)
			switch end {
			case "save", "blank":
				if failed(repair129Save(e, stg, true)) || failed(repair129Completed(e, 0)) {
					t.Fatal("host save failed")
				}
				checkPersisted(next.doc, next.emf)
				checkView(visible)
			case "rollback":
				site.obj = 0
				if e.writeBackSnapshot(&next) == nil {
					t.Fatal("site unexpectedly saved")
				}
				checkView(image)
				checkPersisted(origin, image)
			case "discard", "host discard":
				if end == "discard" {
					if err := e.finishFromWindow(false); err != nil {
						t.Fatal(err)
					}
				} else if hr := comInvoke(comMethod(e.o.faces[0], 6), e.o.faces[0], oleCloseNoSave); failed(hr) {
					t.Fatal(hrText(hr))
				}
				if site.saves != 0 || site.changes < 2 {
					t.Fatal("discard did not restore the advised image")
				}
				checkPersisted(origin, image)
				if got, _, _ := e.picture(); !bytes.Equal(got, image) {
					t.Fatal("discard kept working picture")
				}
			}
			if e.preview != nil {
				t.Fatal("retained transient picture")
			}
		})
	}
}
