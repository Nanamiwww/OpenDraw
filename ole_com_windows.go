//go:build windows

package main

// Minimal COM plumbing for the OLE server, without cgo: interface pointers
// are plain addresses, our own objects get their vtables from
// syscall.NewCallback and live in memory Windows allocated (LocalAlloc), so
// the Go garbage collector never moves or frees what COM holds on to.

import (
	"bytes"
	"crypto/rand"
	"crypto/sha256"
	"errors"
	"fmt"
	"math"
	"os"
	"path/filepath"
	"runtime"
	"sync"
	"sync/atomic"
	"syscall"
	"time"
	"unsafe"

	"golang.org/x/sys/windows"
)

const ptrSize = unsafe.Sizeof(uintptr(0))

// HRESULTs and constants (from the Windows SDK headers)
const (
	sOK                    = 0
	sFALSE                 = 1
	eNOTIMPL               = 0x80004001
	eNOINTERFACE           = 0x80004002
	ePOINTER               = 0x80004003
	eFAIL                  = 0x80004005
	eUNEXPECTED            = 0x8000FFFF
	eINVALIDARG            = 0x80070057
	eOUTOFMEMORY           = 0x8007000E
	oleSUSEREG             = 0x00040000
	oleEADVISENOTSUPPORTED = 0x80040003
	oleEBLANK              = 0x80040007
	oleENOCONNECTION       = 0x80040004
	oleobjSINVALIDVERB     = 0x00040180
	dvEFORMATETC           = 0x80040064
	dvETYMED               = 0x80040069
	dataSSAMEFORMATETC     = 0x00040130
	classENOAGGREGATION    = 0x80040110
	coEALREADYINITIALIZED  = 0x800401F1

	tymedHGLOBAL  = 1
	tymedISTORAGE = 8
	tymedMFPICT   = 32
	tymedENHMF    = 64

	dvaspectContent = 1
	datadirGet      = 1

	cfMETAFILEPICT = 3
	cfENHMETAFILE  = 14

	stgmRead          = 0x0
	stgmReadWrite     = 0x2
	stgmShareExcl     = 0x10
	stgmCreate        = 0x1000
	stgcDefault       = 0
	coinitApartment   = 0x2
	clsctxLocalServer = 0x4
	regclsSingleUse   = 0
	mmAnisotropic     = 8
	gmemMoveableZero  = 0x0042 // GMEM_MOVEABLE | GMEM_ZEROINIT
	pmNoRemove        = 0
	pmRemove          = 1
	qsAllInput        = 0x04FF
	advfPrimeFirst    = 2
	advfDataOnStop    = 64
	wmQuit            = 0x0012
	wmRunQueue        = 0x8000 + 0x51 // WM_APP + 0x51: run queued work on the STA thread

	oleCloseSaveIfDirty = 0
	oleCloseNoSave      = 1
)

var (
	ole32  = windows.NewLazySystemDLL("ole32.dll")
	shell2 = windows.NewLazySystemDLL("shell32.dll")
	user2  = windows.NewLazySystemDLL("user32.dll")
	gdi2   = windows.NewLazySystemDLL("gdi32.dll")
	kern2  = windows.NewLazySystemDLL("kernel32.dll")

	procOleInitialize                = ole32.NewProc("OleInitialize")
	procOleUninitialize              = ole32.NewProc("OleUninitialize")
	procCoRegisterClassObject        = ole32.NewProc("CoRegisterClassObject")
	procCoRevokeClassObject          = ole32.NewProc("CoRevokeClassObject")
	procCoDisconnectObject           = ole32.NewProc("CoDisconnectObject")
	procOleSetClipboard              = ole32.NewProc("OleSetClipboard")
	procOleFlushClipboard            = ole32.NewProc("OleFlushClipboard")
	procOleGetClipboard              = ole32.NewProc("OleGetClipboard")
	procCreateDataAdviseHolder       = ole32.NewProc("CreateDataAdviseHolder")
	procCreateOleAdviseHolder        = ole32.NewProc("CreateOleAdviseHolder")
	procWriteClassStg                = ole32.NewProc("WriteClassStg")
	procReadClassStg                 = ole32.NewProc("ReadClassStg")
	procWriteFmtUserTypeStg          = ole32.NewProc("WriteFmtUserTypeStg")
	procCreateILockBytesOnHGlobal    = ole32.NewProc("CreateILockBytesOnHGlobal")
	procStgCreateDocfileOnILockBytes = ole32.NewProc("StgCreateDocfileOnILockBytes")
	procStgOpenStorageOnILockBytes   = ole32.NewProc("StgOpenStorageOnILockBytes")
	procReleaseStgMedium             = ole32.NewProc("ReleaseStgMedium")
	procOleCreate                    = ole32.NewProc("OleCreate")
	procOleLoad                      = ole32.NewProc("OleLoad")
	procOleSave                      = ole32.NewProc("OleSave")
	procOleRun                       = ole32.NewProc("OleRun")
	procOleIsRunning                 = ole32.NewProc("OleIsRunning")
	procOleCreateFromData            = ole32.NewProc("OleCreateFromData")
	procOleQueryCreateFromData       = ole32.NewProc("OleQueryCreateFromData")
	procSHCreateStdEnumFmtEtc        = shell2.NewProc("SHCreateStdEnumFmtEtc")
	procGetMessageW                  = user2.NewProc("GetMessageW")
	procPeekMessageW                 = user2.NewProc("PeekMessageW")
	procTranslateMessage             = user2.NewProc("TranslateMessage")
	procDispatchMessageW             = user2.NewProc("DispatchMessageW")
	procRegisterClipboardFormatW     = user2.NewProc("RegisterClipboardFormatW")
	procMsgWaitForMultipleObjects    = user2.NewProc("MsgWaitForMultipleObjects")
	procCreateDataCache              = ole32.NewProc("CreateDataCache")
	procCoRegisterMessageFilter      = ole32.NewProc("CoRegisterMessageFilter")
	procGetEnhMetaFileBits           = gdi2.NewProc("GetEnhMetaFileBits")
	procGetDC                        = user2.NewProc("GetDC")
	procReleaseDC                    = user2.NewProc("ReleaseDC")
	procGetWinMetaFileBits           = gdi2.NewProc("GetWinMetaFileBits")
	procSetMetaFileBitsEx            = gdi2.NewProc("SetMetaFileBitsEx")
	procDeleteMetaFile               = gdi2.NewProc("DeleteMetaFile")
	procGlobalAlloc2                 = kern2.NewProc("GlobalAlloc")
	procGlobalLock2                  = kern2.NewProc("GlobalLock")
	procGlobalUnlock2                = kern2.NewProc("GlobalUnlock")
	procGlobalSize2                  = kern2.NewProc("GlobalSize")
	procGlobalFree2                  = kern2.NewProc("GlobalFree")
	procRtlMoveMemory2               = kern2.NewProc("RtlMoveMemory")
)

func mustGUID(s string) windows.GUID {
	g, err := windows.GUIDFromString(s)
	if err != nil {
		panic(err)
	}
	return g
}

var (
	iidIUnknown        = mustGUID("{00000000-0000-0000-C000-000000000046}")
	iidIClassFactory   = mustGUID("{00000001-0000-0000-C000-000000000046}")
	iidIOleObject      = mustGUID("{00000112-0000-0000-C000-000000000046}")
	iidIDataObject     = mustGUID("{0000010E-0000-0000-C000-000000000046}")
	iidIPersistStorage = mustGUID("{0000010A-0000-0000-C000-000000000046}")
	iidIPersist        = mustGUID("{0000010C-0000-0000-C000-000000000046}")
	iidIOleClientSite  = mustGUID("{00000118-0000-0000-C000-000000000046}")
	iidIAdviseSink     = mustGUID("{0000010F-0000-0000-C000-000000000046}")
	iidIOleCache       = mustGUID("{0000011E-0000-0000-C000-000000000046}")
	iidIMessageFilter  = mustGUID("{00000016-0000-0000-C000-000000000046}")
	iidIStorage        = mustGUID("{0000000B-0000-0000-C000-000000000046}")
	clsidOpenDraw      = mustGUID(oleCLSID)
	errNoData          = pageErrorf("office.noData", "没有数据")
	cfEmbedSource      = registerClipFormat("Embed Source")
	cfObjectDescriptor = registerClipFormat("Object Descriptor")
	cfNative           = registerClipFormat(oleNativeFormat)
	cfFragment         = registerClipFormat(fragmentFormat)
	comLogMu           sync.Mutex
	comLogPath         string
	comLogOpened       bool
)

func registerClipFormat(name string) uint16 {
	p, _ := syscall.UTF16PtrFromString(name)
	r, _, _ := procRegisterClipboardFormatW.Call(uintptr(unsafe.Pointer(p)))
	return uint16(r)
}

func failed(hr uintptr) bool { return int32(uint32(hr)) < 0 }

// hrError keeps the HRESULT of a failed COM call.
type hrError struct {
	what string
	hr   uintptr
}

func (e hrError) Error() string {
	switch uint32(e.hr) {
	case 0x80010001, 0x8001010A: // RPC_E_CALL_REJECTED, RPC_E_SERVERCALL_RETRYLATER
		return e.what + " 失败：对方程序正忙（可能开着对话框），请稍后再试"
	case 0x80010108, 0x800706BA, 0x800706BE: // RPC_E_DISCONNECTED, RPC_S_SERVER_UNAVAILABLE, RPC_S_CALL_FAILED
		return e.what + " 失败：对方程序已经断开"
	}
	return fmt.Sprintf("%s 失败（0x%08X）", e.what, uint32(e.hr))
}

func (e hrError) pageProblem() nativeProblem {
	switch uint32(e.hr) {
	case 0x80010001, 0x8001010A:
		return nativeProblem{Code: "office.busy"}
	case 0x80010108, 0x800706BA, 0x800706BE:
		return nativeProblem{Code: "office.disconnected"}
	}
	return nativeProblem{Code: "office.hresult", Args: []string{hrText(e.hr)}}
}

func hrErr(what string, hr uintptr) error { return hrError{what, hr} }

// oleLog appends a line to %LOCALAPPDATA%\StructureStudio\ole.log: what the
// container asked and what happened, for diagnosing problems on other
// machines. It never records the drawing itself.
func oleLog(format string, args ...any) {
	comLogMu.Lock()
	defer comLogMu.Unlock()
	if !comLogOpened {
		comLogOpened = true
		if base, err := os.UserCacheDir(); err == nil { // %LOCALAPPDATA%
			dir := filepath.Join(base, "StructureStudio")
			_ = os.MkdirAll(dir, 0o755)
			p := filepath.Join(dir, "ole.log")
			if st, err := os.Stat(p); err == nil && st.Size() > 1<<20 {
				_ = os.Remove(p)
			}
			comLogPath = p
		}
	}
	if comLogPath == "" {
		return
	}
	// Release the file between entries so another OpenDraw process can
	// rotate it at startup, and subsequent writes go to the current log.
	f, err := os.OpenFile(comLogPath, os.O_CREATE|os.O_APPEND|os.O_WRONLY, 0o600)
	if err != nil {
		return
	}
	defer f.Close()
	fmt.Fprintf(f, "%s [%d] %s\n", time.Now().Format("2006-01-02 15:04:05.000"), os.Getpid(), fmt.Sprintf(format, args...))
}

// ---------------------------------------------------------------- memory

// memAt turns an address handed over by COM (always memory Windows owns)
// into a pointer.
//
//go:nocheckptr
func memAt(addr uintptr) unsafe.Pointer { return *(*unsafe.Pointer)(unsafe.Pointer(&addr)) }

func readPtr(addr uintptr) uintptr           { return *(*uintptr)(memAt(addr)) }
func writePtr(addr, v uintptr)               { *(*uintptr)(memAt(addr)) = v }
func readU32(addr uintptr) uint32            { return *(*uint32)(memAt(addr)) }
func writeU32(addr uintptr, v uint32)        { *(*uint32)(memAt(addr)) = v }
func readU16(addr uintptr) uint16            { return *(*uint16)(memAt(addr)) }
func readGUID(addr uintptr) windows.GUID     { return *(*windows.GUID)(memAt(addr)) }
func writeGUID(addr uintptr, g windows.GUID) { *(*windows.GUID)(memAt(addr)) = g }

func utf16At(addr uintptr) string {
	if addr == 0 {
		return ""
	}
	return windows.UTF16PtrToString((*uint16)(memAt(addr)))
}

// FORMATETC and STGMEDIUM as laid out by Windows (64-bit)
type formatEtc struct {
	cf     uint16
	ptd    uintptr
	aspect uint32
	lindex int32
	tymed  uint32
}

type stgMedium struct {
	tymed  uint32
	data   uintptr
	unkRel uintptr
}

func readFormatEtc(addr uintptr) formatEtc { return *(*formatEtc)(memAt(addr)) }

func writeMedium(addr uintptr, m stgMedium) { *(*stgMedium)(memAt(addr)) = m }

// ---------------------------------------------------------------- calls out

// comMethod returns the i-th function of an interface's vtable.
func comMethod(obj uintptr, i int) uintptr { return readPtr(readPtr(obj) + uintptr(i)*ptrSize) }

// comInvoke calls a COM function. Go pointers converted to uintptr in the
// argument list stay valid for the call (go:uintptrescapes).
//
//go:uintptrescapes
func comInvoke(fn uintptr, args ...uintptr) uintptr {
	r, _, _ := syscall.SyscallN(fn, args...)
	return r
}

func comAddRef(obj uintptr) {
	if obj != 0 {
		comInvoke(comMethod(obj, 1), obj)
	}
}

func comRelease(obj uintptr) {
	if obj != 0 {
		comInvoke(comMethod(obj, 2), obj)
	}
}

func comQuery(obj uintptr, iid *windows.GUID) (uintptr, uintptr) {
	if obj == 0 || iid == nil {
		return 0, ePOINTER
	}
	var out uintptr
	hr := comInvoke(comMethod(obj, 0), obj, uintptr(unsafe.Pointer(iid)), uintptr(unsafe.Pointer(&out)))
	if failed(hr) {
		return 0, hr
	}
	if out == 0 {
		return 0, eUNEXPECTED
	}
	return out, hr
}

// ---------------------------------------------------------------- global memory

func globalFromBytes(b []byte) (uintptr, error) {
	h, _, err := procGlobalAlloc2.Call(gmemMoveableZero, uintptr(len(b)+1))
	if h == 0 {
		return 0, err
	}
	if len(b) > 0 {
		p, _, err := procGlobalLock2.Call(h)
		if p == 0 {
			procGlobalFree2.Call(h)
			return 0, err
		}
		procRtlMoveMemory2.Call(p, uintptr(unsafe.Pointer(&b[0])), uintptr(len(b)))
		procGlobalUnlock2.Call(h)
	}
	return h, nil
}

func bytesFromGlobal(h uintptr) []byte {
	if h == 0 {
		return nil
	}
	n, _, _ := procGlobalSize2.Call(h)
	// Only used for a clipboard OBJECTDESCRIPTOR (header and two names).
	if n == 0 || n > 1<<20 {
		return nil
	}
	p, _, _ := procGlobalLock2.Call(h)
	if p == 0 {
		return nil
	}
	defer procGlobalUnlock2.Call(h)
	out := make([]byte, n)
	procRtlMoveMemory2.Call(uintptr(unsafe.Pointer(&out[0])), p, n)
	return out
}

// ---------------------------------------------------------------- storages

// IStorage: 3 CreateStream, 4 OpenStream, 9 Commit; IStream: 3 Read, 4 Write
func stgWriteStream(stg uintptr, name string, data []byte) error {
	_, err := stgPutStream(stg, name, data, stgmCreate)
	return err
}

// With flags == STGM_FAILIFTHERE (zero), the caller owns the new name
// only once CreateStream succeeded, even if a subsequent Write fails.
func stgPutStream(stg uintptr, name string, data []byte, flags uintptr) (bool, error) {
	n, err := syscall.UTF16PtrFromString(name)
	if stg == 0 || err != nil {
		return false, hrErr("CreateStream "+name, eINVALIDARG)
	}
	var stm uintptr
	hr := comInvoke(comMethod(stg, 3), stg, uintptr(unsafe.Pointer(n)), flags|stgmReadWrite|stgmShareExcl, 0, 0, uintptr(unsafe.Pointer(&stm)))
	if failed(hr) {
		return false, hrErr("CreateStream "+name, hr)
	}
	if stm == 0 {
		return uint32(hr) == sOK, hrErr("CreateStream "+name, eUNEXPECTED)
	}
	defer comRelease(stm)
	if uint32(hr) != sOK {
		return true, hrErr("CreateStream "+name, eUNEXPECTED)
	}
	return true, writeStorageBytes(stm, name, data)
}

func writeStorageBytes(stm uintptr, name string, data []byte) error {
	for off := 0; off < len(data); {
		chunk := data[off:]
		if len(chunk) > 1<<20 {
			chunk = chunk[:1<<20]
		}
		var wrote uint32
		hr := comInvoke(comMethod(stm, 4), stm, uintptr(unsafe.Pointer(&chunk[0])), uintptr(len(chunk)), uintptr(unsafe.Pointer(&wrote)))
		if failed(hr) {
			return hrErr("Write "+name, hr)
		}
		if uint32(hr) != sOK || wrote == 0 || uint64(wrote) > uint64(len(chunk)) {
			return hrErr("Write "+name, eUNEXPECTED)
		}
		off += int(wrote)
	}
	return nil
}

const (
	stgmTransacted = 0x10000
	// Limit the extra in-place write and comparison to small direct-mode
	// streams. A provider's own transaction log is outside our control.
	storageScrubLimit = 1 << 20
)

func directStorage(stg uintptr) bool {
	if stg == 0 || comMethod(stg, 17) == 0 {
		return false
	}
	// STATSTG is naturally aligned on both supported Windows targets.
	var stat struct {
		name                        uintptr
		typ                         uint32
		size                        uint64
		modified, created, accessed windows.Filetime
		mode, locks                 uint32
		class                       windows.GUID
		state, reserved             uint32
	}
	hr := comInvoke(comMethod(stg, 17), stg, uintptr(unsafe.Pointer(&stat)), 1) // STATFLAG_NONAME
	return uint32(hr) == sOK && stat.typ == 1 && stat.mode&stgmTransacted == 0
}

// Deleting a compound-file stream leaves its former payload in free sectors
// in Windows' direct ILockBytes provider. Overwrite only our own exact stream,
// without STGM_CREATE (which could release the old sectors before the wipe).
// A failed write may have touched any prefix; the caller keeps a bounded copy.
func overwriteStorageStream(stg uintptr, name string, data []byte, zeros int) error {
	n, err := syscall.UTF16PtrFromString(name)
	if err != nil {
		return err
	}
	var stm uintptr
	hr := comInvoke(comMethod(stg, 4), stg, uintptr(unsafe.Pointer(n)), 0, stgmReadWrite|stgmShareExcl, 0, uintptr(unsafe.Pointer(&stm)))
	if failed(hr) {
		return hrErr("OpenStream for replacement "+name, hr)
	}
	if stm == 0 {
		return hrErr("OpenStream for replacement "+name, eUNEXPECTED)
	}
	defer comRelease(stm)
	if uint32(hr) != sOK {
		return hrErr("OpenStream for replacement "+name, eUNEXPECTED)
	}
	if data != nil {
		return writeStorageBytes(stm, name, data)
	}
	buf := make([]byte, 64<<10)
	for zeros > 0 {
		n := min(zeros, len(buf))
		if err := writeStorageBytes(stm, name, buf[:n]); err != nil {
			return err
		}
		zeros -= n
	}
	return nil
}

func clearStorageStream(stg uintptr, name string, size int) error {
	if size == 0 {
		return nil
	}
	if err := overwriteStorageStream(stg, name, nil, size); err != nil {
		return err
	}
	total := 0
	zeros := make([]byte, 64<<10)
	err := walkStorageStream(stg, name, size, func(chunk []byte) error {
		if !bytes.Equal(zeros[:len(chunk)], chunk) {
			return hrErr("IStorage cleanup readback "+name, eFAIL)
		}
		total += len(chunk)
		return nil
	})
	if err != nil {
		return err
	}
	if total != size {
		return hrErr("IStorage cleanup length "+name, eFAIL)
	}
	return nil
}

func stgReadStream(stg uintptr, name string, max int) ([]byte, error) {
	var out []byte
	err := walkStorageStream(stg, name, max, func(chunk []byte) error {
		out = append(out, chunk...)
		return nil
	})
	if err != nil {
		return nil, err
	}
	return out, nil
}

// A readback comparison or digest needs only one bounded buffer in
// addition to the previous and approved generations held by the caller.
func walkStorageStream(stg uintptr, name string, max int, read func([]byte) error) error {
	n, err := syscall.UTF16PtrFromString(name)
	if stg == 0 || err != nil || max < 0 {
		return hrErr("OpenStream "+name, eINVALIDARG)
	}
	var stm uintptr
	hr := comInvoke(comMethod(stg, 4), stg, uintptr(unsafe.Pointer(n)), 0, stgmRead|stgmShareExcl, 0, uintptr(unsafe.Pointer(&stm)))
	if failed(hr) {
		return hrErr("OpenStream "+name, hr)
	}
	if stm == 0 {
		return hrErr("OpenStream "+name, eUNEXPECTED)
	}
	defer comRelease(stm)
	if uint32(hr) != sOK {
		return hrErr("OpenStream "+name, eUNEXPECTED)
	}
	total := 0
	buf := make([]byte, 64<<10)
	for {
		var got uint32
		hr = comInvoke(comMethod(stm, 3), stm, uintptr(unsafe.Pointer(&buf[0])), uintptr(len(buf)), uintptr(unsafe.Pointer(&got)))
		if failed(hr) {
			return hrErr("Read "+name, hr)
		}
		// S_FALSE means EOF with a possibly non-empty tail. Compound
		// streams may also return S_OK on a short read, including EOF.
		if uint64(got) > uint64(len(buf)) || uint32(hr) != sOK && (uint32(hr) != sFALSE || int(got) == len(buf)) {
			return hrErr("Read "+name, eUNEXPECTED)
		}
		if int(got) > max-total {
			return pageErrorf("office.streamSize", "%s 太大", name)
		}
		if err := read(buf[:got]); err != nil {
			return err
		}
		total += int(got)
		if uint32(hr) == sFALSE || got == 0 {
			break
		}
	}
	return nil
}

func stgCommit(stg uintptr) uintptr {
	if stg == 0 {
		return ePOINTER
	}
	hr := comInvoke(comMethod(stg, 9), stg, stgcDefault)
	if !failed(hr) && uint32(hr) != sOK {
		return eUNEXPECTED
	}
	return hr
}

// a new storage in memory (on an HGLOBAL)
func memStorage() (uintptr, error) {
	var lb uintptr
	hr, _, _ := procCreateILockBytesOnHGlobal.Call(0, 1, uintptr(unsafe.Pointer(&lb)))
	if failed(hr) {
		return 0, hrErr("CreateILockBytesOnHGlobal", hr)
	}
	if lb == 0 {
		return 0, hrErr("CreateILockBytesOnHGlobal", eUNEXPECTED)
	}
	defer comRelease(lb)
	var stg uintptr
	hr, _, _ = procStgCreateDocfileOnILockBytes.Call(lb, stgmCreate|stgmReadWrite|stgmShareExcl, 0, uintptr(unsafe.Pointer(&stg)))
	if failed(hr) {
		return 0, hrErr("StgCreateDocfileOnILockBytes", hr)
	}
	if stg == 0 {
		return 0, hrErr("StgCreateDocfileOnILockBytes", eUNEXPECTED)
	}
	return stg, nil
}

// openMemStorage opens a compound file held in memory.
func openMemStorage(data []byte) (uintptr, error) {
	h, err := globalFromBytes(data)
	if err != nil {
		return 0, err
	}
	var lb uintptr
	hr, _, _ := procCreateILockBytesOnHGlobal.Call(h, 1, uintptr(unsafe.Pointer(&lb)))
	if failed(hr) {
		procGlobalFree2.Call(h)
		return 0, hrErr("CreateILockBytesOnHGlobal", hr)
	}
	if lb == 0 {
		procGlobalFree2.Call(h)
		return 0, hrErr("CreateILockBytesOnHGlobal", eUNEXPECTED)
	}
	defer comRelease(lb)
	var stg uintptr
	hr, _, _ = procStgOpenStorageOnILockBytes.Call(lb, 0, stgmRead|stgmShareExcl, 0, 0, uintptr(unsafe.Pointer(&stg)))
	if failed(hr) {
		return 0, hrErr("StgOpenStorageOnILockBytes", hr)
	}
	if stg == 0 {
		return 0, hrErr("StgOpenStorageOnILockBytes", eUNEXPECTED)
	}
	return stg, nil
}

// writeObjectStorage is for a newly allocated, private clipboard storage.
// A failure discards that entire private object. Host saves use saveObjectStorage.
func writeObjectStorage(stg uintptr, env, emf []byte) error {
	if stg == 0 {
		return hrErr("IStorage", ePOINTER)
	}
	// Reject before changing any stream/class metadata; readers use exactly
	// these same per-stream bounds.
	if len(env) > oleMaxDoc {
		return pageErrorf("office.envelopeSize", "绘图封装后太大")
	}
	if len(emf) > oleMaxEMF {
		return pageErrorf("office.imageSize", "图片太大")
	}
	if err := setObjectMetadata(stg); err != nil {
		return err
	}
	if err := stgWriteStream(stg, oleStreamDoc, env); err != nil {
		return err
	}
	if len(emf) > 0 {
		if err := stgWriteStream(stg, oleStreamEMF, emf); err != nil {
			return err
		}
	} else {
		n, _ := syscall.UTF16PtrFromString(oleStreamEMF)
		// A missing optional stream is normal, a stale old picture isn't.
		hr := comInvoke(comMethod(stg, 12), stg, uintptr(unsafe.Pointer(n)))
		if uint32(hr) != sOK && uint32(hr) != stgEFileNotFound {
			return hrErr("DestroyElement "+oleStreamEMF, hr)
		}
	}
	return nil
}

const stgEFileNotFound = 0x80030002
const stgEMediumFull = 0x80030070

// IPersistStorage::Save does not own the container's class, Commit or
// Revert. Generate the standard CompObj bytes on *private* storage first.
// No other application/Office streams or presentation caches are replaced.
const (
	oleCompObj = "\x01CompObj"
	maxCompObj = 1 << 20
)

func objectMetadata() ([]byte, error) {
	tmp, err := memStorage()
	if err != nil {
		return nil, err
	}
	defer comRelease(tmp)
	if err = setObjectMetadata(tmp); err != nil {
		return nil, err
	}
	return stgReadStream(tmp, oleCompObj, maxCompObj)
}

func setObjectMetadata(stg uintptr) error {
	if hr, _, _ := procWriteClassStg.Call(stg, uintptr(unsafe.Pointer(&clsidOpenDraw))); uint32(hr) != sOK {
		return hrErr("WriteClassStg", hr)
	}
	ut, _ := syscall.UTF16PtrFromString(oleUserType)
	if hr, _, _ := procWriteFmtUserTypeStg.Call(stg, uintptr(cfNative), uintptr(unsafe.Pointer(ut))); uint32(hr) != sOK {
		return hrErr("WriteFmtUserTypeStg", hr)
	}
	return nil
}

// A missing stream is different from a zero-length stream. Only a precise
// OpenStream not-found result establishes absence; a Read error never does.
type storageImage struct {
	data    []byte
	present bool
}

func missingStorageStream(err error, name string) bool {
	var h hrError
	return errors.As(err, &h) && h.what == "OpenStream "+name && uint32(h.hr) == stgEFileNotFound
}

func storageImageAt(stg uintptr, name string, limit int) (storageImage, error) {
	b, err := stgReadStream(stg, name, limit)
	if missingStorageStream(err, name) {
		return storageImage{}, nil
	}
	if err != nil {
		return storageImage{}, err
	}
	return storageImage{b, true}, nil
}

func (want storageImage) verify(stg uintptr, name string) error {
	rest := want.data
	mismatch := hrErr("IStorage readback "+name, eFAIL)
	err := walkStorageStream(stg, name, len(rest), func(chunk []byte) error {
		if !bytes.Equal(chunk, rest[:len(chunk)]) {
			return mismatch
		}
		rest = rest[len(chunk):]
		return nil
	})
	if !want.present && missingStorageStream(err, name) {
		return nil
	}
	if err != nil {
		return err
	}
	if !want.present || len(rest) != 0 {
		return mismatch
	}
	return nil
}

func stgRename(stg uintptr, from, to string) error {
	src, err := syscall.UTF16PtrFromString(from)
	if err != nil {
		return err
	}
	dst, err := syscall.UTF16PtrFromString(to)
	if err != nil {
		return err
	}
	hr := comInvoke(comMethod(stg, 13), stg, uintptr(unsafe.Pointer(src)), uintptr(unsafe.Pointer(dst)))
	if uint32(hr) != sOK {
		return hrErr("RenameElement "+from, hr)
	}
	return nil
}

func stgRemove(stg uintptr, name string) error {
	n, err := syscall.UTF16PtrFromString(name)
	if err != nil {
		return err
	}
	hr := comInvoke(comMethod(stg, 12), stg, uintptr(unsafe.Pointer(n)))
	if uint32(hr) != sOK && uint32(hr) != stgEFileNotFound {
		return hrErr("DestroyElement "+name, hr)
	}
	return (storageImage{}).verify(stg, name)
}

type storagePart struct {
	name, backup   string
	limit          int
	before, after  storageImage
	moved, created bool
	clearing       bool // backup contents may already have been overwritten
}

// Remnants are possible only if the storage also refused rollback or
// cleanup. Never retain a host interface after a failed Save As. A retry
// may remove only a random name with the exact recorded bytes, and only
// after the replacement drawing and preview have both been verified.
type storageRemnant struct {
	name   string
	size   int
	digest [32]byte
}

func (r *storageRemnant) remove(stg uintptr) (bool, error) {
	h := sha256.New()
	n := 0
	err := walkStorageStream(stg, r.name, r.size, func(chunk []byte) error {
		n += len(chunk)
		_, _ = h.Write(chunk)
		return nil
	})
	if missingStorageStream(err, r.name) {
		return false, nil
	} // may belong to a failed Save As
	if err != nil {
		return false, err
	}
	if n != r.size || !bytes.Equal(h.Sum(nil), r.digest[:]) {
		return false, hrErr("IStorage unexpected recovery stream", eFAIL)
	}
	// Never modify the only recovery image from an earlier failure in
	// place. Retain the exact digest until deletion has been confirmed.
	return true, stgRemove(stg, r.name)
}

// A broken provider must not create an unbounded retry journal. Empty
// placeholders can be retired before any new changes. Preserve a nonempty
// recovery image until the new generation has passed its full readback.
const maxStorageRemnants = 24

func cleanupStorageRemnants(stg uintptr, remnants *[]storageRemnant, emptyOnly bool) error {
	for i := len(*remnants) - 1; i >= 0; i-- {
		r := &(*remnants)[i]
		if emptyOnly && r.size != 0 {
			continue
		}
		found, err := r.remove(stg)
		if err != nil {
			oleLog("Save: previous backup cleanup failed: %v", err)
			return errors.Join(errStorageRecovery, err)
		}
		if found {
			*remnants = append((*remnants)[:i], (*remnants)[i+1:]...)
		}
	}
	return nil
}

func (p *storagePart) restore(stg uintptr) error {
	// No large rewrite on the normal failure path. Close all IStreams
	// before RenameElement. A previous cleanup step may already have
	// disposed of this backup; in that case use the bounded raw snapshot.
	if p.created {
		if err := stgRemove(stg, p.name); err != nil {
			return err
		}
		p.created = false
	}
	if p.moved && p.clearing {
		// DestroyElement may have failed after the overwrite or even
		// after deletion. Restore the original in its existing allocation
		// when possible. Never publish a partly zeroed backup.
		if p.before.verify(stg, p.backup) == nil ||
			overwriteStorageStream(stg, p.backup, p.before.data, 0) == nil && p.before.verify(stg, p.backup) == nil {
			p.clearing = false
		}
	}
	if p.moved && !p.clearing {
		if err := stgRename(stg, p.backup, p.name); err != nil {
			return err
		}
		p.moved = false
	} else if p.before.present {
		// An untouched original, or an earlier restoration which succeeded
		// despite an error reported by the provider, needs no replacement.
		if p.before.verify(stg, p.name) != nil {
			created, err := stgPutStream(stg, p.name, p.before.data, 0)
			if err != nil {
				p.created = created
				return err
			}
		}
	}
	if err := p.before.verify(stg, p.name); err != nil {
		return err
	}
	if p.moved {
		if err := stgRemove(stg, p.backup); err != nil {
			return err
		}
		p.moved = false
	}
	return nil
}

// Last resort for a provider that rejects a second rename/removal, or
// returned failure after carrying it out. Never truncate an unowned name.
func (p *storagePart) recover(stg uintptr) error {
	if p.before.verify(stg, p.name) != nil {
		switch {
		case p.before.present:
			flags := uintptr(0) // STGM_FAILIFTHERE
			if p.created {
				flags = stgmCreate
			}
			if _, err := stgPutStream(stg, p.name, p.before.data, flags); err != nil {
				return err
			}
		case p.created:
			// This name was originally absent. Move a rejected replacement
			// out of view even if DestroyElement is persistently unavailable.
			if err := stgRename(stg, p.name, p.backup); err != nil {
				return err
			}
			p.moved = true
		}
	}
	if err := p.before.verify(stg, p.name); err != nil {
		return err
	}
	if !p.moved {
		return nil
	}
	if err := stgRemove(stg, p.backup); err != nil {
		// The original is confirmed restored. A failed cleanup must not
		// leave a second readable copy if truncation is still available.
		if wipe := stgWriteStream(stg, p.backup, nil); wipe != nil {
			return errors.Join(err, wipe)
		}
		return err
	}
	p.moved = false
	return nil
}

func undoStorage(stg uintptr, parts []storagePart, remnants *[]storageRemnant) error {
	var problems []error
	for i := len(parts) - 1; i >= 0; i-- {
		p := &parts[i]
		if err := p.restore(stg); err == nil {
			continue
		} else {
			oleLog("Save: retrying restoration of %s: %v", p.name, err)
		}
		if err := p.restore(stg); err == nil {
			continue
		}
		if err := p.recover(stg); err != nil {
			problems = append(problems, err)
			if p.moved {
				// If access has been lost preserve the known original digest.
				image := p.before
				if !image.present {
					image = p.after
				}
				if actual, readErr := storageImageAt(stg, p.backup, p.limit); readErr == nil {
					if !actual.present {
						continue
					}
					// Truncation is the only permitted change to a known
					// backup here. Never adopt a new, unrelated host value.
					if len(actual.data) == 0 {
						image = actual
					}
				}
				*remnants = append(*remnants, storageRemnant{p.backup, len(image.data), sha256.Sum256(image.data)})
			}
		}
	}
	return errors.Join(problems...)
}

var errStorageRecovery = errors.New("IStorage rollback or cleanup incomplete")

func saveObjectStorage(stg uintptr, env, emf []byte, remnants *[]storageRemnant) (err error) {
	if stg == 0 || remnants == nil || len(env) > oleMaxDoc || len(emf) > oleMaxEMF {
		return hrErr("IStorage save", eINVALIDARG)
	}
	for _, method := range []int{3, 4, 12, 13} {
		if comMethod(stg, method) == 0 {
			return hrErr("IStorage methods", eNOINTERFACE)
		}
	}
	meta, err := objectMetadata()
	if err != nil {
		return err
	}
	var id [12]byte
	if _, err = rand.Read(id[:]); err != nil {
		return err
	}
	parts := []storagePart{
		{name: oleCompObj, limit: maxCompObj, after: storageImage{meta, true}},
		{name: oleStreamDoc, limit: oleMaxDoc, after: storageImage{env, true}},
		{name: oleStreamEMF, limit: oleMaxEMF, after: storageImage{emf, len(emf) > 0}},
	}
	if err = cleanupStorageRemnants(stg, remnants, true); err != nil {
		return err
	}
	if len(*remnants) > maxStorageRemnants-len(parts) {
		return errors.Join(errStorageRecovery, hrErr("IStorage recovery limit", eFAIL))
	}
	// All old bytes are bounded and snapshotted before mutation. They are
	// needed if a later cleanup fails after an earlier backup was deleted.
	for i := range parts {
		p := &parts[i]
		p.backup = fmt.Sprintf("OD_%x_%d", id, i) // 29 UTF-16 characters, below the COM limit
		if p.before, err = storageImageAt(stg, p.name, p.limit); err != nil {
			return err
		}
	}
	applied := false
	defer func() {
		if applied {
			return
		}
		if rollback := undoStorage(stg, parts, remnants); rollback != nil {
			oleLog("Save: recovery incomplete: %v", rollback)
			err = errors.Join(err, errStorageRecovery, rollback)
		}
	}()
	for i := range parts {
		p := &parts[i]
		if p.before.present {
			if err = stgRename(stg, p.name, p.backup); err != nil {
				// A provider may report a late error after the rename. Only
				// claim a backup if the old name is gone and the bytes match.
				p.moved = (storageImage{}).verify(stg, p.name) == nil && p.before.verify(stg, p.backup) == nil
				return err
			}
			p.moved = true
		}
	}
	for i := range parts {
		p := &parts[i]
		if p.after.present {
			p.created, err = stgPutStream(stg, p.name, p.after.data, 0)
			if err != nil {
				return err
			}
		}
	}
	for _, p := range parts {
		if err = p.after.verify(stg, p.name); err != nil {
			return err
		}
	}
	if err = cleanupStorageRemnants(stg, remnants, false); err != nil {
		return err
	}
	direct := directStorage(stg)
	for i := range parts {
		p := &parts[i]
		if p.moved {
			if direct && len(p.before.data) > 0 && len(p.before.data) <= storageScrubLimit {
				p.clearing = true
				if wipe := clearStorageStream(stg, p.backup, len(p.before.data)); wipe != nil {
					// Optional privacy hardening. Even an unsupported in-place
					// write must not prevent a verifiable logical deletion.
					oleLog("Save: optional backup overwrite failed: %v", wipe)
				}
			}
			if err = stgRemove(stg, p.backup); err != nil {
				oleLog("Save: backup cleanup failed: %v", err)
				return err
			}
			p.moved = false
		}
	}
	applied = true
	return nil
}

// readObjectStorage reads a stored drawing. An object that was inserted but
// never saved by us has no drawing stream yet: that is an empty drawing,
// while a stream that exists but cannot be read is an error.
func readObjectStorage(stg uintptr) (doc, emf []byte, err error) {
	env, err := stgReadStream(stg, oleStreamDoc, oleMaxDoc)
	if err != nil {
		var he hrError
		if errors.As(err, &he) && uint32(he.hr) == stgEFileNotFound && he.what == "OpenStream "+oleStreamDoc {
			return nil, nil, nil
		}
		return nil, nil, err
	}
	if doc, err = readEnvelope(env); err != nil {
		return nil, nil, err
	}
	emf, _ = stgReadStream(stg, oleStreamEMF, oleMaxEMF) // optional
	if len(emf) != 0 && !validOLEPreview(emf) {
		// Keep the drawing. Never send incomplete preview bytes to GDI or
		// persist them as the picture of a subsequently edited document.
		emf = nil
	}
	return doc, emf, nil
}

// copyStorage copies everything in src into dst (IStorage::CopyTo).
func copyStorage(src, dst uintptr) uintptr {
	if src == 0 || dst == 0 {
		return ePOINTER
	}
	hr := comInvoke(comMethod(src, 7), src, 0, 0, 0, dst)
	if failed(hr) {
		return hr
	}
	if uint32(hr) != sOK {
		return eUNEXPECTED
	}
	return stgCommit(dst)
}

// writePresentation stores the picture the way the system's data cache keeps
// it ("\2OlePres000"), so a pasted object can be drawn – as the vector
// picture – before OpenDraw ever runs for it.
func writePresentation(stg uintptr, emf []byte) error {
	var ps uintptr
	hr, _, _ := procCreateDataCache.Call(0, uintptr(unsafe.Pointer(&clsidOpenDraw)), uintptr(unsafe.Pointer(&iidIPersistStorage)), uintptr(unsafe.Pointer(&ps)))
	if failed(hr) {
		return hrErr("CreateDataCache", hr)
	}
	if ps == 0 {
		return hrErr("CreateDataCache", eUNEXPECTED)
	}
	defer comRelease(ps)
	if hr = comInvoke(comMethod(ps, 5), ps, stg); failed(hr) { // InitNew
		return hrErr("cache InitNew", hr)
	}
	cache, hr := comQuery(ps, &iidIOleCache)
	if failed(hr) {
		return hrErr("IOleCache", hr)
	}
	defer comRelease(cache)
	fe := formatEtc{cf: cfENHMETAFILE, aspect: dvaspectContent, lindex: -1, tymed: tymedENHMF}
	var conn uint32
	if hr = comInvoke(comMethod(cache, 3), cache, uintptr(unsafe.Pointer(&fe)), advfPrimeFirst, uintptr(unsafe.Pointer(&conn))); failed(hr) {
		return hrErr("IOleCache::Cache", hr)
	}
	h := emfHandle(emf)
	if h == 0 {
		return errNoData
	}
	med := stgMedium{tymed: tymedENHMF, data: h}
	if hr = comInvoke(comMethod(cache, 7), cache, uintptr(unsafe.Pointer(&fe)), uintptr(unsafe.Pointer(&med)), 1); failed(hr) { // SetData, the cache takes the picture
		procDeleteEnhMetaFile.Call(h)
		return hrErr("IOleCache::SetData", hr)
	}
	if hr = comInvoke(comMethod(ps, 7), ps, stg, 1); failed(hr) { // Save(fSameAsLoad)
		return hrErr("cache Save", hr)
	}
	if hr = comInvoke(comMethod(ps, 8), ps, 0); failed(hr) {
		return hrErr("cache SaveCompleted", hr)
	}
	return nil
}

// ---------------------------------------------------------------- pictures

func emfHandle(emf []byte) uintptr {
	if !validOLEPreview(emf) {
		return 0
	}
	h, _, _ := procSetEnhMetaFileBits.Call(uintptr(len(emf)), uintptr(unsafe.Pointer(&emf[0])))
	return h
}

// metafilePict converts the picture for containers that only take the older
// Windows metafile (CF_METAFILEPICT): an HGLOBAL holding METAFILEPICT.
func metafilePict(emf []byte, cx, cy int32) (uintptr, error) {
	hemf := emfHandle(emf)
	if hemf == 0 {
		return 0, errNoData
	}
	defer procDeleteEnhMetaFile.Call(hemf)
	hdc, _, _ := procGetDC.Call(0)
	if hdc == 0 {
		return 0, errors.New("GetDC")
	}
	defer procReleaseDC.Call(0, hdc)
	n, _, _ := procGetWinMetaFileBits.Call(hemf, 0, 0, mmAnisotropic, hdc)
	if n < 18 || n > oleMaxEMF {
		return 0, errors.New("GetWinMetaFileBits")
	}
	buf := make([]byte, n)
	if r, _, _ := procGetWinMetaFileBits.Call(hemf, n, uintptr(unsafe.Pointer(&buf[0])), mmAnisotropic, hdc); r != n {
		return 0, errors.New("GetWinMetaFileBits")
	}
	hmf, _, _ := procSetMetaFileBitsEx.Call(n, uintptr(unsafe.Pointer(&buf[0])))
	if hmf == 0 {
		return 0, errors.New("SetMetaFileBitsEx")
	}
	type metafilePictT struct {
		mm, xExt, yExt int32
		hMF            uintptr
	}
	mp := metafilePictT{mm: mmAnisotropic, xExt: cx, yExt: cy, hMF: hmf}
	b := unsafe.Slice((*byte)(unsafe.Pointer(&mp)), unsafe.Sizeof(mp))
	h, err := globalFromBytes(b)
	if err != nil {
		procDeleteMetaFile.Call(hmf)
		return 0, err
	}
	return h, nil
}

// ---------------------------------------------------------------- our objects

// A COM object we implement: one "face" (vtable pointer + object id) per
// interface it exposes. Faces are allocated with LocalAlloc; vtables are
// package-level arrays, so their addresses never change.
type comObject struct {
	id    uintptr
	refs  int32
	faces []uintptr
	iids  [][]windows.GUID // interfaces answered by each face
	impl  any
	final func()
}

var (
	comMu     sync.Mutex
	comObjs   = map[uintptr]*comObject{}
	comNextID uintptr
	// A retired face is only two machine words, kept for late callbacks.
	// Count it separately from the storage and preview payload lifetimes.
	comRetiredFaces atomic.Uint64
)

func newComObject(impl any, vtbls []*uintptr, iids [][]windows.GUID, final func()) (*comObject, error) {
	comMu.Lock()
	if comNextID == ^uintptr(0) {
		comMu.Unlock()
		return nil, windows.ERROR_NOT_ENOUGH_MEMORY
	}
	comNextID++
	o := &comObject{id: comNextID, refs: 1, impl: impl, iids: iids, final: final}
	comObjs[o.id] = o
	comMu.Unlock()
	for _, vt := range vtbls {
		f, err := windows.LocalAlloc(windows.LPTR, uint32(2*ptrSize))
		if err != nil {
			// Not yet exposed to COM. No late callback is possible.
			comMu.Lock()
			delete(comObjs, o.id)
			comMu.Unlock()
			for _, face := range o.faces {
				_, _ = windows.LocalFree(windows.Handle(face))
			}
			return nil, err
		}
		writePtr(f, uintptr(unsafe.Pointer(vt)))
		writePtr(f+ptrSize, o.id)
		o.faces = append(o.faces, f)
	}
	return o, nil
}

// free forgets the object. Its faces stay allocated (a few bytes each): a
// late call through a stale interface pointer then finds no object, instead
// of reading freed memory.
func (o *comObject) free() {
	comMu.Lock()
	delete(comObjs, o.id)
	for _, f := range o.faces {
		writePtr(f+ptrSize, 0)
	}
	comRetiredFaces.Add(uint64(len(o.faces)))
	comMu.Unlock()
}

// the object behind an interface pointer handed to one of our callbacks
func objOf(this uintptr) *comObject {
	if this == 0 {
		return nil
	}
	comMu.Lock()
	defer comMu.Unlock()
	return comObjs[readPtr(this+ptrSize)]
}

func (o *comObject) unknown() uintptr { return o.faces[0] }

// Object state belongs to its STA. The reference count is also touched
// by IUnknown callbacks: transition to zero is terminal, even if another
// callback has already found the object but has not retained it yet.
func (o *comObject) retain() uintptr {
	if o == nil {
		return 0
	}
	for {
		n := atomic.LoadInt32(&o.refs)
		if n <= 0 || n == math.MaxInt32 {
			return 0
		}
		if atomic.CompareAndSwapInt32(&o.refs, n, n+1) {
			return uintptr(n + 1)
		}
	}
}

func (o *comObject) release() uintptr {
	if o == nil {
		return 0
	}
	for {
		n := atomic.LoadInt32(&o.refs)
		if n <= 0 {
			return 0
		}
		if !atomic.CompareAndSwapInt32(&o.refs, n, n-1) {
			continue
		}
		if n == 1 {
			o.free()
			if o.final != nil {
				o.final()
			}
		}
		return uintptr(n - 1)
	}
}

// shared IUnknown implementation (the first three slots of every vtable)
var (
	cbQueryInterface = syscall.NewCallback(func(this, riid, ppv uintptr) (ret uintptr) {
		defer guard(&ret, "QueryInterface")
		if ppv == 0 {
			return ePOINTER
		}
		writePtr(ppv, 0)
		o := objOf(this)
		if o == nil || riid == 0 {
			return eNOINTERFACE
		}
		want := readGUID(riid)
		for i, list := range o.iids {
			for _, g := range list {
				if g == want {
					if o.retain() == 0 {
						return eUNEXPECTED
					}
					writePtr(ppv, o.faces[i])
					return sOK
				}
			}
		}
		return eNOINTERFACE
	})
	cbAddRef = syscall.NewCallback(func(this uintptr) uintptr {
		return objOf(this).retain()
	})
	cbRelease = syscall.NewCallback(func(this uintptr) (ret uintptr) {
		defer guard(&ret, "Release")
		return objOf(this).release()
	})
)

// guard keeps a bug in a callback from taking the whole program down (a
// panic would otherwise end the process in the middle of a COM call): the
// call fails with E_FAIL instead. Use as `defer guard(&ret, "Name")`.
func guard(ret *uintptr, name string) {
	if r := recover(); r != nil {
		oleLog("panic in %s: %v", name, r)
		*ret = eFAIL
	}
}

// guardCallback is the same for work without a result.
func guardCallback(name string) {
	if r := recover(); r != nil {
		oleLog("panic in %s: %v", name, r)
	}
}

func vtable(n int, fill func(v []uintptr)) *uintptr {
	v := make([]uintptr, n)
	v[0], v[1], v[2] = cbQueryInterface, cbAddRef, cbRelease
	fill(v)
	keepVtables = append(keepVtables, v)
	return &v[0]
}

var keepVtables [][]uintptr // vtables stay reachable for the life of the process

// ---------------------------------------------------------------- the STA thread

// staThread runs COM in a single-threaded apartment: a goroutine locked to
// its own OS thread with a message loop. Work from other goroutines is queued
// and the thread is woken through a message-only window (window messages
// survive the modal loops COM runs during outgoing calls; thread messages
// may not).
type staThread struct {
	hwnd     uintptr
	threadID uint32
	queue    chan func()
	done     chan struct{}
	busy     bool // running queued work (COM thread only)
}

type winMsg struct {
	hwnd    uintptr
	message uint32
	wParam  uintptr
	lParam  uintptr
	time    uint32
	pt      [2]int32
	private uint32
}

type wndClassEx struct {
	cbSize        uint32
	style         uint32
	lpfnWndProc   uintptr
	cbClsExtra    int32
	cbWndExtra    int32
	hInstance     uintptr
	hIcon         uintptr
	hCursor       uintptr
	hbrBackground uintptr
	lpszMenuName  *uint16
	lpszClassName *uint16
	hIconSm       uintptr
}

var (
	staOnce sync.Once
	staMain *staThread
	staErr  error

	procRegisterClassExW = user2.NewProc("RegisterClassExW")
	procCreateWindowExW  = user2.NewProc("CreateWindowExW")
	procDefWindowProcW   = user2.NewProc("DefWindowProcW")
	procPostMessageW     = user2.NewProc("PostMessageW")
	procPostQuitMessage  = user2.NewProc("PostQuitMessage")
	procGetModuleHandleW = kern2.NewProc("GetModuleHandleW")

	staWndProc = syscall.NewCallback(func(hwnd, msg, wp, lp uintptr) uintptr {
		if uint32(msg) == wmRunQueue && staMain != nil {
			staMain.drain()
			return 0
		}
		r, _, _ := procDefWindowProcW.Call(hwnd, msg, wp, lp)
		return r
	})
)

// sta starts the COM thread on first use.
func sta() (*staThread, error) {
	staOnce.Do(func() {
		staMain = &staThread{queue: make(chan func(), 256), done: make(chan struct{})}
		staErr = startSTA(staMain)
	})
	if staErr != nil {
		return nil, staErr
	}
	return staMain, staErr
}

func startSTA(t *staThread) error {
	errc := make(chan error, 1)
	go func() {
		runtime.LockOSThread()
		t.threadID = windows.GetCurrentThreadId()
		defer close(t.done)
		if hr, _, _ := procOleInitialize.Call(0); failed(hr) {
			errc <- hrErr("OleInitialize", hr)
			return
		}
		defer procOleUninitialize.Call()
		inst, _, _ := procGetModuleHandleW.Call(0)
		cls, _ := syscall.UTF16PtrFromString("OpenDrawCOMThread")
		wc := wndClassEx{lpfnWndProc: staWndProc, hInstance: inst, lpszClassName: cls}
		wc.cbSize = uint32(unsafe.Sizeof(wc))
		procRegisterClassExW.Call(uintptr(unsafe.Pointer(&wc)))
		const hwndMessage = ^uintptr(2) // HWND_MESSAGE: a window that only receives messages
		t.hwnd, _, _ = procCreateWindowExW.Call(0, uintptr(unsafe.Pointer(cls)), 0, 0, 0, 0, 0, 0, hwndMessage, 0, inst, 0)
		if t.hwnd == 0 {
			errc <- pageErrorf("office.window", "无法打开 Office 编辑窗口")
			return
		}
		installMessageFilter()
		errc <- nil
		var msg winMsg
		for {
			r, _, _ := procGetMessageW.Call(uintptr(unsafe.Pointer(&msg)), 0, 0, 0)
			if r == 0 || int32(r) == -1 {
				break
			}
			procTranslateMessage.Call(uintptr(unsafe.Pointer(&msg)))
			procDispatchMessageW.Call(uintptr(unsafe.Pointer(&msg)))
		}
	}()
	return <-errc
}

// drain runs queued work. Woken again while work is running (COM pumps
// messages during outgoing calls), it leaves the new work to the loop
// already running, so queued pieces never run inside one another.
func (t *staThread) drain() {
	if t.busy {
		return
	}
	t.busy = true
	defer func() { t.busy = false }()
	for {
		select {
		case fn := <-t.queue:
			func() {
				defer guardCallback("queued work")
				fn()
			}()
		default:
			return
		}
	}
}

// do queues fn on the COM thread.
func (t *staThread) do(fn func()) error {
	select {
	case <-t.done:
		return pageErrorf("office.closedThread", "Office 编辑会话已结束")
	default:
	}
	// An earlier notification may already be draining the queue. Only run
	// the operation if posting succeeded, even when it was picked up early.
	posted := make(chan bool, 1)
	select {
	case <-t.done:
		return pageErrorf("office.closedThread", "Office 编辑会话已结束")
	case t.queue <- func() {
		if <-posted {
			fn()
		}
	}:
	default:
		// A callback can enqueue on its own apartment. Never wait for
		// that same thread to free a slot while it is inside this call.
		return pageErrorf("object.busy", "正在写回文档，请稍后再试")
	}
	if ok, _, err := procPostMessageW.Call(t.hwnd, wmRunQueue, 0, 0); ok == 0 {
		posted <- false
		return pageErrorf("office.notify", "无法通知 Office 更新对象：%w", err)
	}
	posted <- true
	return nil
}

// call runs fn on the COM thread and waits for it. Never call it from the
// COM thread itself.
func (t *staThread) call(fn func() error) error {
	if t.threadID != 0 && t.threadID == windows.GetCurrentThreadId() {
		return pageErrorf("object.busy", "正在写回文档，请稍后再试")
	}
	done := make(chan error, 1)
	if err := t.do(func() {
		var err error = pageErrorf("app.internal", "内部错误")
		defer func() { done <- err }()
		err = fn()
	}); err != nil {
		return err
	}
	select {
	case err := <-done:
		return err
	case <-t.done:
		select {
		case err := <-done:
			return err
		default:
			return pageErrorf("office.closedThread", "Office 编辑会话已结束")
		}
	}
}

// pumpUntil keeps the COM thread's messages flowing (calls coming in from
// other programs arrive as messages) until done reports true.
func pumpUntil(done func() bool, timeout time.Duration) bool {
	deadline := time.Now().Add(timeout)
	var msg winMsg
	for !done() {
		if time.Now().After(deadline) {
			return false
		}
		for {
			r, _, _ := procPeekMessageW.Call(uintptr(unsafe.Pointer(&msg)), 0, 0, 0, pmRemove)
			if r == 0 {
				break
			}
			if msg.message == wmQuit {
				procPostQuitMessage.Call(msg.wParam)
				return false
			}
			procTranslateMessage.Call(uintptr(unsafe.Pointer(&msg)))
			procDispatchMessageW.Call(uintptr(unsafe.Pointer(&msg)))
		}
		procMsgWaitForMultipleObjects.Call(0, 0, 0, 50, qsAllInput)
	}
	return true
}

// ---------------------------------------------------------------- busy partners

// The message filter retries calls the other program turns down because it
// is busy (Word with a dialog open answers "retry later"), for up to 15
// seconds, instead of failing at once.
// SDK INTERFACEINFO contains a pointer followed by a GUID and a WORD.
type oleInterfaceInfo struct {
	unknown uintptr
	iid     windows.GUID
	method  uint16
}

var vtMessageFilter = vtable(6, func(v []uintptr) {
	v[3] = syscall.NewCallback(func(this, callType, caller, tick, info uintptr) uintptr { // HandleInComingCall
		// a new IOleObject::Close while we are writing back waits until the
		// write-back is done; everything else (the container's nested Save
		// during SaveObject, its own saves, size queries) goes through.
		if uint32(callType) == 4 && writeBackDepth > 0 && info != 0 && // CALLTYPE_TOPLEVEL_CALLPENDING
			readGUID(info+unsafe.Offsetof(oleInterfaceInfo{}.iid)) == iidIOleObject &&
			readU16(info+unsafe.Offsetof(oleInterfaceInfo{}.method)) == 6 { // IOleObject::Close
			return 2 // SERVERCALL_RETRYLATER
		}
		return 0 // SERVERCALL_ISHANDLED
	})
	v[4] = syscall.NewCallback(func(this, callee, tick, rejectType uintptr) uintptr { // RetryRejectedCall
		if uint32(rejectType) == 2 && uint32(tick) < 15000 { // SERVERCALL_RETRYLATER
			return 150 // try again in 150 ms
		}
		return ^uintptr(0) // (DWORD)-1: give up
	})
	v[5] = syscall.NewCallback(func(this, callee, tick, pendingType uintptr) uintptr { // MessagePending
		return 2 // PENDINGMSG_WAITDEFPROCESS
	})
})

func installMessageFilter() {
	f, err := newComObject(nil, []*uintptr{vtMessageFilter}, [][]windows.GUID{{iidIUnknown, iidIMessageFilter}}, nil)
	if err != nil {
		return
	}
	var prev uintptr
	procCoRegisterMessageFilter.Call(f.unknown(), uintptr(unsafe.Pointer(&prev)))
	comRelease(prev)
	comRelease(f.unknown()) // COM keeps its own reference
}
