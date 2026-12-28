package main

import (
	"errors"
	"io"
	"os"
	"path/filepath"
	"regexp"
	"strings"
	"time"
	"unicode/utf8"
)

// Errors of the drawing page that nothing handled, kept in
// %LOCALAPPDATA%\StructureStudio\errors.log for 帮助 → 错误记录. The file
// stays on this computer and holds messages and code positions, no drawings.

const (
	errorLogMax   = 256 << 10
	errorEntryMax = 8 << 10
)

var errorEntryHeader = regexp.MustCompile(`\n\n[0-9]{4}-[0-9]{2}-[0-9]{2} [0-9]{2}:[0-9]{2}:[0-9]{2} [+-][0-9]{4}  OpenDraw `)

func errorLogFile() (string, error) {
	base, err := os.UserCacheDir()
	if err != nil {
		return "", err
	}
	return filepath.Join(base, "StructureStudio", "errors.log"), nil
}

// The caller owns the process queue and OS mutex for this directory entry.
// Read at most the retained suffix, even when the previous file is enormous.
func errorLogTail(p string, incoming int) ([]byte, error) {
	entry, err := os.Lstat(p)
	if errors.Is(err, os.ErrNotExist) {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}
	if !entry.Mode().IsRegular() {
		return nil, os.ErrInvalid
	}
	f, err := os.Open(p)
	if err != nil {
		return nil, err
	}
	defer f.Close()
	st, err := f.Stat()
	if err != nil || !unchangedFile(entry, st) {
		return nil, os.ErrInvalid
	}
	limit := int64(errorLogMax)
	if incoming > 0 && st.Size() > limit-int64(incoming) {
		limit /= 2
	}
	start := max(0, st.Size()-limit)
	data := make([]byte, st.Size()-start)
	if _, err := io.ReadFull(io.NewSectionReader(f, start, int64(len(data))), data); err != nil {
		return nil, err
	}
	after, err := os.Lstat(p)
	if err != nil || !unchangedFile(st, after) {
		return nil, os.ErrInvalid
	}
	if start > 0 {
		// An error's own text may contain blank lines. Resume at a complete
		// dated header, not at the first line following a double newline.
		at := errorEntryHeader.FindIndex(data)
		if at == nil {
			return nil, nil
		}
		data = data[at[0]+2:]
	}
	return data, nil
}

// LogError adds one entry. The oldest half goes when the file is full.
func (a *App) LogError(text string) error {
	// Restrict work before normalizing line endings and UTF-8.
	text = text[:min(len(text), 2*errorEntryMax+2)]
	text = strings.ToValidUTF8(strings.ReplaceAll(text, "\r\n", "\n"), "\uFFFD")
	if strings.TrimSpace(text) == "" {
		return nil
	}
	if len(text) > errorEntryMax {
		text = text[:errorEntryMax]
		for !utf8.ValidString(text) {
			text = text[:len(text)-1]
		}
	}
	entry := time.Now().Format("2006-01-02 15:04:05 -0700") + "  OpenDraw " + AppVersion + "\n" + strings.TrimRight(text, "\n") + "\n\n"
	p, err := errorLogFile()
	if err != nil {
		return err
	}
	if err := ensureLocalCacheDir(filepath.Dir(p)); err != nil {
		return err
	}
	release, err := lockCacheEntry(p)
	if err != nil {
		return err
	}
	defer release()
	old, err := errorLogTail(p, len(entry))
	if err != nil {
		return err
	}
	// A crash during rotation or append leaves the previous file intact.
	return writeReplace(p, append(old, entry...))
}

// ErrorLog returns the kept entries, "" without any.
func (a *App) ErrorLog() (string, error) {
	p, err := errorLogFile()
	if err != nil {
		return "", err
	}
	release, err := lockCacheEntry(p)
	if errors.Is(err, os.ErrNotExist) {
		return "", nil
	}
	if err != nil {
		return "", err
	}
	defer release()
	b, err := errorLogTail(p, 0)
	return strings.ToValidUTF8(string(b), "\uFFFD"), err
}

// ClearErrorLog removes the file.
func (a *App) ClearErrorLog() error {
	p, err := errorLogFile()
	if err != nil {
		return err
	}
	release, err := lockCacheEntry(p)
	if errors.Is(err, os.ErrNotExist) {
		return nil
	}
	if err != nil {
		return err
	}
	defer release()
	info, err := os.Lstat(p)
	if errors.Is(err, os.ErrNotExist) {
		return nil
	}
	if err != nil {
		return err
	}
	if !info.Mode().IsRegular() {
		return os.ErrInvalid
	}
	if err := removeRetry(p); err != nil && !errors.Is(err, os.ErrNotExist) {
		return err
	}
	return nil
}
