//go:build windows

package application

import (
	"fmt"

	"golang.org/x/sys/windows"
)

func applicationInit() error {
	status, r, err := windows.NewLazySystemDLL("user32.dll").NewProc("SetProcessDPIAware").Call()
	if status == 0 {
		return fmt.Errorf("exit status %d: %v %v", status, r, err)
	}
	return nil
}
