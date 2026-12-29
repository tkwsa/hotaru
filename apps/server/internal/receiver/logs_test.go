package receiver

import (
	"math"
	"net/http"
	"testing"

	commonpb "go.opentelemetry.io/proto/otlp/common/v1"
	logspb "go.opentelemetry.io/proto/otlp/logs/v1"

	"github.com/tkwsa/hotaru/apps/server/internal/logs"
)

const logsJSON = `{"resourceLogs":[{
  "resource":{"attributes":[{"key":"service.name","value":{"stringValue":"payments"}}]},
  "scopeLogs":[{"logRecords":[
    {"timeUnixNano":"1765713600000000000","severityNumber":17,"severityText":"ERROR",
     "body":{"stringValue":"charge failed"},"traceId":"4BF92F3577B34DA6A3CE929D0E0E4736","spanId":"00f067aa0ba902b7",
     "attributes":[{"key":"exception.type","value":{"stringValue":"Timeout"}},{"key":"exception.message","value":{"stringValue":"no answer"}}]},
    {"observedTimeUnixNano":"1765713601000000000","body":{"kvlistValue":{"values":[{"key":"n","value":{"intValue":"2"}}]}}}
  ]}]}]}`

func TestReceiverRecordsLogs(t *testing.T) {
	var got []logs.Record
	r := New(Options{RecordLog: func(l logs.Record) { got = append(got, l) }})
	res := postTraces(t, r.Handler(), "application/json", "", []byte(logsJSON), LogsPath)
	if res.Code != http.StatusOK {
		t.Fatalf("response = %d %q", res.Code, res.Body.String())
	}
	want := []logs.Record{
		{Time: 1765713600000, Service: "payments", Severity: logs.SeverityError, Body: "charge failed\nTimeout: no answer", TraceID: "4bf92f3577b34da6a3ce929d0e0e4736"},
		{Time: 1765713601000, Service: "payments", Severity: logs.SeverityInfo, Body: `{"n":2}`},
	}
	if len(got) != 2 || got[0] != want[0] || got[1] != want[1] {
		t.Errorf("records\n got %+v\nwant %+v", got, want)
	}
}

func TestReceiverWithoutRecordLogHasNoLogsEndpoint(t *testing.T) {
	res := postTraces(t, New(Options{}).Handler(), "application/json", "", []byte(logsJSON), LogsPath)
	if res.Code != http.StatusNotFound {
		t.Errorf("status = %d, want 404", res.Code)
	}
}

func TestSeverityOf(t *testing.T) {
	for _, tt := range []struct {
		number logspb.SeverityNumber
		text   string
		want   logs.Severity
	}{
		{logspb.SeverityNumber_SEVERITY_NUMBER_FATAL, "", logs.SeverityError},
		{logspb.SeverityNumber_SEVERITY_NUMBER_WARN4, "", logs.SeverityWarn},
		{logspb.SeverityNumber_SEVERITY_NUMBER_TRACE, "error", logs.SeverityDebug},
		{0, "Warning", logs.SeverityWarn},
		{0, "critical", logs.SeverityError},
		{0, "", logs.SeverityInfo},
	} {
		if got := severityOf(&logspb.LogRecord{SeverityNumber: tt.number, SeverityText: tt.text}); got != tt.want {
			t.Errorf("severityOf(%v, %q) = %q, want %q", tt.number, tt.text, got, tt.want)
		}
	}
}

func TestTextOf(t *testing.T) {
	list := &commonpb.AnyValue{Value: &commonpb.AnyValue_ArrayValue{ArrayValue: &commonpb.ArrayValue{Values: []*commonpb.AnyValue{
		{Value: &commonpb.AnyValue_BoolValue{BoolValue: true}}, {Value: &commonpb.AnyValue_DoubleValue{DoubleValue: 1.5}}, {},
		{Value: &commonpb.AnyValue_StringValue{StringValue: "/a?x=1&y=<2>"}}, {Value: &commonpb.AnyValue_DoubleValue{DoubleValue: math.NaN()}},
	}}}}
	if got := textOf(list); got != `[true,1.5,null,"/a?x=1&y=<2>","NaN"]` {
		t.Errorf("textOf(list) = %q", got)
	}
	if got := textOf(nil); got != "" {
		t.Errorf("textOf(nil) = %q", got)
	}
}
