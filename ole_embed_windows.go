//go:build windows

package main

// Started by Word / PowerPoint ("-Embedding"): the COM server comes up first
// (it must register within 60 seconds); the window – the slow part – only
// starts once the container asks to show the object. Objects the container
// merely runs (e.g. to refresh a picture) never open a window.

import (
	"context"
	"sync"
	"time"

	"github.com/wailsapp/wails/v2/pkg/runtime"
)

type wailsHost struct {
	app       *App
	mu        sync.Mutex
	info      EmbedInfo
	wantShown bool
	pageReady bool
	ended     bool            // the object is closed
	ctx       context.Context // set once the window runs
	showCh    chan struct{}
	exitCh    chan struct{}
	showOnce  sync.Once
	exitOnce  sync.Once
	quitOnce  sync.Once
}

func (h *wailsHost) quit() { h.quitOnce.Do(func() { go h.app.quitNow() }) }

var embedHostW *wailsHost

func (h *wailsHost) context() context.Context {
	h.mu.Lock()
	defer h.mu.Unlock()
	return h.ctx
}

// notify tells the page to fetch the state again (EmbedState).
func (h *wailsHost) notify() {
	if ctx := h.context(); ctx != nil {
		go runtime.EventsEmit(ctx, "embed:state")
	}
}

func (h *wailsHost) loaded(doc []byte, isNew bool) {
	h.mu.Lock()
	h.info.Doc, h.info.IsNew = string(doc), isNew
	h.mu.Unlock()
	h.notify()
}

func (h *wailsHost) names(app, doc string) {
	h.mu.Lock()
	h.info.HostApp, h.info.HostDoc = app, doc
	h.mu.Unlock()
	h.notify()
}

func (h *wailsHost) show() {
	h.mu.Lock()
	if h.ended {
		h.mu.Unlock()
		return
	}
	hostDoc, doc := h.info.HostDoc, h.info.Doc
	h.mu.Unlock()
	if h.diagnosticEdit(hostDoc, doc) {
		return
	}
	h.mu.Lock()
	h.wantShown = true
	ready, ctx := h.pageReady, h.ctx
	h.mu.Unlock()
	h.showOnce.Do(func() { close(h.showCh) })
	if ready && ctx != nil {
		go runtime.WindowShow(ctx) // also brings it to the front
	}
}

func (h *wailsHost) hide() {
	h.mu.Lock()
	h.wantShown = false
	ctx := h.ctx
	h.mu.Unlock()
	if ctx != nil {
		go runtime.WindowHide(ctx)
	}
}

func (h *wailsHost) closed(reason string) {
	h.mu.Lock()
	h.ended = true
	if reason != closeByWindow {
		h.info.Ended = reason
	}
	ctx := h.ctx
	h.mu.Unlock()
	h.exitOnce.Do(func() { close(h.exitCh) })
	if ctx == nil {
		return // the window is not up yet: started() ends the program
	}
	if reason == closeByWindow {
		h.quit()
		return
	}
	// closed by Word / PowerPoint: the page keeps or drops its backup copies,
	// says so (EmbedDone), and the program ends
	h.notify()
	time.AfterFunc(10*time.Second, h.quit)
}

// the page has dealt with an object Word / PowerPoint closed
func (h *wailsHost) done() {
	h.mu.Lock()
	ended := h.ended
	h.mu.Unlock()
	if ended {
		h.quit()
	}
}

func (h *wailsHost) orphaned() {
	h.mu.Lock()
	h.info.Orphaned = true
	h.mu.Unlock()
	oleLog("container gone while editing")
	h.notify()
}

// the window is up
func (h *wailsHost) started(ctx context.Context) {
	h.mu.Lock()
	h.ctx = ctx
	ended := h.ended
	h.mu.Unlock()
	if ended {
		// closed while the window was starting: nothing left to edit
		oleLog("object closed before the window was up")
		h.quit()
		return
	}
	// if the page never says it is ready, show the window anyway
	time.AfterFunc(10*time.Second, func() {
		h.mu.Lock()
		show := h.wantShown && !h.pageReady
		h.pageReady = true
		h.mu.Unlock()
		if show {
			oleLog("page not ready after 10 s: showing the window")
			runtime.WindowShow(ctx)
		}
	})
}

// the page has loaded the drawing: the window may appear now
func (h *wailsHost) ready() {
	h.mu.Lock()
	h.pageReady = true
	show, ctx := h.wantShown && !h.ended, h.ctx
	h.mu.Unlock()
	if show && ctx != nil {
		go runtime.WindowShow(ctx)
	}
}

func runEmbedded(app *App) int {
	oleLog("started for an embedded object")
	h := &wailsHost{app: app, showCh: make(chan struct{}), exitCh: make(chan struct{})}
	h.info.Active = true
	embedHostW = h
	app.embedded = true
	if err := startOLEServer(h); err != nil {
		oleLog("server: %v", err)
		return 1
	}
	if currentTestToken() != "" {
		oleLog("test server ready")
	}
	idle := time.NewTicker(2 * time.Minute)
	defer idle.Stop()
wait:
	for {
		select {
		case <-h.showCh:
			break wait
		case <-h.exitCh:
			time.Sleep(200 * time.Millisecond) // let the container's last call return
			return 0
		case <-idle.C:
			if !oleSrv.objectCreated() {
				oleLog("no object was requested: exit")
				return 0
			}
		}
	}
	select {
	case <-h.exitCh: // shown and closed again right away
		time.Sleep(200 * time.Millisecond)
		return 0
	default:
	}
	err := runWails(app, true)
	if err != nil {
		oleLog("window: %v", err)
	}
	// the window is gone; if the object is still open (the window failed to
	// start), let the container go without changing the document
	_ = oleFinish(false)
	if err == errBrowserExited {
		app.notifyBrowserExit(true)
		return 1
	}
	return 0
}

func embedActive() bool {
	h := embedHostW
	if h == nil {
		return false
	}
	h.mu.Lock()
	defer h.mu.Unlock()
	return !h.info.Orphaned
}

func embedState() EmbedInfo {
	h := embedHostW
	if h == nil {
		return EmbedInfo{}
	}
	h.mu.Lock()
	info := h.info
	h.mu.Unlock()
	if s := oleSrv; s != nil {
		if e := s.current(); e != nil {
			info.Session = e.sessionToken()
		}
	}
	return info
}

func embedStarted(ctx context.Context) {
	if h := embedHostW; h != nil {
		h.started(ctx)
	}
}

func embedReady() {
	if h := embedHostW; h != nil {
		h.ready()
	}
}

func embedDone() {
	if h := embedHostW; h != nil {
		h.done()
	}
}

func embedAdvance(session string, seq uint64) error {
	if s := oleSrv; s != nil {
		if e := s.current(); e != nil {
			return e.advance(session, seq)
		}
	}
	return errNoObject
}

func embedSync(doc, emf []byte, metadata ...EmbedPayload) error {
	if len(metadata) == 1 {
		return oleSyncRevision(doc, emf, metadata[0])
	}
	return oleSync(doc, emf)
}
func embedUpdate(doc, emf []byte, metadata ...EmbedPayload) error {
	if len(metadata) == 1 {
		return oleUpdateRevision(doc, emf, metadata[0])
	}
	return oleUpdate(doc, emf)
}
func embedClose(save bool) error { return oleFinish(save) }
