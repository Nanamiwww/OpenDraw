package main

import (
	"context"
	"crypto/sha256"
	"encoding/base64"
	"fmt"
	"io"
	"net/http"
	neturl "net/url"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"sync/atomic"
	"time"
	"unicode/utf16"
	"unicode/utf8"

	"github.com/wailsapp/wails/v2/pkg/runtime"
)

// AppVersion is shown in the About dialog and embedded in the exe resources.
const AppVersion = "2.0.0"

// AppBuild distinguishes binaries with the same public product version.
// It is the fourth word of the Windows file version, never a release tag.
const AppBuild = 2301

type App struct {
	computationsClosed atomic.Bool
	dialogs            dialogLocale
	recovery           recoverySession
	updates            updateSession
	nameQueryID        uint32
	nameQueryCtx       context.Context
	nameQueryCancel    context.CancelFunc
	ctx                context.Context
	mu                 sync.Mutex
	dirty              bool
	forceQuit          bool
	closePending       bool      // close request sent to the page, not yet acknowledged
	closeAsked         time.Time // when it was sent
	startupPath        string
	approved           map[string]bool            // membership grants a read, true marks a fresh native selection
	observed           map[string]fileObservation // actual identities and revisions, never restored from disk
	imports            []importSelection          // one-use native selections awaiting the import dialog
	embedded           bool                       // started by Word / PowerPoint to edit an object
}

// Page-initiated reads require both a supported type and a native file grant.
var readableExt = map[string]bool{
	".chemdoc": true, ".json": true, ".cdxml": true, ".cdx": true,
	".mol": true, ".mdl": true, ".sdf": true, ".sd": true, ".rxn": true, ".rdf": true,
	".smi": true, ".smiles": true, ".rsmi": true, ".inchi": true, ".txt": true,
}

// A native choice or prior session selection can establish a document
// observation. Reading by historical permission alone never grants writes.
func (a *App) readUserFile(p string, chosen bool) (*FileData, error) {
	return a.readSelection(p, chosen, true)
}

// The single-file picker inserts data into an existing drawing or query.
// It must not refresh a document tab's write grant, even for equal bytes.
func (a *App) readImport(p string) (*FileData, error) {
	return a.readSelection(p, true, false)
}

func (a *App) readSelection(p string, chosen, asDocument bool) (*FileData, error) {
	if !readableExt[strings.ToLower(filepath.Ext(p))] {
		return nil, pageErrorf("file.type", "不支持的文件类型")
	}
	if !chosen && !a.isApproved(p) {
		return nil, pageErrorf("file.grant", "请通过“打开文件”重新选择此文件，以授权读取")
	}
	if chosen {
		p = grantPath(p)
	} else {
		p = absoluteFilePath(p)
	}
	if p == "" {
		return nil, errSaveMetadata
	}
	unpin, err := holdFileParents(p)
	if err != nil {
		return nil, err
	}
	defer unpin()
	info, err := os.Lstat(p)
	if err != nil {
		return nil, err
	}
	if info.IsDir() {
		return nil, pageErrorf("file.folder", "这是一个文件夹")
	}
	if !info.Mode().IsRegular() {
		return nil, errSaveMetadata
	}
	target, err := resolveSaveTarget(p)
	if err != nil {
		return nil, err
	}
	fd, err := readFileData(p)
	if err != nil {
		return nil, err
	}
	if !unchangedFile(info, fd.source) {
		return nil, errDocumentChanged
	}
	if !asDocument {
		fd.Revision = ""
		if fd.digest != "" {
			fd.ImportID = a.stageImport(target, fd)
		}
		return fd, nil
	}
	if chosen {
		a.grant(p)
	}
	a.observeFile(target, p, fd.Revision, fd.source, chosen)
	return fd, nil
}

type FileFilter struct {
	DisplayName string
	Pattern     string
}

type FileData struct {
	source   os.FileInfo
	digest   string // raw bytes, also for .json when offered for import
	ImportID string // opaque, not a document receipt
	Path     string
	Name     string
	Text     string
	Data     string // raw CDX or CDXML bytes for the shared format decoder
	Size     int64
	Revision string // SHA-256 of the original document bytes, before text decoding.
}

type SaveRequest struct {
	confirmSuffix     bool              // host only: picker did not see the final extension
	ExpectedRevisions []DocumentReceipt // Files seen by this tab, most recent successful observation first.
	BlockedPaths      []string          // Other open tabs: never overwrite their backing files.
	Title             string
	DefaultName       string
	Filters           []FileFilter
	Data              string
	Base64            bool
	Path              string
}

type ClipPayload struct {
	PNG      string
	EMF      string
	CDX      string // ChemDraw's clipboard format, base64
	Fragment string
	Text     string
}

type ClipData struct {
	Fragment string
	Text     string
	CDX      string // what ChemDraw copied, base64
}

type Info struct {
	Build   int
	Office  []OfficeBinding
	Version string
	Exe     string
	WebView string
}

func NewApp() *App {
	a := &App{}
	for _, arg := range os.Args[1:] {
		if !strings.HasPrefix(arg, "-") && !isEmbeddingArg(arg) {
			// absolute now (the working folder is the one it was started in)
			if abs, err := filepath.Abs(arg); err == nil {
				arg = abs
			}
			a.startupPath = arg
			break
		}
	}
	return a
}

func (a *App) startup(ctx context.Context) {
	a.mu.Lock()
	a.ctx = ctx
	a.mu.Unlock()
	if a.embedded {
		embedStarted(ctx)
		return
	}
	a.watchDrops(ctx)
	// what a Word / PPT diagnosis that did not finish left behind
	go diagStartupCleanup()
}

// A renderer exit may leave Wails' background context alive. Signal the
// workers before waiting for any Office cleanup or the xTB image lease.
func (a *App) shutdown(ctx context.Context) {
	a.stopComputations()
	diagShutdown(25 * time.Second)
}

// beforeClose keeps the window open while there are unsaved changes and asks
// the page to show its own Save / Don't save / Cancel dialog.
func (a *App) beforeClose(ctx context.Context) bool {
	if a.embedded && embedActive() {
		return a.beforeCloseEmbedded(ctx)
	}
	a.mu.Lock()
	force, pending, asked := a.forceQuit, a.closePending, a.closeAsked
	// The page must first commit live text/fields and check every document tab.
	// A clean host flag alone cannot prove that there is no uncommitted input.
	if !force && !pending {
		a.closePending, a.closeAsked = true, time.Now()
	}
	a.mu.Unlock()
	if force {
		return false
	}
	if pending {
		if time.Since(asked) < 2*time.Second {
			return true // the page is still answering the previous request
		}
		// the page never answered (it may have crashed): ask natively instead
		r, _ := runtime.MessageDialog(ctx, nativeQuestion("OpenDraw", a.dialogText().CloseDesktop))
		if r == "Yes" {
			return false
		}
		a.mu.Lock()
		a.closeAsked = time.Now()
		a.mu.Unlock()
		runtime.EventsEmit(ctx, "app:beforeclose")
		return true
	}
	runtime.EventsEmit(ctx, "app:beforeclose")
	return true
}

// beforeCloseEmbedded: closing the window of an object opened from Word or
// PowerPoint writes the drawing back; the page does that ("embed:close").
func (a *App) beforeCloseEmbedded(ctx context.Context) bool {
	a.mu.Lock()
	force, pending, asked := a.forceQuit, a.closePending, a.closeAsked
	if !force && !pending {
		a.closePending, a.closeAsked = true, time.Now()
	}
	a.mu.Unlock()
	if force {
		return false
	}
	if pending {
		if time.Since(asked) < 3*time.Second {
			return true
		}
		r, _ := runtime.MessageDialog(ctx, nativeQuestion("OpenDraw", a.dialogText().CloseEmbedded))
		if r == "Yes" {
			// write back off the window's thread; the program ends once the
			// object is closed
			go func() {
				if err := embedClose(true); err != nil {
					q, _ := runtime.MessageDialog(ctx, nativeQuestion("OpenDraw", a.dialogText().WritebackFailed))
					if q != "Yes" {
						return
					}
					_ = embedClose(false)
				}
				a.quitNow()
			}()
			a.mu.Lock()
			a.closeAsked = time.Now()
			a.mu.Unlock()
			return true
		}
		a.mu.Lock()
		a.closeAsked = time.Now()
		a.mu.Unlock()
	}
	runtime.EventsEmit(ctx, "embed:close")
	return true
}

// quitNow ends the program without asking (the object was closed).
func (a *App) quitNow() {
	a.mu.Lock()
	a.forceQuit = true
	ctx := a.ctx
	a.mu.Unlock()
	if ctx != nil {
		runtime.Quit(ctx)
	}
}

func (a *App) windowContext() context.Context {
	a.mu.Lock()
	defer a.mu.Unlock()
	return a.ctx
}

// AckClose is called by the page as soon as it handles "app:beforeclose".
func (a *App) AckClose() {
	a.mu.Lock()
	a.closePending = false
	a.mu.Unlock()
}

func (a *App) SetDirty(d bool) {
	a.mu.Lock()
	a.dirty = d
	a.mu.Unlock()
}

func (a *App) ForceQuit() {
	a.quitNow()
}

func toWailsFilters(fs []FileFilter) []runtime.FileFilter {
	out := make([]runtime.FileFilter, 0, len(fs))
	for _, f := range fs {
		out = append(out, runtime.FileFilter{DisplayName: f.DisplayName, Pattern: f.Pattern})
	}
	return out
}

func (a *App) OpenFile(title string, filters []FileFilter) (*FileData, error) {
	ctx := a.windowContext()
	if ctx == nil {
		return nil, errWindowNotReady
	}
	p, err := runtime.OpenFileDialog(ctx, runtime.OpenDialogOptions{Title: title, Filters: toWailsFilters(filters)})
	if err != nil {
		return nil, err
	}
	if p == "" {
		return nil, nil
	}
	return a.readImport(p)
}

// OpenFiles only grants paths actually picked in the native multi-select dialog.
// The frontend reads them sequentially, isolating an unreadable file from the rest.
func (a *App) OpenFiles(title string, filters []FileFilter) ([]string, error) {
	ctx := a.windowContext()
	if ctx == nil {
		return nil, errWindowNotReady
	}
	paths, err := runtime.OpenMultipleFilesDialog(ctx, runtime.OpenDialogOptions{Title: title, Filters: toWailsFilters(filters)})
	if err != nil {
		return nil, err
	}
	for _, p := range paths {
		a.grant(p)
	}
	return paths, nil
}

func blockedDocumentSave(path string, paths []string) bool {
	target := grantPath(path)
	if target == "" || len(paths) == 0 {
		return false
	}
	targetInfo, err := os.Stat(target)
	for _, p := range paths {
		other := grantPath(p)
		if target == other {
			return true
		}
		if other == "" {
			continue
		}
		b, eb := os.Stat(other)
		if err == nil && eb == nil && os.SameFile(targetInfo, b) {
			return true // includes existing hard links
		}
		// A missing or inaccessible file has no usable file ID. Its directory
		// entry can still be the previously opened document.
		if (err != nil || eb != nil) && sameSaveEntry(target, other) {
			return true
		}
	}
	return false
}

// MatchOpenFile resolves path aliases without treating distinct case-sensitive
// files as identical. It only compares metadata; it does not grant save access.
func (a *App) MatchOpenFile(path string, paths []string) string {
	if !validateFileMetadata(SaveRequest{Path: path, BlockedPaths: paths}) || !a.isApproved(path) {
		return ""
	}
	path = absoluteFilePath(path)
	unpin, err := holdFileParents(path)
	if err != nil {
		return ""
	}
	defer unpin()
	target, err := resolveSaveTarget(path)
	if err != nil {
		return ""
	}
	info, _ := os.Lstat(path)
	for _, candidate := range paths {
		if v, ok := a.observation(candidate); ok && v.matches(target, info) {
			return candidate
		}
		if absoluteFilePath(candidate) == path {
			return candidate
		}
	}
	return ""
}

// Drop selection is a session grant. A recent-file read is not.
func (a *App) ReadFile(path string) (*FileData, error) { return a.readUserFile(path, false) }

// Native documents must remain readable after a successful save. Limits are
// measured on the encoded bytes, including non-ASCII text and imported fields.
const maxDocumentBytes = 64 << 20

var errDocumentTooLarge = pageErrorf("file.largeSave", "文档超过 64 MiB，无法保存。请分成多个文档后重试。")

func checkDocumentPayload(req SaveRequest) error {
	if req.Base64 || !utf8.ValidString(req.Data) {
		return pageErrorf("file.utf8", "OpenDraw 文档必须使用 UTF-8 文本")
	}
	if len(req.Data) > maxDocumentBytes {
		return errDocumentTooLarge
	}
	return nil
}

func readFileData(p string) (*FileData, error) {
	const limit = maxDocumentBytes
	f, err := os.Open(p)
	if err != nil {
		return nil, err
	}
	defer f.Close()
	st, err := f.Stat()
	if err != nil {
		return nil, err
	}
	if st.IsDir() {
		return nil, pageErrorf("file.folder", "这是一个文件夹")
	}
	if !st.Mode().IsRegular() {
		return nil, errSaveMetadata
	}
	if st.Size() > limit {
		return nil, pageErrorf("file.largeOpen", "文件超过 64 MiB，无法打开")
	}
	b, err := io.ReadAll(io.LimitReader(f, limit+1))
	if err != nil {
		return nil, err
	}
	if len(b) > limit {
		return nil, pageErrorf("file.largeOpen", "文件超过 64 MiB，无法打开")
	}
	after, err := f.Stat()
	if err != nil || !unchangedFile(st, after) || after.Size() != int64(len(b)) {
		return nil, errDocumentChanged
	}
	// XML may declare a specific single- or multibyte encoding. Use the
	// same strict decoder as browser imports, never reinterpret native JSON.
	xmlBytes := strings.EqualFold(filepath.Ext(p), ".cdxml") &&
		(!utf8.Valid(b) || strings.HasPrefix(strings.TrimSpace(string(b[:min(len(b), 512)])), "<?xml"))
	if isCDX(b) || xmlBytes {
		return &FileData{source: st, Path: p, Name: filepath.Base(p), Data: base64.StdEncoding.EncodeToString(b), Size: int64(len(b))}, nil
	}
	text, err := decodeText(b)
	if err != nil {
		return nil, err
	}
	fd := &FileData{source: st, Path: p, Name: filepath.Base(p), Text: text, Size: int64(len(b))}
	ext := strings.ToLower(filepath.Ext(p))
	if ext == ".chemdoc" || ext == ".json" {
		fd.digest = fmt.Sprintf("%x", sha256.Sum256(b))
		if ext == ".chemdoc" {
			fd.Revision = fd.digest
		}
	}
	return fd, nil
}

// isCDX recognises ChemDraw's binary format by its signature.
func isCDX(b []byte) bool { return len(b) > 28 && string(b[:8]) == "VjCD0100" }

// decodeText handles UTF-8 (with or without BOM) and UTF-16 with BOM.
func decodeText(b []byte) (string, error) {
	encodingError := pageErrorf("file.encoding", "无法确认文件编码，或文本编码已损坏。请先在原程序中另存为 UTF-8，或带 BOM 的 UTF-16 后再打开。")
	switch {
	case len(b) >= 3 && b[0] == 0xEF && b[1] == 0xBB && b[2] == 0xBF:
		b = b[3:]
	case len(b) >= 2 && ((b[0] == 0xFF && b[1] == 0xFE) || (b[0] == 0xFE && b[1] == 0xFF)):
		be := b[0] == 0xFE
		b = b[2:]
		if len(b)%2 != 0 {
			return "", encodingError
		}
		var pending bool
		for i := 0; i < len(b); i += 2 {
			u := uint16(b[i]) | uint16(b[i+1])<<8
			if be {
				u = uint16(b[i])<<8 | uint16(b[i+1])
			}
			if pending {
				if u < 0xDC00 || u > 0xDFFF {
					return "", encodingError
				}
				pending = false
			} else if u >= 0xD800 && u <= 0xDBFF {
				pending = true
			} else if u >= 0xDC00 && u <= 0xDFFF {
				return "", encodingError
			}
		}
		if pending {
			return "", encodingError
		}
		return utf16Decode(b, be), nil
	}
	if utf8.Valid(b) {
		return string(b), nil
	}
	// No guessed ANSI decoding or replacement characters: a successful but
	// wrong code-page guess could be saved over the user's original text.
	return "", encodingError
}

func utf16Decode(b []byte, be bool) string {
	n := len(b) / 2
	u := make([]uint16, n)
	for i := 0; i < n; i++ {
		if be {
			u[i] = uint16(b[2*i])<<8 | uint16(b[2*i+1])
		} else {
			u[i] = uint16(b[2*i+1])<<8 | uint16(b[2*i])
		}
	}
	return string(utf16.Decode(u))
}

type DocumentReceipt struct {
	Path     string
	Revision string
}

// A tab records this receipt only after the atomic replacement succeeds.
func (a *App) SaveDocument(req SaveRequest) (DocumentReceipt, error) {
	if req.Base64 {
		return DocumentReceipt{}, pageErrorf("file.text", "文档必须为文本")
	}
	if req.DefaultName == "" {
		req.DefaultName = a.dialogText().Untitled + ".chemdoc"
		if req.Path != "" {
			name := filepath.Base(req.Path)
			req.DefaultName = strings.TrimSuffix(name, filepath.Ext(name)) + ".chemdoc"
		}
	}
	if !strings.EqualFold(filepath.Ext(req.DefaultName), ".chemdoc") {
		return DocumentReceipt{}, pageErrorf("file.extension", "原生文档须使用 .chemdoc 扩展名")
	}
	p, err := a.SaveFile(req)
	if err != nil || p == "" {
		return DocumentReceipt{}, err
	}
	return DocumentReceipt{Path: p, Revision: fmt.Sprintf("%x", sha256.Sum256([]byte(req.Data)))}, nil
}

func (a *App) SaveFile(req SaveRequest) (string, error) {
	if saveFormat(req.Path) == ".chemdoc" || saveFormat(req.DefaultName) == ".chemdoc" || (req.Path == "" && req.DefaultName == "") {
		if err := checkDocumentPayload(req); err != nil {
			return "", err
		}
	}
	known, err := a.checkedMetadata(&req)
	if err != nil {
		return "", err
	}
	if req.Path != "" && absoluteFilePath(req.Path) == "" {
		return "", errSaveMetadata
	}
	if req.DefaultName != "" {
		req.DefaultName = filepath.Base(req.DefaultName)
	}
	kind := req.DefaultName
	if kind == "" {
		kind = req.Path
	}
	if err := checkExportPayload(req, kind); err != nil {
		return "", err
	}
	proof, err := a.silentObservation(req)
	if err != nil {
		return "", err
	}
	path := req.Path
	defaultDir := ""
	if path != "" {
		// silent save (Ctrl+S): only back to a document the user chose
		// (access.go); any other path is confirmed in the save dialog, which
		// opens on it
		if proof == nil {
			if filepath.IsAbs(path) {
				if _, ok := a.observation(path); ok {
					if release, err := holdFileParents(path); err == nil {
						defaultDir = filepath.Dir(path)
						release()
					}
				}
				if req.DefaultName == "" {
					req.DefaultName = filepath.Base(path)
				}
			}
			path = ""
		} else {
			path = proof.path
		}
	}
	if path == "" {
		if req.DefaultName == "" {
			req.DefaultName = a.dialogText().Untitled + ".chemdoc"
		}
		if err := validateSaveName(req.DefaultName); err != nil {
			return "", err
		}
		ctx := a.windowContext()
		if ctx == nil {
			return "", errWindowNotReady
		}
		p, err := runtime.SaveFileDialog(ctx, runtime.SaveDialogOptions{
			Title:                req.Title,
			DefaultDirectory:     defaultDir,
			DefaultFilename:      req.DefaultName,
			Filters:              toWailsFilters(req.Filters),
			CanCreateDirectories: true,
		})
		if err != nil {
			return "", err
		}
		if p == "" {
			return "", nil
		}
		path, req.confirmSuffix, err = dialogSaveTarget(p, req.DefaultName)
		if err != nil {
			return "", err
		}
	}
	if absoluteFilePath(path) == "" {
		return "", errSaveMetadata
	}
	unpin, err := holdFileParents(path)
	if err != nil {
		if proof != nil {
			return "", errDocumentChanged
		}
		return "", err
	}
	defer unpin()
	return a.commitObservedSave(path, req, proof, known)
}

var errWindowNotReady = pageErrorf("window.ready", "窗口尚未初始化完成，请稍后重试")

func saveFormat(name string) string {
	ext := strings.ToLower(filepath.Ext(name))
	switch ext {
	case ".chemdoc", ".mol", ".sdf", ".rxn", ".rdf", ".smi", ".cdxml", ".cdx", ".png", ".svg", ".emf", ".pdf", ".tif", ".tsv", ".csv", ".zip", ".xyz", ".cube", ".inp", ".gjf", ".odmo":
		return ext
	case ".tiff":
		return ".tif"
	case ".sd":
		return ".sdf"
	case ".smiles", ".txt":
		return ".smi"
	}
	return ""
}

func validateSaveName(name string) error {
	if strings.ContainsRune(name, ':') || !filepath.IsLocal(name) || saveFormat(name) == "" {
		return pageErrorf("file.filename", "请输入有效文件名，并使用所选格式的扩展名")
	}
	return nil
}

// The native picker can return an existing 8.3 name whose apparent extension
// is only three characters. Resolve it before deciding to append a suffix.
func dialogSaveTarget(path, defaultName string) (string, bool, error) {
	if err := validateSaveName(defaultName); err != nil {
		return "", false, err
	}
	if strings.ContainsRune(strings.TrimPrefix(path, filepath.VolumeName(path)), ':') {
		return "", false, pageErrorf("file.regular", "请选择普通文件名")
	}
	ext := filepath.Ext(defaultName)
	target, err := resolveSaveTarget(path)
	if err != nil {
		return "", false, err
	}
	if saveFormat(target.path) == saveFormat(defaultName) {
		return target.path, false, nil
	}
	if filepath.Ext(target.path) != "" {
		return "", false, pageErrorf("file.exportExtension", "当前保存格式为 %s，请使用对应扩展名，或在“导出”中选择所需格式", ext)
	}
	return target.path + ext, true, nil
}

// path is the final destination after the native dialog and extension handling.
func (a *App) commitSave(path string, req SaveRequest) (string, error) {
	return a.commitObservedSave(path, req, nil, nil)
}

func (a *App) commitObservedSave(path string, req SaveRequest, proof *fileObservation, known map[string]fileObservation) (string, error) {
	if err := checkExportPayload(req, path); err != nil {
		return "", err
	}
	target, err := resolveSaveTarget(path)
	if err != nil {
		return "", err
	}
	var choice *dialogDestination
	if proof == nil && known != nil {
		// Record the final native destination before queuing or waiting
		// for the extra confirmation on a host-appended extension.
		choice, err = observeDialogDestination(target.path)
		if err != nil {
			return "", err
		}
		if req.confirmSuffix && choice.info != nil {
			ctx := a.windowContext()
			if ctx == nil {
				return "", errWindowNotReady
			}
			msg := a.dialogText()
			r, err := runtime.MessageDialog(ctx, nativeQuestion(msg.ReplaceTitle, msg.replaceFile(target.path)))
			if err != nil || r != "Yes" {
				return "", err
			}
		}
	}
	release, err := target.lock()
	if err != nil {
		return "", err
	}
	defer release()
	path = target.path
	if proof != nil && target.key != proof.key {
		return "", errDocumentChanged
	}
	info, _ := os.Lstat(path)
	matches := func(other string) bool {
		if known == nil {
			// Only internal callers may provide native, pre-confirmed paths.
			return blockedDocumentSave(path, []string{other})
		}
		v, ok := known[other]
		return ok && v.matches(target, info)
	}
	for _, other := range req.BlockedPaths {
		if matches(other) {
			return "", pageErrorf("file.inTab", "该文件已在其他标签页打开。请切换到对应标签页保存，或另存为新文件。")
		}
	}
	var data []byte
	if req.Base64 {
		d, err := base64.StdEncoding.DecodeString(req.Data)
		if err != nil {
			return "", err
		}
		if len(d) > exportLimit(path) {
			return "", errExportTooLarge
		}
		data = d
	} else {
		data = []byte(req.Data)
	}
	expected := ""
	var earlier os.FileInfo
	for _, seen := range req.ExpectedRevisions {
		if seen.Revision != "" && matches(seen.Path) {
			expected = seen.Revision
			earlier = known[seen.Path].info
			break
		}
	}
	if proof != nil {
		if expected == "" || expected != proof.revision {
			return "", errDocumentChanged
		}
		earlier = proof.info
	}
	if err := writeSelectedSave(path, data, expected, choice, earlier); err != nil {
		return "", err
	}
	var saved os.FileInfo
	if err := verifySavedFile(path, data, &saved); err != nil {
		return "", err
	}
	// chosen in the save dialog, or saved again (moves to the front of the
	// remembered list)
	a.grant(path)
	if saveFormat(path) == ".chemdoc" {
		a.observeFile(target, grantPath(path), fmt.Sprintf("%x", sha256.Sum256(data)), saved, true)
	}
	return path, nil
}

// renameRetry replaces `to` with `from`, retrying while a virus scanner,
// the indexer or a cloud-sync client briefly holds one of the files open.
func renameRetry(from, to string) error {
	return replaceChecked(from, to, "", nil)
}

func replaceChecked(from, to, expected string, choice *dialogDestination, prior ...os.FileInfo) error {
	var err error
	for i := 0; i < 12; i++ {
		if expected != "" {
			if err = checkDocumentRevision(to, expected, prior...); err != nil {
				return err
			}
		}
		if err = choice.publish(from, to); err == nil || !isTransientFSError(err) {
			return err
		}
		time.Sleep(time.Duration(40+20*i) * time.Millisecond)
	}
	return err
}

func (a *App) GetStartupFile() (*FileData, error) {
	if a.startupPath == "" {
		return nil, nil
	}
	return a.readUserFile(a.startupPath, true)
}

// pubchemURLOK: the only addresses FetchText reaches, also after a redirect —
// PubChem's REST service over HTTPS.
func pubchemURLOK(u *neturl.URL) bool {
	if u == nil || u.Scheme != "https" || u.User != nil || !strings.EqualFold(u.Hostname(), "pubchem.ncbi.nlm.nih.gov") ||
		(u.Port() != "" && u.Port() != "443") || !strings.HasPrefix(u.EscapedPath(), "/rest/pug/") {
		return false
	}
	// URL.Path has already decoded percent escapes. Test complete segments,
	// including a terminal dot segment, without changing the allowed host.
	for _, segment := range strings.Split(u.Path, "/") {
		if segment == "." || segment == ".." {
			return false
		}
	}
	return true
}

// pubchemRedirect: a redirect is followed only to PubChem's REST service (at
// most 5 times).
func pubchemRedirect(req *http.Request, via []*http.Request) error {
	if len(via) >= 5 || !pubchemURLOK(req.URL) {
		return pageErrorf("pubchem.redirect", "PubChem 把请求转到了别的地址，已停止")
	}
	return nil
}

// FetchText is used for PubChem name → structure look-ups only.
func (a *App) FetchText(url string) (string, error) {
	return fetchPubChemText(context.Background(), url)
}

// Reserve the dialog's request before dispatch. A late cancellation of an
// older dialog must not interrupt its replacement or a record lookup.
func (a *App) BeginNameLookup() uint32 {
	a.mu.Lock()
	defer a.mu.Unlock()
	if a.nameQueryCancel != nil {
		a.nameQueryCancel()
	}
	parent := a.ctx
	if parent == nil {
		parent = context.Background()
	}
	a.nameQueryCtx, a.nameQueryCancel = context.WithTimeout(parent, 20*time.Second)
	a.nameQueryID++
	return a.nameQueryID
}

func (a *App) CancelNameLookup(id uint32) {
	a.mu.Lock()
	defer a.mu.Unlock()
	if id == a.nameQueryID && a.nameQueryCancel != nil {
		a.nameQueryCancel()
		a.nameQueryCancel, a.nameQueryCtx = nil, nil
	}
}

func (a *App) FetchNameLookup(id uint32, url string) (string, error) {
	a.mu.Lock()
	ctx, current := a.nameQueryCtx, a.nameQueryID
	a.mu.Unlock()
	if current != id || ctx == nil {
		return "", context.Canceled
	}
	defer a.CancelNameLookup(id)
	return fetchPubChemText(ctx, url)
}

func fetchPubChemText(ctx context.Context, url string) (string, error) {
	if u, err := neturl.Parse(url); err != nil || !pubchemURLOK(u) {
		return "", pageErrorf("pubchem.address", "不支持的地址")
	}
	tr := http.DefaultTransport.(*http.Transport).Clone()
	tr.Proxy = systemProxy
	defer tr.CloseIdleConnections()
	client := &http.Client{Timeout: 20 * time.Second, Transport: tr, CheckRedirect: pubchemRedirect}
	req, err := http.NewRequestWithContext(ctx, "GET", url, nil)
	if err != nil {
		return "", err
	}
	req.Header.Set("User-Agent", "OpenDraw/"+AppVersion)
	resp, err := client.Do(req)
	if err != nil {
		return "", pageErrorf("pubchem.connect", "无法连接 PubChem：%v", err)
	}
	defer resp.Body.Close()
	body, err := io.ReadAll(io.LimitReader(resp.Body, (4<<20)+1))
	if err != nil {
		return "", err
	}
	if resp.StatusCode == 404 {
		return "", pageErrorf("pubchem.noMatch", "PubChem 未找到匹配的化合物名称")
	}
	if resp.StatusCode != 200 {
		return "", pageErrorf("pubchem.status", "PubChem 返回 HTTP %d", resp.StatusCode)
	}
	if len(body) > 4<<20 {
		return "", pageErrorf("pubchem.large", "PubChem 返回的数据过大")
	}
	return string(body), nil
}

func (a *App) CopyToClipboard(p ClipPayload) error {
	if err := checkClipboardPayload(p); err != nil {
		return err
	}
	var png, emf, cdx []byte
	var err error
	if p.PNG != "" {
		if png, err = base64.StdEncoding.DecodeString(p.PNG); err != nil {
			return err
		}
	}
	if p.EMF != "" {
		if emf, err = base64.StdEncoding.DecodeString(p.EMF); err != nil {
			return err
		}
	}
	if p.CDX != "" {
		if cdx, err = base64.StdEncoding.DecodeString(p.CDX); err != nil {
			return err
		}
	}
	return setClipboard(png, emf, cdx, p.Fragment, p.Text)
}

func (a *App) ReadClipboard() (*ClipData, error) {
	frag, text, cdx, err := readClipboard()
	if err != nil {
		return nil, err
	}
	return &ClipData{Fragment: frag, Text: text, CDX: base64.StdEncoding.EncodeToString(cdx)}, nil
}

func (a *App) RegisterFileType() error {
	_, err := a.ConfigureFileAssociations([]string{".chemdoc"}, false)
	return err
}

func (a *App) AppInfo() Info {
	exe, _ := os.Executable()
	return Info{Version: AppVersion, Build: AppBuild, Office: officeBindings(oleStatus()), Exe: exe, WebView: webviewVersion()}
}

// ---------------------------------------------------------------- Office objects

// CopyOle is Ctrl+J: the drawing as an object Word / PowerPoint can open
// here again with a double-click.
func (a *App) CopyOle(p OlePayload) error {
	if len(p.Fragment) > maxDocumentBytes || len(p.Fragment)+len(p.Doc) > maxClipboardPayload ||
		len(p.EMF) > base64.StdEncoding.EncodedLen(oleMaxEMF) {
		return errClipboardTooLarge
	}
	if !utf8.ValidString(p.Fragment) || strings.ContainsRune(p.Fragment, 0) {
		return pageErrorf("clipboard.charset", "剪贴板内容含无效字符")
	}
	doc, emf, err := decodeDrawing(p.Doc, p.EMF)
	if err != nil {
		return err
	}
	if len(emf) == 0 {
		return pageErrorf("copy.picture", "没有可复制的图片")
	}
	return copyOle(doc, emf, []byte(p.Fragment))
}

func (a *App) OleStatus() OleState { return a.pageOleState(oleStatus()) }
func (a *App) changeOleRegistration(change func() error) error {
	if a.embedded {
		return pageErrorf("office.standalone", "请在独立运行的 OpenDraw 窗口中更改 Office 注册")
	}
	return change()
}
func (a *App) OleRegister() error            { return a.changeOleRegistration(oleRegister) }
func (a *App) OleRegisterCurrentUser() error { return a.changeOleRegistration(oleRegisterCurrentUser) }
func (a *App) OleUnregister() error          { return a.changeOleRegistration(oleUnregister) }

// OleCheck starts, as Word / PowerPoint would, the program a double-click on
// an object opens, and says which one it is.
func (a *App) OleCheck() OleCheck {
	result := oleCheck()
	result.State = a.pageOleState(result.State)
	for i := range result.Probes {
		p := &result.Probes[i]
		if p.Error == "" {
			continue
		}
		if p.Problem == nil {
			p.Problem = &nativeProblem{Code: "probe.failed"}
		}
		_ = a.LogError("[" + p.Problem.Code + "] " + p.Error)
		p.Error = ""
	}
	return result
}

// OleRemoveMachine removes the registration for all users of the computer;
// Windows asks for administrator rights.
func (a *App) OleRemoveMachine() error { return a.changeOleRegistration(oleRemoveMachine) }

// EmbedState describes the object being edited (Active is false otherwise).
func (a *App) EmbedState() EmbedInfo { return embedState() }

// EmbedReady: the page shows the object's drawing; the window may appear.
func (a *App) EmbedReady() { embedReady() }

// EmbedDone: after Word / PowerPoint closed the object, the page has kept
// or dropped its backup copies; the program may end.
func (a *App) EmbedDone() { embedDone() }

// EmbedAdvance invalidates the previous working copy immediately. It sends
// only a revision number, never a partially checked drawing or preview.
func (a *App) EmbedAdvance(session string, seq uint64) error {
	return embedAdvance(session, seq)
}

// EmbedSync keeps the object's working copy current while editing.
func (a *App) EmbedSync(p EmbedPayload) error {
	doc, emf, err := decodeDrawing(p.Doc, p.EMF)
	if err != nil {
		return err
	}
	return embedSync(doc, emf, p)
}

// EmbedUpdate writes the drawing back into the Word / PowerPoint document.
func (a *App) EmbedUpdate(p EmbedPayload) error {
	doc, emf, err := decodeDrawing(p.Doc, p.EMF)
	if err != nil {
		return err
	}
	return embedUpdate(doc, emf, p)
}

// EmbedClose ends editing (save: write pending edits back first) and, once
// the object is closed, the program.
func (a *App) EmbedClose(save bool) error { return embedClose(save) }

// ---- Word / PowerPoint diagnosis (帮助 → Word / PPT 诊断…)

// OfficeDiagStart starts the diagnosis in the background.
func (a *App) OfficeDiagStart() (DiagState, error) { return diagStart() }

// OfficeDiagState: how far it got (the page asks every so often).
func (a *App) OfficeDiagState() DiagState { return diagSnapshot() }

// OfficeDiagStop stops it; it cleans up and writes its report.
func (a *App) OfficeDiagStop() { diagStop() }

// OfficeDiagStopRun only stops the run the requesting dialog is showing.
func (a *App) OfficeDiagStopRun(runID string) error { return diagStopRun(runID) }

// OfficeDiagOpenFolder opens the report folder of the last diagnosis.
func (a *App) OfficeDiagOpenFolder() error { return diagOpenFolder() }

// OfficeDiagOpenFolderRun only opens the report identified by the dialog.
func (a *App) OfficeDiagOpenFolderRun(runID string) error { return diagOpenFolderRun(runID) }
