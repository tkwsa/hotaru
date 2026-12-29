package receiver

import (
	"encoding/base64"
	"encoding/hex"
	"errors"
	"fmt"

	tracepb "go.opentelemetry.io/proto/otlp/trace/v1"
	"google.golang.org/protobuf/encoding/protojson"
	"google.golang.org/protobuf/proto"
)

const (
	protobufContentType = "application/x-protobuf"
	jsonContentType     = "application/json"
)

// decoders read the body of an export request by its media type. An
// ExportTraceServiceRequest has the same wire format as TracesData, which
// spares the receiver the gRPC packages its generated type needs.
var decoders = map[string]func([]byte) (*tracepb.TracesData, error){
	protobufContentType: decodeProtobuf,
	jsonContentType:     decodeJSON,
}

func decodeProtobuf(body []byte) (*tracepb.TracesData, error) {
	data := &tracepb.TracesData{}
	if err := proto.Unmarshal(body, data); err != nil {
		return nil, fmt.Errorf("invalid OTLP traces: %w", err)
	}
	return data, nil
}

// decodeJSON reads OTLP/JSON, which is the protobuf JSON mapping except that
// trace and span IDs are hex, not base64.
func decodeJSON(body []byte) (*tracepb.TracesData, error) {
	data := &tracepb.TracesData{}
	if err := (protojson.UnmarshalOptions{DiscardUnknown: true}).Unmarshal(body, data); err != nil {
		return nil, fmt.Errorf("invalid OTLP traces: %w", err)
	}
	for _, resourceSpans := range data.GetResourceSpans() {
		for _, scopeSpans := range resourceSpans.GetScopeSpans() {
			for _, span := range scopeSpans.GetSpans() {
				for _, id := range []*[]byte{&span.TraceId, &span.SpanId, &span.ParentSpanId} {
					if err := restoreHexID(id); err != nil {
						return nil, err
					}
				}
			}
		}
	}
	return data, nil
}

// restoreHexID undoes the base64 decoding that protojson applied to a hex ID.
// Hex digits are all base64 digits, so nothing was lost.
func restoreHexID(id *[]byte) error {
	decoded, err := hex.DecodeString(base64.StdEncoding.EncodeToString(*id))
	if err != nil {
		return errors.New("invalid OTLP traces: a trace or span ID is not hex")
	}
	*id = decoded
	return nil
}
