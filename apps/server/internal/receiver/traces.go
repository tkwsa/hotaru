package receiver

import (
	"time"

	tracepb "go.opentelemetry.io/proto/otlp/trace/v1"

	"github.com/tkwsa/hotaru/apps/server/internal/event"
)

func (r *Receiver) ingestTraces(decode decoder, body []byte) error {
	data := &tracepb.TracesData{}
	if err := decode(body, data); err != nil {
		return err
	}
	now := time.Now()
	for _, e := range r.assembler.Add(now, SpansFromTraces(data, r.identity)...) {
		r.send(e, now)
	}
	return nil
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
		if r.holdBack != nil {
			r.holdBack(e)
		}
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
