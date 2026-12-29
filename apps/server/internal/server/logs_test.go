package server

import (
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/tkwsa/hotaru/apps/server/internal/logs"
)

func TestServerServesLogs(t *testing.T) {
	s := New(Options{LogsSize: 10})
	s.RecordLog(logs.Record{Service: "a b", Body: "hello", TraceID: "t1"})
	for path, want := range map[string]string{
		"/api/logs?service=a+b": "hello",
		"/api/logs?trace=t1":    "hello",
		"/api/logs?trace=t2":    `"logs":[]`,
		"/api/logs":             "required",
	} {
		rec := httptest.NewRecorder()
		s.Handler().ServeHTTP(rec, httptest.NewRequestWithContext(t.Context(), http.MethodGet, path, http.NoBody))
		if !strings.Contains(rec.Body.String(), want) {
			t.Errorf("GET %s = %d %s, want %s", path, rec.Code, rec.Body.String(), want)
		}
	}
}
