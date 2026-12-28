// mkres builds rsrc_windows_amd64.syso (icon, manifest, version info) for
// OpenDraw. Run from the repository root:
//
//	go run ./tools/mkres   (from tools/mkres: go run . -root ../..)
package main

import (
	"flag"
	"fmt"
	"image"
	_ "image/png"
	"log"
	"os"
	"path/filepath"
	"strings"

	"github.com/tc-hib/winres"
	"github.com/tc-hib/winres/version"
)

const manifest = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<assembly manifestVersion="1.0" xmlns="urn:schemas-microsoft-com:asm.v1" xmlns:asmv3="urn:schemas-microsoft-com:asm.v3">
  <assemblyIdentity type="win32" name="OpenDraw" version="%s" processorArchitecture="*"/>
  <dependency>
    <dependentAssembly>
      <assemblyIdentity type="win32" name="Microsoft.Windows.Common-Controls" version="6.0.0.0" processorArchitecture="*" publicKeyToken="6595b64144ccf1df" language="*"/>
    </dependentAssembly>
  </dependency>
  <compatibility xmlns="urn:schemas-microsoft-com:compatibility.v1">
    <application>
      <supportedOS Id="{8e0f7a12-bfb3-4fe8-b9a5-48fd50a15a9a}"/>
      <supportedOS Id="{1f676c76-80e1-4239-95bb-83d0f6d0da78}"/>
    </application>
  </compatibility>
  <asmv3:application>
    <asmv3:windowsSettings>
      <dpiAware xmlns="http://schemas.microsoft.com/SMI/2005/WindowsSettings">true/pm</dpiAware>
      <dpiAwareness xmlns="http://schemas.microsoft.com/SMI/2016/WindowsSettings">permonitorv2,permonitor</dpiAwareness>
      <longPathAware xmlns="http://schemas.microsoft.com/SMI/2016/WindowsSettings">true</longPathAware>
    </asmv3:windowsSettings>
  </asmv3:application>
</assembly>`

func main() {
	root := flag.String("root", ".", "repository root")
	ver := flag.String("version", "2.0.0.2301", "file version")
	flag.Parse()
	rs := winres.ResourceSet{}
	var imgs []image.Image
	for _, s := range []int{256, 128, 64, 48, 40, 32, 24, 20, 16} {
		f, err := os.Open(filepath.Join(*root, "build", "icon", fmt.Sprintf("icon_%d.png", s)))
		if err != nil {
			log.Fatal(err)
		}
		img, _, err := image.Decode(f)
		f.Close()
		if err != nil {
			log.Fatal(err)
		}
		imgs = append(imgs, img)
	}
	icon, err := winres.NewIconFromImages(imgs)
	if err != nil {
		log.Fatal(err)
	}
	// Wails loads the window icon from resource ID 3
	if err := rs.SetIcon(winres.ID(3), icon); err != nil {
		log.Fatal(err)
	}
	if err := rs.Set(winres.RT_MANIFEST, winres.ID(1), 0, []byte(fmt.Sprintf(manifest, *ver))); err != nil {
		log.Fatal(err)
	}
	vi := version.Info{}
	vi.SetFileVersion(*ver)
	fields := strings.Split(*ver, ".")
	if len(fields) != 4 {
		log.Fatal("file version needs four components")
	}
	product := strings.Join(fields[:3], ".")
	vi.SetProductVersion(product + ".0")
	for _, lang := range []uint16{0x0409, 0x0804} {
		_ = vi.Set(lang, version.CompanyName, "OpenDraw")
		_ = vi.Set(lang, version.FileDescription, "OpenDraw 化学结构式编辑器")
		_ = vi.Set(lang, version.ProductName, "OpenDraw")
		_ = vi.Set(lang, version.InternalName, "OpenDraw")
		_ = vi.Set(lang, version.OriginalFilename, "OpenDraw.exe")
		_ = vi.Set(lang, version.LegalCopyright, "© 2026")
		_ = vi.Set(lang, version.FileVersion, *ver)
		_ = vi.Set(lang, version.ProductVersion, product)
	}
	rs.SetVersionInfo(vi)
	out, err := os.Create(filepath.Join(*root, "rsrc_windows_amd64.syso"))
	if err != nil {
		log.Fatal(err)
	}
	defer out.Close()
	if err := rs.WriteObject(out, winres.ArchAMD64); err != nil {
		log.Fatal(err)
	}
	fmt.Println("wrote rsrc_windows_amd64.syso")
}
