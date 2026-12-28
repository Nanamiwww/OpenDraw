//go:build windows

package main

// The size of an object as each party sees it, for the self-test. Office
// shows an object at the size the object announces (the Object Descriptor
// when pasting, IOleObject::GetExtent while OpenDraw runs) – both are the
// picture's frame. While OpenDraw does not run, Windows' data cache answers
// from the picture it keeps: it stores an enhanced metafile as a Windows
// metafile drawn in whole screen pixels (converted with the monitor's
// physical size) and converts those back with the logical DPI, so on many
// monitors the cache's size differs from the frame (13 % on a 27"
// 2560 × 1440 monitor at 100 %). The self-test reports each figure apart, and
// compares two other ways of filling the cache (for reference only).

import (
	"fmt"
	"time"
	"unsafe"
)

var iidIViewObject2 = mustGUID("{00000127-0000-0000-C000-000000000046}")

const olePresStream = "\x02OlePres000"

// readOlePres reads the first presentation stream of an object's storage.
func readOlePres(stg uintptr) (olePres, bool) {
	b, err := stgReadStream(stg, olePresStream, 64<<20)
	if err != nil {
		return olePres{}, false
	}
	return parseOlePres(b)
}

// viewExtent asks an object's (or a data cache's) IViewObject2 for its
// size: what a container sees while the object does not run.
func viewExtent(obj uintptr) (int32, int32, uintptr) {
	vo, hr := comQuery(obj, &iidIViewObject2)
	if failed(hr) {
		return 0, 0, hr
	}
	defer comRelease(vo)
	var sz [2]int32
	hr = comInvoke(comMethod(vo, 9), vo, dvaspectContent, ^uintptr(0), 0, uintptr(unsafe.Pointer(&sz))) // GetExtent(aspect, lindex -1, ptd NULL, psizel)
	return sz[0], sz[1], hr
}

// runningExtent starts OpenDraw for the (loaded) object, asks it for its
// size, and closes it again without saving.
func runningExtent(obj uintptr) (int32, int32, uintptr) {
	if hr, _, _ := procOleRun.Call(obj); failed(hr) {
		return 0, 0, hr
	}
	cx, cy, hr := objExtent(obj)
	comInvoke(comMethod(obj, 6), obj, oleCloseNoSave) // IOleObject::Close
	pumpUntil(func() bool { r, _, _ := procOleIsRunning.Call(obj); return r == 0 }, 10*time.Second)
	return cx, cy, hr
}

// cacheLine reports the size the cache gives against the frame, and – when
// they differ – whether the screen conversion explains it.
func cacheLine(r *testReport, name string, cx, cy int32, hr uintptr, fx, fy int32) {
	if failed(hr) {
		r.add(name, false, "读不到（%s）", hrText(hr))
		return
	}
	if near(cx, fx) && near(cy, fy) {
		r.add(name, true, "%s（0.01 mm），与图框一致", sizeText(cx, cy))
		return
	}
	d := fmt.Sprintf("%s（0.01 mm），图框 %s", sizeText(cx, cy), sizeText(fx, fy))
	if m, ok := screenInfo(); ok {
		if px, py, ok := predictCacheExtent(fx, fy, m); ok {
			if near(px, cx) && near(py, cy) {
				// explained by the screen conversion: for reference (whether
				// Word / PPT show this size, the diagnosis measures there)
				r.addStatus(name, checkInfo, false, "%s；按 Windows 缓存的换算（%s）应为 %s，与实测一致：差异来自 Windows 缓存", d, m, sizeText(px, py))
				return
			}
			d += fmt.Sprintf("；按 Windows 缓存的换算（%s）应为 %s，与实测不一致", m, sizeText(px, py))
		}
	}
	r.add(name, false, "%s", d)
}

// presLine: how the cache stream keeps the picture (reference).
func presLine(r *testReport, name string, stg uintptr) {
	if p, ok := readOlePres(stg); ok {
		r.addStatus(name, checkInfo, true, "%s；记录的尺寸 %s", p.Describe(), sizeText(p.Width, p.Height))
	} else {
		r.addStatus(name, checkInfo, false, "没有缓存流")
	}
}

// frameLine: the frame of the picture stored in the object.
func frameLine(r *testReport, name string, stg uintptr, wx, wy int32) (int32, int32) {
	_, emf, err := readObjectStorage(stg)
	fx, fy, ok := emfFrame(emf)
	if err != nil || !ok {
		r.add(name, false, "读不到图：%s", errText(err))
		return wx, wy
	}
	r.add(name, near(fx, wx) && near(fy, wy), "%s（0.01 mm）", sizeText(fx, fy))
	return fx, fy
}

// clipboardDescriptorSize reads the size the Object Descriptor on the clipboard announces.
func clipboardDescriptorSize(dobj uintptr) (int32, int32, bool) {
	fe := formatEtc{cf: cfObjectDescriptor, aspect: dvaspectContent, lindex: -1, tymed: tymedHGLOBAL}
	var med stgMedium
	if hr := comInvoke(comMethod(dobj, 3), dobj, uintptr(unsafe.Pointer(&fe)), uintptr(unsafe.Pointer(&med))); failed(hr) {
		return 0, 0, false
	}
	defer procReleaseStgMedium.Call(uintptr(unsafe.Pointer(&med)))
	if med.tymed != tymedHGLOBAL {
		return 0, 0, false
	}
	return objectDescriptorSize(bytesFromGlobal(med.data))
}

// cacheExperiment fills a data cache three ways with the same picture, saves
// and reloads it, and reports the size it then gives and whether the vector
// picture can still be had: the EMF alone (as OpenDraw does now), a Windows
// metafile whose size OpenDraw states, and both. Reference only: it shows
// whether another way of filling the cache would keep the frame's size.
func cacheExperiment(r *testReport, emf []byte, cx, cy int32) {
	type way struct {
		name    string
		formats []uint16
	}
	for _, w := range []way{
		{"EMF（现在的写法）", []uint16{cfENHMETAFILE}},
		{"WMF（尺寸由本程序给定）", []uint16{cfMETAFILEPICT}},
		{"WMF 在前，另加 EMF", []uint16{cfMETAFILEPICT, cfENHMETAFILE}},
	} {
		name := "缓存实验：" + w.name
		stg, err := memStorage()
		if err != nil {
			r.addStatus(name, checkInfo, false, "%s", err.Error())
			continue
		}
		func() {
			defer comRelease(stg)
			if err := fillCache(stg, emf, cx, cy, w.formats); err != nil {
				r.addStatus(name, checkInfo, false, "%s", err.Error())
				return
			}
			var ps uintptr
			hr, _, _ := procCreateDataCache.Call(0, uintptr(unsafe.Pointer(&clsidOpenDraw)), uintptr(unsafe.Pointer(&iidIPersistStorage)), uintptr(unsafe.Pointer(&ps)))
			if failed(hr) {
				r.addStatus(name, checkInfo, false, "CreateDataCache %s", hrText(hr))
				return
			}
			defer comRelease(ps)
			if hr := comInvoke(comMethod(ps, 6), ps, stg); failed(hr) { // Load
				r.addStatus(name, checkInfo, false, "Load %s", hrText(hr))
				return
			}
			ex, ey, hr := viewExtent(ps)
			// which form the picture can be had in (an EMF, or a Windows
			// metafile with its drawing records): not a verdict on vectors
			vector := "不能以 EMF 取回"
			if ok, _ := cachedEMF(ps); ok {
				vector = "可以 EMF 取回"
			}
			if ok, total, drawing, why := cachedWMF(ps); ok {
				vector += fmt.Sprintf("，可以 WMF 取回（%d 条记录，其中绘图 %d 条）", total, drawing)
			} else {
				vector += "，不能以 WMF 取回（" + why + "）"
			}
			pres := ""
			if p, ok := readOlePres(stg); ok {
				pres = "；缓存流 " + p.Describe()
			}
			if failed(hr) {
				r.addStatus(name, checkInfo, false, "尺寸读不到（%s），%s%s", hrText(hr), vector, pres)
				return
			}
			r.addStatus(name, checkInfo, near(ex, cx) && near(ey, cy), "保存再载入后尺寸 %s（图框 %s），%s%s", sizeText(ex, ey), sizeText(cx, cy), vector, pres)
		}()
	}
}

// fillCache writes the picture into a new data cache on stg in the given formats.
func fillCache(stg uintptr, emf []byte, cx, cy int32, formats []uint16) error {
	var ps uintptr
	hr, _, _ := procCreateDataCache.Call(0, uintptr(unsafe.Pointer(&clsidOpenDraw)), uintptr(unsafe.Pointer(&iidIPersistStorage)), uintptr(unsafe.Pointer(&ps)))
	if failed(hr) {
		return hrErr("CreateDataCache", hr)
	}
	defer comRelease(ps)
	if hr = comInvoke(comMethod(ps, 5), ps, stg); failed(hr) {
		return hrErr("cache InitNew", hr)
	}
	cache, hr := comQuery(ps, &iidIOleCache)
	if failed(hr) {
		return hrErr("IOleCache", hr)
	}
	defer comRelease(cache)
	for _, cf := range formats {
		fe := formatEtc{cf: cf, aspect: dvaspectContent, lindex: -1, tymed: tymedENHMF}
		var med stgMedium
		if cf == cfMETAFILEPICT {
			fe.tymed = tymedMFPICT
			h, err := metafilePict(emf, cx, cy)
			if err != nil {
				return err
			}
			med = stgMedium{tymed: tymedMFPICT, data: h}
		} else {
			h := emfHandle(emf)
			if h == 0 {
				return errNoData
			}
			med = stgMedium{tymed: tymedENHMF, data: h}
		}
		var conn uint32
		if hr = comInvoke(comMethod(cache, 3), cache, uintptr(unsafe.Pointer(&fe)), advfPrimeFirst, uintptr(unsafe.Pointer(&conn))); failed(hr) {
			procReleaseStgMedium.Call(uintptr(unsafe.Pointer(&med)))
			return hrErr("IOleCache::Cache", hr)
		}
		if hr = comInvoke(comMethod(cache, 7), cache, uintptr(unsafe.Pointer(&fe)), uintptr(unsafe.Pointer(&med)), 1); failed(hr) {
			procReleaseStgMedium.Call(uintptr(unsafe.Pointer(&med)))
			return hrErr("IOleCache::SetData", hr)
		}
	}
	if hr = comInvoke(comMethod(ps, 7), ps, stg, 1); failed(hr) {
		return hrErr("cache Save", hr)
	}
	if hr = comInvoke(comMethod(ps, 8), ps, 0); failed(hr) {
		return hrErr("cache SaveCompleted", hr)
	}
	if hr = stgCommit(stg); failed(hr) {
		return hrErr("cache Commit", hr)
	}
	return nil
}
