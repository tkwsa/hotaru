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
		cache  string
	}{
		"/":                 {http.StatusOK, "no-cache"},
		"/assets/app-1a.js": {http.StatusOK, "public, max-age=31536000, immutable"},
		"/assets/gone.js":   {http.StatusNotFound, ""},
	} {
		rec := get(t, s, path, "")
		if cache := rec.Header().Get("Cache-Control"); rec.Code != want.status || cache != want.cache {
			t.Errorf("GET %s = %d, Cache-Control %q, want %d, %q", path, rec.Code, cache, want.status, want.cache)
		}
	}
}
