package embed

import (
	"io"
	"net/http"
	"testing"
)

func TestServe(t *testing.T) {
	mux := http.NewServeMux()
	mux.HandleFunc("POST /echo/{id}", func(w http.ResponseWriter, r *http.Request) {
		body, _ := io.ReadAll(r.Body)
		w.Header().Set("X-Id", r.PathValue("id"))
		w.WriteHeader(http.StatusAccepted)
		w.Header().Set("X-Late", "ignored")
		_, _ = w.Write([]byte(r.Host + " " + r.URL.Query().Get("q") + " " + r.Header.Get("X-In") + " " + string(body)))
	})
	mux.HandleFunc("GET /silent", func(http.ResponseWriter, *http.Request) {})

	got, err := Serve(t.Context(), mux, Request{
		Method: http.MethodPost, URL: "https://hotaru.example.com/echo/7?q=a",
		Header: http.Header{"X-In": {"b"}}, Body: []byte("c"),
	})
	if err != nil {
		t.Fatal(err)
	}
	if got.Status != http.StatusAccepted || string(got.Body) != "hotaru.example.com a b c" {
		t.Errorf("got %d %q", got.Status, got.Body)
	}
	if got.Header.Get("X-Id") != "7" || got.Header.Get("X-Late") != "" {
		t.Errorf("header = %v", got.Header)
	}

	for path, want := range map[string]int{"/silent": http.StatusOK, "/missing": http.StatusNotFound} {
		got, err := Serve(t.Context(), mux, Request{Method: http.MethodGet, URL: "https://x" + path, Header: http.Header{}})
		if err != nil || got.Status != want {
			t.Errorf("%s: got %d, %v; want %d", path, got.Status, err, want)
		}
	}
	if _, err := Serve(t.Context(), mux, Request{Method: "GET", URL: "://"}); err == nil {
		t.Error("a broken URL was accepted")
	}
}
