package server

import (
	"errors"
	"net/http"
	"net/url"
	"strconv"
	"time"

	"github.com/tkwsa/hotaru/apps/server/internal/history"
	"github.com/tkwsa/hotaru/apps/server/internal/protocol"
)

// handleTraces serves the recorded traces, those that started last first.
func (s *Server) handleTraces(w http.ResponseWriter, r *http.Request) {
	query, err := parseTraceQuery(r.URL.Query(), time.Now())
	if err != nil {
		http.Error(w, err.Error(), http.StatusBadRequest)
		return
	}
	body, err := protocol.EncodeTraces(r.Context(), s.history, query)
	s.writeJSON(w, r, body, err)
}

var (
	errTraceTimes  = errors.New("from and to must be Unix milliseconds in order")
	errTraceLast   = errors.New("last must be a positive number of milliseconds, without from")
	errTraceFailed = errors.New("failed must be true or false")
	errTraceLimit  = errors.New("limit must be a positive number")
	errTraceBefore = errors.New(`before must be the "next" of a response`)
)

func parseTraceQuery(values url.Values, now time.Time) (history.TraceQuery, error) {
	query := history.TraceQuery{
		Service: values.Get("service"),
		Source:  values.Get("source"),
		Target:  values.Get("target"),
		Host:    values.Get("host"),
	}
	from, fromErr := optionalInt(values.Get("from"))
	to, toErr := optionalInt(values.Get("to"))
	if fromErr != nil || toErr != nil || from < 0 || values.Has("to") && to <= from {
		return query, errTraceTimes
	}
	query.From, query.To = from, to
	if values.Has("last") {
		// By the clock of the server: that of a browser may be wrong.
		last, err := strconv.ParseInt(values.Get("last"), 10, 64)
		if err != nil || last <= 0 || values.Has("from") {
			return query, errTraceLast
		}
		query.From = max(0, now.UnixMilli()-last)
	}
	if failed := values.Get("failed"); failed != "" {
		parsed, err := strconv.ParseBool(failed)
		if err != nil {
			return query, errTraceFailed
		}
		query.Failed = parsed
	}
	limit, err := optionalInt(values.Get("limit"))
	if err != nil || limit < 0 || values.Has("limit") && limit == 0 {
		return query, errTraceLimit
	}
	query.Limit = int(min(limit, history.MaxTraces))
	if before := values.Get("before"); before != "" {
		cursor, err := protocol.ParseTraceCursor(before)
		if err != nil {
			return query, errTraceBefore
		}
		query.Before = cursor
	}
	return query, nil
}

// optionalInt returns 0 for an empty text.
func optionalInt(text string) (int64, error) {
	if text == "" {
		return 0, nil
	}
	return strconv.ParseInt(text, 10, 64)
}
