//go:build windows

/*
 * Based on code originally from https://github.com/atotto/clipboard. Copyright (c) 2013 Ato Araki. All rights reserved.
 */

package win32

import "errors"

// Disabled for this application. Use the application's bounded multi-format
// clipboard contract, which does not depend on either of these methods.
func GetClipboardText() (string, error) { return "", errors.ErrUnsupported }
func SetClipboardText(_ string) error   { return errors.ErrUnsupported }
