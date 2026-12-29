package receiver

import (
	"errors"
	"mime"
	"net/http"
	"time"

	tracepb "go.opentelemetry.io/proto/otlp/trace/v1"
	"google.golang.org/protobuf/proto"

	"github.com/tkwsa/hotaru/apps/server/internal/event"
)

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
	for _, e := range r.assembler.Add(now, SpansFromTraces(&data)...) {
		r.send(e, now)
	}

	// An empty ExportTraceServiceResponse encodes to zero bytes.
	w.Header().Set("Content-Type", protobufContentType)
	w.WriteHeader(http.StatusOK)
}

func (r *Receiver) send(e event.CommunicationEvent, now time.Time) {
	if r.record != nil {
		if err := r.record(e); err != nil {
			r.logger.Warn("drop communication event", "id", e.ID, "error", err)
			return
		}
	}
	if !r.limiter.allow(now) {
		r.limited.Add(1)
		return
	}
	if err := r.publish(e); err != nil {
		r.logger.Warn("drop communication event", "id", e.ID, "error", err)
	}
}

func (r *Receiver) reportDrops() {
	if n := r.limited.Swap(0); n > 0 {
		r.logger.Warn("hold back communication events over the rate limit",
			"count", n, "eventsPerSecond", DefaultEventsPerSecond)
	}
	if n := r.assembler.TakeOverflow(); n > 0 {
		r.logger.Warn("drop spans: too many waiting for the other end of their call",
			"count", n, "maxPending", DefaultMaxPending)
	}
	if n := r.assembler.TakeUnlinked(); n > 0 {
		r.logger.Warn("some calls may be shown without their caller: too many internal spans",
			"count", n, "maxPending", DefaultMaxPending)
	}
}
