//go:build !windows

package main

func shareRenderer(_ string, preferSoftware bool) (bool, func()) {
	return preferSoftware, func() {}
}
