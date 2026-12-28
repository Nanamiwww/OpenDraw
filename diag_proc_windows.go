//go:build windows

package main

// Processes and windows for the Word / PowerPoint diagnosis: who is running,
// with which command line and since when; ending exactly one process (the one
// started at a known time, never one that merely has the same id now); a job
// that ends the diagnosis's helper processes with it; and the windows (and
// dialog texts) of a program that stopped responding.

import (
	"os"
	"path/filepath"
	"strings"
	"sync"
	"syscall"
	"time"
	"unsafe"

	"golang.org/x/sys/windows"
)

type procInfo struct {
	Pid     uint32
	Name    string // program file name
	Exe     string `json:",omitempty"`
	Cmd     string `json:",omitempty"`
	Created int64  // FILETIME of its start (0 if it could not be read)
}

const processCommandLineInformation = 60 // PROCESSINFOCLASS (Windows 8.1+)

// processCreated: when the process started (FILETIME); false when it is gone
// or cannot be asked.
func processCreated(pid uint32) (int64, bool) {
	h, err := windows.OpenProcess(windows.PROCESS_QUERY_LIMITED_INFORMATION, false, pid)
	if err != nil {
		return 0, false
	}
	defer windows.CloseHandle(h)
	return handleCreated(h)
}

func handleCreated(h windows.Handle) (int64, bool) {
	var c, e, k, u windows.Filetime
	if err := windows.GetProcessTimes(h, &c, &e, &k, &u); err != nil {
		return 0, false
	}
	return int64(c.HighDateTime)<<32 | int64(c.LowDateTime), true
}

// Never combine a command line with a PID whose original creation identity
// is unknown or has changed. An unreadable process remains shared.
func processCommandLineAt(pid uint32, created int64) string {
	if pid == 0 || created == 0 {
		return ""
	}
	h, err := windows.OpenProcess(windows.PROCESS_QUERY_LIMITED_INFORMATION, false, pid)
	if err != nil {
		return ""
	}
	defer windows.CloseHandle(h)
	if !handleRunning(h, created) {
		return ""
	}
	return readProcessCommand(func(buf []byte) (uint32, error) {
		var n uint32
		err := windows.NtQueryInformationProcess(h, processCommandLineInformation, unsafe.Pointer(&buf[0]), uint32(len(buf)), &n)
		return n, err
	})
}

func readProcessCommand(query func([]byte) (uint32, error)) string {
	// Length in UNICODE_STRING is a USHORT byte count. Allow room for
	// its header, an optional NUL and alignment. Never use a partial result.
	const capacity = 65536 + 64
	size := uint32(8192)
	for attempt := 0; attempt < 3; attempt++ {
		buf := make([]byte, size)
		n, err := query(buf)
		if err == nil {
			if n > size || uintptr(n) < unsafe.Sizeof(windows.NTUnicodeString{}) {
				return ""
			}
			return commandUnicode(buf[:n])
		}
		if err != windows.STATUS_INFO_LENGTH_MISMATCH && err != windows.STATUS_BUFFER_TOO_SMALL && err != windows.STATUS_BUFFER_OVERFLOW || n <= size || n > capacity {
			return ""
		}
		size = n
	}
	return ""
}

func commandUnicode(buf []byte) string {
	if uintptr(len(buf)) < unsafe.Sizeof(windows.NTUnicodeString{}) {
		return ""
	}
	// UNICODE_STRING (Length, MaximumLength, Buffer) followed by the text
	us := (*windows.NTUnicodeString)(unsafe.Pointer(&buf[0]))
	if us.Buffer == nil || us.Length == 0 || us.Length%2 != 0 || us.Length > us.MaximumLength {
		return ""
	}
	start := uintptr(unsafe.Pointer(us.Buffer)) - uintptr(unsafe.Pointer(&buf[0]))
	if start < unsafe.Sizeof(*us) || start%2 != 0 || start >= uintptr(len(buf)) || uintptr(us.Length) > uintptr(len(buf))-start {
		return ""
	}
	u := unsafe.Slice((*uint16)(unsafe.Pointer(&buf[start])), us.Length/2)
	for _, v := range u {
		if v == 0 {
			return ""
		}
	}
	return windows.UTF16ToString(u)
}

// listProcesses lists the running processes, those with one of the given
// program names only (case does not matter), with command line and start.
func listProcesses(names ...string) []procInfo {
	want := map[string]bool{}
	for _, n := range names {
		want[strings.ToLower(n)] = true
	}
	var out []procInfo
	for pid, name := range processNames() {
		if len(want) > 0 && !want[strings.ToLower(name)] {
			continue
		}
		p := procInfo{Pid: pid, Name: name}
		p.Created, _ = processCreated(pid)
		p.Exe = processImage(pid)
		p.Cmd = processCommandLineAt(pid, p.Created)
		out = append(out, p)
	}
	return out
}

// procAlive: the process that started at `created` still runs. An unknown
// start time never matches (the id alone may belong to another process by
// now), and a process that has exited but is still held open is gone.
func procAlive(pid uint32, created int64) bool {
	if pid == 0 || created == 0 {
		return false
	}
	h, err := windows.OpenProcess(windows.PROCESS_QUERY_LIMITED_INFORMATION, false, pid)
	if err != nil {
		return false
	}
	defer windows.CloseHandle(h)
	return handleRunning(h, created)
}

// handleRunning: the process behind h started at `created` and has not exited.
func handleRunning(h windows.Handle, created int64) bool {
	if c, ok := handleCreated(h); !ok || c != created {
		return false
	}
	var code uint32
	if windows.GetExitCodeProcess(h, &code) != nil {
		return true
	}
	return code == 259 // STILL_ACTIVE
}

// endOffice reports the known process without force-ending it. Hidden Office
// documents cannot be excluded using windows, process age or command lines.
func endOffice(o officeOwned, wait time.Duration) (bool, string) {
	if o.Shared {
		return false, "检查前就在运行或不是由检查启动的，未结束"
	}
	if o.Keep {
		return false, "检查时它还开着其他文件，未结束"
	}
	if n := processNames()[o.Pid]; n != "" && !strings.EqualFold(n, o.Name) {
		return true, "已不在运行（同一编号现在是另一个程序，未动它）"
	}
	var mine, its uint32
	if windows.ProcessIdToSessionId(windows.GetCurrentProcessId(), &mine) != nil || windows.ProcessIdToSessionId(o.Pid, &its) != nil || mine != its {
		return false, "不在当前的 Windows 会话里（或无法确认），未结束"
	}
	// Even an initially owned, now invisible Word can have acquired a hidden
	// document through automation. A window/command-line check cannot prove
	// otherwise, so a diagnostic timeout must never terminate Office.
	return false, "诊断不强制结束 Office；已保留该进程，请自行确认后关闭"
}

// ---------------------------------------------------------------- job

// killJob holds the diagnosis's helper processes (checks, workers): when
// OpenDraw ends – even when it is ended – Windows ends them too. Word and
// PowerPoint are not in it: COM starts them, not we.
type killJob struct{ h windows.Handle }

func newKillJob() *killJob {
	h, err := windows.CreateJobObject(nil, nil)
	if err != nil {
		return &killJob{}
	}
	var info windows.JOBOBJECT_EXTENDED_LIMIT_INFORMATION
	info.BasicLimitInformation.LimitFlags = windows.JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE
	if _, err := windows.SetInformationJobObject(h, windows.JobObjectExtendedLimitInformation, uintptr(unsafe.Pointer(&info)), uint32(unsafe.Sizeof(info))); err != nil {
		windows.CloseHandle(h)
		return &killJob{}
	}
	return &killJob{h: h}
}

// close ends the helpers still in the job.
func (j *killJob) close() {
	if j != nil && j.h != 0 {
		windows.CloseHandle(j.h)
		j.h = 0
	}
}

// ---------------------------------------------------------------- windows

var (
	procEnumWindows              = user2.NewProc("EnumWindows")
	procGetWindowThreadProcessId = user2.NewProc("GetWindowThreadProcessId")
	procGetClassNameW            = user2.NewProc("GetClassNameW")
	procIsWindowVisible          = user2.NewProc("IsWindowVisible")

	enumMu   sync.Mutex
	enumList []uintptr
	enumCut  bool // the list stopped at its limit
	enumCB   = syscall.NewCallback(func(hwnd, lp uintptr) uintptr {
		enumList = append(enumList, hwnd)
		if len(enumList) > 20000 {
			enumCut = true
			return 0
		}
		return 1
	})
)

// Older data may contain titles and controls. Do not collect them or
// forward those fields from synthetic or historical data.
type winInfo struct {
	Class   string
	Title   string   `json:",omitempty"`
	Visible bool     `json:",omitempty"`
	Texts   []string `json:",omitempty"`
}

func windowPid(hwnd uintptr) uint32 {
	var pid uint32
	procGetWindowThreadProcessId.Call(hwnd, uintptr(unsafe.Pointer(&pid)))
	return pid
}

func windowClass(hwnd uintptr) string {
	buf := make([]uint16, 256)
	n, _, _ := procGetClassNameW.Call(hwnd, uintptr(unsafe.Pointer(&buf[0])), uintptr(len(buf)))
	return windows.UTF16ToString(buf[:n])
}

// enumWindowsAll also says whether the list is complete.
func enumWindowsAll() ([]uintptr, bool) {
	enumMu.Lock()
	defer enumMu.Unlock()
	enumList, enumCut = nil, false
	ok, _, _ := procEnumWindows.Call(enumCB, 0)
	out, cut := enumList, enumCut
	enumList = nil
	// (EnumWindows reports failure, or the list stopped at its limit)
	return out, !cut && ok != 0
}

// Never request titles or control text, even for a process initially
// identified as ours: it may now host another user's document.
func windowsOf(pid uint32) []winInfo {
	out, _ := windowsOfAll(pid)
	return out
}

// windowsOfAll also says whether every window could be looked at.
func windowsOfAll(pid uint32) ([]winInfo, bool) {
	var out []winInfo
	hws, complete := enumWindowsAll()
	for _, hw := range hws {
		if windowPid(hw) != pid {
			continue
		}
		vis, _, _ := procIsWindowVisible.Call(hw)
		w := winInfo{Class: diagnosticWindowClass(windowClass(hw)), Visible: vis != 0}
		if !w.Visible && len(out) > 40 {
			continue
		}
		out = append(out, w)
	}
	return out, complete
}

// Only fixed classifications reach the live diagnostics.
func windowsText(ws []winInfo) string {
	var parts []string
	for _, w := range ws {
		if !w.Visible {
			continue
		}
		parts = append(parts, diagnosticWindowClass(w.Class))
		if len(parts) >= 4 {
			break
		}
	}
	return strings.Join(parts, "；")
}

// isOurExe: a program file named like OpenDraw (this one, or OpenDraw.exe).
func isOurExe(name string) bool {
	n := strings.ToLower(name)
	if n == "opendraw.exe" {
		return true
	}
	if self, err := os.Executable(); err == nil {
		return n == strings.ToLower(filepath.Base(self))
	}
	return false
}

// embeddedServers lists the OpenDraw processes started by COM for an object
// ("-Embedding") since `since` (FILETIME; 0: any).
func embeddedServers(since int64) []procInfo {
	var out []procInfo
	for pid, name := range processNames() {
		if !isOurExe(name) {
			continue
		}
		c, ok := processCreated(pid)
		if !ok || (since != 0 && c < since) {
			continue
		}
		if cmd := processCommandLineAt(pid, c); hasEmbeddingArg(cmd) {
			out = append(out, procInfo{Pid: pid, Name: name, Cmd: cmd, Created: c})
		}
	}
	return out
}

// hasEmbeddingArg: a command line with the flag COM adds for an object.
func hasEmbeddingArg(cmd string) bool {
	for i, f := range splitArgs(cmd) {
		if i > 0 && isEmbeddingArg(f) {
			return true
		}
	}
	return false
}

func nowFiletime() int64 {
	var ft windows.Filetime
	windows.GetSystemTimeAsFileTime(&ft)
	return int64(ft.HighDateTime)<<32 | int64(ft.LowDateTime)
}
