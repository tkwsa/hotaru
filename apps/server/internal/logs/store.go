// Package logs keeps the latest log records of the services in memory.
package logs

import (
	"slices"
	"strconv"
	"strings"
	"sync"
)

const (
	// MaxBodyBytes is how much of a record's text is kept.
	MaxBodyBytes = 2048
	// maxFound bounds the answer to one query.
	maxFound = 100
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

// Query selects records by the fields that are not empty.
type Query struct{ Service, TraceID string }

// Store is a ring buffer of records: once full, each new record replaces the
// oldest. It is safe for concurrent use.
type Store struct {
	capacity int

	mu      sync.RWMutex
	records []Record
	added   int
}

// NewStore returns a Store that keeps the latest capacity records. It keeps
// none if capacity is 0 or less.
func NewStore(capacity int) *Store { return &Store{capacity: capacity} }

// Enabled reports whether the store keeps anything.
func (s *Store) Enabled() bool { return s.capacity > 0 }

// Add keeps r, with its body cut to MaxBodyBytes.
func (s *Store) Add(r Record) {
	if !s.Enabled() {
		return
	}
	r.Service = strings.TrimSpace(r.Service)
	r.Body = shorten(r.Body)
	s.mu.Lock()
	defer s.mu.Unlock()
	r.ID = strconv.Itoa(s.added)
	if len(s.records) < s.capacity {
		s.records = append(s.records, r)
	} else {
		s.records[s.added%s.capacity] = r
	}
	s.added++
}

// Find returns the latest records that match q, newest first.
func (s *Store) Find(q Query) []Record {
	s.mu.RLock()
	defer s.mu.RUnlock()
	found := []Record{}
	for i := 1; i <= len(s.records) && len(found) < maxFound; i++ {
		r := &s.records[(s.added-i)%s.capacity]
		if (q.Service == "" || r.Service == q.Service) && (q.TraceID == "" || r.TraceID == q.TraceID) {
			found = append(found, *r)
		}
	}
	slices.SortStableFunc(found, newestFirst)
	return found
}
