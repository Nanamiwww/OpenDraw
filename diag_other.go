//go:build !windows

package main

import "errors"

func diagStopRun(string) error { return errors.New("只有 Windows 版能诊断 Word / PPT") }

func diagOpenFolderRun(string) error { return errors.New("只有 Windows 版能诊断 Word / PPT") }
