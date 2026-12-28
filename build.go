package main

// OfficeBinding describes the configured file, without passing paths to the
// About panel. An explicit COM activation check reports the actual responder.
type OfficeBinding struct {
	Bits        int
	Status      string
	Version     string
	LegacyBuild string
}
