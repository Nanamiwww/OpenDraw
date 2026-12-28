package main

import (
	"bytes"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"io"
	"os"
	"path/filepath"
	"strings"
	"time"
)

// An old, full 64 KiB sidecar may need a transient observation field.
// The persisted limit, including any host-generated fields, is unchanged.
const recoveryMaxObserved = recoveryMaxMeta + 96
const recoveryNoStamp = "0000000000000000000000000000000000000000000000000000000000000000"

type recoveryIndex struct {
	fields      map[string]json.RawMessage
	session     string
	t, t0       float64
	hash, stamp string
}

func recoveryHash(data []byte) string {
	sum := sha256.Sum256(data)
	return hex.EncodeToString(sum[:])
}

func validRecoveryHash(s string) bool {
	if len(s) != 2*sha256.Size {
		return false
	}
	_, err := hex.DecodeString(s)
	return err == nil && strings.ToLower(s) == s
}

// Do not let a syntactically valid but damaged digest authorize the
// attributes-only fast path. This is an integrity check, not a signature.
func recoveryBinding(stamp, hash string) string {
	if stamp == "" {
		return recoveryNoStamp
	}
	return recoveryHash([]byte(stamp + hash))
}

// Use exact keys, as the page does. A broken or partial binding is not a
// legacy sidecar. The page cannot choose the digest of the bytes we store.
func decodeRecoveryIndex(raw []byte, id string) (recoveryIndex, bool) {
	var m recoveryIndex
	var key string
	var unindexed bool
	if json.Unmarshal(raw, &m.fields) != nil {
		return recoveryIndex{}, false
	}
	f := m.fields
	if json.Unmarshal(f["id"], &key) != nil || key != id ||
		json.Unmarshal(f["session"], &m.session) != nil || m.session == "" ||
		json.Unmarshal(f["t"], &m.t) != nil || string(f["t"]) == "null" ||
		json.Unmarshal(f["t0"], &m.t0) != nil || string(f["t0"]) == "null" ||
		f["unindexed"] != nil && (json.Unmarshal(f["unindexed"], &unindexed) != nil || unindexed) {
		return m, false
	}
	for k, field := range map[string]*string{"bodySHA256": &m.hash, "bodyStamp": &m.stamp} {
		if value, ok := f[k]; ok && (json.Unmarshal(value, field) != nil || !validRecoveryHash(*field)) {
			return m, false
		}
	}
	return m, true
}

func (m recoveryIndex) sameOwner(n recoveryIndex) bool {
	return m.session == n.session && bytes.Equal(m.fields["inst"], n.fields["inst"])
}

func (m recoveryIndex) sameRevision(n recoveryIndex) bool {
	return m.sameOwner(n) && m.t == n.t && m.t0 == n.t0 &&
		bytes.Equal(m.fields["revision"], n.fields["revision"])
}

// Preserve the page's fields, including unrecognized older fields. Use a
// fixed final field so the NTFS change stamp can be finalized in place in
// the already reserved, private staging file after the body rename.
func (m recoveryIndex) bound(hash, stamp string) ([]byte, error) {
	delete(m.fields, "bodySHA256")
	delete(m.fields, "bodyStamp")
	var out bytes.Buffer
	encoder := json.NewEncoder(&out)
	encoder.SetEscapeHTML(false)
	if err := encoder.Encode(m.fields); err != nil {
		return nil, err
	}
	stamp = recoveryBinding(stamp, hash)
	out.Truncate(out.Len() - 2) // closing brace and newline
	out.WriteString(`,"bodySHA256":"` + hash + `","bodyStamp":"` + stamp + `"}`)
	if out.Len() > recoveryMaxMeta {
		return nil, pageErrorf("drawing.large", "绘图太大")
	}
	return out.Bytes(), nil
}

// Leave the original legacy index untouched. Only the returned observation
// gains a stamp (or the body hash on filesystems with no useful stamp).
func legacyObservation(raw []byte, hash, stamp string) string {
	key, token := "bodyStamp", stamp
	if stamp == "" {
		key, token = "bodySHA256", hash
	}
	object := bytes.TrimSpace(raw)
	return string(object[:len(object)-1]) + `,"` + key + `":"` + token + `"}`
}

type recoverySidecar struct {
	raw     []byte
	file    os.FileInfo
	missing bool // a confirmed absence, never a failed read
}

type recoveryEntry struct {
	recoverySidecar
	body            *os.File
	info            os.FileInfo
	index           recoveryIndex
	stamp           string
	indexed, opaque bool
}

func openRecoveryEntry(mp string, deleting bool) (*recoveryEntry, error) {
	path := strings.TrimSuffix(mp, ".meta") + ".doc"
	info, err := os.Lstat(path)
	if err != nil {
		return nil, err
	}
	if !info.Mode().IsRegular() || info.Size() > recoveryMaxDoc {
		return nil, os.ErrInvalid
	}
	f, err := openRecoveryFile(path, false, deleting)
	if err != nil {
		return nil, err
	}
	opened, err := f.Stat()
	if err != nil || !unchangedFile(info, opened) {
		f.Close()
		return nil, os.ErrInvalid
	}
	entry := &recoveryEntry{body: f, info: opened}
	var changed int64
	entry.stamp, changed = recoveryFileStamp(f)
	entry.index, entry.recoverySidecar, entry.indexed, entry.opaque = readRecoveryIndex(mp, opened, changed)
	return entry, nil
}

func readRecoveryIndex(mp string, body os.FileInfo, changed int64) (recoveryIndex, recoverySidecar, bool, bool) {
	st, err := os.Lstat(mp)
	if err != nil || !st.Mode().IsRegular() || st.Size() > recoveryMaxMeta {
		return recoveryIndex{}, recoverySidecar{missing: errors.Is(err, os.ErrNotExist)}, false, false
	}
	raw, err := readRegularBounded(mp, recoveryMaxMeta, st)
	if err != nil {
		return recoveryIndex{}, recoverySidecar{}, false, false
	}
	id := strings.TrimSuffix(filepath.Base(mp), ".meta")
	m, ok := decodeRecoveryIndex(raw, id)
	// Old internal callers may store opaque data with no index fields.
	opaque := m.fields["id"] == nil && m.fields["bodySHA256"] == nil && m.fields["bodyStamp"] == nil
	if ok && m.hash == "" && changed > 0 {
		// Before digest-bearing sidecars were introduced, a body
		// modified after its index has no trustworthy description.
		_, indexChange := recoveryPathStamp(mp, st)
		if indexChange > 0 && changed > indexChange {
			ok = false
		}
	}
	return m, recoverySidecar{raw: raw, file: st}, ok && (m.hash == "") == (m.stamp == "") && !body.ModTime().After(st.ModTime().Add(time.Second)), opaque
}

func (e *recoveryEntry) row(hash string) string {
	if !e.indexed {
		return ""
	}
	if e.index.hash == "" {
		return legacyObservation(e.raw, hash, e.stamp)
	}
	if hash != e.index.hash {
		return ""
	}
	return string(e.raw)
}

// Commit checks may be retried. Stream the bounded digest through the
// held read handle without allocating a document-sized buffer each time.
func verifyRecoveryBody(f *os.File, expected string) error {
	st, err := f.Stat()
	if err != nil {
		return err
	}
	if !st.Mode().IsRegular() || st.Size() < 0 || st.Size() > recoveryMaxDoc {
		return errRecoveryChanged
	}
	h := sha256.New()
	n, err := io.Copy(h, io.LimitReader(f, st.Size()+1))
	if err != nil {
		return err
	}
	after, err := os.Lstat(f.Name())
	if err != nil && !errors.Is(err, os.ErrNotExist) {
		return err
	}
	if !unchangedFile(st, after) || n != st.Size() || hex.EncodeToString(h.Sum(nil)) != expected {
		return errRecoveryChanged
	}
	return nil
}

// The same bytes that passed verification are returned to the page. Do not
// check a digest and then re-open the name for the preview.
func (e *recoveryEntry) read() ([]byte, string, error) {
	b := make([]byte, int(e.info.Size()))
	_, err := io.ReadFull(e.body, b)
	if err != nil {
		return nil, "", err
	}
	after, err := os.Lstat(e.body.Name())
	if err != nil || int64(len(b)) != e.info.Size() || !unchangedFile(e.info, after) {
		return nil, "", os.ErrInvalid
	}
	return b, recoveryHash(b), nil
}

func (e *recoveryEntry) match(id, observed string) ([]byte, string, bool, error) {
	body, hash, err := e.read()
	if err != nil {
		return nil, "", false, err
	}
	row := e.row(hash)
	if row == "" {
		row = recoveryOrphan(id, e.info, body, hash)
	}
	return body, hash, row == observed, nil
}

func (e *recoveryEntry) update(mp string, next recoveryIndex, hash string, budget recoveryLimits) error {
	_, err := e.updateReceipt(mp, next, hash, budget)
	return err
}

func (e *recoveryEntry) updateReceipt(mp string, next recoveryIndex, hash string, budget recoveryLimits) (string, error) {
	if e.row(hash) == "" || !e.index.sameRevision(next) ||
		next.hash != "" && next.hash != hash || next.stamp != "" && next.stamp != e.index.stamp && next.stamp != e.stamp {
		return "", pageErrorf("recovery.invalid", "备份无效")
	}
	raw, err := next.bound(hash, e.stamp)
	if err != nil {
		return "", err
	}
	if err := writeRecoveryMeta(mp, e.raw, raw, budget); err != nil {
		return "", err
	}
	return string(raw), nil
}

func writeRecoveryMeta(mp string, expected, raw []byte, budget recoveryLimits) error {
	unlock, err := budget.reserveWrite(mp, len(raw), 0)
	if err != nil {
		if checkRecoveryMeta(mp, expected) == errRecoveryChanged {
			return errRecoveryChanged
		}
		return err
	}
	defer unlock()
	tmp, err := stageReplacement(mp, raw)
	if err != nil {
		return err
	}
	defer os.Remove(tmp)
	return retryRecoveryRename(func() error {
		if err := checkRecoveryMeta(mp, expected); err != nil {
			return err
		}
		return os.Rename(tmp, mp)
	})
}

func (e *recoveryEntry) remove(mp string) error {
	// Reading a drawing can take longer than an independent index restore.
	// Acquire the index again after the body match, including on each retry.
	// Only these two files were observed, never similarly named scratch files.
	return retryRecoveryRename(func() error {
		if e.missing {
			release, err := reserveMissingRecoveryMeta(mp)
			if err != nil {
				return err
			}
			defer release()
			return deleteRecoveryPair(nil, e.body)
		}
		if e.file == nil {
			return errRecoveryChanged
		}
		index, err := openRecoveryFile(mp, false, true)
		if errors.Is(err, os.ErrNotExist) {
			return errRecoveryChanged
		}
		if err != nil {
			return err
		}
		defer index.Close()
		st, err := index.Stat()
		if err != nil {
			return err
		}
		if !unchangedFile(e.file, st) {
			return errRecoveryChanged
		}
		actual, err := io.ReadAll(io.LimitReader(index, recoveryMaxMeta+1))
		if err != nil {
			return err
		}
		if !bytes.Equal(actual, e.raw) {
			return errRecoveryChanged
		}
		return deleteRecoveryPair(index, e.body)
	})
}

func recoveryPathStamp(path string, expected os.FileInfo) (string, int64) {
	f, err := openRecoveryFile(path, true, false)
	if err != nil {
		return "", 0
	}
	defer f.Close()
	current, err := f.Stat()
	if err != nil || !unchangedFile(expected, current) {
		return "", 0
	}
	return recoveryFileStamp(f)
}

// Enumerating a normal Windows snapshot opens only its attributes and
// small sidecar. A missing, obsolete or mismatched stamp requires reading
// the document. A changed body never inherits the old retention policy.
func recoveryDescription(folder, id string, info os.FileInfo) string {
	dp := filepath.Join(folder, id+".doc")
	stamp, changed := recoveryPathStamp(dp, info)
	m, sidecar, indexed, opaque := readRecoveryIndex(filepath.Join(folder, id+".meta"), info, changed)
	raw := sidecar.raw
	if indexed && stamp != "" {
		if m.hash == "" {
			return legacyObservation(raw, "", stamp)
		}
		if m.stamp == recoveryBinding(stamp, m.hash) {
			return string(raw)
		}
	}
	body, err := readRegularBounded(dp, recoveryMaxDoc, info)
	if err != nil {
		return ""
	}
	hash := recoveryHash(body)
	if indexed {
		if m.hash == "" {
			return legacyObservation(raw, hash, stamp)
		}
		if m.hash == hash {
			return string(raw)
		}
	}
	if orphan := recoveryOrphan(id, info, body, hash); orphan != "" {
		return orphan
	}
	// Older opaque internal data has no id and cannot enter the UI.
	if opaque && json.Valid(raw) {
		return string(raw)
	}
	return ""
}
