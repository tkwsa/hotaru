package main

import (
	"context"
	"fmt"
	"net/http"
	"time"

	"go.opentelemetry.io/contrib/instrumentation/net/http/otelhttp"
	"go.opentelemetry.io/otel/attribute"
	"go.opentelemetry.io/otel/exporters/otlp/otlptrace/otlptracehttp"
	"go.opentelemetry.io/otel/propagation"
	"go.opentelemetry.io/otel/sdk/resource"
	sdktrace "go.opentelemetry.io/otel/sdk/trace"
	"go.opentelemetry.io/otel/trace"
)

// exportInterval is shorter than the SDK's 5-second default so calls show
// up in hotaru soon after they happen.
const exportInterval = 500 * time.Millisecond

// telemetry is one service's tracing. Each service gets its own provider so
// that several can share a process and still report their own service.name.
type telemetry struct {
	service  string
	tracer   trace.Tracer
	client   *http.Client
	options  []otelhttp.Option
	shutdown func(context.Context) error
}

// middleware traces the requests h serves as spans of this service.
func (t *telemetry) middleware(h http.Handler) http.Handler {
	return otelhttp.NewHandler(h, t.service, t.options...)
}

func newTelemetry(ctx context.Context, service, endpoint string) (*telemetry, error) {
	exporter, err := otlptracehttp.New(ctx, otlptracehttp.WithEndpointURL(endpoint+"/v1/traces"))
	if err != nil {
		return nil, fmt.Errorf("%s: create exporter: %w", service, err)
	}
	provider := sdktrace.NewTracerProvider(
		sdktrace.WithBatcher(exporter, sdktrace.WithBatchTimeout(exportInterval)),
		sdktrace.WithResource(resource.NewSchemaless(attribute.String("service.name", service))),
	)
	propagator := propagation.TraceContext{}
	options := []otelhttp.Option{otelhttp.WithTracerProvider(provider), otelhttp.WithPropagators(propagator)}
	return &telemetry{
		service: service,
		tracer:  provider.Tracer("github.com/tkwsa/hotaru/examples/microservices"),
		client: &http.Client{
			Transport: otelhttp.NewTransport(http.DefaultTransport, options...),
			Timeout:   5 * time.Second,
		},
		options:  options,
		shutdown: provider.Shutdown,
	}, nil
}
