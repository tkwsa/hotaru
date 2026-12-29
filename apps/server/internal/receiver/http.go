package receiver

import (
	"mime"
	"net/http"
)

// ingester decodes the body of an export request and takes in its data.
type ingester func(decode decoder, body []byte) error

// httpExport serves OTLP/HTTP for one kind of data.
type httpExport struct{ ingest ingester }

func (h httpExport) ServeHTTP(w http.ResponseWriter, req *http.Request) {
	mediaType, _, err := mime.ParseMediaType(req.Header.Get("Content-Type"))
	decode, supported := decoders[mediaType]
	if err != nil || !supported {
		http.Error(w, "only "+protobufContentType+" and "+jsonContentType+" are supported",
			http.StatusUnsupportedMediaType)
		return
	}
	body, err := readBody(w, req)
	if err != nil {
		http.Error(w, err.Error(), bodyStatus(err))
		return
	}
	if err := h.ingest(decode, body); err != nil {
		http.Error(w, err.Error(), http.StatusBadRequest)
		return
	}
	w.Header().Set("Content-Type", mediaType)
	w.WriteHeader(http.StatusOK)
	// An empty export response is zero bytes in protobuf.
	if mediaType == jsonContentType {
		_, _ = w.Write([]byte("{}")) // the exporter retries if the connection broke
	}
}
