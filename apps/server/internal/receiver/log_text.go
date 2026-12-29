package receiver

import (
	"encoding/json"
	"strings"

	commonpb "go.opentelemetry.io/proto/otlp/common/v1"
	logspb "go.opentelemetry.io/proto/otlp/logs/v1"
)

// logText is the body of a record, followed by the exception it reports
// unless the body already tells it.
func logText(record *logspb.LogRecord) string {
	text := textOf(record.GetBody())
	attrs := stringAttributes(record.GetAttributes())
	exception := strings.Trim(attrs["exception.type"]+": "+attrs["exception.message"], ": ")
	if exception == "" || strings.Contains(text, exception) {
		return text
	}
	return strings.TrimSpace(text + "\n" + exception)
}

// textOf writes a string as it is and any other value as JSON.
func textOf(value *commonpb.AnyValue) string {
	switch plain := plainValue(value).(type) {
	case nil:
		return ""
	case string:
		return plain
	default:
		text, err := json.Marshal(plain)
		if err != nil {
			return err.Error() // NaN and infinity have no JSON form
		}
		return string(text)
	}
}

func plainValue(value *commonpb.AnyValue) any {
	switch v := value.GetValue().(type) {
	case *commonpb.AnyValue_StringValue:
		return v.StringValue
	case *commonpb.AnyValue_BoolValue:
		return v.BoolValue
	case *commonpb.AnyValue_IntValue:
		return v.IntValue
	case *commonpb.AnyValue_DoubleValue:
		return v.DoubleValue
	case *commonpb.AnyValue_BytesValue:
		return v.BytesValue
	case *commonpb.AnyValue_ArrayValue:
		items := []any{}
		for _, item := range v.ArrayValue.GetValues() {
			items = append(items, plainValue(item))
		}
		return items
	case *commonpb.AnyValue_KvlistValue:
		fields := map[string]any{}
		for _, field := range v.KvlistValue.GetValues() {
			fields[field.GetKey()] = plainValue(field.GetValue())
		}
		return fields
	}
	return nil
}
