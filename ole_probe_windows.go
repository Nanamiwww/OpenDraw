//go:build windows

package main

// Which program COM really starts for OpenDraw objects. Registry configuration
// and the observed responding process are different evidence: neither a
// successful registry write nor a prior server log proves the next ordinary
// activation path. A dedicated helper performs the actual activation and
// release; its own PID/token and the responding server identity are retained.
//
// A blocked COM call cannot retain an application thread or its probe slot
// indefinitely after a helper has exited. It asks as a 64-bit client, as this program
// is. A 32-bit Office looks in the 32-bit registry view first; when that
// names the same program the probe's answer is carried over (marked as
// inferred), otherwise the registry tells what it would start (activating a
// 64-bit program "as 32-bit" is nothing to rely on; the Office diagnosis starts it
// from a 32-bit process). And when only this program was started as
// administrator (UAC on), its own requests may be answered differently from
// a normally started Office's: then the registry tells as well.

import (
	"fmt"
	"io"
	"os"
	"path/filepath"
	"runtime"
	"strings"
	"time"
	"unsafe"

	"golang.org/x/sys/windows"
)

var procCoCreateInstance = ole32.NewProc("CoCreateInstance")

// oleCheck reports the registrations and what double-clicking really starts.
func oleCheck() OleCheck {
	c := OleCheck{State: oleStatus()}
	if c.State.ReadError != "" {
		for _, bits := range []int{64, 32} {
			c.Probes = append(c.Probes, OleProbe{Bits: bits, NotRun: true, Status: probeUnconfirmed, Error: "无法核对双击编辑关联", Problem: &nativeProblem{Code: "office.read"}})
		}
		return c
	}
	e32, e64 := oleEffective(c.State.Regs, 32), oleEffective(c.State.Regs, 64)
	var p OleProbe
	if c.State.AdminSelf {
		p = probeFromRegistry(e64)
	} else {
		p = probeOwnProcess(45 * time.Second)
	}
	p.Bits = 64
	c.Probes = append(c.Probes, p)
	// a 32-bit Office (not started: the Office diagnosis does that): the same result
	// if its registry view names the same program, otherwise what the
	// registry names
	var q OleProbe
	if e32 != nil && e64 != nil && samePath(e32.Path, e64.Path) && probeStatus(p) != probeUnconfirmed {
		q = p
		q.Inferred = true
	} else {
		q = probeFromRegistry(e32)
	}
	q.Bits = 32
	c.Probes = append(c.Probes, q)
	for i, e := range []*OleReg{e64, e32} {
		pr := &c.Probes[i]
		pr.Configured = e != nil && pr.Exe != "" && samePath(pr.Exe, e.Path)
		pr.Status = probeStatus(*pr)
	}
	return c
}

// probeFromRegistry: what a registration names, without starting it.
func probeFromRegistry(e *OleReg) OleProbe {
	p := OleProbe{FromRegistry: true}
	switch {
	case e == nil:
		p.Error = "没有登记"
		p.Problem = &nativeProblem{Code: "probe.notRegistered"}
	case e.Missing:
		p.Exe, p.Error = e.Path, "登记的程序不存在"
		p.Problem = &nativeProblem{Code: "probe.missing"}
	default:
		p.OK, p.Exe, p.Current, p.Version = true, e.Path, e.Current, fileVersion(e.Path)
		p.LegacyBuild = legacyBuild(e.Path, p.Version)
	}
	return p
}

// probeOnce creates an object out of process, as Word does, and identifies
// the program that made it.
func probeOnce() OleProbe {
	var p OleProbe
	logFrom := oleLogSize()
	before := processNames()
	var unk uintptr
	hr, _, _ := procCoCreateInstance.Call(uintptr(unsafe.Pointer(&clsidOpenDraw)), 0, clsctxLocalServer,
		uintptr(unsafe.Pointer(&iidIUnknown)), uintptr(unsafe.Pointer(&unk)))
	if failed(hr) {
		p.Error, p.HResult = probeErrorText(uint32(hr)), hrText(hr)
		code := map[uint32]string{0x80040154: "probe.notRegistered", 0x80080005: "probe.failed",
			0x80070002: "probe.missing", 0x80070003: "probe.missing", 0x80070005: "probe.denied",
			0x800700C1: "probe.unusable", 0x80040111: "probe.unsupported"}[uint32(hr)]
		if code != "" {
			p.Problem = &nativeProblem{Code: code}
		} else {
			p.Problem = &nativeProblem{Code: "probe.hresult", Args: []string{p.HResult}}
		}
		return p
	}
	if unk == 0 {
		p.Error, p.Problem = "未返回对象接口", &nativeProblem{Code: "probe.failed"}
		return p
	}
	p.OK = true
	// the process that answered: a new one whose log lines say it created the
	// object (every OpenDraw since 1.0.9 logs them), else the one new process
	// of a registered program's name
	s := probeServer(serversFromLog(oleLogTail(logFrom)), before)
	pid, exe := s.pid, s.exe
	if pid == 0 {
		pid = newServerProcess(before)
	}
	if img := processImage(pid); img != "" {
		exe = img
	}
	p.PID = pid
	if pid != 0 {
		if handle, err := windows.OpenProcess(windows.PROCESS_QUERY_LIMITED_INFORMATION, false, pid); err == nil {
			p.Created, _ = handleCreated(handle)
			windows.CloseHandle(handle)
		}
	}
	comRelease(unk) // never shown: the program ends now
	p.Exe = exe
	if exe != "" {
		p.Version = fileVersion(exe)
		p.LegacyBuild = legacyBuild(exe, p.Version)
		if p.Version == "" {
			p.Version = s.version
		}
		if self, err := os.Executable(); err == nil {
			p.Current = samePath(self, exe)
		}
	}
	oleLog("probe: pid %d, %s %s", pid, p.Version, exe)
	return p
}

// oleLogTail returns what ole.log gained since it had size off (all of it if
// it was started anew meanwhile).
func oleLogTail(off int64) string {
	f, err := os.Open(oleLogPath())
	if err != nil {
		return ""
	}
	defer f.Close()
	if st, err := f.Stat(); err == nil && st.Size() < off {
		off = 0
	}
	if _, err := f.Seek(off, io.SeekStart); err != nil {
		return ""
	}
	b, _ := io.ReadAll(io.LimitReader(f, 1<<20))
	return string(b)
}

// processNames lists the running processes (id → program file name).
func processNames() map[uint32]string {
	m := map[uint32]string{}
	snap, err := windows.CreateToolhelp32Snapshot(windows.TH32CS_SNAPPROCESS, 0)
	if err != nil {
		return m
	}
	defer windows.CloseHandle(snap)
	var e windows.ProcessEntry32
	e.Size = uint32(unsafe.Sizeof(e))
	for err = windows.Process32First(snap, &e); err == nil; err = windows.Process32Next(snap, &e) {
		m[e.ProcessID] = windows.UTF16ToString(e.ExeFile[:])
	}
	return m
}

// newServerProcess: the one process started since `before` whose program
// is a registered one (or is called OpenDraw.exe); 0 if not exactly one.
func newServerProcess(before map[uint32]string) uint32 {
	names := map[string]bool{"opendraw.exe": true}
	for _, r := range oleStatus().Regs {
		names[strings.ToLower(filepath.Base(r.Path))] = true
	}
	var found uint32
	for pid, name := range processNames() {
		if _, old := before[pid]; old || !names[strings.ToLower(name)] {
			continue
		}
		if found != 0 {
			return 0
		}
		found = pid
	}
	return found
}

// processImage: the full path of a running process's program ("" if unknown).
func processImage(pid uint32) string {
	if pid == 0 {
		return ""
	}
	h, err := windows.OpenProcess(windows.PROCESS_QUERY_LIMITED_INFORMATION, false, pid)
	if err != nil {
		return ""
	}
	defer windows.CloseHandle(h)
	buf := make([]uint16, windows.MAX_LONG_PATH)
	n := uint32(len(buf))
	if err := windows.QueryFullProcessImageName(h, 0, &buf[0], &n); err != nil {
		return ""
	}
	return windows.UTF16ToString(buf[:n])
}

// fileVersion reads a program's file version ("1.0.9"; "" if it has none).
func fileVersion(path string) string {
	var zero windows.Handle
	n, err := windows.GetFileVersionInfoSize(path, &zero)
	if err != nil || n == 0 || n > 4<<20 {
		return ""
	}
	buf := make([]byte, n)
	if err := windows.GetFileVersionInfo(path, 0, n, unsafe.Pointer(&buf[0])); err != nil {
		return ""
	}
	var fixed *windows.VS_FIXEDFILEINFO
	var l uint32
	if err := windows.VerQueryValue(unsafe.Pointer(&buf[0]), `\`, unsafe.Pointer(&fixed), &l); err != nil || fixed == nil ||
		l < uint32(unsafe.Sizeof(*fixed)) || fixed.Signature != 0xFEEF04BD {
		return ""
	}
	v := versionString(fixed.FileVersionMS, fixed.FileVersionLS)
	runtime.KeepAlive(buf)
	return v
}

// probeText describes a probe for reports.
func probeText(p OleProbe) string {
	if !p.OK {
		return p.Error
	}
	if p.Exe == "" {
		return "无法确定是哪个程序"
	}
	if p.Version == "" {
		return p.Exe
	}
	return fmt.Sprintf("%s（%s）", p.Exe, p.Version)
}
