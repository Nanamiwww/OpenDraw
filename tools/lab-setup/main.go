// OpenDraw Lab Setup builds a portable folder. It never runs the downloaded files.
package main

import (
	"archive/zip"
	"bufio"
	"bytes"
	"crypto/sha256"
	"errors"
	"fmt"
	"io"
	"io/fs"
	"net/http"
	"net/url"
	"os"
	"path"
	"path/filepath"
	"sort"
	"strings"
	"time"
)

const (
	output   = "OpenDraw-2.0.0-lab"
	cache    = "Lab-inputs"
	expected = "e0b411687905b2735dd7db62d04cff991803c8f40769d44962136a841b754c0f"
)

type archive struct {
	url, digest, group string
	bytes              int64
}

var inputs = []archive{
	{"https://github.com/Nanamiwww/OpenDraw/releases/download/v2.0.0-rc.16g3/OpenDraw-2.0.0-mcp-windows-x64.zip", "938412cede553392b1f593135eff33209979b0cfcee2004e3d9c94f892c9b9f3", "mcp", 173788565},
	{"https://www.python.org/ftp/python/3.14.11/python-3.14.11-embed-amd64.zip", "52b9775fe08eb7344068fb2ea161482cd78fdccbbe921603271cd60aaaec5964", "3d", 12663205},
	{"https://files.pythonhosted.org/packages/91/07/f8c2282e2fb5e6925e1fce7ac9dfa75b8a1050289989ab8f7032a8b3ca72/rdkit-2026.9.3-cp314-cp314-win_amd64.whl", "6741ffa134d2b7b43bda3ce56d42bb70dfca4583ba535757c7922da43e597713", "3d", 26037040},
	{"https://files.pythonhosted.org/packages/74/e2/494516771374b43060c1b778b371cba53d576abd3aee1275eecd73896e3b/numpy-2.5.5-cp314-cp314-win_amd64.whl", "20145b11776d2f7570cd61351b156a51d3a341822282095baa819d87272bc710", "3d", 12710543},
	{"https://files.pythonhosted.org/packages/50/e2/7ad17747517e4c813dca78257d6bb593466f8231baf1384bc98d92745edb/pillow-13.0.0-cp314-cp314-win_amd64.whl", "f7cbb7a64e7ec664775195e4f81923bc8a93d9451b963f844e59118f63147a7a", "3d", 7281830},
	{"https://github.com/grimme-lab/xtb/releases/download/v6.8.0/xtb-6.8.0-windows-x86_64-openblas.zip", "abd7f74d60908925a7e88a030f83d448253ff4e087451f9b13aeda755eb7b98d", "xtb", 37581809},
}

func allowed(u *url.URL) bool {
	if u.Scheme != "https" || u.User != nil {
		return false
	}
	switch u.Host {
	case "github.com", "release-assets.githubusercontent.com", "objects.githubusercontent.com", "www.python.org", "files.pythonhosted.org":
		return true
	}
	return false
}

func readExact(r io.Reader, size int64) ([]byte, error) {
	if size <= 0 || size > 180<<20 {
		return nil, fs.ErrInvalid
	}
	buf := make([]byte, size)
	if _, err := io.ReadFull(r, buf); err != nil {
		return nil, err
	}
	var extra [1]byte
	if n, err := io.ReadFull(r, extra[:]); n != 0 || err != io.EOF {
		return nil, fs.ErrInvalid
	}
	return buf, nil
}

func fetch(a archive) ([]byte, error) {
	u, err := url.Parse(a.url)
	if err != nil || !allowed(u) {
		return nil, errors.New("invalid download address")
	}
	c := http.Client{Timeout: 20 * time.Minute, CheckRedirect: func(req *http.Request, via []*http.Request) error {
		if len(via) > 4 || !allowed(req.URL) {
			return errors.New("unexpected redirect")
		}
		return nil
	}}
	resp, err := c.Get(a.url)
	if err != nil {
		return nil, errors.New("HTTPS 下载失败 / Could not download over HTTPS")
	}
	defer resp.Body.Close()
	if resp.StatusCode != http.StatusOK || (resp.ContentLength != -1 && resp.ContentLength != a.bytes) {
		return nil, fmt.Errorf("服务器响应异常 / Unexpected response (HTTP %d)", resp.StatusCode)
	}
	return readExact(resp.Body, a.bytes)
}

func readInput(dir *os.Root, a archive, online bool) ([]byte, error) {
	name := path.Base(a.url)
	f, err := dir.Open(filepath.Join(cache, name))
	var buf []byte
	if err == nil {
		defer f.Close()
		info, e := f.Stat()
		if e != nil || !info.Mode().IsRegular() || info.Size() != a.bytes {
			return nil, errors.New("本地文件大小不符 / Invalid local archive size")
		}
		buf, err = readExact(f, a.bytes)
	} else if errors.Is(err, fs.ErrNotExist) && online {
		buf, err = fetch(a)
	} else if errors.Is(err, fs.ErrNotExist) {
		return nil, errors.New("请检查 Lab-inputs 目录 / Missing offline file in Lab-inputs")
	}
	if err != nil {
		return nil, err
	}
	if int64(len(buf)) != a.bytes || fmt.Sprintf("%x", sha256.Sum256(buf)) != a.digest {
		return nil, errors.New("SHA-256 不符 / Invalid SHA-256")
	}
	return buf, nil
}

func destination(group, name string) (string, error) {
	if !fs.ValidPath(name) || name == "." || strings.ContainsAny(name, "\\:\r\n") || !filepath.IsLocal(name) {
		return "", fs.ErrInvalid
	}
	switch group {
	case "mcp":
		rel, ok := strings.CutPrefix(name, "OpenDraw-2.0.0-mcp/")
		if !ok || rel == "" {
			return "", fs.ErrInvalid
		}
		return rel, nil
	case "3d":
		return "OpenDraw-3D/" + name, nil
	case "xtb":
		if name == "stage/bin/xtb.exe" || strings.HasPrefix(name, "stage/share/licenses/") {
			return "OpenDraw-xTB/" + name, nil
		}
		return "", nil
	}
	return "", fs.ErrInvalid
}

func extract(stage *os.Root, group string, buf []byte) error {
	zr, err := zip.NewReader(bytes.NewReader(buf), int64(len(buf)))
	if err != nil {
		return err
	}
	for _, entry := range zr.File {
		if entry.FileInfo().IsDir() {
			continue
		}
		if !entry.Mode().IsRegular() || entry.UncompressedSize64 > 160<<20 {
			return fs.ErrInvalid
		}
		out, err := destination(group, entry.Name)
		if err != nil {
			return err
		}
		if out == "" {
			continue
		}
		if err = stage.MkdirAll(filepath.Dir(out), 0755); err != nil {
			return err
		}
		if err = writeEntry(stage, out, entry); err != nil {
			return err
		}
	}
	return nil
}

func writeEntry(stage *os.Root, name string, entry *zip.File) error {
	in, err := entry.Open()
	if err != nil {
		return err
	}
	defer in.Close()
	f, err := stage.OpenFile(name, os.O_CREATE|os.O_EXCL|os.O_WRONLY, 0644)
	if err != nil {
		return err
	}
	n, e := io.Copy(f, io.LimitReader(in, int64(entry.UncompressedSize64)+1))
	closeErr := f.Close()
	if e != nil {
		return e
	}
	if n != int64(entry.UncompressedSize64) {
		return io.ErrUnexpectedEOF
	}
	return closeErr
}

func verify(stage *os.Root) error {
	var rows []string
	err := fs.WalkDir(stage.FS(), ".", func(name string, d fs.DirEntry, err error) error {
		if err != nil {
			return err
		}
		if d.IsDir() {
			return nil
		}
		if !d.Type().IsRegular() || strings.ContainsAny(name, "\r\n") {
			return fs.ErrInvalid
		}
		f, e := stage.Open(name)
		if e != nil {
			return e
		}
		defer f.Close()
		h := sha256.New()
		if _, e = io.Copy(h, f); e != nil {
			return e
		}
		rows = append(rows, fmt.Sprintf("%x  %s\n", h.Sum(nil), name))
		return nil
	})
	if err != nil {
		return err
	}
	sort.Slice(rows, func(i, j int) bool { return rows[i][66:] < rows[j][66:] })
	if len(rows) != 2393 || fmt.Sprintf("%x", sha256.Sum256([]byte(strings.Join(rows, "")))) != expected {
		return errors.New("完整性检查失败 / Unexpected folder contents")
	}
	return nil
}

func assemble(parent string, online bool) error {
	if !filepath.IsAbs(parent) || filepath.Clean(parent) != parent {
		return fs.ErrInvalid
	}
	parent, err := filepath.EvalSymlinks(parent)
	if err != nil {
		return err
	}
	dir, err := os.OpenRoot(parent)
	if err != nil {
		return err
	}
	defer dir.Close()
	if _, err = dir.Lstat(output); !errors.Is(err, fs.ErrNotExist) {
		return errors.New("目标已存在或无法访问，请在新目录重试 / Destination exists or is inaccessible. Use a new folder")
	}
	checked := make([][]byte, len(inputs))
	for i, a := range inputs {
		fmt.Printf("[%d/%d] %s (%.1f MiB)\n", i+1, len(inputs), path.Base(a.url), float64(a.bytes)/(1<<20))
		data, e := readInput(dir, a, online)
		if e != nil {
			return e
		}
		checked[i] = data
	}
	temp, err := os.MkdirTemp(parent, ".opendraw-lab-")
	if err != nil {
		return err
	}
	name := filepath.Base(temp)
	if !filepath.IsAbs(parent) || filepath.Dir(temp) != parent || !strings.HasPrefix(name, ".opendraw-lab-") {
		return fs.ErrInvalid
	}
	stage, err := dir.OpenRoot(name)
	if err != nil {
		return err
	}
	id, err := stage.Stat(".")
	if err != nil {
		stage.Close()
		return err
	}
	sameStage := func() bool {
		now, e := dir.Lstat(name)
		return e == nil && now.IsDir() && os.SameFile(id, now)
	}
	done := false
	defer func() {
		if !done {
			stage.Close()
			if !sameStage() {
				return
			}
			// Only remove an empty directory. An interrupted extraction may contain user work.
			if e := dir.Remove(name); e != nil {
				fmt.Println("临时目录保留 / Temporary folder retained:", name)
			}
		}
	}()
	for i, a := range inputs {
		data := checked[i]
		if err = extract(stage, a.group, data); err != nil {
			return err
		}
	}
	fmt.Println("核对 2,393 个文件 / Verifying 2,393 files…")
	if err = verify(stage); err != nil {
		return err
	}
	if err = stage.Close(); err != nil {
		return err
	}
	if !sameStage() {
		return fs.ErrInvalid
	}
	if _, err = dir.Lstat(output); !errors.Is(err, fs.ErrNotExist) {
		return fs.ErrExist
	}
	// Windows directory moves use absolute paths. Keep both inside the verified parent.
	if err = os.Rename(temp, filepath.Join(parent, output)); err != nil {
		return err
	}
	done = true
	fmt.Println("已就绪 / Ready:", filepath.Join(output, "OpenDraw.exe"))
	return nil
}

func main() {
	offline := len(os.Args) == 2 && os.Args[1] == "--offline"
	if len(os.Args) > 1 && !offline {
		fmt.Println("OpenDraw-Lab-Setup.exe [--offline]")
		os.Exit(2)
	}
	reader := bufio.NewReader(os.Stdin)
	if !offline {
		fmt.Println("OpenDraw Lab 2.0.0  |  2301  |  预发布版 / Preview")
		fmt.Println("从 GitHub、python.org 与 PyPI 下载并核对约 258 MiB 的组件。")
		fmt.Println("在本工具旁新建便携目录，不运行下载的程序。仅在独立测试账户中使用。")
		fmt.Println("Download and verify ~258 MiB from GitHub, python.org and PyPI.")
		fmt.Println("Creates a new portable folder here. No programs will be launched. Use a test account.")
		fmt.Print("输入 Y 继续 / Type Y to continue: ")
		reply, _ := reader.ReadString('\n')
		if !strings.EqualFold(strings.TrimSpace(reply), "y") {
			return
		}
	}
	exe, err := os.Executable()
	if err == nil {
		err = assemble(filepath.Dir(exe), !offline)
	}
	if err != nil {
		fmt.Fprintln(os.Stderr, "未完成 / Incomplete:", err)
	}
	if !offline {
		fmt.Print("按回车键退出 / Press Enter to exit.")
		reader.ReadString('\n')
	}
	if err != nil {
		os.Exit(1)
	}
}
