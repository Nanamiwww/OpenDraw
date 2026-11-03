module opendraw/tools/mkres

go 1.22.0

require github.com/tc-hib/winres v0.3.1

require (
	github.com/nfnt/resize v0.0.0-20180221191011-83c6a9932646 // indirect
	golang.org/x/image v0.12.0 // indirect
)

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
