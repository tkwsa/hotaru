package receiver

import (
	"mime"
	"net/http"
	"time"

	tracepb "go.opentelemetry.io/proto/otlp/trace/v1"

	"github.com/tkwsa/hotaru/apps/server/internal/event"
)

func (r *Receiver) handleTraces(w http.ResponseWriter, req *http.Request) {
	mediaType, _, err := mime.ParseMediaType(req.Header.Get("Content-Type"))
	decode, supported := decoders[mediaType]
	if err != nil || !supported {
		http.Error(w, "only "+protobufContentType+" and "+jsonContentType+" are supported",
			http.StatusUnsupportedMediaType)
		return
	}
	body, err := readBody(w, req)
	if err != nil {
		http.Error(w, err.Error(), bodyStatus(err))
		return
	}
	data, err := decode(body)
	if err != nil {
		http.Error(w, err.Error(), http.StatusBadRequest)
		return
	}
	r.ingest(data)
	w.Header().Set("Content-Type", mediaType)
	w.WriteHeader(http.StatusOK)
	// An empty ExportTraceServiceResponse is zero bytes in protobuf.
	if mediaType == jsonContentType {
		_, _ = w.Write([]byte("{}")) // the exporter retries if the connection broke
	}
}

func (r *Receiver) ingest(data *tracepb.TracesData) {
	now := time.Now()
	for _, e := range r.assembler.Add(now, SpansFromTraces(data)...) {
		r.send(e, now)
	}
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
