//go:build !webui

package main

import "io/fs"

// builtInWeb has nothing to return: this build leaves the web UI out, so that
// the server can be developed without building it.
func builtInWeb() fs.FS { return nil }
