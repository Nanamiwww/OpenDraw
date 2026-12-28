//go:build windows

package main

// The Word / PowerPoint diagnosis, run from OpenDraw (帮助 → Word / PPT 诊断…)
// or as OpenDraw.exe --office-diag [report folder]. It replaces the
// office-check script of 1.0.14 and earlier.
//
// The run itself never calls Word or PowerPoint: the self-test, the 32-bit
// start, and each Office program run in processes of their own. When a step
// makes no progress for two minutes, the diagnosis notes what the Office
// program shows (counts and window categories only), ends only its own
// helper, records the step as stuck
// and the rest of that part as not carried out, and goes on. Office is never
// force-terminated: invisible windows do not exclude another hidden document.
// Releasing the final Office connection has a separate 15-second limit.
// Test mode is closed at the end and checked.
// OpenDraw processes are never ended: in test mode they end by themselves.
//
// What could not be cleaned up (OpenDraw itself was ended) is cleaned up the
// next time OpenDraw starts, from office-diag.json.

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"strings"
	"sync"
	"sync/atomic"
	"syscall"
	"time"
	"unsafe"

	"golang.org/x/sys/windows"
)

const (
	diagStallLimit      = 120 * time.Second
	diagPartLimit       = 12 * time.Minute
	diagReleaseLimit    = 15 * time.Second
	diagStopGrace       = 3 * time.Second
	diagHelperExitLimit = 3 * time.Second
	diagOfficeExitGrace = 2 * time.Second
)

// diagRecord (office-diag.json) lets a later OpenDraw clean up after a run
// that did not finish.
type diagRecord struct {
	Controller uint32
	Created    int64
	Dir        string
	TestMode   bool
	Office     []officeOwned
	Earlier    []officeOwned      `json:",omitempty"` // Word processes an earlier run left that could not be ended yet
	Scratch    []diagScratchLease `json:",omitempty"`
	Finished   bool               // the run ended but left something (its OpenDraw may still run)
	Notice     string             `json:",omitempty"` // what the last clean-up said (not said again while nothing changes)
	Updated    int64              // unix ms of the last change
}

func diagRecordPath() string {
	base, err := os.UserCacheDir()
	if err != nil {
		return ""
	}
	return filepath.Join(base, "StructureStudio", "office-diag.json")
}

func readDiagRecord() (diagRecord, bool) {
	var r diagRecord
	f, err := os.Open(diagRecordPath())
	if err != nil {
		return r, false
	}
	defer f.Close()
	const maxRecord = 128 << 10
	b, err := io.ReadAll(io.LimitReader(f, maxRecord+1))
	if err != nil || len(b) > maxRecord || json.Unmarshal(b, &r) != nil || r.Controller == 0 || len(r.Scratch) > maxDiagLeases || len(r.Office)+len(r.Earlier) > 128 {
		return r, false
	}
	return r, true
}

func writeDiagRecord(r diagRecord) bool {
	p := diagRecordPath()
	if p == "" || len(r.Scratch) > maxDiagLeases {
		return false
	}
	// Recovery only needs process identity and ownership. Never preserve
	// the worker's document list, titles or version strings.
	slim := func(items []officeOwned) []officeOwned {
		out := make([]officeOwned, 0, len(items))
		for _, o := range items {
			if !strings.EqualFold(o.Name, "WINWORD.EXE") && !strings.EqualFold(o.Name, "POWERPNT.EXE") {
				continue
			}
			out = append(out, officeOwned{Name: o.Name, Pid: o.Pid, Created: o.Created, Shared: o.Shared, Keep: o.Keep})
		}
		return out
	}
	r.Office, r.Earlier = slim(r.Office), slim(r.Earlier)
	if err := os.MkdirAll(filepath.Dir(p), 0o700); err != nil {
		return false
	}
	if b, err := json.Marshal(r); err == nil {
		return len(b) <= 128<<10 && writeReplace(p, b) == nil
	}
	return false
}

func testModeFileExists() bool {
	_, err := os.Stat(testModePath())
	return err == nil
}

// closeTestMode closes test mode and checks that it really is closed.
func closeTestMode() (bool, string) {
	err := setOleTestMode(false)
	if err == nil && !testModeFileExists() {
		return true, ""
	}
	why := "测试模式文件仍在"
	if err != nil {
		why = err.Error()
	}
	return false, why + "（测试模式 15 分钟后自动失效）"
}

// ---------------------------------------------------------------- state

var diagCtl struct {
	mu     sync.Mutex
	st     DiagState
	cancel context.CancelFunc
	done   chan struct{}
	notice string
}

// diagCleanMu and a named mutex: what reads or changes the record of a run
// (a clean-up, starting a run, finishing one) happens one at a time, also
// across OpenDraw windows.
var diagCleanMu sync.Mutex

var diagRunSerial atomic.Uint64

// diagLock takes the lock; ok false when it could not be had (then nothing
// that depends on it may happen). A Windows mutex belongs to a thread: the
// goroutine stays on its thread until unlock.
func diagLock() (unlock func(), ok bool) {
	return diagLockContext(context.Background())
}

func diagLockContext(parent context.Context) (unlock func(), ok bool) {
	ctx, cancel := context.WithTimeout(parent, 30*time.Second)
	defer cancel()
	for !diagCleanMu.TryLock() {
		select {
		case <-ctx.Done():
			return func() {}, false
		case <-time.After(25 * time.Millisecond):
		}
	}
	runtime.LockOSThread()
	release := func() { runtime.UnlockOSThread(); diagCleanMu.Unlock() }
	name, _ := windows.UTF16PtrFromString(`Local\OpenDraw.OfficeDiag`)
	h, _ := windows.CreateMutex(nil, false, name)
	if h == 0 {
		release()
		return func() {}, false
	}
	for {
		if ctx.Err() != nil {
			windows.CloseHandle(h)
			release()
			return func() {}, false
		}
		ev, _ := windows.WaitForSingleObject(h, 100)
		if ev == windows.WAIT_OBJECT_0 || ev == windows.WAIT_ABANDONED {
			break
		}
		if ev != uint32(windows.WAIT_TIMEOUT) {
			windows.CloseHandle(h)
			release()
			return func() {}, false
		}
	}
	return func() {
		_ = windows.ReleaseMutex(h)
		windows.CloseHandle(h)
		release()
	}, true
}

// diagSnapshot: the state for the page (Items is never null).
func diagSnapshot() DiagState {
	diagCtl.mu.Lock()
	defer diagCtl.mu.Unlock()
	st := diagCtl.st
	st.Items = append(make([]DiagItem, 0, len(st.Items)), st.Items...)
	st.Counts = diagCount(st.Items)
	st.Notice = diagCtl.notice
	return st
}

// diagStart starts a run in the background. The run is marked as running
// before anything else happens, so that a second request (a double click)
// joins it instead of starting another.
func diagStart() (DiagState, error) {
	return diagStartWithRunner((*diagRun).run)
}

// Supply the final action per request. A cancelled-start test must never
// launch real Office automation, even if preparation unexpectedly succeeds.
func diagStartWithRunner(runOffice func(*diagRun, context.Context)) (DiagState, error) {
	diagCtl.mu.Lock()
	if diagCtl.st.Running {
		joined := diagCtl.st
		joined.Items = append([]DiagItem{}, joined.Items...)
		joined.Counts = diagCount(joined.Items)
		diagCtl.mu.Unlock()
		return joined, nil
	}
	ctx, cancel := context.WithCancel(context.Background())
	done := make(chan struct{})
	runID := fmt.Sprintf("%d-%d-%d", os.Getpid(), time.Now().UnixNano(), diagRunSerial.Add(1))
	diagCtl.st = DiagState{RunID: runID, Running: true, Started: time.Now().Format("2006-01-02 15:04:05"), Stage: "准备", StageAt: time.Now().UnixMilli()}
	diagCtl.cancel, diagCtl.done = cancel, done
	diagCtl.notice = ""
	started := diagCtl.st
	started.Items = []DiagItem{}
	diagCtl.mu.Unlock()
	go func() {
		defer close(done)
		defer cancel()
		defer func() {
			if p := recover(); p != nil { // never take the editor down with it
				oleLog("office diagnosis: panic %v", p)
				diagCtl.mu.Lock()
				diagCtl.st.Running, diagCtl.st.Stopping, diagCtl.st.Done = false, false, true
				diagCtl.st.Result = diagFail
				diagCtl.mu.Unlock()
			}
		}()
		run, err := newDiagRun("")
		if err == nil {
			diagCtl.mu.Lock()
			diagCtl.st.Dir = run.dir
			diagCtl.mu.Unlock()
			var msg string
			msg, err = run.claimContext(ctx)
			if msg != "" {
				diagCtl.mu.Lock()
				diagCtl.notice = msg
				diagCtl.mu.Unlock()
			}
		}
		if err != nil {
			finishDiagPreparation(ctx, err, run)
			return
		}
		runOffice(run, ctx)
	}()
	return started, nil
}

// A preparation failure has acquired no Office/test-mode resources. Do not
// run the normal cleanup, which could belong to a different controller.
func finishDiagPreparation(ctx context.Context, err error, run *diagRun) {
	diagCtl.mu.Lock()
	st := &diagCtl.st
	st.Running, st.Stopping, st.Done, st.Stage, st.StageAt = false, false, true, "", 0
	st.Ended = time.Now().Format("2006-01-02 15:04:05")
	st.Result, st.Error = diagFail, err.Error()
	status, detail := diagFail, "无法开始诊断："+err.Error()
	if ctx.Err() != nil {
		st.Result, st.Error = diagStopped, ""
		status, detail = diagSkipped, "准备期间已停止，没有启动检查程序"
	}
	st.Items = append(st.Items, DiagItem{Name: "准备", Status: status, Detail: detail})
	st.Counts = diagCount(st.Items)
	snap := *st
	diagCtl.mu.Unlock()
	if run != nil {
		writeDiagSummary(run.dir, snap)
	}
}

// diagStop asks a running diagnosis to stop (it cleans up and writes its report).
func diagStop() {
	diagCtl.mu.Lock()
	defer diagCtl.mu.Unlock()
	if diagCtl.st.Running && diagCtl.cancel != nil {
		diagCtl.st.Stopping = true
		diagCtl.cancel()
	}
}

func diagStopRun(runID string) error {
	diagCtl.mu.Lock()
	defer diagCtl.mu.Unlock()
	if runID == "" || runID != diagCtl.st.RunID {
		return fmt.Errorf("诊断状态已改变，请刷新后再停止")
	}
	if diagCtl.st.Running && diagCtl.cancel != nil {
		diagCtl.st.Stopping = true
		diagCtl.cancel()
	}
	return nil
}

// Closing cancels this window's run and waits for its owned cleanup.
// Running also includes preparation BEFORE claimContext has acquired the
// shared record. It does not establish ownership of the test-mode file.
// Only diagRun.finish (after a successful claim) may close that mode.
// If the grace expires, the owned record remains for startup cleanup.
func diagShutdown(wait time.Duration) {
	diagCtl.mu.Lock()
	running := diagCtl.st.Running
	done := diagCtl.done
	diagCtl.mu.Unlock()
	if !running || done == nil {
		return
	}
	diagStop()
	select {
	case <-done:
	case <-time.After(wait):
	}
}

// diagOpenFolder opens the last report folder in Explorer.
func diagOpenFolder() error {
	diagCtl.mu.Lock()
	dir := diagCtl.st.Dir
	diagCtl.mu.Unlock()
	if dir == "" {
		return fmt.Errorf("还没有报告")
	}
	return openDiagFolder(dir, launchDiagExplorer)
}

func launchDiagExplorer(exe, dir string) error {
	cmd := exec.Command(exe, dir)
	if err := cmd.Start(); err != nil {
		return err
	}
	return cmd.Process.Release()
}

func openDiagFolder(dir string, start func(string, string) error) error {
	var pins runtimePins
	defer pins.close()
	if err := pins.dir(dir); err != nil {
		return err
	}
	if _, err := pins.file(filepath.Join(dir, "summary.txt")); err != nil {
		return err
	}
	base, err := windows.GetWindowsDirectory()
	if err != nil {
		return err
	}
	if !filepath.IsAbs(base) || len(filepath.VolumeName(base)) != 2 {
		return os.ErrInvalid
	}
	return start(filepath.Join(base, "explorer.exe"), dir)
}

// A stale report window must not open the folder of a newer run.
func diagFolderForRun(runID string) (string, error) {
	diagCtl.mu.Lock()
	defer diagCtl.mu.Unlock()
	if runID == "" || runID != diagCtl.st.RunID {
		return "", fmt.Errorf("报告已切换，请重新打开诊断窗口")
	}
	if diagCtl.st.Dir == "" {
		return "", fmt.Errorf("还没有报告文件夹")
	}
	return diagCtl.st.Dir, nil
}

func diagOpenFolderRun(runID string) error {
	dir, err := diagFolderForRun(runID)
	if err != nil {
		return err
	}
	return openDiagFolder(dir, launchDiagExplorer)
}

// diagStartupCleanup runs when OpenDraw starts: what an earlier run left.
func diagStartupCleanup() {
	if msg := diagCleanupLeftover(); msg != "" {
		diagCtl.mu.Lock()
		diagCtl.notice = msg
		diagCtl.mu.Unlock()
	}
}

// diagCleanupLeftover: an earlier run that did not finish (its OpenDraw is
// gone), or finished but could not close everything, left test mode on or an
// Office process running – close and end exactly those (see mayEnd).
func diagCleanupLeftover() string {
	unlock, ok := diagLock()
	defer unlock()
	if !ok {
		return ""
	}
	return cleanupLocked()
}

// cleanupLocked: the clean-up, with the lock held.
func cleanupLocked() string {
	r, ok := readDiagRecord()
	if !ok || (!r.Finished && !diagControllerGone(r.Controller, r.Created)) {
		return ""
	}
	var notes []string
	// what could not be cleaned up stays in the record, to be tried again
	// at the next start (as finish keeps it): test mode that would not close,
	// and a Word of the diagnosis's own that is still running
	rest := r
	rest.TestMode, rest.Office, rest.Earlier = false, nil, nil
	rest.Scratch = pendingDiagScratch(r.Scratch, "", 0, 0)
	if len(rest.Scratch) > 0 {
		notes = append(notes, "临时检查文件仍在使用或无法核实，已保留")
	}
	if r.TestMode {
		if ok, why := closeTestMode(); ok {
			notes = append(notes, "已关闭测试模式")
		} else {
			notes = append(notes, "无法退出测试模式："+why+"（下次启动时重试）")
			rest.TestMode = true
		}
	}
	for _, o := range append(append([]officeOwned{}, r.Office...), r.Earlier...) {
		if o.Shared || !procAlive(o.Pid, o.Created) {
			continue
		}
		// tried again: a Word the diagnosis may end that did not end, or
		// whose windows could not all be looked at this time (not one that
		// shows a window now: that one is the user's to close)
		retry := false
		if may, why := mayEnd(o); !may {
			notes = append(notes, fmt.Sprintf("%s（进程 %d）%s", o.Name, o.Pid, why))
			_, complete := windowsOfAll(o.Pid)
			retry = !o.Keep && strings.EqualFold(o.Name, "WINWORD.EXE") && !complete
		} else {
			_, what := endOffice(o, 10*time.Second)
			notes = append(notes, fmt.Sprintf("%s（进程 %d）%s", o.Name, o.Pid, what))
			retry = true
		}
		if retry && procAlive(o.Pid, o.Created) {
			rest.Office = append(rest.Office, o)
		}
	}
	msg := ""
	if !r.Finished || len(notes) > 0 {
		msg = "上次的 Word / PPT 诊断没有正常结束"
		if r.Finished {
			msg = "上次的 Word / PPT 诊断留下了未清理的内容"
		}
		if len(notes) > 0 {
			msg += "：" + strings.Join(notes, "；")
		}
		msg += "。"
	}
	if cur, ok := readDiagRecord(); ok && cur.Controller == r.Controller && cur.Created == r.Created && cur.Dir == r.Dir && cur.Updated == r.Updated {
		if rest.TestMode || len(rest.Office) > 0 || len(rest.Scratch) > 0 {
			rest.Finished = true
			rest.Notice = msg
			rest.Updated = time.Now().UnixMilli()
			writeDiagRecord(rest)
		} else {
			_ = os.Remove(diagRecordPath())
		}
	}
	// nothing left any more, or the same as told at the last start
	if msg == "" || msg == r.Notice {
		return ""
	}
	return msg
}

// mayEnd never permits force-terminating Office. Even a newly created hidden
// Word may have acquired a user's document through another automation client.
func mayEnd(o officeOwned) (bool, string) {
	switch {
	case o.Shared:
		return false, "检查前就在运行或不是由检查启动的，未结束"
	case o.Keep:
		return false, "还开着其他文件，未结束"
	}
	return false, "诊断不强制结束 Office；无法排除隐藏的其他文档，请自行确认后关闭"
}

// reportWindows: what may go into the report of an Office process's
// windows – not the names of the user's own files.
func diagnosticWindowClass(class string) string {
	switch {
	case officeFrame(class), class == "Office 主窗口":
		return "Office 主窗口"
	case class == "#32770", class == "对话框":
		return "对话框"
	default:
		return "其他窗口"
	}
}

func reportWindows(ws []winInfo, o *officeOwned) []winInfo {
	if o == nil || o.Shared || o.Keep {
		return nil
	}
	out := make([]winInfo, 0, min(len(ws), 64))
	for _, w := range ws {
		out = append(out, winInfo{Class: diagnosticWindowClass(w.Class), Visible: w.Visible})
		if len(out) >= 64 {
			break
		}
	}
	return out
}

// ---------------------------------------------------------------- a run

type diagRun struct {
	dir, work string
	scratch   string // private temporary artefacts of this run
	exe       string
	job       *killJob
	progress  *os.File
	rec       diagRecord
	stopped   bool
	state     *OleState // from the self-test
	cli       bool
	spared    map[uint32]bool // Office processes left alone (they held other files)
	curMu     sync.Mutex
	cur       *exec.Cmd // the worker running now
}

// claim cleans up what an earlier run left and writes this run's record –
// unless another OpenDraw is running a diagnosis – in one locked section, so
// that two windows cannot both start one. notice: what the clean-up did.
func (r *diagRun) claim() (notice string, err error) {
	return r.claimContext(context.Background())
}

func (r *diagRun) claimContext(ctx context.Context) (notice string, err error) {
	unlock, ok := diagLockContext(ctx)
	defer unlock()
	if !ok {
		if ctx.Err() != nil {
			return "", ctx.Err()
		}
		return "", fmt.Errorf("另一个 OpenDraw 窗口正在处理诊断，请稍后再试")
	}
	notice = cleanupLocked()
	if ctx.Err() != nil {
		return notice, ctx.Err()
	}
	rec, exists := readDiagRecord()
	if !exists {
		if _, e := os.Lstat(diagRecordPath()); !os.IsNotExist(e) {
			return notice, fmt.Errorf("无法核对上次的诊断记录，未开始检查")
		}
	}
	if exists && !rec.Finished && !diagControllerGone(rec.Controller, rec.Created) && rec.Controller != uint32(os.Getpid()) {
		return notice, fmt.Errorf("另一个 OpenDraw 窗口正在诊断（进程 %d）", rec.Controller)
	}
	created, ok := handleCreated(windows.CurrentProcess())
	if !ok {
		return notice, fmt.Errorf("无法核对诊断进程，未开始检查")
	}
	r.rec = diagRecord{Controller: uint32(os.Getpid()), Created: created, Dir: diagSnapshot().RunID}
	// what the clean-up could not end yet stays known through this run
	if exists && rec.Finished {
		r.rec.Earlier = append(append(r.rec.Earlier, rec.Office...), rec.Earlier...)
		r.rec.Scratch = rec.Scratch
	}
	if len(r.rec.Scratch) >= maxDiagLeases || !r.saveRecord() {
		return notice, fmt.Errorf("无法保存诊断恢复记录，未开始检查")
	}
	return notice, nil
}

// Keep default reports in the current user's local application data.
func newDiagRun(dir string) (*diagRun, error) {
	exe, err := os.Executable()
	if err != nil {
		return nil, err
	}
	stamp := fmt.Sprintf("%s-%d-%d", time.Now().Format("20060102-150405"), os.Getpid(), diagRunSerial.Add(1))
	name := "OpenDraw-Office诊断-" + stamp
	if dir == "" {
		base, err := os.UserCacheDir()
		if err != nil {
			return nil, err
		}
		dir = filepath.Join(base, "StructureStudio", "诊断", name)
	}
	// A reused destination may contain raw files from an older version.
	// Leave them in place and create a separate directory for this report.
	if entries, err := os.ReadDir(dir); err == nil && len(entries) > 0 {
		dir = filepath.Join(dir, name)
	}
	if err := os.MkdirAll(dir, 0o700); err != nil {
		return nil, err
	}
	if err := os.WriteFile(filepath.Join(dir, "summary.txt"), []byte("\ufeff"+diagUnfinishedText), 0o600); err != nil {
		return nil, err
	}
	r := &diagRun{dir: dir, exe: exe, spared: map[uint32]bool{}}
	return r, nil
}

func (r *diagRun) setStage(s string) {
	_ = os.WriteFile(filepath.Join(r.privateDir(), "stage.txt"), []byte(stageLine(time.Now().UnixMilli(), s)), 0o644)
	diagCtl.mu.Lock()
	diagCtl.st.Stage = s
	diagCtl.st.StageAt = time.Now().UnixMilli()
	diagCtl.mu.Unlock()
}

func (r *diagRun) add(items ...DiagItem) {
	for _, it := range items {
		if r.progress != nil {
			_, _ = r.progress.WriteString(diagLine(DiagItem{Part: it.Part, Name: it.Name, Status: it.Status}) + "\r\n")
		}
	}
	diagCtl.mu.Lock()
	diagCtl.st.Items = append(diagCtl.st.Items, items...)
	diagCtl.mu.Unlock()
}

func (r *diagRun) saveRecord() bool {
	r.rec.Updated = time.Now().UnixMilli()
	return writeDiagRecord(r.rec)
}

func (r *diagRun) run(ctx context.Context) {
	r.job = newKillJob()
	defer r.finish()
	lease, err := newDiagScratch(r.rec.Controller, r.rec.Created)
	if err != nil {
		r.add(DiagItem{Name: "准备", Status: diagFail, Detail: err.Error()})
		return
	}
	r.scratch, r.work = lease.path(), filepath.Join(lease.path(), "documents")
	r.rec.Scratch = append(r.rec.Scratch, lease)
	if !r.saveRecord() {
		r.add(DiagItem{Name: "准备", Status: diagFail, Detail: "无法记录临时文件的归属，未开始检查"})
		return
	}
	r.progress, _ = os.OpenFile(filepath.Join(r.privateDir(), "progress.txt"), os.O_CREATE|os.O_APPEND|os.O_WRONLY, 0o644)
	if r.progress != nil {
		_, _ = r.progress.WriteString("\ufeff")
	}
	oleLog("office diagnosis started")
	defer func() {
		if p := recover(); p != nil { // reported; the clean-up above still runs
			oleLog("office diagnosis: panic %v", p)
			r.curMu.Lock()
			if r.cur != nil && r.cur.Process != nil {
				_ = r.cur.Process.Kill() // a worker must not go on driving Office
			}
			r.curMu.Unlock()
			r.add(DiagItem{Name: "诊断程序出错", Status: diagFail, Detail: fmt.Sprint(p)})
		}
	}()

	if r.job.h == 0 {
		r.add(DiagItem{Name: "诊断准备", Status: diagFail, Detail: "无法建立辅助程序退出保护，没有启动检查程序"})
		return
	}
	st := oleStatus()
	if st.AdminSelf {
		r.add(DiagItem{Name: "运行方式", Status: diagFail, Detail: "OpenDraw 是以管理员身份运行的，Word / PPT 通常不是，两者看到的设置可能不同。请正常启动 OpenDraw（不要选“以管理员身份运行”）再诊断。"})
		return
	}
	if !r.initialAssociation(ctx, st, probeOwnProcessContext) {
		r.stopped = ctx.Err() != nil
		return
	}
	// 1. the self-test (no Office needed); it turns test mode on itself, so
	// the record says so first (OpenDraw ended meanwhile: the next start
	// closes it)
	r.setStage("自检")
	r.rec.TestMode = true
	r.saveRecord()
	r.selftest(ctx)
	if ctx.Err() != nil {
		r.stopped = true
		return
	}
	// 2. a 32-bit start, as a 32-bit Office makes it
	r.setStage("32 位启动实测")
	since := nowFiletime()
	r.probe32(ctx)
	r.setStage("等待测试程序结束")
	waitServersCtx(ctx, since, 20*time.Second)
	if ctx.Err() != nil {
		r.stopped = true
		return
	}
	// 3. Word and PowerPoint, with test mode on – renewed before each part:
	// it lasts 15 minutes, a part may take up to 12
	r.setStage("打开测试模式")
	r.rec.TestMode = true
	r.saveRecord()
	for i, key := range []string{"word", "ppt"} {
		if ctx.Err() != nil {
			break
		}
		err := setOleTestMode(true)
		if i == 0 || err != nil {
			r.add(DiagItem{Part: "测试模式", Name: map[bool]string{true: "打开测试模式", false: "延长测试模式"}[i == 0], Status: map[bool]string{true: diagPass, false: diagFail}[err == nil], Detail: errText(err)})
		}
		if err != nil {
			break
		}
		r.worker(ctx, key)
	}
	if ctx.Err() != nil {
		r.stopped = true
	}
}

func diagnosticProgram(name string) string {
	if name == "" {
		return ""
	}
	if strings.EqualFold(filepath.Base(name), "OpenDraw.exe") {
		return "OpenDraw.exe"
	}
	return "其他程序"
}

func diagnosticAssociation(s OleState) OleState {
	result := OleState{Supported: s.Supported, Registered: s.Registered, Path: diagnosticProgram(s.Path),
		Current: s.Current, Missing: s.Missing, Redirected: s.Redirected, FromMachine: s.FromMachine,
		MachineOther: s.MachineOther, MachineSelf: s.MachineSelf, MachinePath: diagnosticProgram(s.MachinePath),
		Elevated: s.Elevated, AdminSelf: s.AdminSelf, OtherUser: s.OtherUser}
	if s.ReadError != "" {
		result.ReadError = "无法核对"
	}
	for _, r := range s.Regs {
		r.Path = diagnosticProgram(r.Path)
		result.Regs = append(result.Regs, r)
	}
	return result
}

func diagnosticProbe(p OleProbe) OleProbe {
	return OleProbe{Bits: p.Bits, OK: p.OK, Exe: diagnosticProgram(p.Exe), Current: p.Current, FromRegistry: p.FromRegistry,
		Inferred: p.Inferred, NotRun: p.NotRun, Configured: p.Configured, Status: probeStatus(p)}
}

// This observation is captured before the self-test is allowed to register
// this executable. A later successful self-test must not erase an earlier
// activation failure or be presented as the original association working.
func (r *diagRun) initialAssociation(ctx context.Context, st OleState, probe func(context.Context, time.Duration) OleProbe) bool {
	r.setStage("诊断前关联与自然启动（不更改设置）")
	record := struct {
		RunID       string
		Version     string
		Phase       string
		CapturedUTC string
		FinishedUTC string
		State       OleState
		Probe       *OleProbe
		Notice      string
	}{RunID: diagSnapshot().RunID, Version: AppVersion, Phase: "before-selftest-registration", CapturedUTC: time.Now().UTC().Format(time.RFC3339Nano), State: diagnosticAssociation(st), Notice: "配置为本进程只读视图；启动实测只创建和释放测试对象，不是 Office 鼠标双击。之后自检可按开始前说明启用本程序；不能用其成功回推原始关联。只记录程序类别，不保存路径。"}
	write := func() error {
		if b, e := json.MarshalIndent(record, "", "  "); e == nil {
			return os.WriteFile(filepath.Join(r.privateDir(), "initial-association.json"), b, 0644)
		} else {
			return e
		}
	}
	failedWrite := func(err error) bool {
		if err != nil {
			r.add(DiagItem{Part: "诊断前", Name: "保存诊断前状态", Status: diagFail, Detail: "无法保存原始关联证据，未继续启用或自检：" + err.Error()})
			return true
		}
		return false
	}
	if failedWrite(write()) {
		return false
	}
	if st.ReadError != "" {
		r.add(DiagItem{Part: "诊断前", Name: "自检前读取的关联", Status: probeUnconfirmed, Detail: "登记状态无法核对，未启动或重新登记"})
		return false
	}
	detail := "未读到关联程序"
	if st.Path != "" {
		detail = st.Path
	}
	r.add(DiagItem{Part: "诊断前", Name: "自检前读取的关联", Status: checkInfo, Detail: detail + "（只读配置，不代表 COM 实际选择）"})
	if ctx.Err() != nil {
		r.add(DiagItem{Part: "诊断前", Name: "自检前自然启动实测", Status: diagSkipped, Detail: "已停止，没有启动探测程序"})
		return false
	}
	p := probe(ctx, 45*time.Second)
	observation := diagnosticProbe(p)
	record.Probe = &observation
	record.FinishedUTC = time.Now().UTC().Format(time.RFC3339Nano)
	if failedWrite(write()) {
		return false
	}
	if ctx.Err() != nil {
		r.add(DiagItem{Part: "诊断前", Name: "自检前自然启动实测", Status: diagSkipped, Detail: "已停止；配置没有由本步骤更改"})
		return false
	}
	r.add(DiagItem{Part: "诊断前", Name: "自检前自然启动实测", Status: probeStatus(p), Detail: probeText(p) + "；独立探测进程创建对象，不是 Office 鼠标双击"})
	if !st.Current {
		r.add(DiagItem{Part: "诊断前", Name: "后续自检的启用范围", Status: checkInfo, Detail: "当前读取的关联不是本程序。按开始前说明，后续自检会尝试启用本程序；前面的配置和启动结果已单独保留。"})
	}
	return true
}

// waitServersCtx: waitServers that a stop ends at once.
func waitServersCtx(ctx context.Context, since int64, max time.Duration) bool {
	deadline := time.Now().Add(max)
	for ctx.Err() == nil && time.Now().Before(deadline) {
		if len(embeddedServers(since)) == 0 {
			return true
		}
		select {
		case <-ctx.Done():
		case <-time.After(400 * time.Millisecond):
		}
	}
	return false
}

// closeTest closes test mode when the run opened it (and checks it), or
// when a self-test that was ended left it on.
func (r *diagRun) closeTest() {
	if !r.rec.TestMode {
		return
	}
	r.setStage("关闭测试模式")
	ok, why := closeTestMode()
	if r.rec.TestMode || !ok {
		r.add(DiagItem{Part: "测试模式", Name: "关闭测试模式", Status: map[bool]string{true: diagPass, false: diagFail}[ok], Detail: why})
	}
	if ok {
		r.rec.TestMode = false
		r.saveRecord()
	}
}

// officeGone waits for the Office processes the run used to quit; one still
// still running is reported, never force-ended, including a hidden Word.
func (r *diagRun) officeGone() {
	for _, o := range r.rec.Office {
		if o.Shared || o.Keep || r.spared[o.Pid] || !procAlive(o.Pid, o.Created) {
			continue
		}
		r.setStage(map[bool]string{true: "等待 Word 退出", false: "等待 PowerPoint 退出"}[strings.EqualFold(o.Name, "WINWORD.EXE")])
		part := map[bool]string{true: "Word", false: "PowerPoint"}[strings.EqualFold(o.Name, "WINWORD.EXE")]
		deadline := time.Now().Add(diagOfficeExitGrace)
		for procAlive(o.Pid, o.Created) && time.Now().Before(deadline) {
			time.Sleep(250 * time.Millisecond)
		}
		if !procAlive(o.Pid, o.Created) {
			continue
		}
		if may, why := mayEnd(o); !may {
			r.add(DiagItem{Part: part, Name: part + "：退出", Status: probeUnconfirmed, Detail: fmt.Sprintf("%s（进程 %d）检查结束后仍在运行，%s", part, o.Pid, why)})
			continue
		}
		_, what := endOffice(o, 10*time.Second)
		r.add(DiagItem{Part: part, Name: part + "：退出", Status: checkInfo, Detail: fmt.Sprintf("%s（进程 %d）检查结束 10 秒后仍在运行，%s", part, o.Pid, what)})
	}
}

// finish writes the report and forgets the run (unless test mode or an
// Office process is left: then the record stays for the next start).
func (r *diagRun) finish() {
	r.closeTest()
	r.officeGone()
	if r.scratch != "" {
		r.setStage("写报告")
	}
	// (still running until the record is settled below: a new run can only
	// start after that)
	diagCtl.mu.Lock()
	st := &diagCtl.st
	st.Ended = time.Now().Format("2006-01-02 15:04:05")
	st.Counts = diagCount(st.Items)
	st.Result = diagVerdict(st.Items, r.stopped)
	st.Stage = "写报告"
	snap := *st
	snap.Running, snap.Stopping, snap.Done, snap.Stage, snap.StageAt = false, false, true, "", 0
	snap.Items = append(make([]DiagItem, 0, len(st.Items)), st.Items...)
	diagCtl.mu.Unlock()
	writeDiagSummary(r.dir, snap)
	if r.progress != nil {
		r.progress.Close()
	}
	// what is left (test mode, an Office process of the run) is cleaned up
	// by the next run or the next start of OpenDraw; the record is this run's
	// own only while nobody else has written one
	r.job.close() // helpers a killed worker left behind end with it
	r.rec.Scratch = pendingDiagScratch(r.rec.Scratch, r.scratch, r.rec.Controller, r.rec.Created)
	left := r.rec.TestMode || len(r.rec.Scratch) > 0
	for _, o := range append(append([]officeOwned{}, r.rec.Office...), r.rec.Earlier...) {
		if !o.Shared && !o.Keep && strings.EqualFold(o.Name, "WINWORD.EXE") && procAlive(o.Pid, o.Created) {
			left = true
		}
	}
	func() {
		unlock, ok := diagLock()
		defer unlock()
		if !ok {
			return // the next clean-up sees the record as it is
		}
		if cur, ok := readDiagRecord(); !ok || cur.Dir != r.rec.Dir || cur.Controller != r.rec.Controller || cur.Created != r.rec.Created {
			return
		}
		if !left {
			_ = os.Remove(diagRecordPath())
		} else {
			r.rec.Finished = true
			r.saveRecord()
		}
	}()
	diagCtl.mu.Lock()
	diagCtl.st.Running, diagCtl.st.Stopping, diagCtl.st.Done, diagCtl.st.Stage, diagCtl.st.StageAt = false, false, true, "", 0
	diagCtl.mu.Unlock()
	oleLog("office diagnosis done: %s", snap.Result)
}

// The live window can display detailed local errors. The shareable files
// contain only diagnostic step names and statuses, never native Office files,
// process logs, arbitrary error strings, or environment paths.
func writeDiagSummary(dir string, live DiagState) {
	st := DiagState{RunID: live.RunID, Started: live.Started, Ended: live.Ended, Done: live.Done,
		Result: live.Result, Counts: live.Counts}
	for _, item := range live.Items {
		st.Items = append(st.Items, DiagItem{Part: item.Part, Name: item.Name, Status: item.Status})
	}
	_ = os.WriteFile(filepath.Join(dir, "summary.txt"), []byte("\ufeff"+diagSummaryText(st, []string{"OpenDraw " + AppVersion})), 0600)
	if b, err := json.MarshalIndent(st, "", "  "); err == nil {
		_ = os.WriteFile(filepath.Join(dir, "summary.json"), b, 0600)
	}
}

func (r *diagRun) privateDir() string {
	if r.scratch != "" {
		return r.scratch
	}
	return r.dir
}

// runChild starts OpenDraw.exe with a switch (in the job), waits up to
// `timeout`; on stop or time-out it ends that process (its own child).
func (r *diagRun) runChild(ctx context.Context, timeout time.Duration, args ...string) (code int, timedOut bool, err error) {
	if ctx.Err() != nil {
		return -1, false, ctx.Err()
	}
	cmd := exec.Command(r.exe, args...)
	cmd.SysProcAttr = &syscall.SysProcAttr{HideWindow: true}
	if err := startProbeInJob(cmd, r.job); err != nil {
		return -1, false, err
	}
	done := make(chan struct{})
	go func() { _ = waitJobCommand(cmd); close(done) }()
	select {
	case <-done:
		if cmd.ProcessState == nil {
			return -1, false, fmt.Errorf("无法确认检查进程退出状态")
		}
		code = cmd.ProcessState.ExitCode()
		if code != 0 {
			return code, false, fmt.Errorf("检查进程退出码 %d", code)
		}
		return code, false, nil
	case <-ctx.Done():
		if gone, why := stopDiagHelper(cmd, done, diagHelperExitLimit); !gone {
			return -1, false, fmt.Errorf("%w；%s", ctx.Err(), why)
		}
		return -1, false, ctx.Err()
	case <-time.After(timeout):
		if gone, why := stopDiagHelper(cmd, done, diagHelperExitLimit); !gone {
			return -1, true, fmt.Errorf("%s", why)
		}
		return -1, true, nil
	}
}

// ---------------------------------------------------------------- self-test

// the self-test starts the object server several times; it normally takes
// well under a minute
const diagSelftestLimit = 240 * time.Second

func (r *diagRun) selftest(ctx context.Context) {
	rep := filepath.Join(r.privateDir(), "selftest.json")
	_, timedOut, err := r.runChild(ctx, diagSelftestLimit, "--ole-selftest", rep)
	b, rerr := os.ReadFile(rep)
	var tr struct {
		Checks []checkResult
		Extra  struct{ State *OleState }
	}
	if rerr == nil {
		rerr = json.Unmarshal(b, &tr)
	}
	if rerr != nil {
		// ended before its report: what it found so far, line by line
		tr.Checks = readSelftestProgress(rep + selftestProgressExt)
	}
	switch {
	case ctx.Err() != nil:
		r.add(DiagItem{Part: "自检", Name: "自检", Status: diagSkipped, Detail: "已停止"})
	case timedOut:
		detail := "已结束自检进程"
		if err != nil {
			detail = err.Error()
		}
		r.add(DiagItem{Part: "自检", Name: "自检", Status: diagFail, Detail: fmt.Sprintf("%d 秒内没有完成，%s；下面是它已完成的项目", int(diagSelftestLimit/time.Second), detail)})
	case err != nil:
		r.add(DiagItem{Part: "自检", Name: "自检", Status: diagFail, Detail: "无法运行：" + err.Error()})
	case rerr != nil:
		r.add(DiagItem{Part: "自检", Name: "自检", Status: diagFail, Detail: "没有生成报告：" + rerr.Error()})
	}
	r.add(selftestItems(tr.Checks)...)
	if rerr == nil {
		r.state = tr.Extra.State
	}
	_ = os.Remove(rep + selftestProgressExt)
}

// readSelftestProgress reads the checks a self-test wrote as it went.
func readSelftestProgress(file string) []checkResult {
	b, err := os.ReadFile(file)
	if err != nil {
		return nil
	}
	var out []checkResult
	for _, line := range strings.Split(string(b), "\n") {
		var c checkResult
		if json.Unmarshal([]byte(strings.TrimSpace(line)), &c) == nil && c.Name != "" {
			out = append(out, c)
		}
	}
	return out
}

// ---------------------------------------------------------------- 32-bit

// What a 32-bit Office really starts: a 32-bit PowerShell (part of Windows)
// creates an object the way it does (COM looks in the 32-bit registry view
// first) and holds it; the diagnosis meanwhile names the process that
// answered, then lets the 32-bit side go. The 32-bit side reports its
// phase: activating, holding, failed, released.
const probe32Script = `$Report = $env:OPENDRAW_PROBE_REPORT
$Release = $env:OPENDRAW_PROBE_RELEASE
$r = [ordered]@{ Bits = [IntPtr]::Size * 8; Phase = 'activating'; Error = ''; HResult = '' }
function Save { for ($i = 0; $i -lt 20; $i++) { try { ($r | ConvertTo-Json) | Set-Content -Encoding UTF8 -LiteralPath $Report -ErrorAction Stop; return } catch { Start-Sleep -Milliseconds 50 } } }
Save
$obj = $null
try {
  $type = [Type]::GetTypeFromCLSID([Guid]'0911C262-1067-4445-A7C3-AEFE5FA43A4F')
  $obj = [Activator]::CreateInstance($type)
  $r.Phase = 'holding'
  Save
  $t0 = Get-Date
  while (-not (Test-Path -LiteralPath $Release) -and ((Get-Date) - $t0).TotalSeconds -lt 60) { Start-Sleep -Milliseconds 200 }
  $r.Phase = 'released'
} catch {
  $e = $_.Exception
  while ($e.InnerException) { $e = $e.InnerException }
  $r.Phase = 'failed'
  $r.Error = $e.Message
  $r.HResult = '0x{0:X8}' -f $e.HResult
} finally {
  if ($null -ne $obj) { [void][Runtime.InteropServices.Marshal]::FinalReleaseComObject($obj) }
}
Save
`

type probe32Report struct {
	Bits    int
	Phase   string
	Error   string
	HResult string
}

func readProbe32(file string) *probe32Report {
	b, err := os.ReadFile(file)
	if err != nil {
		return nil
	}
	b = []byte(strings.TrimPrefix(string(b), "\ufeff"))
	var p probe32Report
	if json.Unmarshal(b, &p) != nil || p.Phase == "" {
		return nil
	}
	return &p
}

func (r *diagRun) probe32(ctx context.Context) {
	buf := make([]uint16, 32768)
	n, _, _ := kern2.NewProc("GetSystemWow64DirectoryW").Call(uintptr(unsafe.Pointer(&buf[0])), uintptr(len(buf)))
	var ps32 string
	if n > 0 && n < uintptr(len(buf)) {
		ps32 = filepath.Join(windows.UTF16ToString(buf[:n]), `WindowsPowerShell\v1.0\powershell.exe`)
	}
	r.runProbe32(ctx, ps32)
}

func (r *diagRun) runProbe32(ctx context.Context, ps32 string) {
	name := "双击时启动的程序（32 位启动实测）"
	add := func(st, d string) { r.add(DiagItem{Part: "32 位", Name: name, Status: st, Detail: d}) }
	if ctx.Err() != nil {
		add(diagSkipped, "已停止，没有启动32位检查程序")
		return
	}
	if _, err := os.Stat(ps32); err != nil {
		add(diagSkipped, "未找到 32 位 PowerShell，无法实测")
		return
	}
	report := filepath.Join(r.privateDir(), "probe32.json")
	release := filepath.Join(r.privateDir(), "probe32.release")
	for _, previous := range []string{report, release} {
		if err := os.Remove(previous); err != nil && !os.IsNotExist(err) {
			add(probeUnconfirmed, "无法准备诊断结果文件："+err.Error())
			return
		}
	}
	before := processNames()
	logLen := oleLogSize()
	cmd := exec.Command(ps32, "-NoProfile", "-NonInteractive", "-Command", probe32Script)
	cmd.Env = append(os.Environ(), "OPENDRAW_PROBE_REPORT="+report, "OPENDRAW_PROBE_RELEASE="+release)
	cmd.SysProcAttr = &syscall.SysProcAttr{HideWindow: true, CreationFlags: 0x08000000} // CREATE_NO_WINDOW
	if err := startProbeInJob(cmd, r.job); err != nil {
		add(probeUnconfirmed, "无法启动 32 位 PowerShell："+err.Error())
		return
	}
	exited := make(chan struct{})
	go func() { _ = waitJobCommand(cmd); close(exited) }()
	var p *probe32Report
	ended := false
	var found logServer
	var foundPid uint32
	var exe string
	deadline := time.Now().Add(70 * time.Second)
wait:
	for time.Now().Before(deadline) {
		if x := readProbe32(report); x != nil {
			p = x
		}
		if p != nil && p.Phase != "activating" {
			break
		}
		select {
		case <-exited:
			time.Sleep(300 * time.Millisecond)
			if x := readProbe32(report); x != nil {
				p = x
			}
			ended = p == nil || p.Phase == "activating"
			break wait
		case <-ctx.Done():
			break wait
		case <-time.After(300 * time.Millisecond):
		}
	}
	if p != nil && p.Phase == "holding" {
		found = probeServer(serversFromLog(oleLogTail(logLen)), before)
		foundPid = found.pid
		if foundPid == 0 {
			var news []uint32
			for pid, name := range processNames() {
				if _, old := before[pid]; old || !isOurExe(name) {
					continue
				}
				if born, ok := processCreated(pid); ok && hasEmbeddingArg(processCommandLineAt(pid, born)) {
					news = append(news, pid)
				}
			}
			if len(news) == 1 {
				foundPid = news[0]
			}
		}
		if foundPid != 0 {
			exe = processImage(foundPid)
			if exe == "" {
				exe = found.exe
			}
		}
	}
	releaseErr := os.WriteFile(release, []byte("release"), 0o644)
	forcedStop := ""
	if !waitDiagExit(exited, diagStopGrace) {
		gone, why := stopDiagHelper(cmd, exited, diagHelperExitLimit)
		forcedStop = why
		if !gone {
			add(probeUnconfirmed, why)
			return
		}
	}
	code := -1
	if cmd.ProcessState != nil {
		code = cmd.ProcessState.ExitCode()
	}
	// Holding proves activation only. The helper must publish its completed
	// release and exit normally before this whole check can be called passed.
	observed := ""
	if exe != "" {
		observed = "；已识别回应程序：" + exe
	}
	final := readProbe32(report)
	if ctx.Err() == nil {
		switch {
		case releaseErr != nil:
			add(probeUnconfirmed, "无法通知32位检查程序释放对象："+releaseErr.Error()+observed)
			return
		case forcedStop != "":
			add(probeUnconfirmed, "32位检查程序连接释放超时；"+forcedStop+observed)
			return
		case code != 0:
			add(diagFail, fmt.Sprintf("32位检查程序异常结束（退出码 %d），连接释放未确认%s", code, observed))
			return
		case p != nil && p.Phase == "holding" && (final == nil || final.Phase != "released"):
			add(probeUnconfirmed, "32位检查程序已退出，但没有完整的连接释放结果"+observed)
			return
		}
	}
	if final != nil {
		p = final
	}
	st := r.state
	switch {
	case ctx.Err() != nil:
		add(diagSkipped, "已停止")
	case p == nil:
		add(probeUnconfirmed, fmt.Sprintf("32 位 PowerShell 没有开始检查（退出码 %d）", code))
	case p.Bits != 32:
		add(diagSkipped, fmt.Sprintf("探测程序没有以 32 位运行（%d 位）", p.Bits))
	case p.Phase == "activating" && ended:
		add(probeUnconfirmed, fmt.Sprintf("32 位 PowerShell 在检查中途退出（退出码 %d）", code))
	case p.Phase == "activating":
		add(diagFail, "登记的程序 70 秒内没有回应")
	case p.Phase == "failed":
		hr := uint32(0)
		fmt.Sscanf(strings.TrimPrefix(p.HResult, "0x"), "%X", &hr)
		why := probeErrorText(hr)
		if st != nil && st.Current && (p.HResult == "0x80040154" || p.HResult == "0x80070002" || p.HResult == "0x80070003") {
			why += "；与本程序读到的设置不一致（设置：" + st.Path + "）"
		}
		add(diagFail, "由 32 位进程验证："+why)
	default:
		if foundPid == 0 || exe == "" {
			add(probeUnconfirmed, "有程序回应，但无法确定是哪个程序")
			return
		}
		ver := fileVersion(exe)
		what := exe
		if ver != "" {
			what += "（" + ver + "）"
		}
		self, _ := os.Executable()
		if samePath(exe, self) {
			add(diagPass, "由 32 位进程验证："+what)
			return
		}
		why := "由 32 位进程验证，启动的是另一个程序：" + what
		if st != nil && st.Current {
			why += "；与本程序读到的设置不一致（设置：" + st.Path + "）"
		}
		add(diagFail, why)
	}
}

// ---------------------------------------------------------------- Office parts

func (r *diagRun) worker(ctx context.Context, key string) {
	part := map[string]string{"word": "Word", "ppt": "PowerPoint"}[key]
	if ctx.Err() != nil {
		r.add(DiagItem{Part: part, Name: part, Status: diagSkipped, Detail: "已停止，没有启动检查进程"})
		return
	}
	r.setStage(part + "：启动检查进程")
	for _, f := range []string{"-results.jsonl", "-stage.txt", "-office.json", "-plan.json", "-done", "-stop"} {
		_ = os.Remove(filepath.Join(r.privateDir(), key+f))
	}
	cmd := exec.Command(r.exe, "--office-diag-worker", key, r.privateDir(), r.work)
	cmd.SysProcAttr = &syscall.SysProcAttr{HideWindow: true}
	since := nowFiletime()
	if err := startProbeInJob(cmd, r.job); err != nil {
		r.add(DiagItem{Part: part, Name: part, Status: diagFail, Detail: "无法启动检查进程：" + err.Error()})
		return
	}
	r.curMu.Lock()
	r.cur = cmd
	r.curMu.Unlock()
	defer func() {
		r.curMu.Lock()
		r.cur = nil
		r.curMu.Unlock()
		if p := recover(); p != nil {
			_ = cmd.Process.Kill() // it must not go on driving Office
			panic(p)
		}
	}()
	exited := make(chan struct{})
	go func() { _ = waitJobCommand(cmd); close(exited) }()
	results := filepath.Join(r.privateDir(), key+"-results.jsonl")
	var off int64
	var owned *officeOwned
	var lastOffice []byte
	slot := -1 // its entry in the record
	started := time.Now()
	stage, stageAt := "", time.Now()
	drain := func() {
		var items []DiagItem
		items, off = readResults(results, off)
		r.add(items...)
		// the Office process, the worker's documents open now, whether it is
		// to be kept (saved to the record when that changed)
		if b, err := os.ReadFile(filepath.Join(r.privateDir(), key+"-office.json")); err == nil && !bytes.Equal(b, lastOffice) {
			var o officeOwned
			if json.Unmarshal(b, &o) == nil && o.Pid != 0 && o.Created != 0 && (owned == nil || (owned.Pid == o.Pid && owned.Created == o.Created)) {
				lastOffice = b
				if owned == nil {
					r.rec.Office = append(r.rec.Office, o)
					slot = len(r.rec.Office) - 1
				} else {
					r.rec.Office[slot] = o
				}
				owned = &o
				r.saveRecord()
			}
		}
		if b, err := os.ReadFile(filepath.Join(r.privateDir(), key+"-stage.txt")); err == nil {
			if _, s, ok := parseStage(string(b)); ok && s != stage {
				// A wall-clock change (or malformed future timestamp) must not
				// defeat the watchdog. Budget with this process's monotonic clock.
				stage, stageAt = s, time.Now()
				r.setStage(s)
			}
		}
	}
	tick := time.NewTicker(500 * time.Millisecond)
	defer tick.Stop()
	for {
		select {
		case <-exited:
			drain()
			_, doneErr := os.Stat(filepath.Join(r.privateDir(), key+"-done"))
			if doneErr != nil || cmd.ProcessState == nil || cmd.ProcessState.ExitCode() != 0 {
				code := -1
				if cmd.ProcessState != nil {
					code = cmd.ProcessState.ExitCode()
				}
				ended := r.endOffice(owned, part, since, stage != "")
				r.add(DiagItem{Part: part, Name: part + "：检查进程意外结束", Status: diagFail, Detail: fmt.Sprintf("在「%s」时退出（退出码 %d）；%s", orText(stage, "启动"), code, ended)})
				r.skipRest(key, part, stage, "检查进程意外结束", false)
			}
			return
		case <-ctx.Done():
			// let the worker close its documents and quit (a short while), then end it
			at := orText(stage, "启动")
			_ = os.WriteFile(filepath.Join(r.privateDir(), key+"-stop"), []byte("stop"), 0o644)
			exitedCleanly := waitDiagExit(exited, diagStopGrace)
			drain()
			_, derr := os.Stat(filepath.Join(r.privateDir(), key+"-done"))
			cleanExit := exitedCleanly && derr == nil && cmd.ProcessState != nil && cmd.ProcessState.ExitCode() == 0
			var ended string
			if cleanExit {
				// it closed its documents and quit: whatever is still running
				// is looked at after the grace period (officeGone)
				ended = "检查进程已结束，已记录清理结果"
			} else {
				ended = r.endPart(cmd, exited, owned, part, since, stage != "")
				if exitedCleanly && cmd.ProcessState != nil && cmd.ProcessState.ExitCode() != 0 {
					r.add(DiagItem{Part: part, Name: part + "：停止时异常退出", Status: diagFail, Detail: fmt.Sprintf("检查进程退出码 %d，清理结果未确认", cmd.ProcessState.ExitCode())})
				}
			}
			r.add(DiagItem{Part: part, Name: part + "：已停止", Status: diagSkipped, Detail: "在「" + at + "」时停止；" + ended})
			r.skipRest(key, part, stage, "已停止", cleanExit)
			return
		case <-tick.C:
			drain()
			age, total := time.Since(stageAt), time.Since(started)
			limit := diagStageLimit(stage)
			if age > limit || total > diagPartLimit {
				why := fmt.Sprintf("超过 %d 秒没有进展", int(age.Seconds()))
				if age <= limit {
					why = fmt.Sprintf("这一部分超过 %d 分钟没有完成（当前步骤已进行 %d 秒）", int(diagPartLimit/time.Minute), int(age.Seconds()))
				}
				r.stall(key, part, orText(stage, part+"：启动"), why, age, cmd, exited, owned, since)
				return
			}
		}
	}
}

// endPart ends the part's worker (our own child), then its Office process.
func (r *diagRun) endPart(cmd *exec.Cmd, exited chan struct{}, owned *officeOwned, part string, since int64, requested bool) string {
	gone, why := stopDiagHelper(cmd, exited, diagHelperExitLimit)
	if !gone {
		r.add(DiagItem{Part: part, Name: part + "：检查进程退出", Status: probeUnconfirmed, Detail: why})
	}
	return why + "；" + r.endOffice(owned, part, since, requested)
}

// endOffice ends the Office process a part used – when that is exactly
// known, not shared, and holds nothing but the diagnosis's own documents.
// requested: the worker got as far as asking for Office.
func (r *diagRun) endOffice(owned *officeOwned, part string, since int64, requested bool) string {
	switch {
	case owned == nil && !requested:
		return "检查进程没有启动 " + part
	case owned == nil:
		// which Office process started for it cannot be told: none is ended
		var cands []string
		for _, p := range listProcesses(map[string]string{"Word": "WINWORD.EXE", "PowerPoint": "POWERPNT.EXE"}[part]) {
			if p.Created >= since && byAutomation(p.Cmd) {
				cands = append(cands, fmt.Sprint(p.Pid))
			}
		}
		s := "无法确定是哪个 " + part + " 进程，没有结束任何 " + part
		if len(cands) > 0 {
			s += "（检查期间由程序调用启动的 " + part + " 进程：" + strings.Join(cands, "、") + "；如果它不在任务栏上、也没有打开你的文件，可以在任务管理器中结束）"
		}
		return s
	case owned.Shared:
		return fmt.Sprintf("%s（进程 %d）检查前就在运行或不是由检查启动的，未结束", part, owned.Pid)
	case owned.Keep:
		r.spared[owned.Pid] = true
		return fmt.Sprintf("%s（进程 %d）还开着其他文件，未结束", part, owned.Pid)
	case !procAlive(owned.Pid, owned.Created):
		return fmt.Sprintf("%s（进程 %d）已不在运行", part, owned.Pid)
	}
	if may, why := mayEnd(*owned); !may {
		r.spared[owned.Pid] = true
		return fmt.Sprintf("%s（进程 %d）%s", part, owned.Pid, why)
	}
	_, what := endOffice(*owned, 10*time.Second)
	return fmt.Sprintf("%s（进程 %d）%s", part, owned.Pid, what)
}

// Only bounded metadata belongs in a stall record. Neither diagnostic
// log tails, command lines, document names nor arbitrary stage text do.
func diagnosticStallRecord(stage string, age time.Duration, owned *officeOwned, wins []winInfo, servers int) map[string]any {
	return map[string]any{
		"Release": diagReleaseStage(stage), "Seconds": int(age.Seconds()), "Servers": servers,
		"SharedOrUnknown": owned == nil || owned.Shared || owned.Keep, "Windows": reportWindows(wins, owned),
	}
}

// stall: a step made no progress. Note what can be seen, end the part, go on.
func (r *diagRun) stall(key, part, stage, why string, age time.Duration, cmd *exec.Cmd, exited chan struct{}, owned *officeOwned, since int64) {
	var wins []winInfo
	if owned != nil && !owned.Shared && !owned.Keep && procAlive(owned.Pid, owned.Created) {
		wins = reportWindows(windowsOf(owned.Pid), owned)
	}
	servers := embeddedServers(since) // those started for this part, not the user's own
	diag := diagnosticStallRecord(stage, age, owned, wins, len(servers))
	if b, err := json.MarshalIndent(diag, "", "  "); err == nil {
		_ = os.WriteFile(filepath.Join(r.privateDir(), key+"-stall.json"), b, 0o600)
	}
	ended := r.endPart(cmd, exited, owned, part, since, true)
	d := why
	if t := windowsText(wins); t != "" {
		d += "；" + part + " 当时显示：" + t
	} else if owned != nil && (owned.Shared || owned.Keep) {
		d += "；未读取共享 Office 窗口内容"
	} else if owned != nil {
		d += "；" + part + " 没有显示任何窗口"
	}
	if len(servers) > 0 {
		var s []string
		for _, p := range servers {
			s = append(s, fmt.Sprint(p.Pid))
		}
		d += "；正在运行的 OpenDraw（为对象启动）：" + strings.Join(s, "、")
	} else {
		d += "；当时没有为对象启动的 OpenDraw"
	}
	d += "；" + ended + "。"
	name, status := part+"：检查超时", diagFail
	if diagReleaseStage(stage) {
		name, status = part+"：连接释放未确认", probeUnconfirmed
	}
	r.add(DiagItem{Part: part, Name: name, Status: status, Detail: d})
	r.skipRest(key, part, stage, "前一步卡住", false)
}

// skipRest lists the planned steps after `stage` as not carried out
// (quitRan: the last one, quitting, was – after a stop).
func (r *diagRun) skipRest(key, part, stage, why string, quitRan bool) {
	var plan []string
	if b, err := os.ReadFile(filepath.Join(r.privateDir(), key+"-plan.json")); err == nil {
		_ = json.Unmarshal(b, &plan)
	}
	rest := remainingSteps(plan, stage)
	if stage == "" {
		rest = plan
	}
	if quitRan && len(rest) > 0 {
		rest = rest[:len(rest)-1]
	}
	if len(rest) > 0 {
		r.add(DiagItem{Part: part, Name: part + "：后续步骤", Status: diagSkipped, Detail: why + "，没有执行：" + strings.Join(rest, "、")})
	}
}

// ---------------------------------------------------------------- command line

// runDiagCLI: OpenDraw.exe --office-diag [report folder]; exit code 0 all
// passed, 2 something failed, 4 nothing failed but something was not
// confirmed (or the run was stopped), 3 the run could not start.
func runDiagCLI(dir string) int {
	run, err := newDiagRun(dir)
	if err != nil {
		return 3
	}
	msg, err := run.claim()
	if msg != "" {
		oleLog("%s", msg)
	}
	if err != nil {
		return 3 // another OpenDraw is running a diagnosis
	}
	diagCtl.mu.Lock()
	diagCtl.st = DiagState{RunID: fmt.Sprintf("%d-%d-%d", os.Getpid(), time.Now().UnixNano(), diagRunSerial.Add(1)), Running: true, Dir: run.dir, Started: time.Now().Format("2006-01-02 15:04:05")}
	diagCtl.mu.Unlock()
	run.cli = true
	run.run(context.Background())
	switch diagSnapshot().Result {
	case diagPass:
		return 0
	case diagFail:
		return 2
	}
	return 4
}

// ---------------------------------------------------------------- screen

var (
	procGetDeviceCaps = gdi2.NewProc("GetDeviceCaps")
)

// screenInfo: the display figures Windows' metafile conversions use.
func screenInfo() (screenMetrics, bool) {
	hdc, _, _ := procGetDC.Call(0)
	if hdc == 0 {
		return screenMetrics{}, false
	}
	defer procReleaseDC.Call(0, hdc)
	cap := func(i uintptr) int32 { v, _, _ := procGetDeviceCaps.Call(hdc, i); return int32(v) }
	m := screenMetrics{HorzRes: cap(8), VertRes: cap(10), HorzSize: cap(4), VertSize: cap(6), LogPixX: cap(88), LogPixY: cap(90)}
	return m, m.HorzSize > 0 && m.LogPixX > 0
}
