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
	protobufContentType = "application/x-protobuf"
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

// Receiver serves the OTLP/HTTP traces endpoint. It accepts the binary
// protobuf encoding, plain or gzip-compressed, which is what the
// OpenTelemetry Collector's otlp_http exporter sends by default.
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

// Handler serves POST /v1/traces.
func (r *Receiver) Handler() http.Handler {
	mux := http.NewServeMux()
	mux.HandleFunc("POST "+TracesPath, r.handleTraces)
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
