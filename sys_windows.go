//go:build windows

package main

import (
	"errors"
	"net/http"
	"net/url"
	"os"
	"path"
	"strings"
	"syscall"
	"unicode/utf16"

	"golang.org/x/sys/windows"
	"golang.org/x/sys/windows/registry"
)

const cpACP = 0 // the system's ANSI code page

// decodeANSI converts text in the system's legacy code page (GBK on Chinese
// Windows) to UTF-8.
func decodeANSI(b []byte) (string, bool) {
	if len(b) == 0 {
		return "", true
	}
	n, err := windows.MultiByteToWideChar(cpACP, 0, &b[0], int32(len(b)), nil, 0)
	if err != nil || n <= 0 {
		return "", false
	}
	buf := make([]uint16, n)
	n, err = windows.MultiByteToWideChar(cpACP, 0, &b[0], int32(len(b)), &buf[0], n)
	if err != nil || n <= 0 {
		return "", false
	}
	return string(utf16.Decode(buf[:n])), true
}

// isTransientFSError reports errors that antivirus scanners, the search
// indexer or cloud-sync clients cause while they briefly hold a file open.
func isTransientFSError(err error) bool {
	var errno syscall.Errno
	if !errors.As(err, &errno) {
		return false
	}
	switch errno {
	case windows.ERROR_ACCESS_DENIED, windows.ERROR_SHARING_VIOLATION, windows.ERROR_LOCK_VIOLATION:
		return true
	}
	return false
}

// systemProxy uses HTTP(S)_PROXY when set, otherwise the manual proxy from
// Windows "Internet Options" (the one browsers and WebView2 use).
func systemProxy(req *http.Request) (*url.URL, error) {
	if u, err := http.ProxyFromEnvironment(req); u != nil || err != nil || hasEnvironmentProxy(req.URL.Scheme) {
		// With an explicit proxy, nil can mean a NO_PROXY exception. Do
		// not override that decision with a second Windows proxy.
		return u, err
	}
	k, err := registry.OpenKey(registry.CURRENT_USER, `Software\Microsoft\Windows\CurrentVersion\Internet Settings`, registry.QUERY_VALUE)
	if err != nil {
		return nil, nil
	}
	defer k.Close()
	if on, _, err := k.GetIntegerValue("ProxyEnable"); err != nil || on == 0 {
		return nil, nil
	}
	server, _, err := k.GetStringValue("ProxyServer")
	if err != nil || strings.TrimSpace(server) == "" {
		return nil, nil
	}
	if bypass, _, err := k.GetStringValue("ProxyOverride"); err == nil && proxyBypassed(req.URL.Hostname(), bypass) {
		return nil, nil
	}
	return parseProxyServer(server, req.URL.Scheme), nil
}

func hasEnvironmentProxy(scheme string) bool {
	switch scheme {
	case "http":
		return os.Getenv("HTTP_PROXY") != ""
	case "https":
		return os.Getenv("HTTPS_PROXY") != ""
	}
	return false
}

// parseProxyServer understands "host:port" and "http=h:p;https=h:p;socks=h:p".
func parseProxyServer(server, scheme string) *url.URL {
	byScheme := map[string]string{}
	plain := ""
	for _, part := range strings.Split(server, ";") {
		part = strings.TrimSpace(part)
		if part == "" {
			continue
		}
		if k, v, ok := strings.Cut(part, "="); ok {
			byScheme[strings.ToLower(strings.TrimSpace(k))] = strings.TrimSpace(v)
		} else if plain == "" {
			plain = part
		}
	}
	addr, proxyScheme := plain, "http"
	if addr == "" {
		switch {
		case byScheme[scheme] != "":
			addr = byScheme[scheme]
		case byScheme["http"] != "":
			addr = byScheme["http"]
		case byScheme["socks"] != "":
			addr, proxyScheme = byScheme["socks"], "socks5"
		}
	}
	if addr == "" {
		return nil
	}
	if !strings.Contains(addr, "://") {
		addr = proxyScheme + "://" + addr
	}
	u, err := url.Parse(addr)
	if err != nil || u.Host == "" {
		return nil
	}
	return u
}

func proxyBypassed(host, list string) bool {
	host = strings.ToLower(host)
	for _, e := range strings.Split(list, ";") {
		e = strings.ToLower(strings.TrimSpace(e))
		switch {
		case e == "":
		case e == "<local>":
			if !strings.Contains(host, ".") {
				return true
			}
		default:
			if ok, _ := path.Match(e, host); ok || e == host {
				return true
			}
		}
	}
	return false
}
