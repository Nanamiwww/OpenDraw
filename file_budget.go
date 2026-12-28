package main

import (
	"encoding/base64"
	"strings"
	"unicode/utf8"
)

// Limits apply to one request. They bound the host's decoded buffer before
// allocation. The frontend must still cap the original rendering operation.
const (
	maxRasterExport      = 192 << 20
	maxBulkExport        = 128 << 20
	maxClipboardPayload  = 128 << 20
	maxClipboardTransfer = 256 << 20
)

var errExportTooLarge = pageErrorf("file.exportLarge", "导出内容过大，请降低分辨率或分批导出。")
var errClipboardTooLarge = pageErrorf("clipboard.large", "剪贴板内容过大，请缩小选区")

func exportLimit(path string) int {
	switch saveFormat(path) {
	case ".odmo":
		return 6 << 20
	case ".tif", ".png", ".pdf":
		return maxRasterExport
	case ".zip", ".cube", ".svg":
		return maxBulkExport
	default:
		return maxDocumentBytes
	}
}

// Production senders use a single, padded standard-base64 string. Account
// for the final padding before decoding, including limits not divisible by 3.
func binaryLength(s string, limit int, large error) (int, error) {
	if len(s) > base64.StdEncoding.EncodedLen(limit) {
		return 0, large
	}
	if len(s)%4 != 0 || strings.ContainsAny(s, "\r\n") {
		return 0, base64.CorruptInputError(0)
	}
	n := base64.StdEncoding.DecodedLen(len(s))
	if strings.HasSuffix(s, "==") {
		n -= 2
	} else if strings.HasSuffix(s, "=") {
		n--
	}
	if n > limit {
		return 0, large
	}
	return n, nil
}

func checkExportPayload(req SaveRequest, path string) error {
	if saveFormat(path) == ".chemdoc" {
		return checkDocumentPayload(req)
	}
	limit := exportLimit(path)
	if req.Base64 {
		_, err := binaryLength(req.Data, limit, errExportTooLarge)
		return err
	}
	if len(req.Data) > limit {
		return errExportTooLarge
	}
	if !utf8.ValidString(req.Data) {
		return pageErrorf("file.encoding", "无法确认文件编码，或文本编码已损坏。请先在原程序中另存为 UTF-8，或带 BOM 的 UTF-16 后再打开。")
	}
	return nil
}

func checkClipboardPayload(p ClipPayload) error {
	if len(p.Fragment) > maxDocumentBytes || len(p.Text) > maxDocumentBytes {
		return errClipboardTooLarge
	}
	remaining := maxClipboardPayload - len(p.Fragment) - len(p.Text)
	for _, part := range []struct {
		encoded string
		limit   int
	}{
		{p.PNG, maxDocumentBytes}, {p.EMF, oleMaxEMF}, {p.CDX, maxDocumentBytes},
	} {
		n, err := binaryLength(part.encoded, min(part.limit, remaining), errClipboardTooLarge)
		if err != nil {
			return err
		}
		remaining -= n
	}
	return nil
}

// A Unicode clipboard string may expand to two bytes per input byte plus
// its terminator. The DIB is already bounded in internal/clip.PNGToDIB.
func checkClipboardTransfer(png, emf, cdx, dib, fragment, text int) error {
	if png > maxDocumentBytes || emf > oleMaxEMF || cdx > maxDocumentBytes || text > maxDocumentBytes || fragment > maxDocumentBytes ||
		int64(png)+int64(emf)+int64(cdx)+int64(fragment)+int64(text) > maxClipboardPayload ||
		int64(png)+int64(emf)+int64(cdx)+int64(dib)+int64(fragment)+2*int64(text)+3 > maxClipboardTransfer {
		return errClipboardTooLarge
	}
	return nil
}
