//go:build windows

package main

import (
	"bytes"
	"encoding/binary"
	"os"
	"runtime"
	"testing"
	"time"
	"unsafe"

	"golang.org/x/sys/windows"
)

// The factory and the host are in memory. No class is registered with Windows.
func TestFactoryUnsupportedInterfaceLeavesHostAvailable(t *testing.T) {
	repair129STA(t)
	host := &repair129Host{}
	s := &oleServer{host: host}
	f, err := newComObject(s, []*uintptr{vtClassFactory}, [][]windows.GUID{{iidIUnknown, iidIClassFactory}}, nil)
	if err != nil {
		t.Fatal(err)
	}
	defer comRelease(f.unknown())
	create := func(iid *windows.GUID) (uintptr, uintptr) {
		var out uintptr
		hr := comInvoke(comMethod(f.unknown(), 3), f.unknown(), 0, uintptr(unsafe.Pointer(iid)), uintptr(unsafe.Pointer(&out)))
		return hr, out
	}
	if hr, ptr := create(&iidIStorage); uint32(hr) != eNOINTERFACE || ptr != 0 || s.objectCreated() || s.current() != nil || host.reason != "" {
		t.Fatalf("unfulfilled activation modified server: hr=%x, ptr=%x, reason=%q", hr, ptr, host.reason)
	}
	hr, ptr := create(&iidIDataObject)
	if failed(hr) || ptr == 0 || s.current() != embedOf(ptr) || !s.objectCreated() {
		t.Fatal("supported activation failed after an unsupported interface request", hr)
	}
	comRelease(ptr)
	if host.reason != closeByWindow {
		t.Fatal("published object did not complete ordinary final release")
	}
}

func TestSTAQueueRejectsWorkAfterExit(t *testing.T) {
	thread := &staThread{queue: make(chan func(), 1), done: make(chan struct{})}
	close(thread.done)
	if err := thread.call(func() error { t.Fatal("work ran after exit"); return nil }); err == nil {
		t.Fatal("call to stopped STA reported success")
	}
}

func TestNestedPumpForwardsQuit(t *testing.T) {
	// Use a dedicated OS thread and consume the forwarded WM_QUIT here.
	result := make(chan bool, 1)
	go func() {
		runtime.LockOSThread()
		var msg winMsg
		procPeekMessageW.Call(uintptr(unsafe.Pointer(&msg)), 0, 0, 0, 0)
		procPostQuitMessage.Call(42)
		stopped := !pumpUntil(func() bool { return false }, time.Second)
		ok, _, _ := procPeekMessageW.Call(uintptr(unsafe.Pointer(&msg)), 0, wmQuit, wmQuit, pmRemove)
		result <- stopped && ok != 0 && msg.message == wmQuit && msg.wParam == 42
	}()
	if !<-result {
		t.Fatal("nested pump swallowed the outer loop's exit request")
	}
}

func TestPreviewFontSlotReuse(t *testing.T) {
	src, err := os.ReadFile("testdata/ole/quality128-fonts.emf")
	if err != nil {
		t.Fatal(err)
	}
	records, _, err := previewSource(src)
	if err != nil {
		t.Fatal(err)
	}
	fonts := map[uint32][]byte{}
	var samples [][][]byte
	seen := map[string]bool{}
	var selected uint32
	for _, r := range records {
		switch binary.LittleEndian.Uint32(r) {
		case 82:
			fonts[binary.LittleEndian.Uint32(r[8:])] = r
		case 37:
			selected = binary.LittleEndian.Uint32(r[8:])
		case 84:
			f := fonts[selected]
			if f != nil {
				name := previewFontName(f)
				if !seen[name] && name != "Arial" {
					seen[name] = true
					samples = append(samples, [][]byte{f, r})
				}
			}
		}
	}
	if len(samples) < 2 {
		t.Fatal("fixture needs two distinct outline fonts")
	}
	// Compare identical text using fresh handle slots with a valid EMF
	// sequence that deletes and reuses a slot for the second LOGFONT.
	outlines := func(reuse bool) [][]byte {
		rr := [][]byte{records[0]}
		for i, pair := range samples {
			f := bytes.Clone(pair[0])
			handle := uint32(1)
			if !reuse {
				handle += uint32(i)
			}
			binary.LittleEndian.PutUint32(f[8:], handle)
			rr = append(rr, f, previewEMFRecord(37, previewU32(handle)), pair[1],
				previewEMFRecord(37, previewU32(0x8000000d)), previewEMFRecord(40, previewU32(handle)))
		}
		rr = append(rr, records[len(records)-1])
		ctx, _, err := preparePreviewText(src, rr)
		if err != nil {
			t.Fatal(err)
		}
		parsed, err := previewRecords(ctx)
		if err != nil {
			t.Fatal(err)
		}
		var out [][]byte
		for _, record := range parsed {
			if binary.LittleEndian.Uint32(record) == 56 {
				out = append(out, record)
			}
		}
		return out
	}
	a, b := outlines(false), outlines(true)
	if len(a) != len(samples) || len(a) != len(b) {
		t.Fatal("missing text paths")
	}
	for i := range a {
		if !bytes.Equal(a[i], b[i]) {
			t.Fatal("reused font slot changed glyph outlines")
		}
	}
}
