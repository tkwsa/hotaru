package receiver

import (
	"compress/gzip"
	"errors"
	"fmt"
	"io"
	"net/http"
)

var errUnsupportedEncoding = errors.New("unsupported Content-Encoding")

func readBody(w http.ResponseWriter, req *http.Request) ([]byte, error) {
	var body io.Reader = req.Body
	switch encoding := req.Header.Get("Content-Encoding"); encoding {
	case "", "identity":
	case "gzip":
		gz, err := gzip.NewReader(req.Body)
		if err != nil {
			return nil, fmt.Errorf("read gzip body: %w", err)
		}
		defer gz.Close() //nolint:errcheck // reading is done; nothing to report
		body = gz
	default:
		return nil, fmt.Errorf("%w: %q", errUnsupportedEncoding, encoding)
	}
	// MaxBytesReader limits the decompressed size, so a small gzip body
	// cannot expand without bound.
	return io.ReadAll(http.MaxBytesReader(w, io.NopCloser(body), maxBodyBytes))
}
