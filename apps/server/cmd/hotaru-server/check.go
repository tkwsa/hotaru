package main

import (
	"fmt"
	"os"

	"github.com/tkwsa/hotaru/apps/server/internal/server"
)

// check finds mistakes in the flags that would otherwise show up only as
// failing requests.
func (cfg config) check() error {
	if err := server.CheckAllowedHosts(cfg.hosts); err != nil {
		return fmt.Errorf("-allowed-hosts: %w", err)
	}
	if cfg.webDir != "" {
		// Fail at startup rather than serve 404s for a mistyped path.
		info, err := os.Stat(cfg.webDir)
		if err != nil {
			return fmt.Errorf("-web-dir: %w", err)
		}
		if !info.IsDir() {
			return fmt.Errorf("-web-dir %q is not a directory", cfg.webDir)
		}
	}
	return nil
}
