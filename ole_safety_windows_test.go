//go:build windows

package main

import (
	"archive/zip"
	"bytes"
	"encoding/binary"
	"math"
	"os"
	"path/filepath"
	"syscall"
	"testing"
	"time"
	"unsafe"

	"golang.org/x/sys/windows"
)

// In-memory stand-ins only. In particular, a count larger than requested
// is a reported count, never a write beyond a buffer.
type oleStreamStep struct {
	count  uint32
	status uintptr
}

type oleStorageFixture struct {
	stream       uintptr
	ops          []oleStreamStep
	commit, copy uintptr
	commits      int
	data         []byte
}

func (f *oleStorageFixture) next(out uintptr) oleStreamStep {
	if len(f.ops) == 0 {
		return oleStreamStep{status: eUNEXPECTED}
	}
	s := f.ops[0]
	f.ops = f.ops[1:]
	writeU32(out, s.count)
	return s
}

var vtOLEStreamFixture = vtable(5, func(v []uintptr) {
	v[3] = syscall.NewCallback(func(this, buf, size, out uintptr) uintptr {
		f := objOf(this).impl.(*oleStorageFixture)
		s := f.next(out)
		if s.count > 0 && uintptr(s.count) <= size {
			copy(unsafe.Slice((*byte)(memAt(buf)), int(s.count)), f.data)
		}
		return s.status
	})
	v[4] = syscall.NewCallback(func(this, buf, size, out uintptr) uintptr {
		f := objOf(this).impl.(*oleStorageFixture)
		s := f.next(out)
		if s.count > 0 && uintptr(s.count) <= size {
			f.data = append(f.data, unsafe.Slice((*byte)(memAt(buf)), int(s.count))...)
		}
		return s.status
	})
})

var vtOLEStorageFixture = vtable(10, func(v []uintptr) {
	v[3] = syscall.NewCallback(func(this, name, a, b, c, out uintptr) uintptr {
		f := objOf(this).impl.(*oleStorageFixture)
		comAddRef(f.stream)
		writePtr(out, f.stream)
		return sOK
	})
	v[4] = v[3]
	v[7] = syscall.NewCallback(func(this, n, iids, names, dst uintptr) uintptr {
		return objOf(this).impl.(*oleStorageFixture).copy
	})
	v[9] = syscall.NewCallback(func(this, flags uintptr) uintptr {
		f := objOf(this).impl.(*oleStorageFixture)
		f.commits++
		return f.commit
	})
})

func testOLEFace(t *testing.T, impl any, vt *uintptr, final func()) uintptr {
	t.Helper()
	o, err := newComObject(impl, []*uintptr{vt}, [][]windows.GUID{{iidIUnknown}}, final)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { comRelease(o.unknown()) })
	return o.unknown()
}

func TestOLEStorageContracts(t *testing.T) {
	f := &oleStorageFixture{}
	stg := testOLEFace(t, f, vtOLEStorageFixture, nil)
	if _, err := stgReadStream(stg, "test", 10); err == nil {
		t.Fatal("missing read interface")
	}
	if err := stgWriteStream(stg, "test", []byte("ab")); err == nil {
		t.Fatal("missing write interface")
	}
	f.stream = testOLEFace(t, f, vtOLEStreamFixture, nil)
	for _, tc := range []struct {
		name  string
		steps []oleStreamStep
		max   int
		want  string
		bad   bool
	}{
		{"tail", []oleStreamStep{{2, sFALSE}}, 2, "xy", false},
		{"short then eof", []oleStreamStep{{1, sOK}, {2, sFALSE}}, 3, "xxy", false},
		{"ok eof", []oleStreamStep{{1, sOK}, {0, sOK}}, 1, "x", false},
		{"empty", []oleStreamStep{{0, sFALSE}}, 0, "", false},
		{"total", []oleStreamStep{{2, sOK}, {2, sFALSE}}, 3, "", true},
		{"count", []oleStreamStep{{math.MaxUint32, sOK}}, 3, "", true},
		{"error with data", []oleStreamStep{{2, eFAIL}}, 10, "", true},
		{"invalid status", []oleStreamStep{{0, 2}}, 10, "", true},
		{"invalid eof", []oleStreamStep{{64 << 10, sFALSE}}, 64 << 10, "", true},
	} {
		t.Run(tc.name, func(t *testing.T) {
			f.data, f.ops = []byte("xy"), tc.steps
			got, err := stgReadStream(stg, "test", tc.max)
			if (err != nil) != tc.bad || string(got) != tc.want || len(f.ops) != 0 {
				t.Fatalf("got %q %v", got, err)
			}
		})
	}
	for _, s := range []oleStreamStep{{0, sOK}, {3, sOK}, {math.MaxUint32, sOK}, {1, eFAIL}, {2, sFALSE}} {
		f.ops = []oleStreamStep{s}
		if err := stgWriteStream(stg, "test", []byte("ab")); err == nil {
			t.Fatalf("accepted write %+v", s)
		}
	}
	f.data, f.ops = nil, []oleStreamStep{{1, sOK}, {1, sOK}}
	if err := stgWriteStream(stg, "test", []byte("ab")); err != nil || string(f.data) != "ab" {
		t.Fatal("failed to complete short write", err)
	}
	f.commit = eFAIL
	if hr := copyStorage(stg, stg); uint32(hr) != eFAIL || f.commits != 1 {
		t.Fatal("lost commit failure")
	}
	f.copy = eINVALIDARG
	if hr := copyStorage(stg, stg); uint32(hr) != eINVALIDARG || f.commits != 1 {
		t.Fatal("committed after failed copy")
	}
	f.copy, f.commit = sOK, sOK
	if hr := copyStorage(stg, stg); hr != sOK || f.commits != 2 {
		t.Fatal("commit not confirmed")
	}
}

func TestOLEPersistenceRejectsNullAndRetainsDrawingOnBadPicture(t *testing.T) {
	repair129STA(t)
	e := &oleEmbed{host: &repair129Host{}, doc: []byte("original")}
	o, err := newComObject(e, []*uintptr{vtPersistStorage}, [][]windows.GUID{{iidIPersistStorage}}, nil)
	if err != nil {
		t.Fatal(err)
	}
	e.o = o
	defer comRelease(o.unknown())
	defer e.releaseContainer()
	ps := o.unknown()
	for _, slot := range []int{5, 6} {
		if hr := comInvoke(comMethod(ps, slot), ps, 0); uint32(hr) != eINVALIDARG || e.stg != 0 || e.dirty() || string(e.doc) != "original" {
			t.Fatal("null changed object", slot)
		}
	}
	doc := []byte(`{"marker":"retained"}`)
	stg, err := buildObjectStorage(doc, sampleEMF)
	if err != nil {
		t.Fatal(err)
	}
	defer comRelease(stg)
	if err = stgWriteStream(stg, oleStreamEMF, sampleEMF[:len(sampleEMF)-4]); err != nil {
		t.Fatal(err)
	}
	if hr := comInvoke(comMethod(ps, 6), ps, stg); failed(hr) || !bytes.Equal(e.doc, doc) || len(e.emf) != 0 {
		t.Fatal("bad picture affected native drawing", hr)
	}
	pic, x, y := e.picture()
	if !bytes.Equal(pic, placeholderEMF) || x <= 0 || y <= 0 {
		t.Fatal("missing placeholder")
	}
}

func TestOLEValidatedPictures(t *testing.T) {
	files, err := filepath.Glob("testdata/ole/*.emf")
	if err != nil || len(files) == 0 {
		t.Fatal(err)
	}
	for _, file := range append(files, "ole_samples/placeholder.emf", "ole_samples/sample-pyridine.emf") {
		b, err := os.ReadFile(file)
		if err != nil || !validOLEPreview(b) {
			t.Fatalf("rejected fixture %s %v", file, err)
		}
		if dual, err := convertOlePreview(b); err == nil && !validOLEPreview(dual) {
			t.Fatalf("rejected dual %s", file)
		}
	}
	for _, off := range []int{4, 40, 48, 52, 56, 108 + 4, len(sampleEMF) - 4} {
		b := bytes.Clone(sampleEMF)
		binary.LittleEndian.PutUint32(b[off:], 0)
		if validOLEPreview(b) {
			t.Fatalf("accepted corrupt field at %d", off)
		}
	}
	if _, _, ok := emfFrame(fakeEMF(math.MaxInt32, 0, math.MinInt32, 1)); ok {
		t.Fatal("reversed overflowing frame")
	}
	if _, _, ok := emfFrame(fakeEMF(math.MinInt32, 0, math.MaxInt32, 1)); ok {
		t.Fatal("oversize extent")
	}
	if _, _, ok := wmfRecords(append([]byte{1, 0, 9, 0}, append(make([]byte, 14), 0xff, 0xff, 0xff, 0xff, 1, 1)...)); ok {
		t.Fatal("invalid WMF length")
	}
	if _, ok := parseOlePres([]byte{0xfe, 0xff, 0xff, 0x8f, 0, 0, 0, 0}); ok {
		t.Fatal("invalid format length")
	}
	if _, _, ok := predictCacheExtent(math.MaxInt32, 1, screenMetrics{math.MaxInt32, 1, 1, 1, 1, 1}); ok {
		t.Fatal("extent overflow accepted")
	}
}

func TestOLEInspectionBudgetAndTruncation(t *testing.T) {
	var b bytes.Buffer
	zw := zip.NewWriter(&b)
	for _, name := range []string{"doc.xml", "slide.xml"} {
		w, err := zw.Create(name)
		if err != nil {
			t.Fatal(err)
		}
		if _, err = w.Write([]byte("12345")); err != nil {
			t.Fatal(err)
		}
	}
	if err := zw.Close(); err != nil {
		t.Fatal(err)
	}
	z, err := zip.NewReader(bytes.NewReader(b.Bytes()), int64(b.Len()))
	if err != nil {
		t.Fatal(err)
	}
	budget := inspectBudget{9}
	if d, err := budget.read(z.File[0]); err != nil || string(d) != "12345" {
		t.Fatal(err)
	}
	if _, err := budget.read(z.File[1]); err == nil {
		t.Fatal("cumulative limit")
	}
	for _, n := range []uint64{4, 6, inspectMaxPart + 1, math.MaxUint64} {
		budget.left = inspectMaxExpanded
		z.File[1].UncompressedSize64 = n
		if _, err := budget.read(z.File[1]); err == nil {
			t.Fatal("bad length", n)
		}
	}
}

func TestOLEThreadFullAndSelfCall(t *testing.T) {
	thread := &staThread{queue: make(chan func(), 1), done: make(chan struct{})}
	thread.queue <- func() {}
	done := make(chan error, 1)
	go func() { done <- thread.do(func() {}) }()
	select {
	case err := <-done:
		if err == nil {
			t.Fatal("accepted overfull queue")
		}
	case <-time.After(time.Second):
		close(thread.done)
		t.Fatal("thread waited for its own queue")
	}
	repair129STA(t)
	thread.threadID = windows.GetCurrentThreadId()
	if err := thread.call(func() error { t.Fatal("self call"); return nil }); err == nil {
		t.Fatal("self call not rejected")
	}
}

type officeReentry struct {
	e                      *oleEmbed
	detach                 bool
	shows, saves, notified int
}

func (r *officeReentry) removeSite() uintptr {
	if !r.detach {
		return sOK
	}
	r.detach = false
	ole := r.e.o.unknown()
	return comInvoke(comMethod(ole, 3), ole, 0)
}

var vtOfficeReentry = vtable(9, func(v []uintptr) {
	v[3] = syscall.NewCallback(func(this uintptr) uintptr {
		r := objOf(this).impl.(*officeReentry)
		r.saves++
		return sOK
	})
	v[6] = syscall.NewCallback(func(this uintptr) uintptr {
		r := objOf(this).impl.(*officeReentry)
		r.shows++
		return r.removeSite()
	})
	v[7] = syscall.NewCallback(func(this, visible uintptr) uintptr {
		objOf(this).impl.(*officeReentry).notified++
		return sOK
	})
})
var vtOfficePictureSink = vtable(7, func(v []uintptr) {
	v[6] = syscall.NewCallback(func(this, obj, reserved, flags uintptr) uintptr {
		return objOf(this).impl.(*officeReentry).removeSite()
	})
})

func TestOLEShowAndSaveSiteReentry(t *testing.T) {
	repair129STA(t)
	e, _, _, _ := repair129Object(t)
	log := &officeReentry{e: e, detach: true}
	site := testOLEFace(t, log, vtOfficeReentry, nil)
	ole := e.o.unknown()
	set := func() {
		if hr := comInvoke(comMethod(ole, 3), ole, site); failed(hr) {
			t.Fatal(hrText(hr))
		}
	}
	set()
	working, err := e.acceptWorking([]byte(`{"marker":"unsaved"}`), sampleEMF, nil)
	if err != nil || e.preview != nil {
		t.Fatal("unexpected hidden state", err)
	}
	if hr := comInvoke(comMethod(ole, 11), ole, 0, 0, 0, 0, 0, 0); failed(hr) {
		t.Fatal(hrText(hr))
	}
	if log.shows != 1 || log.notified != 0 || e.site != 0 || objOf(site).refs != 1 {
		t.Fatal("called detached client site or leaked reference")
	}
	if e.preview == nil || e.preview.revision != working.revision {
		t.Fatal("show did not publish latest hidden edit")
	}
	set()
	log.detach = true
	e.dataAH = testOLEFace(t, log, vtOfficePictureSink, nil)
	comAddRef(e.dataAH)
	before := bytes.Clone(e.doc)
	if err = e.writeBack(); err == nil || e.site != 0 || log.saves != 0 || !e.dirty() || !bytes.Equal(e.doc, before) || !bytes.Equal(e.wdoc, working.doc) {
		t.Fatal("stale client received save, or document and pending edit were not preserved", err)
	}
}

func TestOLETerminalReleaseAndClipboardPayload(t *testing.T) {
	base := comRetiredFaces.Load()
	storage, preview := clipStorageReleases.Load(), clipPreviewReleases.Load()
	c := &clipObject{emf: sampleEMF, desc: []byte("descriptor"), frag: []byte("fragment")}
	released := 0
	obs := false
	stg, err := newComObject(nil, []*uintptr{vtOLEStorageFixture}, [][]windows.GUID{{iidIUnknown}}, func() {
		released++
		obs = c.stg == 0 && c.emf == nil && c.frag == nil && c.desc == nil
		c.release()
	})
	if err != nil {
		t.Fatal(err)
	}
	c.stg = stg.unknown()
	item, err := newComObject(c, []*uintptr{vtDataObject}, [][]windows.GUID{{iidIUnknown, iidIDataObject}}, c.release)
	if err != nil {
		t.Fatal(err)
	}
	face := item.unknown()
	comRelease(face)
	if item.retain() != 0 || item.release() != 0 || objOf(face) != nil || comInvoke(comMethod(face, 1), face) != 0 || comInvoke(comMethod(face, 2), face) != 0 {
		t.Fatal("retired object came back to life")
	}
	if !obs || released != 1 || comRetiredFaces.Load()-base != 2 || clipStorageReleases.Load()-storage != 1 || clipPreviewReleases.Load()-preview != 1 {
		t.Fatalf("payload teardown was not exactly once: detached %v, releases %d", obs, released)
	}
	e := &oleEmbed{}
	n := 0
	for _, field := range []*uintptr{&e.site, &e.stg, &e.oleAH, &e.dataAH} {
		o, err := newComObject(nil, []*uintptr{vtOLEStorageFixture}, [][]windows.GUID{{iidIUnknown}}, func() {
			n++
			if e.site|e.stg|e.oleAH|e.dataAH != 0 {
				obs = false
			}
			e.releaseContainer()
		})
		if err != nil {
			t.Fatal(err)
		}
		*field = o.unknown()
	}
	e.releaseContainer()
	if n != 4 || !obs {
		t.Fatal("reentrant release observed live fields")
	}
}

func TestOLEDescriptorBound(t *testing.T) {
	if bytesFromGlobal(0) != nil {
		t.Fatal("null global")
	}
	for _, n := range []int{32, 1<<20 + 1} {
		h, err := globalFromBytes(bytes.Repeat([]byte{77}, n))
		if err != nil {
			t.Fatal(err)
		}
		result := bytesFromGlobal(h)
		if failedHandle, _, _ := procGlobalFree2.Call(h); failedHandle != 0 {
			t.Fatal("could not release global handle")
		}
		if n > 1<<20 && result != nil || n < 1<<20 && (len(result) < n || result[n-1] != 77) {
			t.Fatalf("invalid descriptor size %d", n)
		}
	}
}
