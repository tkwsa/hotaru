package server

import (
	"io/fs"
	"net/http"
	"strings"
)

// webHandler serves the files of the built web UI.
func webHandler(files fs.FS) http.Handler {
	return cachedAssets{next: http.FileServerFS(files)}
}

// cachedAssets lets browsers keep /assets/, whose file names change with
// their contents, and makes them ask again for the page that names them.
type cachedAssets struct{ next http.Handler }

func (c cachedAssets) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	if strings.HasPrefix(r.URL.Path, "/assets/") {
		w = &cachedResponse{ResponseWriter: w}
	} else {
		w.Header().Set("Cache-Control", "no-cache")
	}
	c.next.ServeHTTP(w, r)
}

// cachedResponse marks a response as cacheable, unless it is an error.
type cachedResponse struct{ http.ResponseWriter }

func (c *cachedResponse) WriteHeader(status int) {
	if status < http.StatusBadRequest {
		c.Header().Set("Cache-Control", "public, max-age=31536000, immutable")
	}
	c.ResponseWriter.WriteHeader(status)
}
