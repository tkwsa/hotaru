package main

import (
	"context"

	"github.com/tkwsa/hotaru/apps/server/internal/demo"
	"github.com/tkwsa/hotaru/apps/server/internal/event"
	"github.com/tkwsa/hotaru/apps/server/internal/server"
)

// runDemo records and publishes fake events until ctx ends.
func runDemo(ctx context.Context, srv *server.Server, errs chan<- error) {
	generator := demo.NewGenerator(demo.GeneratorOptions{ErrorRate: demo.DefaultErrorRate})
	errs <- demo.Run(ctx, generator, demo.DefaultInterval, demoSink{srv}.send)
}

type demoSink struct{ srv *server.Server }

func (d demoSink) send(e event.CommunicationEvent) error {
	if err := d.srv.Record(e); err != nil {
		return err
	}
	return d.srv.Publish(e)
}
