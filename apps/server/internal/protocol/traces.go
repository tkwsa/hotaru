package protocol

import (
	"context"
	"errors"
	"strconv"
	"strings"

	"github.com/tkwsa/hotaru/apps/server/internal/history"
)

// TracesResponse is the body of GET /api/traces.
type TracesResponse struct {
	// Enabled is false if the server keeps no history.
	Enabled bool `json:"enabled"`
	// RecordedFrom and Dropped are those of history.Timeline.
	RecordedFrom int64                  `json:"recordedFrom"`
	Dropped      bool                   `json:"dropped"`
	Traces       []history.TraceSummary `json:"traces"`
	// Next is the "before" of the next page. Empty if there is none.
	Next string `json:"next,omitempty"`
}

// EncodeTraces encodes the traces s has for q.
func EncodeTraces(ctx context.Context, s *history.Store, q history.TraceQuery) ([]byte, error) {
	found := s.Traces(ctx, q)
	response := TracesResponse{Enabled: s.Enabled(), Traces: found.Traces}
	response.RecordedFrom, response.Dropped = s.Coverage()
	if found.Next != nil {
		response.Next = strconv.FormatInt(found.Next.StartedAt, 10) + "." + found.Next.TraceID
	}
	return encode("traces", response)
}

var errCursor = errors.New("not a cursor")

// ParseTraceCursor reads the Next of a TracesResponse.
func ParseTraceCursor(text string) (*history.TraceCursor, error) {
	startedAt, id, ok := strings.Cut(text, ".")
	at, err := strconv.ParseInt(startedAt, 10, 64)
	if !ok || err != nil || id == "" {
		return nil, errCursor
	}
	return &history.TraceCursor{StartedAt: at, TraceID: id}, nil
}
