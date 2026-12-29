package receiver

import (
	"context"
	"log/slog"
	"net/http"
	"sync/atomic"
	"time"

	"github.com/tkwsa/hotaru/apps/server/internal/event"
)

// TracesPath is where OTLP/HTTP exporters send traces.
const TracesPath = "/v1/traces"

const (
	// maxBodyBytes bounds a request body after decompression.
	maxBodyBytes = 16 << 20
	expireEvery  = time.Second
)

// Options configures a Receiver.
type Options struct {
	// Record, if set, gets every event, including those over the rate limit.
	Record func(event.CommunicationEvent) error
	// Publish sends one event on; the receiver logs its errors.
	Publish func(event.CommunicationEvent) error
	Logger  *slog.Logger
}

// Receiver serves the OTLP traces endpoints: HTTP with protobuf or JSON, and
// gRPC, each plain or gzip-compressed.
//
// Events beyond DefaultEventsPerSecond are recorded but not published, so that a large batch
// of spans does not overflow the browsers' buffers and disconnect them.
type Receiver struct {
	assembler *Assembler
	limiter   *limiter
	record    func(event.CommunicationEvent) error
	publish   func(event.CommunicationEvent) error
	logger    *slog.Logger
	// limited counts events held back by the limiter since the last report.
	limited atomic.Int64
}

// New returns a Receiver configured by opts.
func New(opts Options) *Receiver {
	r := &Receiver{
		assembler: NewAssembler(DefaultPairTimeout, DefaultMaxPending),
		limiter:   newLimiter(DefaultEventsPerSecond, DefaultEventBurst),
		record:    opts.Record,
		publish:   opts.Publish,
		logger:    opts.Logger,
	}
	if r.logger == nil {
		r.logger = slog.Default()
	}
	return r
}

// Protocols are the HTTP versions a server of Handler must speak: gRPC runs
// over HTTP/2, without TLS here.
func Protocols() *http.Protocols {
	p := &http.Protocols{}
	p.SetHTTP1(true)
	p.SetUnencryptedHTTP2(true)
	return p
}

// Handler serves OTLP/HTTP and OTLP/gRPC.
func (r *Receiver) Handler() http.Handler {
	mux := http.NewServeMux()
	mux.HandleFunc("POST "+TracesPath, r.handleTraces)
	mux.HandleFunc("POST "+grpcExportPath, r.handleGRPC)
	return mux
}

// Run releases spans whose other end did not arrive in time, and reports
// what was dropped, once a second until ctx ends.
func (r *Receiver) Run(ctx context.Context) {
	ticker := time.NewTicker(expireEvery)
	defer ticker.Stop()
	for {
		select {
		case <-ctx.Done():
			return
		case <-ticker.C:
			now := time.Now()
			for _, e := range r.assembler.Expire(now) {
				r.send(e, now)
			}
			r.reportDrops()
		}
	}
}
