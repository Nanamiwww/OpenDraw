//go:build windows

package main

import (
	"bytes"
	"syscall"
	"testing"
	"unsafe"

	"golang.org/x/sys/windows"
)

// This container drops its last external reference from its OnClose callback.
type releasingCloseSink struct {
	obj uintptr
}

func TestOLEWindowClosePublishesTheFinalSnapshotOnlyForAnEditedSession(t *testing.T) {
	for _, tc := range []struct {
		name               string
		edit, update, save bool
		wantSaves          int
	}{
		{"unchanged", false, false, true, 0},
		{"unchanged after explicit update", false, true, true, 1},
		{"pending edit", true, false, true, 1},
		{"edit previously updated", true, true, true, 2},
		{"discard pending edit", true, false, false, 0},
		{"discard after update", true, true, false, 1},
	} {
		t.Run(tc.name, func(t *testing.T) {
			repair129STA(t)
			e, site, stg, host := repair129Object(t)
			wantDoc, wantEMF := e.doc, e.emf
			if tc.edit {
				doc, emf := []byte(`{"marker":"LATEST"}`), testEMF("latest", 2200, 1100)
				if err := e.setWorking(doc, emf); err != nil {
					t.Fatal(err)
				}
				if tc.save || tc.update {
					wantDoc, wantEMF = e.wdoc, e.wemf
				}
			}
			if tc.update {
				if err := e.writeBack(); err != nil {
					t.Fatal(err)
				}
				if e.dirty() {
					t.Fatal("the initial update was not acknowledged")
				}
			}
			if err := e.finishFromWindow(tc.save); err != nil {
				t.Fatal(err)
			}
			gotDoc, gotEMF, err := readObjectStorage(stg)
			if err != nil || !bytes.Equal(gotDoc, wantDoc) || !bytes.Equal(gotEMF, wantEMF) {
				t.Fatalf("wrong final native drawing or preview: %v", err)
			}
			if site.saves != tc.wantSaves || host.reason != closeByWindow || !e.closed {
				t.Fatalf("saves=%d, want %d; close=%q", site.saves, tc.wantSaves, host.reason)
			}
		})
	}
}

func TestOLERejectedFinalHandoffKeepsTheWindowEditable(t *testing.T) {
	repair129STA(t)
	e, site, stg, host := repair129Object(t)
	if err := e.setWorking([]byte(`{"marker":"UPDATED"}`), testEMF("updated", 2200, 1100)); err != nil {
		t.Fatal(err)
	}
	if err := e.writeBack(); err != nil {
		t.Fatal(err)
	}
	// Refuse SaveObject after the explicit update already completed.
	site.obj = 0
	if err := e.finishFromWindow(true); err == nil || e.closed || e.closing || host.reason != "" {
		t.Fatal("a rejected final handoff must keep the editor open")
	}
	got, _, err := readObjectStorage(stg)
	if err != nil || string(got) != `{"marker":"UPDATED"}` {
		t.Fatal("the previous update was lost")
	}
	if err := e.setWorking([]byte(`{"marker":"AFTER_RETRY"}`), testEMF("retry", 1800, 1000)); err != nil {
		t.Fatal(err)
	}
	site.obj = e.o.unknown()
	if err := e.finishFromWindow(true); err != nil {
		t.Fatal(err)
	}
	got, _, err = readObjectStorage(stg)
	if err != nil || string(got) != `{"marker":"AFTER_RETRY"}` || site.saves != 2 {
		t.Fatal("retry did not save the latest working copy")
	}
}

func TestOLEWindowCloseAfterTheHostAlreadySavedWorkingEdits(t *testing.T) {
	for _, save := range []bool{true, false} {
		repair129STA(t)
		e, site, stg, _ := repair129Object(t)
		if err := e.setWorking([]byte(`{"marker":"HOST_SAVED"}`), testEMF("host", 1800, 900)); err != nil {
			t.Fatal(err)
		}
		if hr := repair129Save(e, stg, true); failed(hr) {
			t.Fatal(hrText(hr))
		}
		if hr := repair129Completed(e, 0); failed(hr) {
			t.Fatal(hrText(hr))
		}
		if err := e.writeBack(); err != nil || e.dirty() {
			t.Fatalf("explicit update of host-saved data: %v", err)
		}
		if err := e.finishFromWindow(save); err != nil {
			t.Fatal(err)
		}
		want := 1
		if save {
			want++
		}
		if site.saves != want {
			t.Fatalf("after host Save, save-close=%v: SaveObject called %d times, want %d", save, site.saves, want)
		}
	}
}

var vtCachedSaveSite = vtable(9, func(v []uintptr) {
	copy(v, unsafe.Slice(vtTestSite, len(v)))
	v[3] = syscall.NewCallback(func(this uintptr) uintptr {
		siteOf(this).saves++
		return sOK // the container already has the exact native data and preview
	})
})

func TestOLEFinalSaveAcceptsASynchronousContainerWithoutASecondPersistCallback(t *testing.T) {
	repair129STA(t)
	e, _, stg, _ := repair129Object(t)
	if err := e.setWorking([]byte(`{"marker":"CACHED"}`), testEMF("cached", 1100, 700)); err != nil {
		t.Fatal(err)
	}
	if err := e.writeBack(); err != nil {
		t.Fatal(err)
	}
	site := &testSite{stg: stg, obj: e.o.unknown()}
	cache, err := newComObject(site, []*uintptr{vtCachedSaveSite}, [][]windows.GUID{{iidIUnknown, iidIOleClientSite}}, nil)
	if err != nil {
		t.Fatal(err)
	}
	defer comRelease(cache.unknown())
	if hr := comInvoke(comMethod(e.o.unknown(), 3), e.o.unknown(), cache.unknown()); failed(hr) {
		t.Fatal(hrText(hr))
	}
	if err := e.finishFromWindow(true); err != nil || !e.closed || site.saves != 1 {
		t.Fatalf("failed a container that already had the object: %v", err)
	}
}

var vtReleasingCloseSink = vtable(8, func(v []uintptr) {
	copy(v, unsafe.Slice(vtTestSink, len(v)))
	v[7] = syscall.NewCallback(func(this uintptr) uintptr {
		sink := objOf(this).impl.(*releasingCloseSink)
		comRelease(sink.obj)
		sink.obj = 0
		return 0
	})
})

func TestOLECloseKeepsObjectAliveThroughContainerCallbacks(t *testing.T) {
	repair129STA(t)
	host := &repair129Host{}
	e := &oleEmbed{srv: &oleServer{}, host: host}
	var closedAtFinal string
	o, err := newComObject(e, []*uintptr{vtOleObject, vtDataObject}, [][]windows.GUID{{iidIUnknown, iidIOleObject}, {iidIDataObject}}, func() {
		closedAtFinal = host.reason
		e.final()
	})
	if err != nil {
		t.Fatal(err)
	}
	e.o = o
	sink := &releasingCloseSink{obj: o.unknown()}
	defer func() { comRelease(sink.obj) }()
	sinkObject, err := newComObject(sink, []*uintptr{vtReleasingCloseSink}, [][]windows.GUID{{iidIUnknown, iidIAdviseSink}}, nil)
	if err != nil {
		t.Fatal(err)
	}
	defer comRelease(sinkObject.unknown())
	var connection uint32
	if hr := comInvoke(comMethod(o.unknown(), 19), o.unknown(), sinkObject.unknown(), uintptr(unsafe.Pointer(&connection))); failed(hr) {
		t.Fatal(hrText(hr))
	}
	e.shutdown(closeByWindow)
	if sink.obj != 0 || closedAtFinal != closeByWindow {
		t.Fatalf("OnClose released the last external reference before shutdown completed: notified=%v, closed at final release=%q", sink.obj == 0, closedAtFinal)
	}
}
