package logs

import (
	"cmp"
	"strings"
	"unicode/utf8"
)

// Severity is how serious a record is, without the steps within a level that
// OpenTelemetry has.
type Severity string

// Severities from the least to the most serious.
const (
	SeverityDebug Severity = "debug"
	SeverityInfo  Severity = "info"
	SeverityWarn  Severity = "warn"
	SeverityError Severity = "error"
)

// Record is one log record. Its JSON form is the LogRecord in
// schemas/server-message.schema.json.
type Record struct {
	// ID is unique within the store, which sets it.
	ID string `json:"id"`
	// Time is Unix time in milliseconds.
	Time     int64    `json:"time"`
	Service  string   `json:"service"`
	Severity Severity `json:"severity"`
	Body     string   `json:"body"`
	// TraceID is empty if the record was not written during a request.
	TraceID string `json:"traceId"`
}

// newestFirst orders by time, since services export at different intervals.
func newestFirst(a, b Record) int { return cmp.Compare(b.Time, a.Time) }

// shorten cuts body between characters. It copies what it keeps, so that the
// rest can be freed.
func shorten(body string) string {
	if len(body) <= MaxBodyBytes {
		return body
	}
	end := MaxBodyBytes
	for end > 0 && !utf8.RuneStart(body[end]) {
		end--
	}
	return strings.Clone(body[:end]) + "…"
}
