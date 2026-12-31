//go:build webui

package main

import (
	"embed"
	"io/fs"
)

// dist is written by tools/release/embed-web.sh.
//
//go:embed all:dist
var dist embed.FS

func builtInWeb() fs.FS {
	files, err := fs.Sub(dist, "dist")
	if err != nil {
		panic(err) // only for an invalid path, and "dist" is a constant
	}
	return files
}
