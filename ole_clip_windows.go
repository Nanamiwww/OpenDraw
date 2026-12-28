//go:build windows

package main

// Ctrl+J: the drawing goes to the clipboard as an OLE object ("Embed
// Source" with its picture), so Word and PowerPoint paste an OpenDraw object
// that a double-click opens here again. The clipboard is flushed at once, so
// the pasted object does not depend on this window staying open.

import (
	"sync/atomic"
	"unsafe"

	"golang.org/x/sys/windows"
)

type clipObject struct {
	stg    uintptr // our object's storage (in memory)
	desc   []byte  // Object Descriptor
	emf    []byte
	cx, cy int32
	frag   []byte // OpenDraw's own fragment format, for pasting back into OpenDraw
}

var clipStorageReleases, clipPreviewReleases atomic.Uint64

func (c *clipObject) release() {
	stg := c.stg
	c.stg = 0
	if len(c.emf) != 0 {
		clipPreviewReleases.Add(1)
	}
	c.emf, c.desc, c.frag = nil, nil, nil
	if stg != 0 {
		comRelease(stg)
		clipStorageReleases.Add(1)
	}
}

func (c *clipObject) formats() []formatEtc {
	fs := []formatEtc{
		{cf: cfEmbedSource, aspect: dvaspectContent, lindex: -1, tymed: tymedISTORAGE},
		{cf: cfObjectDescriptor, aspect: dvaspectContent, lindex: -1, tymed: tymedHGLOBAL},
		pictureFormats[0],
		pictureFormats[1],
	}
	if len(c.frag) > 0 {
		fs = append(fs, formatEtc{cf: cfFragment, aspect: dvaspectContent, lindex: -1, tymed: tymedHGLOBAL})
	}
	return fs
}

func (c *clipObject) getData(fe formatEtc) (stgMedium, uintptr) {
	switch fe.cf {
	case cfEmbedSource:
		dst, err := memStorage()
		if err != nil {
			return stgMedium{}, eOUTOFMEMORY
		}
		if hr := copyStorage(c.stg, dst); failed(hr) {
			comRelease(dst)
			return stgMedium{}, hr
		}
		return stgMedium{tymed: tymedISTORAGE, data: dst}, sOK
	case cfObjectDescriptor:
		return globalMedium(c.desc)
	case cfENHMETAFILE, cfMETAFILEPICT:
		return pictureMedium(fe.cf, c.emf, c.cx, c.cy)
	case cfFragment:
		return globalMedium(append(append([]byte{}, c.frag...), 0))
	}
	return stgMedium{}, dvEFORMATETC
}

func globalMedium(b []byte) (stgMedium, uintptr) {
	h, err := globalFromBytes(b)
	if err != nil {
		return stgMedium{}, eOUTOFMEMORY
	}
	return stgMedium{tymed: tymedHGLOBAL, data: h}, sOK
}

// the clipboard asks for the object's storage to be copied into one it made
func (c *clipObject) getDataHere(fe formatEtc, medium uintptr) uintptr {
	m := *(*stgMedium)(memAt(medium))
	if fe.cf != cfEmbedSource || m.tymed != tymedISTORAGE || m.data == 0 {
		return dvEFORMATETC
	}
	return copyStorage(c.stg, m.data)
}

func (c *clipObject) advise(pfe, advf, sink, pconn uintptr) uintptr { return oleEADVISENOTSUPPORTED }
func (c *clipObject) unadvise(conn uintptr) uintptr                 { return oleENOCONNECTION }
func (c *clipObject) enumAdvise(pp uintptr) uintptr {
	if pp != 0 {
		writePtr(pp, 0)
	}
	return oleEADVISENOTSUPPORTED
}

// buildObjectStorage writes a drawing as an OpenDraw object into a new
// in-memory storage: class, format name, drawing, picture and – when the
// system cache can store it – the picture as the object's presentation.
func buildObjectStorage(doc, emf []byte) (uintptr, error) {
	env, err := makeEnvelope(doc)
	if err != nil {
		return 0, err
	}
	stg, err := memStorage()
	if err != nil {
		return 0, err
	}
	if err := writePresentation(stg, emf); err != nil {
		oleLog("presentation not stored: %v", err) // the container takes the picture from the clipboard instead
	}
	if err := writeObjectStorage(stg, env, emf); err != nil {
		comRelease(stg)
		return 0, err
	}
	if hr := stgCommit(stg); failed(hr) {
		comRelease(stg)
		return 0, hrErr("Commit", hr)
	}
	return stg, nil
}

// copyOleOnSTA puts the object on the clipboard; the calling thread must be
// an OLE thread (sta() or the self-test's own).
func copyOleOnSTA(doc, emf, frag []byte) error {
	emf = smoothOlePreview(emf)
	cx, cy, ok := emfFrame(emf)
	if !ok {
		return pageErrorf("copy.unavailable", "没有可用的图片")
	}
	stg, err := buildObjectStorage(doc, emf)
	if err != nil {
		return err
	}
	c := &clipObject{stg: stg, emf: emf, cx: cx, cy: cy, frag: frag}
	c.desc = objectDescriptor(guidBytesOf(clsidOpenDraw), cx, cy, oleMiscStatus, oleUserType, oleShortType)
	o, err := newComObject(c, []*uintptr{vtDataObject}, [][]windows.GUID{{iidIUnknown, iidIDataObject}}, c.release)
	if err != nil {
		c.release()
		return err
	}
	defer comRelease(o.unknown())
	var hr uintptr
	for i := 0; i < 20; i++ { // another program may hold the clipboard for a moment
		if hr, _, _ = procOleSetClipboard.Call(o.unknown()); uint32(hr) != 0x800401D0 { // CLIPBRD_E_CANT_OPEN
			break
		}
		windowsSleep(25)
	}
	if failed(hr) {
		return hrErr("写入剪贴板", hr)
	}
	// render everything now: the pasted object must not depend on this window
	if hr, _, _ = procOleFlushClipboard.Call(); failed(hr) {
		return hrErr("写入剪贴板", hr)
	}
	oleLog("object copied (%d bytes)", len(doc))
	return nil
}

// copyOle is Ctrl+J.
func copyOle(doc, emf, frag []byte) error {
	t, err := sta()
	if err != nil {
		return err
	}
	return t.call(func() error { return copyOleOnSTA(doc, emf, frag) })
}

func guidBytesOf(g windows.GUID) [16]byte { return *(*[16]byte)(unsafe.Pointer(&g)) }

func windowsSleep(ms uint32) { windows.SleepEx(ms, false) }
