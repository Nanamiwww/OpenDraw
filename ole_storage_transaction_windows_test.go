//go:build windows

package main

import (
	"bytes"
	"fmt"
	"strings"
	"syscall"
	"testing"
	"unsafe"

	"golang.org/x/sys/windows"
)

// Interpose only on a private, direct-mode HGLOBAL IStorage. All successful
// operations including stream writes go through the real Windows provider.
// Never call t.Fatal across a syscall.NewCallback boundary.
type storageFaults struct {
	inner     uintptr
	backup    map[string]string
	counts    map[string]int
	trap      func(op, name string, n int) bool
	forbidden int
}

func (f *storageFaults) hit(op, name string) bool {
	k := op + "/" + name
	f.counts[k]++
	return f.trap != nil && f.trap(op, name, f.counts[k])
}

func faultStorageOf(this uintptr) *storageFaults {
	return objOf(this).impl.(*storageFaults)
}

type shortStore struct {
	inner uintptr
	lie   bool
}

var vtShortStore = vtable(14, func(v []uintptr) {
	v[4] = syscall.NewCallback(func(this, data, n, put uintptr) uintptr {
		f := objOf(this).impl.(*shortStore)
		// Actual short write into the compound file. In one case the
		// provider then falsely reports a complete successful write.
		hr := comInvoke(comMethod(f.inner, 4), f.inner, data, n/2, put)
		if failed(hr) {
			return hr
		}
		if f.lie {
			writeU32(put, uint32(n))
			return sOK
		}
		return stgEMediumFull
	})
})

var vtStorageFaults = vtable(18, func(v []uintptr) {
	for _, i := range []int{3, 4} {
		v[i] = syscall.NewCallback(func(this, name, a, b, c, out uintptr) uintptr {
			f := faultStorageOf(this)
			label, op := utf16At(name), "open"
			if i == 3 {
				op = "create"
			} else if b&stgmReadWrite != 0 {
				op = "scrub"
				if initial, ok := f.backup[label]; ok {
					label = initial
				}
			}
			if f.hit(op, label) {
				writePtr(out, 0)
				return stgEMediumFull
			}
			hr := comInvoke(comMethod(f.inner, i), f.inner, name, a, b, c, out)
			if op == "open" || failed(hr) {
				return hr
			}
			prefix := ""
			if op == "scrub" {
				prefix = "scrub-"
			}
			lie := f.hit(prefix+"lie", label)
			if !lie && !f.hit(prefix+"partial", label) {
				return hr
			}
			stm := readPtr(out)
			x, err := newComObject(&shortStore{stm, lie}, []*uintptr{vtShortStore}, [][]windows.GUID{{iidIUnknown}}, func() { comRelease(stm) })
			if err != nil {
				comRelease(stm)
				writePtr(out, 0)
				return eFAIL
			}
			writePtr(out, x.unknown())
			return hr
		})
	}
	v[12] = syscall.NewCallback(func(this, name uintptr) uintptr {
		f := faultStorageOf(this)
		label, op := utf16At(name), "remove"
		if initial, ok := f.backup[label]; ok {
			op, label = "cleanup", initial
		}
		if f.hit(op, label) {
			return stgEMediumFull
		}
		hr := comInvoke(comMethod(f.inner, 12), f.inner, name)
		if !failed(hr) && f.hit(op+"After", label) {
			return stgEMediumFull
		}
		return hr
	})
	v[13] = syscall.NewCallback(func(this, src, dst uintptr) uintptr {
		f := faultStorageOf(this)
		label, to, op := utf16At(src), utf16At(dst), "stash"
		if initial, ok := f.backup[label]; ok {
			op, label = "restore", initial
		} else {
			f.backup[to] = label
		}
		if f.hit(op, label) {
			return stgEMediumFull
		}
		hr := comInvoke(comMethod(f.inner, 13), f.inner, src, dst)
		if !failed(hr) && f.hit(op+"After", label) {
			return stgEMediumFull
		}
		return hr
	})
	// A save must never own these operations on the host storage.
	for _, i := range []int{9, 15} {
		v[i] = syscall.NewCallback(func(this, a uintptr) uintptr { faultStorageOf(this).forbidden++; return eFAIL })
	}
	v[10] = syscall.NewCallback(func(this uintptr) uintptr { faultStorageOf(this).forbidden++; return eFAIL })
	v[16] = syscall.NewCallback(func(this, a, b uintptr) uintptr { faultStorageOf(this).forbidden++; return eFAIL })
	v[17] = syscall.NewCallback(func(this, a, b uintptr) uintptr {
		if faultStorageOf(this).hit("stat", "") {
			return eNOTIMPL
		}
		st := faultStorageOf(this).inner
		return comInvoke(comMethod(st, 17), st, a, b)
	})
})

func (f *storageFaults) proxy(t *testing.T, e *oleEmbed, same bool) uintptr {
	t.Helper()
	f.backup = map[string]string{}
	f.counts = map[string]int{}
	comAddRef(f.inner)
	x, err := newComObject(f, []*uintptr{vtStorageFaults}, [][]windows.GUID{{iidIUnknown, iidIStorage}}, func() { comRelease(f.inner) })
	if err != nil {
		comRelease(f.inner)
		t.Fatal(err)
	}
	ptr := x.unknown()
	t.Cleanup(func() { comRelease(ptr) })
	if same {
		comAddRef(ptr)
		old := e.stg
		e.stg = ptr
		comRelease(old)
	}
	return ptr
}

func (f *storageFaults) check(t *testing.T, class windows.GUID) {
	t.Helper()
	if f.forbidden != 0 {
		t.Fatal("attempted host class, state, Commit or Revert change")
	}
	var actual windows.GUID
	if hr, _, _ := procReadClassStg.Call(f.inner, uintptr(unsafe.Pointer(&actual))); failed(hr) || actual != class {
		t.Fatalf("changed host class %v to %v (%s)", class, actual, hrText(hr))
	}
	got, err := stgReadStream(f.inner, "HostNotes", 32)
	if err != nil || string(got) != "foreign content" {
		t.Fatalf("unrelated stream changed %q %v", got, err)
	}
	for name := range f.backup {
		if !strings.HasPrefix(name, "OD_") || len(name) > 31 {
			t.Fatalf("unexpected staging name %q", name)
		}
		if got, err := storageImageAt(f.inner, name, oleMaxDoc); err != nil || got.present {
			t.Fatalf("temporary stream %q remains (%d bytes, %v)", name, len(got.data), err)
		}
	}
}

func freshOLEStore(t *testing.T) uintptr {
	t.Helper()
	stg, err := memStorage()
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { comRelease(stg) })
	return stg
}

func seedOLEHost(t *testing.T, stg uintptr) windows.GUID {
	t.Helper()
	// Deliberately not CLSID_OpenDraw. The host, not the embedded object,
	// owns this value (OleSave normally sets it before calling Save).
	class := windows.GUID{Data1: 0x76543210, Data2: 21}
	if hr, _, _ := procWriteClassStg.Call(stg, uintptr(unsafe.Pointer(&class))); failed(hr) {
		t.Fatal(hrText(hr))
	}
	if err := stgWriteStream(stg, "HostNotes", []byte("foreign content")); err != nil {
		t.Fatal(err)
	}
	return class
}

func transactionSnapshot(t *testing.T, stg uintptr) map[string]storageImage {
	t.Helper()
	out := map[string]storageImage{}
	for _, name := range []string{oleCompObj, oleStreamDoc, oleStreamEMF} {
		image, err := storageImageAt(stg, name, oleMaxDoc)
		if err != nil {
			t.Fatal(err)
		}
		out[name] = image
	}
	return out
}

func assertSnapshot(t *testing.T, stg uintptr, want map[string]storageImage) {
	t.Helper()
	got := transactionSnapshot(t, stg)
	for name, image := range want {
		if got[name].present != image.present || !bytes.Equal(got[name].data, image.data) {
			t.Fatalf("%q changed from present=%v len=%d to present=%v len=%d", name, image.present, len(image.data), got[name].present, len(got[name].data))
		}
	}
}

func beginOLEEdit(t *testing.T, e *oleEmbed) oleSnapshot {
	t.Helper()
	p := repair129Payload(e, 1)
	s, err := e.acceptWorking([]byte("{\"marker\":\"UPDATED\"}"), testEMF("updated", 1750, 700), &p)
	if err != nil {
		t.Fatal(err)
	}
	return s
}

func verifyOLEEdit(t *testing.T, stg uintptr, s oleSnapshot) {
	t.Helper()
	doc, emf, err := readObjectStorage(stg)
	if err != nil || !bytes.Equal(doc, s.doc) || !bytes.Equal(emf, s.emf) {
		t.Fatalf("incomplete drawing or preview: %q %v", doc, err)
	}
	want, err := objectMetadata()
	if err != nil {
		t.Fatal(err)
	}
	meta, err := stgReadStream(stg, oleCompObj, maxCompObj)
	if err != nil || !bytes.Equal(meta, want) {
		t.Fatalf("invalid metadata: %v", err)
	}
}

func TestOLEStorageTransaction(t *testing.T) {
	for _, kind := range []string{"same", "save-as", "new", "empty-streams"} {
		for index, stream := range []string{oleCompObj, oleStreamDoc, oleStreamEMF} {
			for _, point := range []string{"open", "stash", "stashAfter", "create", "partial", "lie", "verify", "cleanup", "cleanupAfter"} {
				if kind == "new" && (strings.HasPrefix(point, "stash") || strings.HasPrefix(point, "cleanup")) {
					continue
				}
				t.Run(fmt.Sprintf("%s/%d/%s", kind, index, point), func(t *testing.T) {
					repair129STA(t)
					e, _, source, _ := repair129Object(t)
					same := kind == "same"
					stg := source
					if !same {
						stg = freshOLEStore(t)
					}
					class := seedOLEHost(t, stg)
					if kind == "save-as" || kind == "empty-streams" {
						for _, name := range []string{oleCompObj, oleStreamDoc, oleStreamEMF} {
							var old []byte
							if kind == "save-as" {
								old = []byte("other document\x00" + name)
							}
							if err := stgWriteStream(stg, name, old); err != nil {
								t.Fatal(err)
							}
						}
					}
					before, original := transactionSnapshot(t, stg), transactionSnapshot(t, source)
					oldDoc, oldPic := e.doc, e.emf
					s := beginOLEEdit(t, e)
					injected := false
					f := &storageFaults{inner: stg, trap: func(op, name string, n int) bool {
						match := op == point && n == 1 || point == "verify" && op == "open" && n == 2
						if name == stream && match && !injected {
							injected = true
							return true
						}
						return false
					}}
					proxy := f.proxy(t, e, same)
					hr := repair129Save(e, proxy, same)
					if !injected || !failed(hr) || e.saveOK || !e.dirty() || e.storageUncertain || len(e.remnants) != 0 {
						t.Fatalf("failure receipt injected=%v hr=%s saved=%v dirty=%v uncertain=%v remnants=%d", injected, hrText(hr), e.saveOK, e.dirty(), e.storageUncertain, len(e.remnants))
					}
					if !bytes.Equal(e.doc, oldDoc) || !bytes.Equal(e.emf, oldPic) || !bytes.Equal(e.wdoc, s.doc) || !bytes.Equal(e.wemf, s.emf) {
						t.Fatal("lost committed or working snapshot")
					}
					if !failed(repair129Completed(e, proxy)) {
						t.Fatal("acknowledged a failed save")
					}
					assertSnapshot(t, stg, before)
					assertSnapshot(t, source, original)
					f.check(t, class)
					f.trap = nil
					if hr := repair129Save(e, proxy, same); hr != sOK || !e.saveOK || !e.dirty() {
						t.Fatalf("retry %s", hrText(hr))
					}
					complete := proxy
					if same {
						complete = 0
					}
					if hr := repair129Completed(e, complete); hr != sOK || e.dirty() || e.stg != proxy {
						t.Fatalf("completion %s dirty=%v", hrText(hr), e.dirty())
					}
					verifyOLEEdit(t, stg, s)
					f.check(t, class)
					if !same {
						assertSnapshot(t, source, original)
					}
				})
			}
		}
	}
}

func TestOLEStoragePreview(t *testing.T) {
	for _, remove := range []bool{false, true} {
		t.Run(fmt.Sprintf("remove=%v", remove), func(t *testing.T) {
			repair129STA(t)
			e, _, stg, _ := repair129Object(t)
			class := seedOLEHost(t, stg)
			var emf []byte
			if !remove {
				if err := stgRemove(stg, oleStreamEMF); err != nil {
					t.Fatal(err)
				}
				e.emf = nil
				emf = testEMF("add-preview", 1200, 800)
			}
			before := transactionSnapshot(t, stg)
			s, err := e.acceptWorking([]byte("{\"marker\":\"SWITCH\"}"), emf, nil)
			if err != nil {
				t.Fatal(err)
			}
			f := &storageFaults{inner: stg, trap: func(op, name string, n int) bool { return op == "cleanup" && name == oleStreamDoc && n == 1 }}
			proxy := f.proxy(t, e, true)
			if !failed(repair129Save(e, proxy, true)) || !e.dirty() || e.saveOK {
				t.Fatal("failed preview change marked as saved")
			}
			assertSnapshot(t, stg, before)
			f.check(t, class)
			f.trap = nil
			if failed(repair129Save(e, proxy, true)) || failed(repair129Completed(e, 0)) || e.dirty() {
				t.Fatal("preview retry failed")
			}
			verifyOLEEdit(t, stg, s)
			if transactionSnapshot(t, stg)[oleStreamEMF].present == remove {
				t.Fatal("wrong preview-presence flag")
			}
			f.check(t, class)
		})
	}
}

func TestOLEStorageRecovery(t *testing.T) {
	for _, mode := range []string{"retry-rename", "late-rename", "raw-fallback", "remove-denied", "cleanup-blocked", "new-blocked", "offline", "substituted"} {
		t.Run(mode, func(t *testing.T) {
			repair129STA(t)
			e, _, stg, _ := repair129Object(t)
			same := mode != "new-blocked"
			if !same {
				stg = freshOLEStore(t)
			}
			class := seedOLEHost(t, stg)
			before := transactionSnapshot(t, stg)
			s := beginOLEEdit(t, e)
			f := &storageFaults{inner: stg, trap: func(op, name string, n int) bool {
				if mode == "cleanup-blocked" {
					return op == "remove" || op == "cleanup"
				}
				if op == "create" && name == oleStreamEMF && n == 1 {
					return true
				}
				if mode == "new-blocked" {
					return op == "remove" || op == "cleanup"
				}
				if name != oleStreamDoc {
					return false
				}
				switch mode {
				case "retry-rename":
					return op == "restore" && n == 1
				case "late-rename":
					return op == "restoreAfter" && n == 1
				case "raw-fallback":
					return op == "restore"
				case "remove-denied":
					return op == "remove"
				case "offline", "substituted":
					return op == "restore" || op == "create" && n > 1
				}
				return false
			}}
			proxy := f.proxy(t, e, same)
			if hr := repair129Save(e, proxy, same); !failed(hr) || !e.dirty() || e.saveOK {
				t.Fatalf("save result %s dirty=%v pending=%v", hrText(hr), e.dirty(), e.saveOK)
			}
			blocked := mode == "cleanup-blocked" || mode == "new-blocked"
			inaccessible := mode == "offline" || mode == "substituted"
			if !inaccessible {
				assertSnapshot(t, stg, before)
			}
			if !bytes.Equal(e.wdoc, s.doc) || !bytes.Equal(e.wemf, s.emf) {
				t.Fatal("working snapshot dropped")
			}
			if blocked || inaccessible {
				if !e.storageUncertain || len(e.remnants) == 0 || !failed(repair129Completed(e, proxy)) {
					t.Fatal("incomplete rollback received clean status")
				}
				for _, r := range e.remnants {
					actual, err := stgReadStream(stg, r.name, oleMaxDoc)
					if err != nil || blocked && len(actual) != 0 || inaccessible && !bytes.Equal(actual, before[oleStreamDoc].data) {
						t.Fatalf("wrong remaining recovery data: len=%d err=%v", len(actual), err)
					}
				}
				if blocked {
					// Further attempts under the same denial do not accumulate
					// a growing set of empty or sensitive streams.
					seen := len(f.backup)
					for i := 0; i < 4; i++ {
						if !failed(repair129Save(e, proxy, same)) || len(f.backup) != seen || !e.dirty() {
							t.Fatal("failure journal grew while cleanup was unavailable")
						}
					}
				}
				if mode == "substituted" {
					// A retained name alone must never authorize deletion.
					f.trap = nil
					name := e.remnants[0].name
					replacement := bytes.Repeat([]byte{42}, len(before[oleStreamDoc].data))
					if err := stgWriteStream(stg, name, replacement); err != nil {
						t.Fatal(err)
					}
					if !failed(repair129Save(e, proxy, true)) || !e.dirty() {
						t.Fatal("accepted substituted recovery stream")
					}
					got, err := stgReadStream(stg, name, oleMaxDoc)
					if err != nil || !bytes.Equal(got, replacement) {
						t.Fatal("removed unrelated replacement")
					}
					if err := stgWriteStream(stg, name, before[oleStreamDoc].data); err != nil {
						t.Fatal(err)
					}
				}
			} else {
				if e.storageUncertain || len(e.remnants) != 0 {
					t.Fatal("successful recovery reported incomplete")
				}
				f.check(t, class)
			}
			f.trap = nil
			complete := proxy
			if same {
				complete = 0
			}
			if failed(repair129Save(e, proxy, same)) || failed(repair129Completed(e, complete)) || e.dirty() || len(e.remnants) != 0 {
				t.Fatal("verified retry did not retire the recovery journal")
			}
			verifyOLEEdit(t, stg, s)
			f.check(t, class)
		})
	}
}

func TestOLEStorageReentry(t *testing.T) {
	for _, fail := range []bool{false, true} {
		t.Run(fmt.Sprintf("fail=%v", fail), func(t *testing.T) {
			repair129STA(t)
			e, _, stg, host := repair129Object(t)
			class := seedOLEHost(t, stg)
			before := transactionSnapshot(t, stg)
			first := beginOLEEdit(t, e)
			f := &storageFaults{inner: stg}
			proxy := f.proxy(t, e, true)
			var later oleSnapshot
			var editErr error
			var rejected []uintptr
			var nested error
			second := repair129Payload(e, 2)
			preview := testEMF("reentrant", 1100, 800)
			f.trap = func(op, name string, n int) bool {
				if op != "create" || name != oleStreamEMF || n != 1 {
					return false
				}
				rejected = []uintptr{
					repair129Save(e, proxy, true),
					repair129Completed(e, proxy),
					comInvoke(comMethod(e.o.faces[2], 9), e.o.faces[2]),
					comInvoke(comMethod(e.o.unknown(), 6), e.o.unknown(), oleCloseNoSave),
				}
				nested = e.finishFromWindow(false)
				later, editErr = e.acceptWorking([]byte("{\"marker\":\"LATER\"}"), preview, &second)
				return fail
			}
			hr := repair129Save(e, proxy, true)
			if failed(hr) != fail || editErr != nil || nested == nil || len(rejected) != 4 || e.closed || e.closing || e.handsOff || host.reason != "" {
				t.Fatalf("reentrant transition %s %v %v", hrText(hr), editErr, rejected)
			}
			for _, r := range rejected {
				if !failed(r) {
					t.Fatalf("accepted recursive transition %s", hrText(r))
				}
			}
			if fail {
				assertSnapshot(t, stg, before)
			} else {
				if failed(repair129Completed(e, 0)) {
					t.Fatal("initial receipt missing")
				}
				verifyOLEEdit(t, stg, first)
			}
			if !e.dirty() || !bytes.Equal(e.wdoc, later.doc) || !bytes.Equal(e.wemf, later.emf) {
				t.Fatal("lost later working revision")
			}
			f.trap = nil
			if failed(repair129Save(e, proxy, true)) || failed(repair129Completed(e, 0)) || e.dirty() {
				t.Fatal("later revision did not save")
			}
			verifyOLEEdit(t, stg, later)
			f.check(t, class)
		})
	}
}

func TestOLEStorageReceipt(t *testing.T) {
	for _, mode := range []string{"save-as", "wrong-preview", "alias", "hands-off"} {
		t.Run(mode, func(t *testing.T) {
			repair129STA(t)
			e, _, stg, _ := repair129Object(t)
			s := beginOLEEdit(t, e)
			other := freshOLEStore(t)
			wrong := freshOLEStore(t)
			if failed(repair129Save(e, other, mode == "alias")) {
				t.Fatal("Save failed")
			}
			if mode == "hands-off" && failed(comInvoke(comMethod(e.o.faces[2], 9), e.o.faces[2])) {
				t.Fatal("HandsOff failed")
			}
			if mode == "wrong-preview" {
				if failed(copyStorage(other, wrong)) || stgWriteStream(wrong, oleStreamEMF, testEMF("wrong", 1300, 900)) != nil {
					t.Fatal("fixture")
				}
			}
			if mode == "alias" {
				wrong = 0
			}
			if !failed(repair129Completed(e, wrong)) || !e.saveOK || !e.dirty() {
				t.Fatal("incorrect target acknowledged")
			}
			if mode != "hands-off" && e.stg != stg {
				t.Fatal("incorrect target adopted")
			}
			if failed(repair129Completed(e, other)) || e.stg != other || e.dirty() {
				t.Fatal("corrected receipt did not recover")
			}
			verifyOLEEdit(t, other, s)
		})
	}
}

// The client site controls SaveObject. Neither a non-error HRESULT nor a
// successful SaveCopyAs acknowledges a new snapshot in the active storage.
type handoffClient struct {
	save  func() uintptr
	calls int
}

var vtHandoffClient = vtable(9, func(v []uintptr) {
	v[3] = syscall.NewCallback(func(this uintptr) uintptr {
		h := objOf(this).impl.(*handoffClient)
		h.calls++
		return h.save()
	})
	v[7] = syscall.NewCallback(func(this, visible uintptr) uintptr { return sOK })
})

func bindHandoffClient(t *testing.T, e *oleEmbed, h *handoffClient) {
	t.Helper()
	x, err := newComObject(h, []*uintptr{vtHandoffClient}, [][]windows.GUID{{iidIUnknown, iidIOleClientSite}}, nil)
	if err != nil {
		t.Fatal(err)
	}
	defer comRelease(x.unknown())
	if hr := comInvoke(comMethod(e.o.unknown(), 3), e.o.unknown(), x.unknown()); failed(hr) {
		t.Fatal(hrText(hr))
	}
}

func TestOLEHandoffReceipt(t *testing.T) {
	for _, entry := range []string{"window", "container", "update"} {
		for _, mode := range []string{"false", "ok-without-save", "other-success", "copy", "pending", "late-false", "late-failure", "cached-false", "detached"} {
			if entry == "container" && mode == "cached-false" {
				continue
			} // no dirty work for the host to request
			t.Run(entry+"/"+mode, func(t *testing.T) {
				repair129STA(t)
				e, _, stg, host := repair129Object(t)
				before := transactionSnapshot(t, stg)
				oldDoc := e.doc
				s := beginOLEEdit(t, e)
				if mode == "cached-false" && e.writeBack() != nil {
					t.Fatal("initial update failed")
				}
				other := freshOLEStore(t)
				persist := func() uintptr {
					if hr := repair129Save(e, stg, true); hr != sOK {
						return hr
					}
					return repair129Completed(e, 0)
				}
				h := &handoffClient{}
				h.save = func() uintptr {
					switch mode {
					case "false", "cached-false":
						return sFALSE
					case "ok-without-save":
						return sOK
					case "other-success":
						return 2
					case "copy":
						if hr := repair129Save(e, other, false); hr != sOK {
							return hr
						}
						return repair129Completed(e, 0)
					case "pending":
						return repair129Save(e, stg, true)
					case "late-false", "late-failure":
						if hr := persist(); hr != sOK {
							return hr
						}
						if mode == "late-false" {
							return sFALSE
						}
						return eFAIL
					case "detached":
						if hr := persist(); hr != sOK {
							return hr
						}
						return comInvoke(comMethod(e.o.unknown(), 3), e.o.unknown(), 0)
					}
					return eFAIL
				}
				bindHandoffClient(t, e, h)
				var rejected bool
				switch entry {
				case "window":
					rejected = e.finishFromWindow(true) != nil
				case "container":
					rejected = failed(comInvoke(comMethod(e.o.unknown(), 6), e.o.unknown(), oleCloseSaveIfDirty))
				case "update":
					rejected = e.writeBackSnapshot(&s) != nil
				}
				if !rejected || h.calls != 1 || e.closed || e.ended || e.closing || !e.dirty() || host.reason != "" {
					t.Fatalf("invalid receipt acknowledged: rejected=%v calls=%d closed=%v dirty=%v reason=%q", rejected, h.calls, e.closed, e.dirty(), host.reason)
				}
				if !bytes.Equal(e.wdoc, s.doc) || !bytes.Equal(e.wemf, s.emf) {
					t.Fatal("pending drawing lost")
				}
				if mode == "copy" {
					verifyOLEEdit(t, other, s)
				}
				stored := mode == "pending" || mode == "late-false" || mode == "late-failure" || mode == "cached-false" || mode == "detached"
				if stored {
					verifyOLEEdit(t, stg, s)
					if !bytes.Equal(e.doc, s.doc) || !bytes.Equal(e.emf, s.emf) {
						t.Fatal("reverted confirmed or pending snapshot in memory")
					}
					if mode == "pending" {
						if !e.saveOK || !failed(repair129Save(e, stg, true)) || e.finishFromWindow(true) == nil || h.calls != 1 {
							t.Fatal("NoScribble receipt discarded")
						}
						if failed(repair129Completed(e, 0)) {
							t.Fatal("pending receipt unavailable")
						}
					}
					h.save = func() uintptr { return sOK } // same snapshot has now been acknowledged
				} else {
					assertSnapshot(t, stg, before)
					if !bytes.Equal(e.doc, oldDoc) || e.saveOK {
						t.Fatal("unacknowledged snapshot became committed")
					}
					h.save = persist
				}
				if mode == "detached" {
					bindHandoffClient(t, e, h)
				}
				if err := e.finishFromWindow(true); err != nil || !e.closed || host.reason != closeByWindow || h.calls != 2 || e.dirty() {
					t.Fatalf("valid retry failed: err=%v calls=%d dirty=%v", err, h.calls, e.dirty())
				}
				verifyOLEEdit(t, stg, s)
			})
		}
	}
	t.Run("new-empty", func(t *testing.T) {
		repair129STA(t)
		e, _, stg, _ := repair129Object(t)
		before := transactionSnapshot(t, stg)
		e.doc = nil
		e.emf = nil
		e.unsaved = true
		client := &handoffClient{save: func() uintptr { return sOK }}
		bindHandoffClient(t, e, client)
		if err := e.finishFromWindow(true); err == nil || e.closed || e.closing || !e.dirty() {
			t.Fatal("unwritten InitNew state accepted")
		}
		assertSnapshot(t, stg, before)
	})
}

// Detect accidental survival of a synthetic identifier in a direct HGLOBAL
// docfile, including its unallocated sectors. This exercises Windows' specific
// provider and does not assert secure erasure from media, caches or backups.
func TestOLEStoragePrivacy(t *testing.T) {
	for _, size := range []int{64, 16384} {
		t.Run(fmt.Sprint(size), func(t *testing.T) {
			repair129STA(t)
			var lb, stg uintptr
			if hr, _, _ := procCreateILockBytesOnHGlobal.Call(0, 1, uintptr(unsafe.Pointer(&lb))); failed(hr) || lb == 0 {
				t.Fatal(hrText(hr))
			}
			defer comRelease(lb)
			if hr, _, _ := procStgCreateDocfileOnILockBytes.Call(lb, stgmCreate|stgmReadWrite|stgmShareExcl, 0, uintptr(unsafe.Pointer(&stg))); failed(hr) || stg == 0 {
				t.Fatal(hrText(hr))
			}
			defer comRelease(stg)
			image := func() []byte {
				t.Helper()
				// The test is the container, so only it commits the docfile.
				if hr := stgCommit(stg); failed(hr) {
					t.Fatal(hrText(hr))
				}
				var h uintptr
				if hr, _, _ := ole32.NewProc("GetHGlobalFromILockBytes").Call(lb, uintptr(unsafe.Pointer(&h))); failed(hr) || h == 0 {
					t.Fatal(hrText(hr))
				}
				b := bytesFromGlobal(h)
				if len(b) == 0 {
					t.Fatal("empty HGLOBAL fixture")
				}
				return b
			}
			secret := []byte("SyntheticPrivateMarker_OD_Test_48372")
			old := bytes.Repeat(secret, size/len(secret)+1)
			if err := stgWriteStream(stg, oleStreamDoc, old); err != nil {
				t.Fatal(err)
			}
			if err := stgWriteStream(stg, oleStreamEMF, old); err != nil {
				t.Fatal(err)
			}
			if !bytes.Contains(image(), secret) {
				t.Fatal("fixture marker absent before save")
			}
			var left []storageRemnant
			if err := saveObjectStorage(stg, []byte("new public drawing"), []byte("new public image"), &left); err != nil {
				t.Fatal(err)
			}
			if bytes.Contains(image(), secret) {
				t.Fatal("old marker in direct storage after successful replacement")
			}
		})
	}
}

func transactionOLEStore(t *testing.T) uintptr {
	t.Helper()
	var lb, stg uintptr
	if hr, _, _ := procCreateILockBytesOnHGlobal.Call(0, 1, uintptr(unsafe.Pointer(&lb))); failed(hr) || lb == 0 {
		t.Fatal(hrText(hr))
	}
	defer comRelease(lb)
	if hr, _, _ := procStgCreateDocfileOnILockBytes.Call(lb, stgmCreate|stgmTransacted|stgmReadWrite|stgmShareExcl, 0, uintptr(unsafe.Pointer(&stg))); failed(hr) || stg == 0 {
		t.Fatal(hrText(hr))
	}
	t.Cleanup(func() { comRelease(stg) })
	if directStorage(stg) {
		t.Fatal("transactional storage misclassified")
	}
	return stg
}

func TestOLEStorageTransacted(t *testing.T) {
	for _, same := range []bool{true, false} {
		for i, stream := range []string{oleCompObj, oleStreamDoc, oleStreamEMF} {
			for _, point := range []string{"open", "stash", "create", "partial", "lie", "verify", "cleanup", "cleanupAfter"} {
				t.Run(fmt.Sprintf("same=%v/%d/%s", same, i, point), func(t *testing.T) {
					repair129STA(t)
					e, _, source, _ := repair129Object(t)
					stg := transactionOLEStore(t)
					if failed(copyStorage(source, stg)) {
						t.Fatal("seed transaction")
					}
					class := seedOLEHost(t, stg)
					if failed(stgCommit(stg)) {
						t.Fatal("host initial commit")
					}
					before := transactionSnapshot(t, stg)
					if err := stgWriteStream(stg, "Uncommitted", []byte("pending")); err != nil {
						t.Fatal(err)
					}
					s := beginOLEEdit(t, e)
					hit := false
					f := &storageFaults{inner: stg, trap: func(op, name string, n int) bool {
						if !hit && name == stream && (op == point && n == 1 || point == "verify" && op == "open" && n == 2) {
							hit = true
							return true
						}
						return false
					}}
					proxy := f.proxy(t, e, same)
					if !failed(repair129Save(e, proxy, same)) || !hit || !e.dirty() || e.saveOK || e.storageUncertain {
						t.Fatal("failed Save receipt")
					}
					assertSnapshot(t, stg, before)
					f.check(t, class)
					if got, err := stgReadStream(stg, "Uncommitted", 32); err != nil || string(got) != "pending" {
						t.Fatal("unrelated uncommitted edit lost")
					}
					f.trap = nil
					if failed(repair129Save(e, proxy, same)) {
						t.Fatal("transaction retry failed")
					}
					verifyOLEEdit(t, stg, s)
					f.check(t, class)
					for key := range f.counts {
						if strings.HasPrefix(key, "scrub/") {
							t.Fatal("scrubbed transacted storage")
						}
					}
					// Only the host commits. Revert afterwards must preserve
					// this version and the unrelated transaction contents.
					if failed(stgCommit(stg)) {
						t.Fatal("host final commit")
					}
					complete := proxy
					if same {
						complete = 0
					}
					if failed(repair129Completed(e, complete)) || e.dirty() {
						t.Fatal("host receipt")
					}
					if failed(comInvoke(comMethod(stg, 10), stg)) {
						t.Fatal("host revert after commit")
					}
					verifyOLEEdit(t, stg, s)
					if got, err := stgReadStream(stg, "Uncommitted", 32); err != nil || string(got) != "pending" {
						t.Fatal("lost unrelated committed content")
					}
				})
			}
		}
	}
	t.Run("host-abort", func(t *testing.T) {
		repair129STA(t)
		e, _, source, _ := repair129Object(t)
		stg := transactionOLEStore(t)
		if failed(copyStorage(source, stg)) || failed(stgCommit(stg)) {
			t.Fatal("seed transaction")
		}
		before := transactionSnapshot(t, stg)
		s := beginOLEEdit(t, e)
		f := &storageFaults{inner: stg}
		proxy := f.proxy(t, e, true)
		if failed(repair129Save(e, proxy, true)) {
			t.Fatal("save")
		}
		alternate := freshOLEStore(t)
		if failed(copyStorage(stg, alternate)) {
			t.Fatal("copy approved version")
		}
		if failed(comInvoke(comMethod(stg, 10), stg)) {
			t.Fatal("host revert")
		}
		assertSnapshot(t, stg, before)
		if !failed(repair129Completed(e, 0)) || !e.dirty() || !e.saveOK {
			t.Fatal("reverted transaction treated as committed")
		}
		if failed(repair129Completed(e, alternate)) || e.dirty() {
			t.Fatal("corrected target not accepted")
		}
		verifyOLEEdit(t, alternate, s)
	})
}

func TestOLEStorageCleanupPolicy(t *testing.T) {
	for _, mode := range []string{"unsupported", "partial", "lying", "no-stat", "large", "partial-cleanup", "denied-cleanup"} {
		t.Run(mode, func(t *testing.T) {
			repair129STA(t)
			e, _, stg, _ := repair129Object(t)
			class := seedOLEHost(t, stg)
			if !directStorage(stg) {
				t.Fatal("direct storage misclassified")
			}
			if mode == "large" {
				old := bytes.Repeat([]byte{0xa1}, storageScrubLimit+1)
				if err := stgWriteStream(stg, oleStreamDoc, old); err != nil {
					t.Fatal(err)
				}
			}
			before := transactionSnapshot(t, stg)
			s := beginOLEEdit(t, e)
			injected := false
			f := &storageFaults{inner: stg, trap: func(op, name string, n int) bool {
				if mode == "no-stat" {
					return op == "stat"
				}
				if name != oleStreamDoc {
					return false
				}
				if strings.HasSuffix(mode, "-cleanup") && op == "cleanup" && n == 1 {
					return true
				}
				match := (mode == "unsupported" || mode == "denied-cleanup") && op == "scrub" ||
					(mode == "partial" || mode == "partial-cleanup") && op == "scrub-partial" && n == 1 ||
					mode == "lying" && op == "scrub-lie" && n == 1
				if match {
					injected = true
				}
				return match
			}}
			proxy := f.proxy(t, e, true)
			hr := repair129Save(e, proxy, true)
			if mode == "large" || mode == "no-stat" {
				if f.counts["scrub/"+oleStreamDoc] != 0 {
					t.Fatal("unsafe or large stream scrubbed")
				}
			} else if !injected {
				t.Fatal("overwrite fixture missed")
			}
			if strings.HasSuffix(mode, "-cleanup") {
				if !failed(hr) || !e.dirty() || e.saveOK || e.storageUncertain {
					t.Fatal("failed destruction not rolled back")
				}
				assertSnapshot(t, stg, before)
				f.check(t, class)
				f.trap = nil
				hr = repair129Save(e, proxy, true)
			}
			if failed(hr) || failed(repair129Completed(e, 0)) || e.dirty() {
				t.Fatal("ordinary replacement failed")
			}
			verifyOLEEdit(t, stg, s)
			f.check(t, class)
		})
	}
}
