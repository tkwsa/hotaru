package main

import (
	"io/fs"
	"os"
)

// web returns the web UI to serve, or nil without one.
func (cfg config) web() fs.FS {
	if cfg.webDir != "" {
		return os.DirFS(cfg.webDir)
	}
	return builtInWeb()
}
