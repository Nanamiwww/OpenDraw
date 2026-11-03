module opendraw

go 1.27.0

toolchain go1.27.3

require (
	github.com/bep/debounce v1.2.1
	github.com/go-ole/go-ole v1.3.0
	github.com/google/uuid v1.6.0
	github.com/leaanthony/go-ansi-parser v1.6.1
	github.com/leaanthony/slicer v1.6.0
	github.com/leaanthony/u v1.1.1
	github.com/pkg/browser v0.0.0-20240102092130-5ac0b6a4141c
	github.com/pkg/errors v0.9.1
	github.com/samber/lo v1.49.1
	github.com/tkrajina/go-reflector v0.5.8
	github.com/wailsapp/go-webview2 v1.0.22
	github.com/wailsapp/mimetype v1.4.1
	github.com/wailsapp/wails/v2 v2.12.0
	golang.org/x/net v0.35.0
	golang.org/x/sys v0.30.0
	golang.org/x/text v0.22.0
)

require (
	github.com/rivo/uniseg v0.2.0 // indirect
)

replace github.com/wailsapp/wails/v2 => ./third_party/wails/v2

// golang.org/x modules are fetched from their official GitHub mirrors
replace (
	golang.org/x/crypto => github.com/golang/crypto v0.33.0
	golang.org/x/exp => github.com/golang/exp v0.0.0-20250210185358-939b2ce775ac
	golang.org/x/image => github.com/golang/image v0.12.0
	golang.org/x/mod => github.com/golang/mod v0.23.0
	golang.org/x/net => github.com/golang/net v0.35.0
	golang.org/x/sync => github.com/golang/sync v0.11.0
	golang.org/x/sys => github.com/golang/sys v0.30.0
	golang.org/x/telemetry => github.com/golang/telemetry v0.0.0-20240521205824-bda55230c457
	golang.org/x/term => github.com/golang/term v0.29.0
	golang.org/x/text => github.com/golang/text v0.22.0
	golang.org/x/tools => github.com/golang/tools v0.30.0
	golang.org/x/xerrors => github.com/golang/xerrors v0.0.0-20240903120638-7835f813f4da
)
