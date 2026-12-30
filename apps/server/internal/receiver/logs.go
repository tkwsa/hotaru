package receiver

import (
	"cmp"
	"encoding/hex"
	"strings"
	"time"

	logspb "go.opentelemetry.io/proto/otlp/logs/v1"

	"github.com/tkwsa/hotaru/apps/server/internal/logs"
)

func (r *Receiver) ingestLogs(decode decoder, body []byte) error {
	data := &logspb.LogsData{}
	if err := decode(body, data); err != nil {
		return err
	}
	now := time.Now()
	for _, resourceLogs := range data.GetResourceLogs() {
		service := r.identity.serviceID(stringAttributes(resourceLogs.GetResource().GetAttributes()))
		for _, scopeLogs := range resourceLogs.GetScopeLogs() {
			for _, record := range scopeLogs.GetLogRecords() {
				r.recordLog(convertLog(record, service, now))
			}
		}
	}
	return nil
}

func convertLog(record *logspb.LogRecord, service string, now time.Time) logs.Record {
	at := now.UnixMilli()
	if nano := cmp.Or(record.GetTimeUnixNano(), record.GetObservedTimeUnixNano()); nano != 0 {
		at = time.Unix(0, int64(nano)).UnixMilli() //nolint:gosec // Unix nanoseconds fit in int64 until 2262
	}
	return logs.Record{
		Time:     at,
		Service:  service,
		Severity: severityOf(record),
		Body:     logText(record),
		TraceID:  hex.EncodeToString(record.GetTraceId()),
	}
}

// severityOf goes by the number, which has four steps per level, or by the
// text if the logging library gave no number.
func severityOf(record *logspb.LogRecord) logs.Severity {
	text := strings.ToUpper(record.GetSeverityText())
	switch n := record.GetSeverityNumber(); {
	case n >= logspb.SeverityNumber_SEVERITY_NUMBER_ERROR:
		return logs.SeverityError
	case n >= logspb.SeverityNumber_SEVERITY_NUMBER_WARN:
		return logs.SeverityWarn
	case n >= logspb.SeverityNumber_SEVERITY_NUMBER_INFO:
		return logs.SeverityInfo
	case n > 0:
		return logs.SeverityDebug
	case strings.HasPrefix(text, "ERR"), strings.HasPrefix(text, "FATAL"), strings.HasPrefix(text, "CRIT"):
		return logs.SeverityError
	case strings.HasPrefix(text, "WARN"):
		return logs.SeverityWarn
	case strings.HasPrefix(text, "DEBUG"), strings.HasPrefix(text, "TRACE"):
		return logs.SeverityDebug
	}
	return logs.SeverityInfo
}
