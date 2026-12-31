package server

import (
	"net/http"
	"testing"
	"testing/fstest"
)

func TestCachesOnlyAssets(t *testing.T) {
	s := New(Options{Web: fstest.MapFS{
		"index.html":       {Data: []byte("<title>hotaru</title>")},
		"assets/app-1a.js": {Data: []byte("let a")},
	}})
	for path, want := range map[string]struct {
		status int
		cached bool
	}{
		"/":                 {http.StatusOK, false},
		"/assets/app-1a.js": {http.StatusOK, true},
		"/assets/gone.js":   {http.StatusNotFound, false},
	} {
		rec := get(t, s, path, "")
		if cached := rec.Header().Get("Cache-Control") != ""; rec.Code != want.status || cached != want.cached {
			t.Errorf("GET %s = %d, cached %t, want %d, %t", path, rec.Code, cached, want.status, want.cached)
		}
	}
}
