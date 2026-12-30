// Package embed runs HTTP handlers without a listening socket, for hosts that
// hand over whole requests, such as Cloudflare Workers.
package embed

import (
	"bytes"
	"context"
	"net/http"
)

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
	r, err := http.NewRequestWithContext(ctx, req.Method, req.URL, bytes.NewReader(req.Body))
	if err != nil {
		return Response{}, err
	}
	r.Header = req.Header
	r.RequestURI = r.URL.RequestURI()
	w := &writer{header: http.Header{}}
	handler.ServeHTTP(w, r)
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
