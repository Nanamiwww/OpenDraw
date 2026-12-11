package windows

import "testing"

func TestDropDispatchMessage(t *testing.T) {
	ok := []struct {
		msg, want string
		files     []string
	}{
		{"file:drop:10:20", "DD:10:20:C:\\a.chemdoc\nD:\\b.mol", []string{"C:\\a.chemdoc", "D:\\b.mol"}},
		{"file:drop:10.4:19.6", "DD:10:20:C:\\a.chemdoc", []string{"C:\\a.chemdoc"}},
	}
	for _, c := range ok {
		if got, good := dropDispatchMessage(c.msg, c.files); !good || got != c.want {
			t.Errorf("%q: got %q %v", c.msg, got, good)
		}
	}
	bad := []struct {
		msg   string
		files []string
	}{
		{"file:drop:0:0:C:\\Samples\\Archive\\drawing.chemdoc\n", []string{""}}, // paths in the coordinates
		{"file:drop:0:0:C:\\x", []string{"C:\\a.chemdoc"}},
		{"file:drop", []string{"C:\\a.chemdoc"}}, // used to panic (message[10:])
		{"file:drop:", []string{"C:\\a.chemdoc"}},
		{"file:drop:a:b", []string{"C:\\a.chemdoc"}},
		{"file:drop:1:2", nil},                              // no File objects
		{"file:drop:1:2", []string{""}},                     // an object that is not a file
		{"file:drop:1:2", []string{"C:\\a\nC:\\b.chemdoc"}}, // a path with a line break
		{"file:drop:NaN:1", []string{"C:\\a.chemdoc"}},
	}
	for _, c := range bad {
		if got, good := dropDispatchMessage(c.msg, c.files); good {
			t.Errorf("%q %q accepted: %q", c.msg, c.files, got)
		}
	}
}
