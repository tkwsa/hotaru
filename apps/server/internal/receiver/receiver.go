package receiver

import (
	"compress/gzip"
	"context"
	"errors"
	"fmt"
	"io"
	"log/slog"
	"mime"
	"net/http"
	"time"

	tracepb "go.opentelemetry.io/proto/otlp/trace/v1"
	"google.golang.org/protobuf/proto"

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
	// Publish sends one event on; the receiver logs its errors.
	Publish func(event.CommunicationEvent) error
	Logger  *slog.Logger
}

// Receiver serves the OTLP/HTTP traces endpoint. It accepts the binary
// protobuf encoding, plain or gzip-compressed, which is what the
// OpenTelemetry Collector's otlphttp exporter sends by default.
type Receiver struct {
	assembler *Assembler
	publish   func(event.CommunicationEvent) error
	logger    *slog.Logger
}

// New returns a Receiver configured by opts.
func New(opts Options) *Receiver {
	r := &Receiver{
		assembler: NewAssembler(DefaultPairTimeout, DefaultMaxPending),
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

// Run releases spans whose other end did not arrive in time, until ctx ends.
func (r *Receiver) Run(ctx context.Context) {
	ticker := time.NewTicker(expireEvery)
	defer ticker.Stop()
	for {
		select {
		case <-ctx.Done():
			return
		case <-ticker.C:
			for _, e := range r.assembler.Expire(time.Now()) {
				r.send(e)
			}
		}
	}
}

func (r *Receiver) handleTraces(w http.ResponseWriter, req *http.Request) {
	mediaType, _, err := mime.ParseMediaType(req.Header.Get("Content-Type"))
	if err != nil || mediaType != protobufContentType {
		http.Error(w, "only "+protobufContentType+" is supported", http.StatusUnsupportedMediaType)
		return
	}
	body, err := readBody(w, req)
	if err != nil {
		status := http.StatusBadRequest
		if errors.Is(err, errUnsupportedEncoding) {
			status = http.StatusUnsupportedMediaType
		}
		var tooLarge *http.MaxBytesError
		if errors.As(err, &tooLarge) {
			status = http.StatusRequestEntityTooLarge
		}
		http.Error(w, err.Error(), status)
		return
	}

	// An ExportTraceServiceRequest has the same wire format as TracesData,
	// which spares the receiver the gRPC packages its generated type needs.
	var data tracepb.TracesData
	if err := proto.Unmarshal(body, &data); err != nil {
		http.Error(w, "invalid OTLP traces: "+err.Error(), http.StatusBadRequest)
		return
	}

	now := time.Now()
	for _, span := range SpansFromTraces(&data) {
		if e, ok := r.assembler.Add(span, now); ok {
			r.send(e)
		}
	}

	// An empty ExportTraceServiceResponse encodes to zero bytes.
	w.Header().Set("Content-Type", protobufContentType)
	w.WriteHeader(http.StatusOK)
}

func (r *Receiver) send(e event.CommunicationEvent) {
	if err := r.publish(e); err != nil {
		r.logger.Warn("drop communication event", "id", e.ID, "error", err)
	}
}

var errUnsupportedEncoding = errors.New("unsupported Content-Encoding")

func readBody(w http.ResponseWriter, req *http.Request) ([]byte, error) {
	var body io.Reader = req.Body
	switch encoding := req.Header.Get("Content-Encoding"); encoding {
	case "", "identity":
	case "gzip":
		gz, err := gzip.NewReader(req.Body)
		if err != nil {
			return nil, fmt.Errorf("read gzip body: %w", err)
		}
		defer gz.Close() //nolint:errcheck // reading is done; nothing to report
		body = gz
	default:
		return nil, fmt.Errorf("%w: %q", errUnsupportedEncoding, encoding)
	}
	// MaxBytesReader limits the decompressed size, so a small gzip body
	// cannot expand without bound.
	return io.ReadAll(http.MaxBytesReader(w, io.NopCloser(body), maxBodyBytes))
}
