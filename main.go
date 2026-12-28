package main

import (
	"embed"
	"errors"
	"os"
	"path/filepath"

	"github.com/wailsapp/wails/v2"
	"github.com/wailsapp/wails/v2/pkg/options"
	"github.com/wailsapp/wails/v2/pkg/options/assetserver"
	"github.com/wailsapp/wails/v2/pkg/options/windows"
)

//go:embed all:frontend/dist
var assets embed.FS

var errBrowserExited = errors.New("WebView2 主进程已退出")

func main() {
	app := NewApp()
	releaseProgram := app.holdProgram()
	if code, ok := runOleCommand(os.Args[1:]); ok {
		os.Exit(code)
	}
	for _, a := range os.Args[1:] {
		if isEmbeddingArg(a) {
			os.Exit(runEmbedded(app))
		}
	}
	err := runWails(app, false)
	releaseProgram()
	if updateErr := app.finishUpdate(err == nil); updateErr != nil {
		println("OpenDraw update:", updateErr.Error())
	}
	if err != nil {
		if errors.Is(err, errBrowserExited) {
			app.notifyBrowserExit(false)
			os.Exit(1)
		}
		println("Error:", err.Error())
	}
}

// A recovery restart can try software rendering without writing to the
// user's preferences, changing the system WebView2 policy or retrying an
// embedded object. Consume the marker before creating any child processes.
const recoveryGraphics = "OPENDRAW_RECOVERY_SOFTWARE"

func takeRecoveryGraphics(embedded bool, args []string) bool {
	flag := os.Getenv(recoveryGraphics)
	_ = os.Unsetenv(recoveryGraphics)
	return !embedded && len(args) == 0 && flag == "1"
}

// runWails opens the window; embedded: started by Word / PowerPoint, the
// window stays hidden until the page shows the object's drawing.
func runWails(app *App, embedded bool) error {
	defer app.finishComputations()
	app.SetDialogLanguage(bootstrapDialogLanguage())
	webViewMessages := app.dialogText().WebView
	dataDir := ""
	if base, err := os.UserConfigDir(); err == nil {
		// the data folder keeps its pre-rename name: settings, saved templates
		// and custom styles of earlier versions stay where they are
		dataDir = filepath.Join(base, "StructureStudio", "WebView2")
	}
	// An Office activation cannot replay a document after a browser
	// exit. Start a new embedded session in software mode. All live
	// editors sharing this profile use the first window's options.
	retrySoftware := app.recoveryRenderer(embedded, os.Args[1:])
	software, releaseRenderer := shareRenderer(dataDir, embedded || retrySoftware)
	defer releaseRenderer()
	// The failure notification runs on the UI thread after the message loop.
	// Display recovery options only after Wails has closed the window and
	// stopped any active diagnostics.
	browserExited := false
	err := wails.Run(&options.App{
		Title:            "OpenDraw",
		StartHidden:      embedded,
		Width:            1360,
		Height:           860,
		MinWidth:         960,
		MinHeight:        600,
		BackgroundColour: &options.RGBA{R: 245, G: 247, B: 249, A: 255},
		AssetServer:      &assetserver.Options{Assets: assets},
		OnStartup:        app.startup,
		ErrorFormatter:   app.formatPageError,
		OnBeforeClose:    app.beforeClose,
		OnShutdown:       app.shutdown,
		Bind:             []interface{}{app},
		DragAndDrop:      &options.DragAndDrop{EnableFileDrop: true, DisableWebViewDrop: true},
		Windows: &windows.Options{
			OnWebView2BrowserExit: func() { browserExited = true },
			DLLSearchPaths:        windows.DLLSearchSystem32,
			IsZoomControlEnabled:  false,
			DisablePinchZoom:      true,
			WebviewUserDataPath:   dataDir,
			WebviewGpuIsDisabled:  software,
			Theme:                 windows.Light,
			CustomTheme: &windows.ThemeSettings{
				DarkModeTitleBar:           windows.RGB(36, 42, 49),
				DarkModeTitleBarInactive:   windows.RGB(36, 42, 49),
				DarkModeTitleText:          windows.RGB(230, 235, 240),
				DarkModeTitleTextInactive:  windows.RGB(172, 184, 196),
				DarkModeBorder:             windows.RGB(62, 72, 83),
				DarkModeBorderInactive:     windows.RGB(62, 72, 83),
				LightModeTitleBar:          windows.RGB(245, 247, 249),
				LightModeTitleBarInactive:  windows.RGB(245, 247, 249),
				LightModeTitleText:         windows.RGB(36, 48, 59),
				LightModeTitleTextInactive: windows.RGB(93, 106, 119),
				LightModeBorder:            windows.RGB(213, 219, 225),
				LightModeBorderInactive:    windows.RGB(213, 219, 225),
			},
			Messages: &webViewMessages,
		},
	})
	if browserExited {
		return errBrowserExited
	}
	return err
}
