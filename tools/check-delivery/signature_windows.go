package main

import (
	"crypto/x509"
	"fmt"
	"os"
	"runtime"
	"syscall"
	"time"
	"unsafe"

	"golang.org/x/sys/windows"
)

// Work on the already hashed, read-locked local file. Only the Windows local
// trust store and cached chain material are allowed. Online revocation and the
// publisher's release approval are separate checks outside this offline tool.
type signature struct {
	Status            string
	Publisher         string
	CertificateSHA256 string
	TimeAuthority     string
	VerifiedAsOfUTC   string
}

var (
	wintrust      = windows.NewLazySystemDLL("wintrust.dll")
	trustedState  = wintrust.NewProc("WTHelperProvDataFromStateData")
	trustedSigner = wintrust.NewProc("WTHelperGetProvSignerFromChain")
)

// Prefixes of CRYPT_PROVIDER_CERT and CRYPT_PROVIDER_SGNR from wintrust.h.
// Use only the first chain member. cbStruct guards the fields we read.
type providerCert struct {
	Size uint32
	Cert *windows.CertContext
}

type providerSigner struct {
	Size     uint32
	AsOf     windows.Filetime
	Count    uint32
	Chain    *providerCert
	Kind     uint32
	Signer   uintptr
	Error    uint32
	Counters uint32
}

func leaf(state, counter uintptr) (*x509.Certificate, *providerSigner, error) {
	ptr, _, _ := trustedSigner.Call(state, 0, counter, 0)
	// Borrow the provider-owned pointer only while WinVerifyTrust state is live.
	s := *(**providerSigner)(unsafe.Pointer(&ptr))
	if s == nil || uintptr(s.Size) < unsafe.Sizeof(*s) || s.Error != 0 || s.Count == 0 ||
		s.Chain == nil || uintptr(s.Chain.Size) < unsafe.Sizeof(*s.Chain) ||
		s.Chain.Cert == nil || s.Chain.Cert.Length == 0 || s.Chain.Cert.Length > 1<<20 ||
		s.Chain.Cert.EncodedCert == nil {
		return nil, nil, fmt.Errorf("Windows did not provide a verifiable signer")
	}
	c := s.Chain.Cert
	der := append([]byte(nil), unsafe.Slice(c.EncodedCert, c.Length)...)
	cert, err := x509.ParseCertificate(der)
	return cert, s, err
}

func authenticode(f *os.File) (sig signature, err error) {
	path, err := windows.UTF16PtrFromString(f.Name())
	if err != nil {
		return sig, err
	}
	info := windows.WinTrustFileInfo{Size: uint32(unsafe.Sizeof(windows.WinTrustFileInfo{})), FilePath: path, File: windows.Handle(f.Fd())}
	data := windows.WinTrustData{
		Size:     uint32(unsafe.Sizeof(windows.WinTrustData{})),
		UIChoice: windows.WTD_UI_NONE, RevocationChecks: windows.WTD_REVOKE_NONE,
		UnionChoice: windows.WTD_CHOICE_FILE, StateAction: windows.WTD_STATEACTION_VERIFY,
		FileOrCatalogOrBlobOrSgnrOrCert: unsafe.Pointer(&info),
		ProvFlags:                       windows.WTD_CACHE_ONLY_URL_RETRIEVAL | windows.WTD_REVOCATION_CHECK_NONE,
	}
	verifyErr := windows.WinVerifyTrustEx(windows.InvalidHWND, &windows.WINTRUST_ACTION_GENERIC_VERIFY_V2, &data)
	defer func() {
		data.StateAction = windows.WTD_STATEACTION_CLOSE
		if e := windows.WinVerifyTrustEx(windows.InvalidHWND, &windows.WINTRUST_ACTION_GENERIC_VERIFY_V2, &data); err == nil && e != nil {
			err = e
		}
		runtime.KeepAlive(f)
	}()
	if verifyErr != nil {
		if code, ok := verifyErr.(syscall.Errno); ok && uint32(code) == uint32(windows.TRUST_E_NOSIGNATURE) {
			sig.Status = "unsigned"
			return sig, nil
		}
		return sig, fmt.Errorf("offline Windows trust check failed: %w", verifyErr)
	}
	if data.StateData == 0 || trustedState.Find() != nil || trustedSigner.Find() != nil {
		return sig, fmt.Errorf("Windows signer evidence unavailable")
	}
	state, _, _ := trustedState.Call(uintptr(data.StateData))
	if state == 0 {
		return sig, fmt.Errorf("missing Windows trust state")
	}
	cert, signer, err := leaf(state, 0)
	if err != nil {
		return sig, err
	}
	sig.Status = "trusted-offline"
	sig.Publisher = cert.Subject.CommonName
	sig.CertificateSHA256 = hashBytes(cert.Raw)
	if signer.Counters > 0 {
		timestamp, counter, e := leaf(state, 1)
		if e != nil || counter.Kind&0x10 == 0 || signer.AsOf.Nanoseconds() <= 0 {
			return sig, fmt.Errorf("no verified timestamp countersigner")
		}
		sig.TimeAuthority = timestamp.Subject.CommonName
		sig.VerifiedAsOfUTC = time.Unix(0, signer.AsOf.Nanoseconds()).UTC().Format(time.RFC3339)
	}
	return sig, nil
}

func checkVersion(path, version string, build int) error {
	n, err := windows.GetFileVersionInfoSize(path, nil)
	if err != nil || n == 0 || n > 1<<20 {
		return fmt.Errorf("invalid Windows version resource size")
	}
	block := make([]byte, n)
	if err = windows.GetFileVersionInfo(path, 0, n, unsafe.Pointer(&block[0])); err != nil {
		return err
	}
	var fixed *windows.VS_FIXEDFILEINFO
	var size uint32
	if err = windows.VerQueryValue(unsafe.Pointer(&block[0]), "\\", unsafe.Pointer(&fixed), &size); err != nil {
		return err
	}
	if fixed == nil || uintptr(size) < unsafe.Sizeof(*fixed) || fixed.Signature != 0xfeef04bd {
		return fmt.Errorf("invalid product version resource")
	}
	format := func(a, b uint32) string { return fmt.Sprintf("%d.%d.%d.%d", a>>16, a&65535, b>>16, b&65535) }
	if format(fixed.ProductVersionMS, fixed.ProductVersionLS) != version+".0" ||
		format(fixed.FileVersionMS, fixed.FileVersionLS) != fmt.Sprintf("%s.%d", version, build) {
		return fmt.Errorf("unexpected OpenDraw product or build number")
	}
	runtime.KeepAlive(block)
	return nil
}
