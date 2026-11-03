package windows

import (
	"fmt"
	"math"
	"strconv"
	"strings"
)

// OpenDraw: the message a file drop is passed on as, "DD:x:y:paths". The
// coordinates come from page script (the "file:drop:x:y" text it posts with
// the dropped File objects), the paths from those File objects. Both are
// checked, so script cannot slip paths of its own in through the coordinates
// (a "y" such as "0:C:\file\n" used to end up in the path list), and a
// malformed message is refused instead of crashing the host.
func dropDispatchMessage(message string, files []string) (string, bool) {
	const prefix = "file:drop:"
	if !strings.HasPrefix(message, prefix) {
		return "", false
	}
	coords := strings.Split(message[len(prefix):], ":")
	if len(coords) != 2 {
		return "", false
	}
	var xy [2]int
	for i, c := range coords {
		v, err := strconv.ParseFloat(c, 64)
		if err != nil || math.IsNaN(v) || math.IsInf(v, 0) || math.Abs(v) > 1e7 {
			return "", false
		}
		xy[i] = int(math.Round(v))
	}
	if len(files) == 0 {
		return "", false
	}
	for _, p := range files {
		if p == "" || strings.ContainsAny(p, "\r\n") {
			return "", false
		}
	}
	return fmt.Sprintf("DD:%d:%d:%s", xy[0], xy[1], strings.Join(files, "\n")), true
}
