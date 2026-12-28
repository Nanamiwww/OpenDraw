//go:build windows

package main

// The OLE server: when Word or PowerPoint opens an OpenDraw object, COM
// starts "OpenDraw.exe -Embedding"; we register a class factory, the
// container creates the object, hands over its storage and asks to show it.
// The drawing is edited in the normal window. The object distinguishes the
// active storage's last confirmed drawing, the fixed snapshot being offered
// to the container, and the window's working copy. "更新文档" and save-close
// publish a fixed approved snapshot through the container's client site.
// A direct container Save also publishes the
// approved working state responsible for IsDirty; an explicit discard does
// not publish pending working data.

import (
	"bytes"
	"crypto/rand"
	"crypto/sha256"
	"errors"
	"fmt"
	"os"
	"slices"
	"sync"
	"syscall"
	"unsafe"

	"golang.org/x/sys/windows"
)

// embedHost is the window that edits the object (or, in tests, a stand-in).
// Its methods are called on the COM thread and must not block.
type embedHost interface {
	loaded(doc []byte, isNew bool) // the drawing to edit (nil: empty)
	names(hostApp, hostDoc string) // what the container calls itself and the document
	show()                         // the container wants to see the object
	hide()                         // ... no longer
	closed(reason string)          // the object is closed: end the program (reason: closeBy…)
	orphaned()                     // the container let go while the window was open
}

type oleServer struct {
	t      *staThread
	host   embedHost
	cookie uint32
	mu     sync.Mutex
	embed  *oleEmbed
	used   bool
}

var oleSrv *oleServer

// startOLEServer registers the class factory (COM gives a starting server
// 60 seconds to do so).
func startOLEServer(host embedHost) error {
	t, err := sta()
	if err != nil {
		return err
	}
	s := &oleServer{t: t, host: host}
	oleSrv = s
	return t.call(func() error {
		f, err := newComObject(s, []*uintptr{vtClassFactory}, [][]windows.GUID{{iidIUnknown, iidIClassFactory}}, nil)
		if err != nil {
			return err
		}
		defer comRelease(f.unknown()) // registration holds its own reference on success
		hr, _, _ := procCoRegisterClassObject.Call(uintptr(unsafe.Pointer(&clsidOpenDraw)), f.unknown(), clsctxLocalServer, regclsSingleUse, uintptr(unsafe.Pointer(&s.cookie)))
		if failed(hr) {
			return hrErr("CoRegisterClassObject", hr)
		}
		exe, _ := os.Executable()
		oleLog("server started: %s %s", AppVersion, exe) // the probe reads who answered from here
		return nil
	})
}

// revoke takes the class factory back (COM thread).
func (s *oleServer) revoke() {
	if s.cookie != 0 {
		cookie := s.cookie
		s.cookie = 0
		procCoRevokeClassObject.Call(uintptr(cookie))
	}
}

func (s *oleServer) current() *oleEmbed {
	s.mu.Lock()
	defer s.mu.Unlock()
	return s.embed
}

func (s *oleServer) objectCreated() bool {
	s.mu.Lock()
	defer s.mu.Unlock()
	return s.used
}

// ---------------------------------------------------------------- class factory

var vtClassFactory = vtable(5, func(v []uintptr) {
	v[3] = syscall.NewCallback(func(this, outer, riid, ppv uintptr) (ret uintptr) { // CreateInstance
		defer guard(&ret, "CreateInstance")
		if ppv == 0 || riid == 0 {
			return ePOINTER
		}
		writePtr(ppv, 0)
		if outer != 0 {
			return classENOAGGREGATION
		}
		factory := objOf(this)
		if factory == nil {
			return eUNEXPECTED
		}
		s, _ := factory.impl.(*oleServer)
		if s == nil {
			return eUNEXPECTED
		}
		s.mu.Lock()
		used := s.used
		s.mu.Unlock()
		if used {
			return eUNEXPECTED // one object per program (REGCLS_SINGLEUSE)
		}
		faces := [][]windows.GUID{{iidIUnknown, iidIOleObject}, {iidIDataObject}, {iidIPersistStorage, iidIPersist}}
		want := readGUID(riid)
		face := slices.IndexFunc(faces, func(iids []windows.GUID) bool { return slices.Contains(iids, want) })
		if face < 0 {
			return eNOINTERFACE
		}
		e := &oleEmbed{srv: s, host: s.host, cx: oleDefaultExtent, cy: oleDefaultExtent}
		o, err := newComObject(e,
			[]*uintptr{vtOleObject, vtDataObject, vtPersistStorage},
			faces, e.final)
		if err != nil {
			return eOUTOFMEMORY
		}
		e.o = o
		// The requested face owns the initial COM reference. Publish only a
		// fully allocated object that the caller can use.
		s.mu.Lock()
		s.used, s.embed = true, e
		s.mu.Unlock()
		writePtr(ppv, o.faces[face])
		oleLog("object created")
		return sOK
	})
	v[4] = syscall.NewCallback(func(this, lock uintptr) uintptr { return sOK }) // LockServer
})

// ---------------------------------------------------------------- the embedded object

type oleEmbed struct {
	srv  *oleServer
	host embedHost
	o    *comObject

	// container side (COM thread only)
	site          uintptr      // IOleClientSite
	stg           uintptr      // IStorage between InitNew/Load and HandsOffStorage
	oleAH         uintptr      // IOleAdviseHolder
	dataAH        uintptr      // IDataAdviseHolder
	shown         bool         // writes also hold mu for the async sync path
	preview       *oleSnapshot // approved, reversible presentation on the COM thread
	closed        bool
	publishedEdit bool             // a changed working copy reached the site or a host-supplied storage
	persisting    bool             // reject recursive IStorage transitions during calls out
	remnants      []storageRemnant // own failed-cleanup names only, never borrowed storage pointers

	mu                 sync.Mutex      // the drawing; the working copy is also set from the window's goroutines
	active             *committedState // confirmed pair while doc/emf are staged, nil when they are the baseline
	doc                []byte          // committed snapshot offered to the container
	emf                []byte
	cx, cy             int32  // committed picture size (HIMETRIC)
	wdoc               []byte // working copy from the window
	wemf               []byte
	edited             bool // the working copy differs from the committed drawing
	unsaved            bool // the committed drawing is not yet in the container's storage
	storageUncertain   bool // a provider also failed to restore its old streams
	handoffDue         bool // the client has not synchronously confirmed the final transfer
	ended              bool // closing or closed: the window's copies are no longer taken
	closing            bool // a save-close has frozen the last accepted working snapshot
	commits            int  // how often the committed drawing changed
	session            string
	workingRevision    uint64
	workingSeq         uint64
	workingVersioned   bool
	announcedSeq       uint64 // latest committed UI edit, even while its preview is pending
	lastSourceSeq      uint64
	lastSourceHash     [32]byte
	hasSourceSeq       bool
	committedSeq       uint64
	committedVersioned bool

	// the last IPersistStorage::Save: it succeeded, went to our own storage,
	// and saved the committed drawing of that moment (commits)
	saveOK, saveSame bool
	saveAlias        bool // a same-storage Save used a different interface
	saveCommit       int
	handsOff         bool
}

// the committed drawing as of now
type committedState struct {
	doc, emf  []byte
	cx, cy    int32
	unsaved   bool
	sourceSeq uint64
	versioned bool
}

// A payload is immutable after acceptance. Explicit update queues carry this
// value, never a later read of the shared working copy.
type oleSnapshot struct {
	doc, emf            []byte
	revision, sourceSeq uint64
	versioned           bool
}

func (e *oleEmbed) sessionToken() string {
	e.mu.Lock()
	defer e.mu.Unlock()
	if e.session == "" {
		var token [16]byte
		if _, err := rand.Read(token[:]); err != nil {
			return ""
		}
		e.session = fmt.Sprintf("%x", token)
	}
	return e.session
}

func payloadHash(doc, emf []byte) (sum [32]byte) {
	h := sha256.New()
	h.Write(doc)
	h.Write([]byte{0}) // NUL is not an unescaped byte in valid JSON
	h.Write(emf)
	copy(sum[:], h.Sum(nil))
	return
}

// The window announces a committed edit before a potentially slow name
// check, preview or dialog. Save/Close must not publish a superseded
// working copy in this interval. Never block a COM thread on the window.
func (e *oleEmbed) advance(session string, seq uint64) error {
	e.mu.Lock()
	defer e.mu.Unlock()
	if e.ended || e.closing {
		return pageErrorf("object.closing", "对象已经关闭或正在关闭")
	}
	if session == "" || session != e.session || seq == 0 || seq > (1<<53)-1 {
		return pageErrorf("object.session", "对象会话或编辑序号无效")
	}
	// Wails calls can arrive out of order, including after the full payload.
	if seq > e.announcedSeq {
		e.announcedSeq = seq
	}
	return nil
}

func (e *oleEmbed) pendingLocked() bool {
	return e.announcedSeq > e.lastSourceSeq
}

func (e *oleEmbed) checkRevisionLocked(p *EmbedPayload, hash [32]byte) error {
	if e.ended || e.closing {
		return pageErrorf("object.closing", "对象已经关闭或正在关闭")
	}
	if p == nil {
		return nil
	} // internal, trusted legacy/test entry points only
	if p.Session == "" || p.Session != e.session || p.EditSeq == nil || *p.EditSeq > (1<<53)-1 {
		return pageErrorf("object.session", "对象会话或编辑序号无效")
	}
	if *p.EditSeq < e.announcedSeq || e.hasSourceSeq && (*p.EditSeq < e.lastSourceSeq || (*p.EditSeq == e.lastSourceSeq && hash != e.lastSourceHash)) {
		return pageErrorf("object.stale", "对象已有更新的修改，本次旧载荷未写入")
	}
	return nil
}

type oleDelivery uint8

const (
	stageWorking oleDelivery = iota
	syncPreview
	updateObject
)

func (e *oleEmbed) acceptWorking(doc, emf []byte, p *EmbedPayload) (oleSnapshot, error) {
	return e.prepareWorking(doc, emf, p, stageWorking)
}

func (e *oleEmbed) prepareWorking(doc, emf []byte, p *EmbedPayload, action oleDelivery) (oleSnapshot, error) {
	if p != nil {
		metadata := *p
		if p.EditSeq != nil {
			seq := *p.EditSeq
			metadata.EditSeq = &seq
		}
		p = &metadata
	}
	hash := payloadHash(doc, emf)
	e.mu.Lock()
	err := e.checkRevisionLocked(p, hash)
	e.mu.Unlock()
	if err != nil {
		return oleSnapshot{}, err
	}
	// Conversion may take time; recheck after it, before publishing anything.
	doc = bytes.Clone(doc)
	emf = bytes.Clone(smoothOlePreview(emf))
	// Check visibility after conversion. A hidden update and DoVerb's
	// snapshot must have a single order, or a concurrent show can lose it.
	e.mu.Lock()
	if action == stageWorking || !e.shown {
		next, err := e.publishWorkingLocked(doc, emf, p, hash)
		e.mu.Unlock()
		if err == nil && action == updateObject {
			err = e.srv.t.call(func() error { return e.writeBackSnapshot(&next) })
		}
		return next, err
	}
	e.mu.Unlock()
	// Office may capture the page image BEFORE asking IPersistStorage to
	// save. Make the checked working copy and its reversible picture visible
	// in one STA turn. Preparing the metafile above stays off that thread.
	var next oleSnapshot
	err = e.srv.t.call(func() error {
		if writeBackDepth != 0 {
			return pageErrorf("object.busy", "正在写回文档，请稍后再试")
		}
		var publishErr error
		next, publishErr = e.publishWorking(doc, emf, p, hash)
		if publishErr != nil {
			return publishErr
		}
		if action == updateObject {
			return e.writeBackSnapshot(&next)
		}
		e.showWorkingPicture(next)
		return nil
	})
	return next, err
}

func (e *oleEmbed) publishWorking(doc, emf []byte, p *EmbedPayload, hash [32]byte) (oleSnapshot, error) {
	e.mu.Lock()
	defer e.mu.Unlock()
	return e.publishWorkingLocked(doc, emf, p, hash)
}

func (e *oleEmbed) publishWorkingLocked(doc, emf []byte, p *EmbedPayload, hash [32]byte) (oleSnapshot, error) {
	if err := e.checkRevisionLocked(p, hash); err != nil {
		return oleSnapshot{}, err
	}
	if p != nil && e.hasSourceSeq && *p.EditSeq == e.lastSourceSeq {
		return oleSnapshot{e.wdoc, e.wemf, e.workingRevision, e.workingSeq, e.workingVersioned}, nil
	}
	e.workingRevision++
	e.wdoc, e.wemf = doc, emf
	e.workingSeq, e.workingVersioned = 0, p != nil
	if p != nil {
		e.workingSeq = *p.EditSeq
		e.lastSourceSeq, e.lastSourceHash, e.hasSourceSeq = *p.EditSeq, hash, true
	}
	e.edited = !bytes.Equal(e.doc, doc) || !bytes.Equal(e.emf, emf)
	return oleSnapshot{doc, emf, e.workingRevision, e.workingSeq, e.workingVersioned}, nil
}

// The live picture follows a checked working revision, but the stored
// drawing changes only at Save or Update. A discard must restore the
// committed picture even for a container that caches it independently.
// Called only on the COM thread. Do not hold mu during an advise callback.
func (e *oleEmbed) showWorkingPicture(s oleSnapshot) {
	e.mu.Lock()
	ok := !e.ended && !e.closing && !e.pendingLocked() && s.revision == e.workingRevision
	edited := e.edited
	e.mu.Unlock()
	if !ok || e.closed || !e.shown || e.preview != nil && e.preview.revision == s.revision {
		return
	}
	if !edited && e.preview == nil {
		return
	}
	e.preview = nil
	if edited {
		e.preview = &s
	}
	e.signalPicture()
}

func (e *oleEmbed) signalPicture() {
	if e.dataAH == 0 {
		return
	}
	// The sink can release a reference or call us back while copying data.
	holder, unk := e.dataAH, e.o.unknown()
	comAddRef(unk)
	defer comRelease(unk)
	comAddRef(holder)
	defer comRelease(holder)
	comInvoke(comMethod(holder, 6), holder, e.o.faces[1], 0, 0)
}

func (e *oleEmbed) picture() ([]byte, int32, int32) {
	if p := e.preview; p != nil {
		cx, cy, _ := emfFrame(p.emf)
		return pictureOrPlaceholder(p.emf, cx, cy)
	}
	_, emf, cx, cy := e.committed()
	return emf, cx, cy
}

// committed returns the staged pair, which can still await a storage receipt.
func (e *oleEmbed) committed() (doc, emf []byte, cx, cy int32) {
	e.mu.Lock()
	defer e.mu.Unlock()
	emf, cx, cy = pictureOrPlaceholder(e.emf, e.cx, e.cy)
	return e.doc, emf, cx, cy
}

// setWorking stores the window's current drawing and picture; refused once
// the object is closing, so the window never counts an edit the document
// did not get.
func (e *oleEmbed) setWorking(doc, emf []byte) error {
	_, err := e.acceptWorking(doc, emf, nil)
	return err
}

func (e *oleEmbed) markEnded() {
	e.mu.Lock()
	e.ended = true
	e.mu.Unlock()
}

func (e *oleEmbed) hasEdits() bool {
	e.mu.Lock()
	defer e.mu.Unlock()
	return e.edited || e.pendingLocked()
}

// dirty: edits not committed yet, or a committed drawing that has not
// reached the container's storage (e.g. writing back failed, or a new object
// that was never saved)
func (e *oleEmbed) dirty() bool {
	e.mu.Lock()
	defer e.mu.Unlock()
	return e.edited || e.unsaved || e.storageUncertain || e.handoffDue || e.pendingLocked()
}

// commit makes the working copy the drawing the document gets; prev is
// what was committed before.
func (e *oleEmbed) commit() (prev committedState, changed bool, err error) {
	e.mu.Lock()
	defer e.mu.Unlock()
	prev = e.committedStateLocked()
	if e.pendingLocked() {
		return prev, false, pageErrorf("object.busy", "正在写回文档，请稍后再试")
	}
	if !e.edited {
		if e.workingVersioned && (!e.committedVersioned || e.workingSeq > e.committedSeq) {
			e.committedSeq, e.committedVersioned = e.workingSeq, true
		}
		return prev, false, nil
	}
	e.commitLocked(oleSnapshot{e.wdoc, e.wemf, e.workingRevision, e.workingSeq, e.workingVersioned})
	return prev, true, nil
}

func (e *oleEmbed) committedStateLocked() committedState {
	return committedState{e.doc, e.emf, e.cx, e.cy, e.unsaved, e.committedSeq, e.committedVersioned}
}

func (e *oleEmbed) commitLocked(s oleSnapshot) {
	// Retain the active storage's immutable slices and exact extent once,
	// across any number of SaveCopyAs, retries and intervening edits. A
	// blank drawing is a real baseline too. No borrowed IStorage is kept.
	if e.active == nil {
		before := e.committedStateLocked()
		e.active = &before
	}
	e.doc, e.emf = s.doc, s.emf
	e.committedSeq, e.committedVersioned = s.sourceSeq, s.versioned
	if cx, cy, ok := emfFrame(e.emf); ok {
		e.cx, e.cy = cx, cy
	} else {
		e.cx, e.cy = 0, 0 // no picture (an emptied drawing): the placeholder's size
	}
	e.edited = !bytes.Equal(e.doc, e.wdoc) || !bytes.Equal(e.emf, e.wemf)
	e.unsaved = true
	e.commits++
}

func (e *oleEmbed) commitSnapshot(s oleSnapshot) (prev committedState, changed bool, err error) {
	e.mu.Lock()
	defer e.mu.Unlock()
	prev = e.committedStateLocked()
	if e.ended {
		return prev, false, pageErrorf("object.closed", "对象已经关闭")
	}
	if s.versioned && e.committedVersioned && s.sourceSeq < e.committedSeq {
		return prev, false, pageErrorf("object.newer", "对象已提交较新的修改")
	}
	if bytes.Equal(e.doc, s.doc) && bytes.Equal(e.emf, s.emf) {
		if s.versioned {
			e.committedSeq, e.committedVersioned = s.sourceSeq, true
		}
		return prev, false, nil
	}
	e.commitLocked(s)
	return prev, true, nil
}

// rollback undoes a commit whose write-back failed: the document still has
// prev, and the drawing that did not get through is pending again (unless
// the window sent a newer one meanwhile).
func (e *oleEmbed) rollback(prev committedState) {
	e.mu.Lock()
	defer e.mu.Unlock()
	if !e.edited {
		e.wdoc, e.wemf = e.doc, e.emf
	}
	e.restoreCommittedLocked(prev)
}

func (e *oleEmbed) restoreCommittedLocked(prev committedState) {
	e.doc, e.emf, e.cx, e.cy, e.unsaved = prev.doc, prev.emf, prev.cx, prev.cy, prev.unsaved
	e.committedSeq, e.committedVersioned = prev.sourceSeq, prev.versioned
	e.edited = !bytes.Equal(e.doc, e.wdoc) || !bytes.Equal(e.emf, e.wemf)
	if !prev.unsaved {
		e.active = nil
	}
	e.commits++
}

func (e *oleEmbed) ensureHolders() {
	if e.closed {
		return
	}
	if e.oleAH == 0 {
		procCreateOleAdviseHolder.Call(uintptr(unsafe.Pointer(&e.oleAH)))
	}
	if e.dataAH == 0 {
		procCreateDataAdviseHolder.Call(uintptr(unsafe.Pointer(&e.dataAH)))
	}
}

// Hold the outgoing interface until a reentrant callback has returned.
// Never fetch it from e again to balance this reference.
//
//go:uintptrescapes
func callContainer(target uintptr, method int, args ...uintptr) uintptr {
	if target == 0 {
		return ePOINTER
	}
	comAddRef(target)
	defer comRelease(target)
	return comInvoke(comMethod(target, method), append([]uintptr{target}, args...)...)
}

// writeBack commits pending edits and writes them into the document: the
// container's cache fetches the new picture, then the container saves us.
// While it runs, a new Close from the container is asked to retry (see the
// message filter), so it cannot cut the connection under it. If the
// container refuses before persisting, restore the previous picture. Keep
// both a confirmed save and a still-pending receipt intact. COM thread only.
func (e *oleEmbed) writeBack() error {
	return e.writeBackSnapshot(nil)
}

func (e *oleEmbed) writeBackSnapshot(snapshot *oleSnapshot) error {
	if writeBackDepth > 0 {
		return pageErrorf("object.busy", "正在写回文档，请稍后再试")
	}
	if e.closed {
		return pageErrorf("object.closed", "对象已经关闭")
	}
	if e.site == 0 {
		return pageErrorf("object.unlinked", "没有连着文档")
	}
	e.mu.Lock()
	storageBusy := e.saveOK || e.handsOff
	e.mu.Unlock()
	if storageBusy || e.persisting {
		return pageErrorf("object.saving", "文档正在完成保存，请稍后更新")
	}
	writeBackDepth++
	defer func() { writeBackDepth-- }()
	if e.o.retain() == 0 {
		return errNoObject
	}
	defer e.o.release()
	site := e.site
	comAddRef(site) // ours for the call, whatever happens to e.site meanwhile
	defer comRelease(site)
	var prev committedState
	var changed bool
	var err error
	if snapshot == nil {
		prev, changed, err = e.commit()
	} else {
		prev, changed, err = e.commitSnapshot(*snapshot)
	}
	if err != nil {
		return err
	}
	e.mu.Lock()
	at := e.commits
	e.mu.Unlock()
	e.preview = nil
	e.signalPicture()
	// SaveObject is synchronous. A successful result is specifically S_OK.
	// A new snapshot also needs SaveCompleted for the active storage. The
	// same already-acknowledged snapshot need not be persisted a second time.
	hr := uintptr(eUNEXPECTED)
	if !e.closed && e.site == site {
		hr = comInvoke(comMethod(site, 3), site)
	}
	e.mu.Lock()
	pending := e.saveOK && e.saveCommit == at
	confirmed := e.commits == at && !e.unsaved && !e.storageUncertain && !e.saveOK && !e.handsOff
	detached := e.closed || e.site != site
	accepted := uint32(hr) == sOK && confirmed && !detached
	// An unpersisted edit already remains dirty after rollback. A separate
	// receipt is required only if the client refused after storage accepted
	// the data (or while its acknowledgement was still pending).
	if accepted {
		e.handoffDue = false
	} else if confirmed || pending {
		e.handoffDue = true
	}
	e.mu.Unlock()
	if !accepted {
		oleLog("SaveObject 0x%08X confirmed=%v pending=%v detached=%v", uint32(hr), confirmed, pending, detached)
		// Do not roll a confirmed store (or its pending NoScribble receipt)
		// back in memory merely because the *outer* handoff failed.
		if changed && !confirmed && !pending {
			e.rollback(prev)
			e.signalPicture()
		}
		if detached {
			return pageErrorf("object.unlinked", "没有连着文档")
		}
		if !failed(hr) {
			hr = eFAIL
		}
		return hrErr("写回文档", hr)
	}
	if e.oleAH != 0 {
		callContainer(e.oleAH, 7) // SendOnSave
	}
	if changed {
		e.publishedEdit = true
	}
	oleLog("written back")
	return nil
}

// writeBackDepth > 0 while a write-back is running (COM thread only)
var writeBackDepth int

const rpcEServerCallRetryLater = 0x8001010A

// why the object closed
const (
	closeByWindow  = "page"      // the window ended editing (it already knows the outcome)
	closeSaved     = "saved"     // the container closed it; pending edits were written back
	closeDiscarded = "discarded" // the container closed it without the pending edits
)

// A direct Save may have retired the reversible preview even when only a
// copy was written. Select one final pair before either kind of data advise
// can reenter GetData/GetExtent. Called on the COM thread after marking the
// object closed, with its own references held until shutdown finishes.
func (e *oleEmbed) finishPresentation() bool {
	notify := e.preview != nil
	e.preview = nil
	e.mu.Lock()
	e.ended = true
	active := e.active
	e.active = nil
	pendingSame := e.saveOK && e.saveSame && !e.handsOff && e.stg != 0
	doc, emf := e.doc, e.emf
	e.mu.Unlock()
	if active == nil {
		return notify
	}
	// A direct-mode in-place write can already be visible if a host
	// discards before SaveCompleted. Verify both streams read-only; do
	// not promote a copy, assume transaction commit, or clear IsDirty.
	if pendingSame && directStorage(e.stg) && verifyStoragePair(e.stg, doc, emf) == nil {
		return notify
	}
	e.mu.Lock()
	e.restoreCommittedLocked(*active)
	e.mu.Unlock()
	return true
}

// shutdown tells the container the object is closed and lets go of it.
// COM thread only.
func (e *oleEmbed) shutdown(reason string) {
	if e.closed {
		return
	}
	// OnShowWindow and the advise callbacks can release the container's
	// last reference. Keep our interfaces callable until disconnect and
	// local cleanup have both finished.
	unk := e.o.unknown()
	comAddRef(unk)
	defer comRelease(unk)
	e.closed = true
	if e.finishPresentation() {
		e.signalPicture()
	}
	if e.dataAH != 0 {
		callContainer(e.dataAH, 6, e.o.faces[1], 0, advfDataOnStop) // last picture for ADVF_DATAONSTOP sinks
	}
	if e.shown && e.site != 0 {
		callContainer(e.site, 7, 0) // OnShowWindow(FALSE)
	}
	if e.oleAH != 0 {
		callContainer(e.oleAH, 8) // SendOnClose
	}
	e.srv.revoke()
	procCoDisconnectObject.Call(unk, 0)
	e.releaseContainer()
	oleLog("closed (%s)", reason)
	e.host.closed(reason)
}

func (e *oleEmbed) releaseContainer() {
	site, stg, ole, data := e.site, e.stg, e.oleAH, e.dataAH
	e.site, e.stg, e.oleAH, e.dataAH = 0, 0, 0, 0
	comRelease(site)
	comRelease(stg)
	comRelease(ole)
	comRelease(data)
}

// final runs when the last reference is gone.
func (e *oleEmbed) final() {
	oleLog("object released")
	if e.closed {
		return
	}
	e.closed = true
	e.markEnded()
	e.releaseContainer()
	e.srv.revoke()
	if e.shown {
		e.host.orphaned()
		return
	}
	e.host.closed(closeByWindow)
}

func embedOf(this uintptr) *oleEmbed {
	o := objOf(this)
	if o == nil {
		return nil
	}
	e, _ := o.impl.(*oleEmbed)
	return e
}

// ---------------------------------------------------------------- IOleObject

const (
	verbOpen1           = 1 // our "打开" verb
	verbHide            = -3
	verbUIActivate      = -4
	verbInPlaceActivate = -5
	verbDiscardUndo     = -6
)

var vtOleObject = vtable(24, func(v []uintptr) {
	v[3] = syscall.NewCallback(func(this, site uintptr) (ret uintptr) { // SetClientSite
		defer guard(&ret, "SetClientSite")
		e := embedOf(this)
		if e == nil || e.closed && site != 0 || e.o.retain() == 0 {
			return eUNEXPECTED
		}
		defer e.o.release()
		comAddRef(site)
		if e.closed && site != 0 {
			comRelease(site)
			return eUNEXPECTED
		}
		old := e.site
		e.site = site
		comRelease(old)
		return sOK
	})
	v[4] = syscall.NewCallback(func(this, pp uintptr) (ret uintptr) { // GetClientSite
		defer guard(&ret, "GetClientSite")
		e := embedOf(this)
		if e == nil || pp == 0 {
			return ePOINTER
		}
		site := e.site
		comAddRef(site)
		writePtr(pp, site)
		return sOK
	})
	v[5] = syscall.NewCallback(func(this, app, obj uintptr) (ret uintptr) { // SetHostNames
		defer guard(&ret, "SetHostNames")
		e := embedOf(this)
		if e == nil {
			return eUNEXPECTED
		}
		e.host.names(utf16At(app), utf16At(obj))
		return sOK
	})
	v[6] = syscall.NewCallback(func(this, opt uintptr) (ret uintptr) { // Close
		defer guard(&ret, "Close")
		e := embedOf(this)
		if e == nil {
			return eUNEXPECTED
		}
		if writeBackDepth > 0 || e.persisting {
			return rpcEServerCallRetryLater
		}
		oleLog("Close(%d)", uint32(opt))
		if e.closed {
			return sOK
		}
		e.mu.Lock()
		if uint32(opt) != oleCloseNoSave && e.pendingLocked() {
			e.mu.Unlock()
			return eFAIL // keep the object open and accept the pending revision
		}
		e.closing = true // freeze the accepted state while save/close runs
		e.mu.Unlock()
		// "saved" only when the document has everything the window had
		// (the window then drops its backup copies)
		reason := closeSaved
		if e.dirty() {
			if uint32(opt) == oleCloseNoSave {
				reason = closeDiscarded
			} else if err := e.writeBack(); err != nil {
				oleLog("Close: %v", err)
				e.mu.Lock()
				e.closing = false
				e.mu.Unlock()
				return eFAIL // a requested save is not permission to discard
			}
		}
		e.markEnded() // no more copies from the window ...
		if e.hasEdits() {
			reason = closeDiscarded // ... and one that arrived during the write-back did not get in
		}
		e.shutdown(reason)
		return sOK
	})
	v[7] = syscall.NewCallback(func(this, which, pmk uintptr) uintptr { return sOK }) // SetMoniker
	v[8] = syscall.NewCallback(func(this, assign, which, ppmk uintptr) uintptr {      // GetMoniker
		if ppmk != 0 {
			writePtr(ppmk, 0)
		}
		return eNOTIMPL
	})
	v[9] = syscall.NewCallback(func(this, data, creation, reserved uintptr) uintptr { return eNOTIMPL }) // InitFromData
	v[10] = syscall.NewCallback(func(this, reserved, pp uintptr) uintptr {                               // GetClipboardData
		if pp != 0 {
			writePtr(pp, 0)
		}
		return eNOTIMPL
	})
	v[11] = syscall.NewCallback(func(this, verb, msg, site, lindex, hwnd, rect uintptr) (ret uintptr) { // DoVerb
		defer guard(&ret, "DoVerb")
		e := embedOf(this)
		if e == nil {
			return eUNEXPECTED
		}
		vb := int32(uint32(verb))
		oleLog("DoVerb(%d)", vb)
		if e.closed || e.o.retain() == 0 {
			return eUNEXPECTED
		}
		defer e.o.release()
		if e.site == 0 && site != 0 {
			comAddRef(site)
			if e.closed || e.site != 0 {
				comRelease(site)
				if e.closed {
					return eUNEXPECTED
				}
			} else {
				e.site = site
			}
		}
		switch {
		case vb == verbHide:
			if e.shown {
				e.mu.Lock()
				e.shown = false
				e.mu.Unlock()
				e.host.hide()
				if e.site != 0 {
					callContainer(e.site, 7, 0) // OnShowWindow(FALSE)
				}
			}
			return sOK
		case vb == verbDiscardUndo:
			return sOK
		case vb == verbUIActivate || vb == verbInPlaceActivate:
			return eNOTIMPL // no in-place editing: the container opens the object instead
		case vb < verbDiscardUndo:
			return eNOTIMPL
		}
		// primary, "打开", show, open: edit in our own window
		e.mu.Lock()
		e.shown = true
		next := oleSnapshot{e.wdoc, e.wemf, e.workingRevision, e.workingSeq, e.workingVersioned}
		e.mu.Unlock()
		e.host.show()
		e.showWorkingPicture(next)
		if current := e.site; current != 0 && !e.closed && e.shown {
			comAddRef(current)
			defer comRelease(current)
			comInvoke(comMethod(current, 6), current) // ShowObject
			if current == e.site && !e.closed && e.shown {
				comInvoke(comMethod(current, 7), current, 1) // OnShowWindow(TRUE)
			}
		}
		if vb > verbOpen1 {
			return oleobjSINVALIDVERB // did the primary verb instead
		}
		return sOK
	})
	v[12] = syscall.NewCallback(func(this, pp uintptr) uintptr { // EnumVerbs: from the registry
		if pp != 0 {
			writePtr(pp, 0)
		}
		return oleSUSEREG
	})
	v[13] = syscall.NewCallback(func(this uintptr) uintptr { return sOK }) // Update
	v[14] = syscall.NewCallback(func(this uintptr) uintptr { return sOK }) // IsUpToDate
	v[15] = syscall.NewCallback(func(this, p uintptr) uintptr {            // GetUserClassID
		if p == 0 {
			return ePOINTER
		}
		writeGUID(p, clsidOpenDraw)
		return sOK
	})
	v[16] = syscall.NewCallback(func(this, form, pp uintptr) uintptr { // GetUserType: from the registry
		if pp != 0 {
			writePtr(pp, 0)
		}
		return oleSUSEREG
	})
	// SetExtent: the size is the drawing's own (fixed); the container scales the picture
	v[17] = syscall.NewCallback(func(this, aspect, psizel uintptr) uintptr { return eFAIL })
	v[18] = syscall.NewCallback(func(this, aspect, psizel uintptr) (ret uintptr) { // GetExtent
		defer guard(&ret, "GetExtent")
		e := embedOf(this)
		if e == nil || psizel == 0 {
			return ePOINTER
		}
		if uint32(aspect) != dvaspectContent {
			return eINVALIDARG
		}
		_, cx, cy := e.picture()
		writeU32(psizel, uint32(cx))
		writeU32(psizel+4, uint32(cy))
		return sOK
	})
	v[19] = syscall.NewCallback(func(this, sink, pconn uintptr) (ret uintptr) { // Advise
		defer guard(&ret, "Advise")
		e := embedOf(this)
		if e == nil {
			return eUNEXPECTED
		}
		e.ensureHolders()
		if e.oleAH == 0 {
			return eOUTOFMEMORY
		}
		return callContainer(e.oleAH, 3, sink, pconn)
	})
	v[20] = syscall.NewCallback(func(this, conn uintptr) (ret uintptr) { // Unadvise
		defer guard(&ret, "Unadvise")
		e := embedOf(this)
		if e == nil || e.oleAH == 0 {
			return oleENOCONNECTION
		}
		return callContainer(e.oleAH, 4, conn)
	})
	v[21] = syscall.NewCallback(func(this, pp uintptr) (ret uintptr) { // EnumAdvise
		defer guard(&ret, "EnumAdvise")
		e := embedOf(this)
		if e == nil || e.oleAH == 0 {
			if pp != 0 {
				writePtr(pp, 0)
			}
			return eNOTIMPL
		}
		return callContainer(e.oleAH, 5, pp)
	})
	v[22] = syscall.NewCallback(func(this, aspect, pstatus uintptr) uintptr { // GetMiscStatus
		if pstatus == 0 {
			return ePOINTER
		}
		writeU32(pstatus, oleMiscStatus)
		return sOK
	})
	v[23] = syscall.NewCallback(func(this, pal uintptr) uintptr { return eNOTIMPL }) // SetColorScheme
})

// ---------------------------------------------------------------- IPersistStorage

func verifyStoragePair(stg uintptr, doc, emf []byte) error {
	env, err := makeEnvelope(doc)
	if err != nil {
		return err
	}
	if err := (storageImage{env, true}).verify(stg, oleStreamDoc); err != nil {
		return err
	}
	return (storageImage{emf, len(emf) > 0}).verify(stg, oleStreamEMF)
}

var vtPersistStorage = vtable(10, func(v []uintptr) {
	v[3] = syscall.NewCallback(func(this, p uintptr) uintptr { // GetClassID
		if p == 0 {
			return ePOINTER
		}
		writeGUID(p, clsidOpenDraw)
		return sOK
	})
	v[4] = syscall.NewCallback(func(this uintptr) (ret uintptr) { // IsDirty
		defer guard(&ret, "IsDirty")
		if e := embedOf(this); e != nil {
			if e.dirty() {
				return sOK
			}
		}
		return sFALSE
	})
	v[5] = syscall.NewCallback(func(this, stg uintptr) (ret uintptr) { // InitNew
		defer guard(&ret, "InitNew")
		if stg == 0 {
			return eINVALIDARG
		}
		e := embedOf(this)
		if e == nil || e.closed || e.persisting {
			return eUNEXPECTED
		}
		if e.stg != 0 || e.handsOff {
			return coEALREADYINITIALIZED
		}
		if e.o.retain() == 0 {
			return eUNEXPECTED
		}
		defer e.o.release()
		e.persisting = true
		defer func() { e.persisting = false }()
		comAddRef(stg)
		e.stg = stg
		e.mu.Lock()
		e.unsaved = true // the storage has none of our data yet
		e.mu.Unlock()
		e.ensureHolders()
		oleLog("InitNew")
		e.host.loaded(nil, true)
		return sOK
	})
	v[6] = syscall.NewCallback(func(this, stg uintptr) (ret uintptr) { // Load
		defer guard(&ret, "Load")
		if stg == 0 {
			return eINVALIDARG
		}
		e := embedOf(this)
		if e == nil || e.closed || e.persisting {
			return eUNEXPECTED
		}
		if e.stg != 0 || e.handsOff {
			return coEALREADYINITIALIZED
		}
		if e.o.retain() == 0 {
			return eUNEXPECTED
		}
		defer e.o.release()
		e.persisting = true
		defer func() { e.persisting = false }()
		doc, emf, err := readObjectStorage(stg)
		if err != nil {
			// never open an empty drawing in place of one we could not read
			oleLog("Load failed: %v", err)
			return eFAIL
		}
		comAddRef(stg)
		e.stg = stg
		e.mu.Lock()
		e.doc, e.emf = doc, emf
		e.cx, e.cy, _ = emfFrame(emf)
		e.mu.Unlock()
		e.ensureHolders()
		oleLog("Load (%d bytes)", len(doc))
		e.host.loaded(doc, false)
		return sOK
	})
	v[7] = syscall.NewCallback(func(this, stg, same uintptr) (ret uintptr) { // Save
		defer guard(&ret, "Save")
		e := embedOf(this)
		if e == nil || stg == 0 || e.closed || e.persisting {
			return eUNEXPECTED
		}
		e.mu.Lock()
		storageBusy := e.saveOK || e.handsOff
		e.mu.Unlock()
		if storageBusy {
			return eUNEXPECTED
		} // NoScribble/HandsOff: do not overwrite a pending Save receipt
		if e.o.retain() == 0 {
			return eUNEXPECTED
		}
		defer e.o.release()
		e.persisting = true
		defer func() { e.persisting = false }()
		// A direct host Save must persist the approved working copy that made
		// IsDirty true. A nested SaveObject during explicit write-back must
		// keep that operation's fixed committed snapshot, even if a later
		// automatic sync arrived meanwhile.
		outerWrite := writeBackDepth > 0
		writeBackDepth++
		defer func() { writeBackDepth-- }()
		var prev committedState
		var changed bool
		if !outerWrite {
			var err error
			if prev, changed, err = e.commit(); err != nil {
				return eFAIL // no stale storage, SaveCompleted receipt or preview
			}
		}
		e.mu.Lock()
		e.saveOK, e.saveSame, e.saveAlias = false, false, false
		// (the drawing's own picture, none for an empty drawing: the
		// placeholder is what GetData hands the container's cache, it is
		// never stored as if it were a drawing)
		doc, emf, at := e.doc, e.emf, e.commits
		e.mu.Unlock()
		if changed || e.preview != nil {
			e.preview = nil
			e.signalPicture()
		}
		env, err := makeEnvelope(doc)
		if err == nil {
			err = saveObjectStorage(stg, env, emf, &e.remnants)
		}
		if err != nil {
			oleLog("Save: %v", err)
			if errors.Is(err, errStorageRecovery) {
				e.mu.Lock()
				e.storageUncertain = true
				e.mu.Unlock()
			}
			if changed {
				e.rollback(prev)
				e.signalPicture()
			}
			var cause hrError
			if !errors.Is(err, errStorageRecovery) && errors.As(err, &cause) && uint32(cause.hr) == stgEMediumFull {
				return stgEMediumFull
			}
			return eFAIL
		}
		e.mu.Lock()
		e.saveOK, e.saveSame, e.saveCommit = true, uint32(same) != 0, at
		e.saveAlias = e.saveSame && stg != e.stg
		e.mu.Unlock()
		if changed {
			e.publishedEdit = true // a direct host Save committed the working copy
		}
		oleLog("Save (%d bytes)", len(doc))
		return sOK
	})
	v[8] = syscall.NewCallback(func(this, stgNew uintptr) (ret uintptr) { // SaveCompleted
		defer guard(&ret, "SaveCompleted")
		e := embedOf(this)
		if e == nil || e.closed || e.persisting {
			return eUNEXPECTED
		}
		e.mu.Lock()
		pending, handsOff := e.saveOK, e.handsOff
		same, alias, doc, emf := e.saveSame, e.saveAlias, e.doc, e.emf
		e.mu.Unlock()
		if handsOff && stgNew == 0 {
			return eINVALIDARG
		}
		if !pending && !handsOff {
			return eUNEXPECTED
		}
		if e.o.retain() == 0 {
			return eUNEXPECTED
		}
		defer e.o.release()
		e.persisting = true
		defer func() { e.persisting = false }()
		// A successful Save As may be followed by a fresh interface on
		// the same bytes. Validate the actual destination before switching
		// or clearing dirty. Do not pin a borrowed IStorage across HandsOff.
		if pending && (stgNew != 0 || same && (alias || !directStorage(e.stg))) {
			target := stgNew
			if target == 0 {
				target = e.stg
			}
			if target == 0 || comMethod(target, 4) == 0 {
				return eINVALIDARG
			}
			if err := verifyStoragePair(target, doc, emf); err != nil {
				oleLog("SaveCompleted: target verification failed: %v", err)
				return eFAIL
			}
		}
		var old uintptr
		if stgNew != 0 {
			comAddRef(stgNew)
			old = e.stg
			e.stg = stgNew
		}
		// up to date when the last Save went into our own storage (or we now
		// use the one it went into) and nothing was committed since; a copy
		// saved elsewhere leaves our storage behind
		e.mu.Lock()
		if e.saveOK && (stgNew != 0 || e.saveSame) && e.commits == e.saveCommit {
			e.unsaved = false
			e.storageUncertain = false
			e.active = nil // the staged drawing and picture now form the active baseline
		}
		e.saveOK, e.saveSame, e.saveAlias = false, false, false
		e.handsOff = false
		e.mu.Unlock()
		comRelease(old)
		return sOK
	})
	v[9] = syscall.NewCallback(func(this uintptr) (ret uintptr) { // HandsOffStorage
		defer guard(&ret, "HandsOffStorage")
		e := embedOf(this)
		if e == nil || e.closed || e.persisting || e.o.retain() == 0 {
			return eUNEXPECTED
		}
		defer e.o.release()
		e.persisting = true
		defer func() { e.persisting = false }()
		old := e.stg
		e.stg = 0
		e.mu.Lock()
		e.handsOff = true
		e.mu.Unlock()
		comRelease(old)
		return sOK
	})
})

// ---------------------------------------------------------------- IDataObject (shared)

// dataSource is what an IDataObject of ours offers: the embedded object, or
// the clipboard object made by Ctrl+J.
type dataSource interface {
	formats() []formatEtc
	getData(fe formatEtc) (stgMedium, uintptr)
	getDataHere(fe formatEtc, medium uintptr) uintptr
	advise(pfe, advf, sink, pconn uintptr) uintptr
	unadvise(conn uintptr) uintptr
	enumAdvise(pp uintptr) uintptr
}

func dataOf(this uintptr) dataSource {
	o := objOf(this)
	if o == nil {
		return nil
	}
	d, _ := o.impl.(dataSource)
	return d
}

func formatOffered(d dataSource, fe formatEtc) uintptr {
	if fe.aspect != dvaspectContent {
		return dvEFORMATETC
	}
	for _, f := range d.formats() {
		if f.cf == fe.cf {
			if fe.tymed&f.tymed == 0 {
				return dvETYMED
			}
			return sOK
		}
	}
	return dvEFORMATETC
}

var vtDataObject = vtable(12, func(v []uintptr) {
	v[3] = syscall.NewCallback(func(this, pfe, pmed uintptr) (ret uintptr) { // GetData
		defer guard(&ret, "GetData")
		d := dataOf(this)
		if d == nil || pfe == 0 || pmed == 0 {
			return eINVALIDARG
		}
		fe := readFormatEtc(pfe)
		if hr := formatOffered(d, fe); hr != sOK {
			return hr
		}
		m, hr := d.getData(fe)
		if failed(hr) {
			return hr
		}
		writeMedium(pmed, m)
		return sOK
	})
	v[4] = syscall.NewCallback(func(this, pfe, pmed uintptr) (ret uintptr) { // GetDataHere
		defer guard(&ret, "GetDataHere")
		d := dataOf(this)
		if d == nil || pfe == 0 || pmed == 0 {
			return eINVALIDARG
		}
		fe := readFormatEtc(pfe)
		if hr := formatOffered(d, fe); hr != sOK {
			return hr
		}
		return d.getDataHere(fe, pmed)
	})
	v[5] = syscall.NewCallback(func(this, pfe uintptr) (ret uintptr) { // QueryGetData
		defer guard(&ret, "QueryGetData")
		d := dataOf(this)
		if d == nil || pfe == 0 {
			return eINVALIDARG
		}
		return formatOffered(d, readFormatEtc(pfe))
	})
	v[6] = syscall.NewCallback(func(this, in, out uintptr) uintptr { // GetCanonicalFormatEtc
		if out != 0 {
			writePtr(out+ptrSize, 0) // ptd = NULL
		}
		return dataSSAMEFORMATETC
	})
	v[7] = syscall.NewCallback(func(this, pfe, pmed, release uintptr) uintptr { return eNOTIMPL }) // SetData
	v[8] = syscall.NewCallback(func(this, dir, pp uintptr) (ret uintptr) {                         // EnumFormatEtc
		defer guard(&ret, "EnumFormatEtc")
		d := dataOf(this)
		if d == nil || pp == 0 {
			return eINVALIDARG
		}
		writePtr(pp, 0)
		if uint32(dir) != datadirGet {
			return eNOTIMPL
		}
		fs := d.formats()
		r, _, _ := procSHCreateStdEnumFmtEtc.Call(uintptr(len(fs)), uintptr(unsafe.Pointer(&fs[0])), pp)
		return r
	})
	v[9] = syscall.NewCallback(func(this, pfe, advf, sink, pconn uintptr) (ret uintptr) { // DAdvise
		defer guard(&ret, "DAdvise")
		d := dataOf(this)
		if d == nil {
			return eUNEXPECTED
		}
		return d.advise(pfe, advf, sink, pconn)
	})
	v[10] = syscall.NewCallback(func(this, conn uintptr) (ret uintptr) { // DUnadvise
		defer guard(&ret, "DUnadvise")
		d := dataOf(this)
		if d == nil {
			return eUNEXPECTED
		}
		return d.unadvise(conn)
	})
	v[11] = syscall.NewCallback(func(this, pp uintptr) (ret uintptr) { // EnumDAdvise
		defer guard(&ret, "EnumDAdvise")
		d := dataOf(this)
		if d == nil {
			return eUNEXPECTED
		}
		return d.enumAdvise(pp)
	})
})

// The picture: the enhanced metafile first (the vector picture the container
// should cache), a converted Windows metafile for containers that only take
// that.
var pictureFormats = []formatEtc{
	{cf: cfENHMETAFILE, aspect: dvaspectContent, lindex: -1, tymed: tymedENHMF},
	{cf: cfMETAFILEPICT, aspect: dvaspectContent, lindex: -1, tymed: tymedMFPICT},
}

func (e *oleEmbed) formats() []formatEtc { return pictureFormats }

func (e *oleEmbed) getData(fe formatEtc) (stgMedium, uintptr) {
	emf, cx, cy := e.picture()
	return pictureMedium(fe.cf, emf, cx, cy)
}

func pictureMedium(cf uint16, emf []byte, cx, cy int32) (stgMedium, uintptr) {
	switch cf {
	case cfENHMETAFILE:
		if h := emfHandle(emf); h != 0 {
			return stgMedium{tymed: tymedENHMF, data: h}, sOK
		}
	case cfMETAFILEPICT:
		if h, err := metafilePict(emf, cx, cy); err == nil {
			return stgMedium{tymed: tymedMFPICT, data: h}, sOK
		}
	default:
		return stgMedium{}, dvEFORMATETC
	}
	return stgMedium{}, oleEBLANK
}

func (e *oleEmbed) getDataHere(fe formatEtc, medium uintptr) uintptr { return eNOTIMPL }

func (e *oleEmbed) advise(pfe, advf, sink, pconn uintptr) uintptr {
	e.ensureHolders()
	if e.dataAH == 0 {
		return eOUTOFMEMORY
	}
	if pfe != 0 {
		if fe := readFormatEtc(pfe); fe.cf == 0 && fe.aspect == dvaspectContent {
			// a cache asking for "any picture" of the content: give it the vector one
			fe.cf, fe.tymed = cfENHMETAFILE, tymedENHMF
			return callContainer(e.dataAH, 3, e.o.faces[1], uintptr(unsafe.Pointer(&fe)), advf, sink, pconn)
		}
	}
	return callContainer(e.dataAH, 3, e.o.faces[1], pfe, advf, sink, pconn)
}

func (e *oleEmbed) unadvise(conn uintptr) uintptr {
	if e.dataAH == 0 {
		return oleENOCONNECTION
	}
	return callContainer(e.dataAH, 4, conn)
}

func (e *oleEmbed) enumAdvise(pp uintptr) uintptr {
	if e.dataAH == 0 {
		if pp != 0 {
			writePtr(pp, 0)
		}
		return eNOTIMPL
	}
	return callContainer(e.dataAH, 5, pp)
}

// ---------------------------------------------------------------- from the window

var errNoObject = pageErrorf("object.none", "没有正在编辑的对象")

// oleSync keeps the object's working copy up to date while editing, so a
// close requested by the container can write back the latest state.
func oleSync(doc, emf []byte) error {
	s := oleSrv
	if s == nil || s.current() == nil {
		return errNoObject
	}
	return s.current().setWorking(doc, emf)
}

// oleUpdate writes the drawing back into the document now (更新文档).
func oleUpdate(doc, emf []byte) error {
	s := oleSrv
	if s == nil || s.current() == nil {
		return errNoObject
	}
	e := s.current()
	snapshot, err := e.acceptWorking(doc, emf, nil)
	if err != nil {
		return err
	}
	return s.t.call(func() error { return e.writeBackSnapshot(&snapshot) })
}

func oleSyncRevision(doc, emf []byte, p EmbedPayload) error {
	s := oleSrv
	if s == nil || s.current() == nil {
		return errNoObject
	}
	_, err := s.current().prepareWorking(doc, emf, &p, syncPreview)
	return err
}

func oleUpdateRevision(doc, emf []byte, p EmbedPayload) error {
	s := oleSrv
	if s == nil || s.current() == nil {
		return errNoObject
	}
	_, err := s.current().prepareWorking(doc, emf, &p, updateObject)
	return err
}

// oleFinish ends editing; with save, pending edits are written back first.
// If writing back fails the object stays open, so nothing is lost.
func oleFinish(save bool) error {
	s := oleSrv
	if s == nil || s.current() == nil {
		return nil
	}
	e := s.current()
	return s.t.call(func() error { return e.finishFromWindow(save) })
}

func (e *oleEmbed) finishFromWindow(save bool) error {
	if e.closed {
		return nil
	}
	if writeBackDepth != 0 || e.persisting {
		return pageErrorf("object.busy", "正在写回文档，请稍后再试")
	}
	unk := e.o.unknown()
	comAddRef(unk)
	defer comRelease(unk)
	e.mu.Lock()
	if save && e.pendingLocked() {
		e.mu.Unlock()
		return pageErrorf("object.busy", "正在写回文档，请稍后再试")
	}
	e.closing = true
	// SaveCompleted acknowledges the embedded storage. At the end of an
	// edited session, ask the container to take the final drawing and
	// presentation together before we send the stop/close notifications.
	askAgain := save && e.publishedEdit && !e.edited
	e.mu.Unlock()
	if save && (askAgain || e.dirty()) {
		if err := e.writeBack(); err != nil {
			e.mu.Lock()
			e.closing = false
			e.mu.Unlock()
			return err
		}
	}
	e.shutdown(closeByWindow)
	return nil
}
