package main

import (
	"encoding/base64"
	"errors"
	"path/filepath"
	"strings"
	"sync"
)

// Installed fonts for PDF and outlined SVG exports. The page names a family; which file that is
// comes from Windows' own list, and only those files can be read. It asks for
// the few tables and letter shapes it needs, not for whole files: Chinese
// fonts are tens of megabytes large.

type fontEntry struct{ name, path string } // "Arial Bold (TrueType)", full path

// FontFile is a font the page may read from. Family is the name that was
// matched; Bold and Italic say what the file itself provides.
type FontFile struct {
	ID           int
	Family       string
	Bold, Italic bool
	Size         int64
}

var fontFiles struct {
	sync.Mutex
	list  []fontEntry
	known bool
	ids   []fontGrant // file identity observed for FontFile.ID-1
}

// Names the document styles use for fonts that Windows lists in English.
var fontAlias = map[string]string{
	"helvetica": "arial", "微软雅黑": "microsoft yahei", "宋体": "simsun", "新宋体": "nsimsun", "黑体": "simhei", "楷体": "kaiti", "仿宋": "fangsong",
	"等线": "dengxian", "微軟正黑體": "microsoft jhenghei", "細明體": "mingliu", "新細明體": "pmingliu", "맑은 고딕": "malgun gothic", "メイリオ": "meiryo", "游ゴシック": "yu gothic",
	"times": "times new roman",
}

// fontNames splits a registry name: "SimSun & NSimSun (TrueType)" is two
// families, "Arial Bold Italic (TrueType)" one with its style at the end.
func fontNames(name string) (families []string, bold, italic bool) {
	if i := strings.LastIndex(name, " ("); i > 0 {
		name = name[:i]
	}
	for _, f := range strings.Split(strings.ToLower(name), "&") {
		f = strings.TrimSpace(f)
		for more := true; more; {
			more = false
			for _, style := range []string{" bold", " italic", " oblique", " regular"} {
				if rest, found := strings.CutSuffix(f, style); found {
					f, more = rest, true
					bold = bold || style == " bold"
					italic = italic || style == " italic" || style == " oblique"
				}
			}
		}
		families = append(families, f)
	}
	return
}

// pickFont finds the file of a family, in the wanted style where there is one.
func pickFont(list []fontEntry, family string, bold, italic bool) (best fontEntry, hasBold, hasItalic, ok bool) {
	want := strings.ToLower(strings.TrimSpace(family))
	if a := fontAlias[want]; a != "" {
		want = a
	}
	score := -1
	for _, e := range list {
		switch strings.ToLower(filepath.Ext(e.path)) {
		case ".ttf", ".ttc", ".otf":
		default:
			continue // bitmap and Type 1 fonts
		}
		families, b, i := fontNames(e.name)
		for _, f := range families {
			if f != want || (b && !bold) || (i && !italic) {
				continue // a bold file never stands in for a regular one
			}
			s := 0
			if b == bold {
				s += 2
			}
			if i == italic {
				s++
			}
			if s > score {
				score, best, hasBold, hasItalic, ok = s, e, b, i, true
			}
		}
	}
	return
}

// FindFont returns the file of an installed font, or ID 0 without one.
func (a *App) FindFont(family string, bold, italic bool) (FontFile, error) {
	if len(family) > 200 {
		return FontFile{}, errors.New("无效的字体名称")
	}
	fontFiles.Lock()
	defer fontFiles.Unlock()
	if !fontFiles.known {
		fontFiles.list, fontFiles.known = installedFonts(), true
	}
	e, b, i, ok := pickFont(fontFiles.list, family, bold, italic)
	if !ok {
		return FontFile{}, nil
	}
	f, st, err := openFontFile(e.path, nil)
	if err != nil {
		return FontFile{}, nil
	}
	defer f.Close()
	id := 0
	for k, p := range fontFiles.ids {
		if p.path == e.path && unchangedFile(p.info, st) {
			id = k + 1
			break
		}
	}
	if id == 0 {
		fontFiles.ids = append(fontFiles.ids, fontGrant{e.path, st})
		id = len(fontFiles.ids)
	}
	return FontFile{ID: id, Family: e.name, Bold: b, Italic: i, Size: st.Size()}, nil
}

const maxFontRead = 8 << 20

// ReadFont returns part of a file FindFont named, as base64.
func (a *App) ReadFont(id int, offset int64, length int) (string, error) {
	fontFiles.Lock()
	var grant fontGrant
	if id > 0 && id <= len(fontFiles.ids) {
		grant = fontFiles.ids[id-1]
	}
	fontFiles.Unlock()
	if grant.path == "" || offset < 0 || length < 0 || length > maxFontRead || offset > grant.info.Size() {
		return "", errors.New("无法读取字体")
	}
	f, st, err := openFontFile(grant.path, grant.info)
	if err != nil {
		return "", errors.New("无法读取字体")
	}
	defer f.Close()
	b := make([]byte, min(int64(length), st.Size()-offset))
	if n, err := f.ReadAt(b, offset); err != nil || n != len(b) {
		return "", errors.New("无法读取字体")
	}
	if after, err := f.Stat(); err != nil || !unchangedFile(st, after) {
		return "", errors.New("无法读取字体")
	}
	return base64.StdEncoding.EncodeToString(b), nil
}
