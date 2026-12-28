//go:build windows

package main

import (
	"bytes"
	"syscall"
	"testing"
	"unsafe"

	"golang.org/x/sys/windows"
)

// Private in-process sinks, registered on a real Windows IDataAdviseHolder.
// Compare the EMF actually delivered by COM, not just the server's preview
// pointer. Reenter GetExtent and GetData at the instant of the callback.
type storagePictureSink struct {
	e        *oleEmbed
	count    int
	doc, emf []byte
	cx, cy   int32
	invalid  bool
}

func advisedEMF(m stgMedium) []byte {
	if m.tymed != tymedENHMF || m.data == 0 {
		return nil
	}
	n, _, _ := procGetEnhMetaFileBits.Call(m.data, 0, 0)
	if n == 0 || n > 1<<20 {
		return nil
	}
	data := make([]byte, int(n))
	if got, _, _ := procGetEnhMetaFileBits.Call(m.data, n, uintptr(unsafe.Pointer(&data[0]))); got != n {
		return nil
	}
	return data
}

var vtStoragePictureSink = vtable(8, func(v []uintptr) {
	copy(v, unsafe.Slice(vtTestSink, len(v)))
	v[3] = syscall.NewCallback(func(this, pfe, pmed uintptr) uintptr {
		s := objOf(this).impl.(*storagePictureSink)
		s.count++
		if pfe == 0 || pmed == 0 {
			s.invalid = true
			return 0
		}
		s.emf = advisedEMF(*(*stgMedium)(memAt(pmed)))
		s.doc, _, _, _ = s.e.committed()
		var hr uintptr
		s.cx, s.cy, hr = objExtent(s.e.o.unknown())
		x, y, valid := emfFrame(s.emf)
		if failed(hr) || !valid || x != s.cx || y != s.cy {
			s.invalid = true
		}
		var m stgMedium
		data := s.e.o.faces[1]
		if failed(comInvoke(comMethod(data, 3), data, pfe, uintptr(unsafe.Pointer(&m)))) {
			s.invalid = true
		} else {
			if !bytes.Equal(advisedEMF(m), s.emf) {
				s.invalid = true
			}
			procReleaseStgMedium.Call(uintptr(unsafe.Pointer(&m)))
		}
		return 0
	})
})

func trackStoragePicture(t *testing.T, e *oleEmbed, mode uintptr) *storagePictureSink {
	t.Helper()
	s := &storagePictureSink{e: e}
	o, err := newComObject(s, []*uintptr{vtStoragePictureSink}, [][]windows.GUID{{iidIUnknown, iidIAdviseSink}}, nil)
	if err != nil {
		t.Fatal(err)
	}
	defer comRelease(o.unknown())
	var connection uint32
	fe := pictureFormats[0]
	data := e.o.faces[1]
	if hr := comInvoke(comMethod(data, 9), data, uintptr(unsafe.Pointer(&fe)), mode, o.unknown(), uintptr(unsafe.Pointer(&connection))); failed(hr) || connection == 0 {
		t.Fatalf("subscribe mode %d: %s", mode, hrText(hr))
	}
	return s
}

func TestOLECopyPresentation(t *testing.T) {
	for _, end := range []string{
		"discard", "same", "save-as", "copy-window", "copy-host", "copy-original", "copy-undo",
		"copy-edit", "prior-update", "blank-origin", "blank-copy", "double-copy", "copy-rejected-update",
		"late-copy", "late-same", "late-save-as", "pending-copy", "wrong-target", "reverted-transaction",
		"switch-then-copy", "copy-save-close", "copy-host-save-close", "confirmed-then-refused",
		"pending-direct", "pending-direct-then-edit",
	} {
		t.Run(end, func(t *testing.T) {
			repair129STA(t)
			e, _, stg, host := repair129Object(t)
			e.shown = true
			e.cx, e.cy, _ = emfFrame(e.emf)
			if end == "prior-update" || end == "blank-origin" {
				pic := testEMF("earlier", 1150, 750)
				if end == "blank-origin" {
					pic = nil
				}
				if err := e.setWorking([]byte(testDocA), pic); err != nil {
					t.Fatal(err)
				}
				if err := e.writeBack(); err != nil {
					t.Fatal(err)
				}
			}
			origin := oleSnapshot{doc: e.doc, emf: e.emf}
			originalStore := stg
			if end == "reverted-transaction" {
				stg = transactionOLEStore(t)
				if failed(copyStorage(originalStore, stg)) || failed(stgCommit(stg)) {
					t.Fatal("seed transacted store")
				}
				(&storageFaults{inner: stg}).proxy(t, e, true)
			}
			ordinary := trackStoragePicture(t, e, 0)
			stop := trackStoragePicture(t, e, advfDataOnStop)
			edit := func(seq uint64, doc, picture []byte) oleSnapshot {
				t.Helper()
				p := repair129Payload(e, seq)
				s, err := e.acceptWorking(doc, picture, &p)
				if err != nil {
					t.Fatal(err)
				}
				e.showWorkingPicture(s)
				return s
			}
			pic := testEMF("copy", 2700, 1400)
			if end == "blank-copy" {
				pic = nil
			}
			copyImage := edit(1, []byte(testDocB), pic)
			if stop.count != 0 || ordinary.count != 1 {
				t.Fatal("unexpected initial notifications", ordinary.count, stop.count)
			}
			other := freshOLEStore(t)
			active, want := stg, origin
			save := func(target uintptr, same bool, record oleSnapshot) {
				t.Helper()
				if failed(repair129Save(e, target, same)) || failed(stgCommit(target)) {
					t.Fatal("host save failed")
				}
				verifyOLEEdit(t, target, record)
			}
			finish := func(target uintptr) {
				t.Helper()
				if hr := repair129Completed(e, target); failed(hr) {
					t.Fatal("receipt rejected", hrText(hr))
				}
			}
			more := func() oleSnapshot { return edit(2, []byte(testDocA), testEMF("later", 1900, 820)) }
			switch end {
			case "discard":
			case "pending-direct", "pending-direct-then-edit":
				save(stg, true, copyImage)
				if end == "pending-direct-then-edit" {
					more()
				}
				want = copyImage // the active direct store already contains this pair
			case "same", "late-same":
				save(stg, true, copyImage)
				if end == "late-same" {
					more()
				}
				finish(0)
				want = copyImage
			case "save-as", "late-save-as", "switch-then-copy":
				save(other, false, copyImage)
				if end == "late-save-as" {
					more()
				}
				finish(other)
				active, want = other, copyImage
				if end == "switch-then-copy" {
					next := more()
					save(freshOLEStore(t), false, next)
					finish(0)
				}
			case "reverted-transaction":
				if failed(repair129Save(e, e.stg, true)) || failed(comInvoke(comMethod(stg, 10), stg)) {
					t.Fatal("abort fixture")
				}
				if !failed(repair129Completed(e, 0)) || !e.saveOK {
					t.Fatal("acknowledged host rollback")
				}
			case "confirmed-then-refused":
				bindHandoffClient(t, e, &handoffClient{save: func() uintptr {
					if hr := repair129Save(e, stg, true); failed(hr) {
						return hr
					}
					if hr := repair129Completed(e, 0); failed(hr) {
						return hr
					}
					return sFALSE
				}})
				if e.writeBack() == nil || !e.handoffDue {
					t.Fatal("late refusal ignored")
				}
				want = copyImage
			default:
				save(other, false, copyImage)
				if end == "late-copy" {
					more()
				}
				switch end {
				case "pending-copy":
				case "wrong-target":
					if !failed(repair129Completed(e, freshOLEStore(t))) || !e.saveOK {
						t.Fatal("borrowed an unrelated target")
					}
				default:
					finish(0)
				}
				if !e.dirty() || e.stg != stg {
					t.Fatal("copy became active or cleared pending work")
				}
				switch end {
				case "copy-original":
					save(stg, true, copyImage)
					finish(0)
					want = copyImage
				case "copy-undo":
					edit(2, origin.doc, origin.emf)
				case "copy-edit":
					more()
				case "double-copy":
					next := more()
					save(freshOLEStore(t), false, next)
					finish(0)
				case "copy-rejected-update":
					next := more()
					bindHandoffClient(t, e, &handoffClient{save: func() uintptr { return sFALSE }})
					if e.writeBack() == nil || !e.dirty() || !bytes.Equal(e.wdoc, next.doc) {
						t.Fatal("failed update lost the working copy")
					}
				case "copy-save-close", "copy-host-save-close":
					want = copyImage
				}
			}
			if end == "late-copy" || end == "late-same" || end == "late-save-as" {
				if !e.dirty() || e.workingSeq != 2 {
					t.Fatal("late edit erased by receipt")
				}
			}
			if stop.count != 0 {
				t.Fatal("stop notification before close")
			}
			switch end {
			case "copy-host", "copy-host-save-close":
				opt, reason := uintptr(oleCloseNoSave), closeDiscarded
				if end == "copy-host-save-close" {
					opt, reason = oleCloseSaveIfDirty, closeSaved
				}
				if failed(comInvoke(comMethod(e.o.unknown(), 6), e.o.unknown(), opt)) || host.reason != reason {
					t.Fatal("host close", host.reason)
				}
			default:
				if err := e.finishFromWindow(end == "copy-save-close"); err != nil || host.reason != closeByWindow {
					t.Fatal("window close", err)
				}
			}
			if !e.closed || e.preview != nil || e.active != nil || stop.count != 1 {
				t.Fatal("incomplete final notification", e.closed, stop.count)
			}
			if (end == "pending-direct" || end == "pending-direct-then-edit") && (!e.saveOK || !e.dirty()) {
				t.Fatal("a read-only final image check fabricated a receipt")
			}
			doc, emf, err := readObjectStorage(active)
			if err != nil || !bytes.Equal(doc, want.doc) || !bytes.Equal(emf, want.emf) {
				t.Fatal("wrong active storage pair", err)
			}
			if active != stg {
				before, old, err := readObjectStorage(stg)
				if err != nil || !bytes.Equal(before, origin.doc) || !bytes.Equal(old, origin.emf) {
					t.Fatal("Save As modified origin")
				}
			}
			cx, cy, _ := emfFrame(emf)
			display, cx, cy := pictureOrPlaceholder(emf, cx, cy)
			for _, sink := range []*storagePictureSink{ordinary, stop} {
				if sink.invalid || !bytes.Equal(sink.doc, doc) || !bytes.Equal(sink.emf, display) || sink.cx != cx || sink.cy != cy {
					t.Fatalf("advised image/extent disagrees with active storage: calls=%d invalid=%v got=(%d,%d) want=(%d,%d)", sink.count, sink.invalid, sink.cx, sink.cy, cx, cy)
				}
			}
			t.Logf("active pair verified, ordinary=%d stop=%d extent=%dx%d", ordinary.count, stop.count, cx, cy)
		})
	}
}
