package utils

import "errors"

// Only App.OpenReleases needs a system-browser handoff on this desktop.
// Match the complete ASCII destination before calling any platform helper.
const openDrawReleases = "https://github.com/Nanamiwww/OpenDraw/releases"

func ValidateAndSanitizeURL(rawURL string) (string, error) {
	if rawURL != openDrawReleases {
		return "", errors.New("unsupported browser destination")
	}
	return openDrawReleases, nil
}
