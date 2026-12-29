package receiver

import (
	"encoding/base64"
	"encoding/hex"
	"errors"
	"fmt"

	logspb "go.opentelemetry.io/proto/otlp/logs/v1"
	tracepb "go.opentelemetry.io/proto/otlp/trace/v1"
	"google.golang.org/protobuf/encoding/protojson"
	"google.golang.org/protobuf/proto"
)

const (
	protobufContentType = "application/x-protobuf"
	jsonContentType     = "application/json"
)

// decoder reads the body of an export request into data. The request types,
// such as ExportTraceServiceRequest, have the same wire format as TracesData
// and LogsData, which spares the receiver the gRPC packages they need.
type decoder func(body []byte, data proto.Message) error

// decoders are keyed by media type.
var decoders = map[string]decoder{
	protobufContentType: decodeProtobuf,
	jsonContentType:     decodeJSON,
}

func decodeProtobuf(body []byte, data proto.Message) error {
	if err := proto.Unmarshal(body, data); err != nil {
		return fmt.Errorf("invalid OTLP data: %w", err)
	}
	return nil
}

// decodeJSON reads OTLP/JSON, which is the protobuf JSON mapping except that
// trace and span IDs are hex, not base64.
func decodeJSON(body []byte, data proto.Message) error {
	if err := (protojson.UnmarshalOptions{DiscardUnknown: true}).Unmarshal(body, data); err != nil {
		return fmt.Errorf("invalid OTLP data: %w", err)
	}
	for _, id := range idsOf(data) {
		if err := restoreHexID(id); err != nil {
			return err
		}
	}
	return nil
}

// idsOf returns the IDs in data that the receiver reads.
func idsOf(data proto.Message) []*[]byte {
	var ids []*[]byte
	switch data := data.(type) {
	case *tracepb.TracesData:
		for _, resourceSpans := range data.GetResourceSpans() {
			for _, scopeSpans := range resourceSpans.GetScopeSpans() {
				for _, span := range scopeSpans.GetSpans() {
					ids = append(ids, &span.TraceId, &span.SpanId, &span.ParentSpanId)
				}
			}
		}
	case *logspb.LogsData:
		for _, resourceLogs := range data.GetResourceLogs() {
			for _, scopeLogs := range resourceLogs.GetScopeLogs() {
				for _, record := range scopeLogs.GetLogRecords() {
					ids = append(ids, &record.TraceId)
				}
			}
		}
	}
	return ids
}

// restoreHexID undoes the base64 decoding that protojson applied to a hex ID.
// Hex digits are all base64 digits, so nothing was lost.
func restoreHexID(id *[]byte) error {
	decoded, err := hex.DecodeString(base64.StdEncoding.EncodeToString(*id))
	if err != nil {
		return errors.New("invalid OTLP data: a trace or span ID is not hex")
	}
	*id = decoded
	return nil
}
