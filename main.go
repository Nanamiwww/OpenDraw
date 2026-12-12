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
	if code, ok := runOleCommand(os.Args[1:]); ok {
		os.Exit(code)
	}
	app := NewApp()
	for _, a := range os.Args[1:] {
		if isEmbeddingArg(a) {
			os.Exit(runEmbedded(app))
		}
	}
	if err := runWails(app, false); err != nil {
		if errors.Is(err, errBrowserExited) {
			notifyBrowserExit(false)
			os.Exit(1)
		}
		println("Error:", err.Error())
	}
}

// runWails opens the window; embedded: started by Word / PowerPoint, the
// window stays hidden until the page shows the object's drawing.
func runWails(app *App, embedded bool) error {
	dataDir := ""
	if base, err := os.UserConfigDir(); err == nil {
		// the data folder keeps its pre-rename name: settings, saved templates
		// and custom styles of earlier versions stay where they are
		dataDir = filepath.Join(base, "StructureStudio", "WebView2")
	}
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
		OnBeforeClose:    app.beforeClose,
		OnShutdown:       app.shutdown,
		Bind:             []interface{}{app},
		DragAndDrop:      &options.DragAndDrop{EnableFileDrop: true, DisableWebViewDrop: true},
		Windows: &windows.Options{
			OnWebView2BrowserExit: func() { browserExited = true },
			DLLSearchPaths:        windows.DLLSearchDefaultDirs,
			IsZoomControlEnabled:  false,
			DisablePinchZoom:      true,
			WebviewUserDataPath:   dataDir,
			Theme:                 windows.Light,
			CustomTheme: &windows.ThemeSettings{
				LightModeTitleBar:          windows.RGB(245, 247, 249),
				LightModeTitleBarInactive:  windows.RGB(245, 247, 249),
				LightModeTitleText:         windows.RGB(36, 48, 59),
				LightModeTitleTextInactive: windows.RGB(93, 106, 119),
				LightModeBorder:            windows.RGB(213, 219, 225),
				LightModeBorderInactive:    windows.RGB(213, 219, 225),
			},
			Messages: &windows.Messages{
				InstallationRequired: "运行本程序需要 Microsoft Edge WebView2 运行库。点击“确定”将自动下载安装（静默安装，请稍候）。",
				UpdateRequired:       "需要更新 Microsoft Edge WebView2 运行库。点击“确定”将自动下载安装（静默安装，请稍候）。",
				MissingRequirements:  "缺少运行库",
				Webview2NotInstalled: "未安装 WebView2 运行库",
				Error:                "错误",
				FailedToInstall:      "运行库安装失败，请重试，或手动安装 Microsoft Edge WebView2 运行库。",
				DownloadPage:         "本程序需要 WebView2 运行库。点击“确定”打开下载页面。最低版本：",
				PressOKToInstall:     "点击“确定”安装。",
				ContactAdmin:         "本程序需要 WebView2 运行库，请联系系统管理员安装。",
				InvalidFixedWebview2: "指定的 WebView2 运行库无效。",
				WebView2ProcessCrash: "WebView2 进程崩溃，需要重新启动程序。",
			},
		},
	})
	if browserExited {
		return errBrowserExited
	}
	return err
}
