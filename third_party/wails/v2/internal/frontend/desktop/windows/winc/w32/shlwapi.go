//go:build windows

package w32

import (
	"unsafe"

	"golang.org/x/sys/windows"
)

var (
	modshlwapi = windows.NewLazySystemDLL("shlwapi.dll")

	procSHCreateMemStream = modshlwapi.NewProc("SHCreateMemStream")
)

func SHCreateMemStream(data []byte) (uintptr, error) {
	ret, _, err := procSHCreateMemStream.Call(
		uintptr(unsafe.Pointer(&data[0])),
		uintptr(len(data)),
	)
	if ret == 0 {
		return 0, err
	}

	return ret, nil
}
