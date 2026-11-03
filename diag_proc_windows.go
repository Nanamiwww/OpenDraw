//go:build windows

package main

// Processes and windows for the Word / PowerPoint diagnosis: who is running,
// with which command line and since when; ending exactly one process (the one
// started at a known time, never one that merely has the same id now); a job
// that ends the diagnosis's helper processes with it; and the windows (and
// dialog texts) of a program that stopped responding.

import (
	"fmt"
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

// processCommandLine reads another process's command line ("" if it cannot).
func processCommandLine(pid uint32) string {
	h, err := windows.OpenProcess(windows.PROCESS_QUERY_LIMITED_INFORMATION, false, pid)
	if err != nil {
		return ""
	}
	defer windows.CloseHandle(h)
	buf := make([]byte, 8192)
	var n uint32
	if err := windows.NtQueryInformationProcess(h, processCommandLineInformation, unsafe.Pointer(&buf[0]), uint32(len(buf)), &n); err != nil {
		return ""
	}
	// UNICODE_STRING (Length, MaximumLength, Buffer) followed by the text
	us := (*windows.NTUnicodeString)(unsafe.Pointer(&buf[0]))
	if us.Buffer == nil || us.Length == 0 {
		return ""
	}
	start := uintptr(unsafe.Pointer(us.Buffer)) - uintptr(unsafe.Pointer(&buf[0]))
	end := start + uintptr(us.Length)
	if start >= uintptr(len(buf)) || end > uintptr(len(buf)) {
		return ""
	}
	u := unsafe.Slice((*uint16)(unsafe.Pointer(&buf[start])), us.Length/2)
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
		p.Cmd = processCommandLine(pid)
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

func (j *killJob) add(pid uint32) error {
	if j == nil || j.h == 0 {
		return fmt.Errorf("辅助程序退出保护未建立")
	}
	p, err := windows.OpenProcess(windows.PROCESS_SET_QUOTA|windows.PROCESS_TERMINATE, false, pid)
	if err != nil {
		return err
	}
	defer windows.CloseHandle(p)
	return windows.AssignProcessToJobObject(j.h, p)
}

// ---------------------------------------------------------------- windows

var (
	procEnumWindows              = user2.NewProc("EnumWindows")
	procEnumChildWindows         = user2.NewProc("EnumChildWindows")
	procGetWindowThreadProcessId = user2.NewProc("GetWindowThreadProcessId")
	procGetClassNameW            = user2.NewProc("GetClassNameW")
	procGetWindowTextW           = user2.NewProc("GetWindowTextW")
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

// winInfo is one top-level window of a program, with the texts inside it (a
// dialog's message and buttons).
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

// windowText: the window's own text; for another program's window Windows
// hands it over without asking that program (which may not answer).
func windowText(hwnd uintptr) string {
	buf := make([]uint16, 512)
	n, _, _ := procGetWindowTextW.Call(hwnd, uintptr(unsafe.Pointer(&buf[0])), uintptr(len(buf)))
	return windows.UTF16ToString(buf[:n])
}

func enumWindows(parent uintptr) []uintptr {
	out, _ := enumWindowsAll(parent)
	return out
}

// enumWindowsAll also says whether the list is complete.
func enumWindowsAll(parent uintptr) ([]uintptr, bool) {
	enumMu.Lock()
	defer enumMu.Unlock()
	enumList, enumCut = nil, false
	var ok uintptr
	if parent == 0 {
		ok, _, _ = procEnumWindows.Call(enumCB, 0)
	} else {
		ok, _, _ = procEnumChildWindows.Call(parent, enumCB, 0)
	}
	out, cut := enumList, enumCut
	enumList = nil
	// (EnumWindows reports failure, or the list stopped at its limit)
	return out, !cut && (ok != 0 || parent != 0)
}

// windowsOf lists the top-level windows of a process: invisible ones only by
// class and title, visible ones also with the texts inside (up to 30).
func windowsOf(pid uint32) []winInfo {
	out, _ := windowsOfAll(pid)
	return out
}

// windowsOfAll also says whether every window could be looked at.
func windowsOfAll(pid uint32) ([]winInfo, bool) {
	var out []winInfo
	hws, complete := enumWindowsAll(0)
	for _, hw := range hws {
		if windowPid(hw) != pid {
			continue
		}
		vis, _, _ := procIsWindowVisible.Call(hw)
		w := winInfo{Class: windowClass(hw), Title: windowText(hw), Visible: vis != 0}
		if w.Visible {
			for _, c := range enumWindows(hw) {
				if len(w.Texts) >= 30 {
					break
				}
				if t := strings.TrimSpace(windowText(c)); t != "" {
					w.Texts = append(w.Texts, t)
				}
			}
		}
		if w.Title == "" && !w.Visible && len(out) > 40 {
			continue // the many invisible helper windows of Office say nothing
		}
		out = append(out, w)
	}
	return out, complete
}

// windowsText describes what a program shows: its visible windows with their
// texts first ("" when it shows nothing).
func windowsText(ws []winInfo) string {
	var parts []string
	for _, w := range ws {
		if !w.Visible {
			continue
		}
		s := "窗口「" + w.Title + "」（" + w.Class + "）"
		if len(w.Texts) > 0 {
			t := strings.Join(w.Texts, " / ")
			if r := []rune(t); len(r) > 200 {
				t = string(r[:199]) + "…"
			}
			s += "：" + t
		}
		parts = append(parts, s)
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
		if cmd := processCommandLine(pid); hasEmbeddingArg(cmd) {
			out = append(out, procInfo{Pid: pid, Name: name, Cmd: cmd, Created: c})
		}
	}
	return out
}

// hasEmbeddingArg: a command line with the flag COM adds for an object.
func hasEmbeddingArg(cmd string) bool {
	for _, f := range strings.Fields(cmd) {
		if isEmbeddingArg(strings.Trim(f, `"`)) {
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
