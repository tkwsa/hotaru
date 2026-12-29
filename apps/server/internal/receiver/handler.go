package receiver

import "net/http"

// TracesPath is where OTLP/HTTP exporters send traces.
const TracesPath = "/v1/traces"

// LogsPath is where they send logs.
const LogsPath = "/v1/logs"

// Protocols are the HTTP versions a server of Handler must speak: gRPC runs
// over HTTP/2, without TLS here.
func Protocols() *http.Protocols {
	p := &http.Protocols{}
	p.SetHTTP1(true)
	p.SetUnencryptedHTTP2(true)
	return p
}

// Handler serves OTLP/HTTP and OTLP/gRPC.
func (r *Receiver) Handler() http.Handler {
	mux := http.NewServeMux()
	mux.Handle("POST "+TracesPath, httpExport{r.ingestTraces})
	mux.Handle("POST "+grpcTracesPath, grpcExport{r.ingestTraces})
	if r.recordLog != nil {
		mux.Handle("POST "+LogsPath, httpExport{r.ingestLogs})
		mux.Handle("POST "+grpcLogsPath, grpcExport{r.ingestLogs})
	}
	return mux
}
