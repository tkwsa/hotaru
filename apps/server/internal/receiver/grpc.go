package receiver

import (
	"errors"
	"net/http"
	"net/url"
	"strconv"
)

// The methods OTLP/gRPC exporters call.
const (
	grpcTracesPath = "/opentelemetry.proto.collector.trace.v1.TraceService/Export"
	grpcLogsPath   = "/opentelemetry.proto.collector.logs.v1.LogsService/Export"
)

// gRPC status codes the receiver answers with.
const (
	grpcOK                = 0
	grpcInvalidArgument   = 3
	grpcResourceExhausted = 8
	grpcUnimplemented     = 12
)

// grpcExport serves OTLP/gRPC for one kind of data. The method takes one
// message and returns an empty one, which net/http can do without a gRPC
// library.
type grpcExport struct{ ingest ingester }

func (g grpcExport) ServeHTTP(w http.ResponseWriter, req *http.Request) {
	switch req.Header.Get("Content-Type") {
	case "application/grpc", "application/grpc+proto":
	default:
		http.Error(w, "only application/grpc is supported", http.StatusUnsupportedMediaType)
		return
	}
	w.Header().Set("Content-Type", "application/grpc")
	w.Header().Set("Grpc-Accept-Encoding", "gzip")
	message, err := readGRPCMessage(req)
	if err != nil {
		failGRPC(w, err)
		return
	}
	if err := g.ingest(decodeProtobuf, message); err != nil {
		failGRPC(w, err)
		return
	}
	// An empty export response, then the status as a trailer.
	_, _ = w.Write(make([]byte, grpcPrefixBytes)) // the exporter retries if the connection broke
	w.Header().Set(http.TrailerPrefix+"Grpc-Status", strconv.Itoa(grpcOK))
}

func failGRPC(w http.ResponseWriter, err error) {
	code := grpcInvalidArgument
	switch {
	case errors.Is(err, errMessageTooLarge):
		code = grpcResourceExhausted
	case errors.Is(err, errUnsupportedEncoding):
		code = grpcUnimplemented
	}
	w.Header().Set("Grpc-Status", strconv.Itoa(code))
	w.Header().Set("Grpc-Message", url.PathEscape(err.Error()))
}
