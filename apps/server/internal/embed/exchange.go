// Package embed runs HTTP handlers without a listening socket, for hosts that
// hand over whole requests, such as Cloudflare Workers.
package embed

import (
	"bytes"
	"context"
	"log/slog"
	"net/http"
	"runtime/debug"
	"time"
)

// timeout ends handlers that would stream until the client leaves, which
// this package cannot notice.
const timeout = 30 * time.Second

// Request is an HTTP request whose body has been read.
type Request struct {
	Method string
	URL    string
	Header http.Header
	Body   []byte
}

// Response is a finished HTTP response.
type Response struct {
	Status int
	Header http.Header
	Body   []byte
}

// Serve passes req to handler and returns what it answered. It suits
// handlers that end by themselves: a streamed response would only arrive once
// it is over.
func Serve(ctx context.Context, handler http.Handler, req Request) (Response, error) {
	ctx, cancel := context.WithTimeout(ctx, timeout)
	defer cancel()
	r, err := http.NewRequestWithContext(ctx, req.Method, req.URL, bytes.NewReader(req.Body))
	if err != nil {
		return Response{}, err
	}
	r.Header = req.Header
	r.RequestURI = r.URL.RequestURI()
	w := &writer{header: http.Header{}}
	w.run(handler, r)
	if ctx.Err() != nil {
		return Response{Status: http.StatusGatewayTimeout}, nil
	}
	w.WriteHeader(http.StatusOK) // if the handler did not
	return Response{Status: w.status, Header: w.sent, Body: w.body.Bytes()}, nil
}

// writer is an http.ResponseWriter that keeps the response in memory.
type writer struct {
	header http.Header
	// sent is the header as it was when the status was written.
	sent   http.Header
	status int
	body   bytes.Buffer
}

// run keeps a panic within the request, as net/http does.
func (w *writer) run(handler http.Handler, r *http.Request) {
	defer w.recover(r)
	handler.ServeHTTP(w, r)
}

func (w *writer) recover(r *http.Request) {
	if reason := recover(); reason != nil {
		slog.Error("handler panicked", "path", r.URL.Path, "reason", reason, "stack", string(debug.Stack()))
		*w = writer{status: http.StatusInternalServerError}
	}
}

func (w *writer) Header() http.Header { return w.header }

func (w *writer) WriteHeader(status int) {
	if w.status == 0 {
		w.status = status
		w.sent = w.header.Clone()
	}
}

func (w *writer) Write(p []byte) (int, error) {
	w.WriteHeader(http.StatusOK)
	return w.body.Write(p)
}
