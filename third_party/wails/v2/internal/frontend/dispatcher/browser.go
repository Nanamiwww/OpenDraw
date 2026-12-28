package dispatcher

import (
	"errors"

	"github.com/wailsapp/wails/v2/internal/frontend"
)

// OpenDraw offers a host-side release action only. No page-supplied
// protocol, resource or URL is forwarded to ShellExecute.
func (d *Dispatcher) processBrowserMessage(_ string, _ frontend.Frontend) (string, error) {
	return "", errors.New("browser command unavailable")
}
