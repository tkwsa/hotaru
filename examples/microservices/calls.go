package main

import (
	"context"
	"fmt"
	"io"
	"net/http"

	"go.opentelemetry.io/otel/attribute"
	"go.opentelemetry.io/otel/trace"
)

func (s *service) call(ctx context.Context, method, target, path string) error {
	req, err := http.NewRequestWithContext(ctx, method, "http://"+s.cfg.addr(target)+path, nil)
	if err != nil {
		return err
	}
	res, err := s.tel.client.Do(req)
	if err != nil {
		return err
	}
	defer res.Body.Close()               //nolint:errcheck // the body is drained below; a close error changes nothing
	_, _ = io.Copy(io.Discard, res.Body) // drain so the connection is reused
	if res.StatusCode >= http.StatusBadRequest {
		return fmt.Errorf("%s %s%s: %s", method, target, path, res.Status)
	}
	return nil
}

// query records a client span for a database the example does not run.
// hotaru names the callee after db.system.name.
func (s *service) query(ctx context.Context, system, statement string) error {
	_, span := s.tel.tracer.Start(ctx, statement,
		trace.WithSpanKind(trace.SpanKindClient),
		trace.WithAttributes(
			attribute.String("db.system.name", system),
			attribute.String("db.query.summary", statement),
		),
	)
	defer span.End()
	work(1, 8)
	return nil
}
