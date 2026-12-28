//go:build windows
// +build windows

package windows

import (
	"github.com/pkg/browser"
	"github.com/wailsapp/wails/v2/internal/frontend/utils"
)

// An unconfigured system browser is an error. Do not guess an executable
// path on the current drive or launch an alternative program.
func (f *Frontend) BrowserOpenURL(rawURL string) {
	url, err := utils.ValidateAndSanitizeURL(rawURL)
	if err != nil || browser.OpenURL(url) != nil {
		f.logger.Error("Unable to open release page")
	}
}
