package protocol

import "github.com/tkwsa/hotaru/apps/server/internal/logs"

// LogsResponse is the body of GET /api/logs.
type LogsResponse struct {
	// Enabled is false if the server does not keep logs.
	Enabled bool          `json:"enabled"`
	Logs    []logs.Record `json:"logs"`
	// Truncated tells that older records were left out.
	Truncated bool `json:"truncated"`
}

// EncodeLogs encodes the records s has for q.
func EncodeLogs(s *logs.Store, q logs.Query) ([]byte, error) {
	found, truncated := s.Find(q)
	return encode("logs", LogsResponse{Enabled: s.Enabled(), Logs: found, Truncated: truncated})
}
