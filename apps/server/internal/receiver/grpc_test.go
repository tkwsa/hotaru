package receiver

import (
	"bytes"
	"encoding/binary"
	"io"
	"net/http"
	"net/http/httptest"
	"testing"
)

func grpcMessage(compressed byte, message []byte) []byte {
	framed := binary.BigEndian.AppendUint32([]byte{compressed}, uint32(len(message)))
	return append(framed, message...)
}

// export calls the gRPC method over HTTP/2 and returns the gRPC status and the
// response message.
func export(t *testing.T, r *Receiver, encoding string, body []byte) (status string, message []byte) {
	t.Helper()
	server := httptest.NewUnstartedServer(r.Handler())
	server.Config.Protocols = Protocols()
	server.Start()
	t.Cleanup(server.Close)

	h2 := &http.Protocols{}
	h2.SetUnencryptedHTTP2(true)
	transport := &http.Transport{Protocols: h2}
	t.Cleanup(transport.CloseIdleConnections)

	req, err := http.NewRequestWithContext(t.Context(), http.MethodPost, server.URL+grpcTracesPath, bytes.NewReader(body))
	if err != nil {
		t.Fatal(err)
	}
	req.Header.Set("Content-Type", "application/grpc")
	req.Header.Set("Grpc-Encoding", encoding)
	res, err := transport.RoundTrip(req)
	if err != nil {
		t.Fatal(err)
	}
	defer res.Body.Close() //nolint:errcheck // reading is done; nothing to report
	message, err = io.ReadAll(res.Body)
	if err != nil {
		t.Fatal(err)
	}
	if res.ProtoMajor != 2 || res.StatusCode != http.StatusOK {
		t.Errorf("response = %s %s", res.Proto, res.Status)
	}
	// A failure has no message, so its status is in the headers.
	return res.Header.Get("Grpc-Status") + res.Trailer.Get("Grpc-Status"), message
}

func TestReceiverAcceptsGRPC(t *testing.T) {
	for name, body := range map[string][]byte{
		"plain": grpcMessage(0, callPair(t)),
		"gzip":  grpcMessage(1, gzipped(t, callPair(t))),
	} {
		t.Run(name, func(t *testing.T) {
			var rec recorder
			status, message := export(t, New(Options{Publish: rec.publish}), "gzip", body)
			if status != "0" {
				t.Errorf("status = %q, want 0", status)
			}
			if !bytes.Equal(message, make([]byte, 5)) {
				t.Errorf("message = %v, want an empty one", message)
			}
			if len(rec.events) != 1 || rec.events[0].Source != "orders" || rec.events[0].Target != "payments" {
				t.Errorf("events = %+v", rec.events)
			}
		})
	}
}

func TestReceiverRejectsBadGRPC(t *testing.T) {
	tests := map[string]struct {
		encoding string
		body     []byte
		want     string
	}{
		"no message":         {"", nil, "3"},
		"cut short":          {"", grpcMessage(0, callPair(t))[:20], "3"},
		"broken protobuf":    {"", grpcMessage(0, []byte{0xff, 0xff}), "3"},
		"broken gzip":        {"gzip", grpcMessage(1, []byte("not gzip")), "3"},
		"unknown encoding":   {"zstd", grpcMessage(1, []byte("?")), "12"},
		"too large":          {"", []byte{0, 0xff, 0xff, 0xff, 0xff}, "8"},
		"too large inflated": {"gzip", grpcMessage(1, gzipped(t, make([]byte, maxBodyBytes+1))), "8"},
	}
	for name, tt := range tests {
		t.Run(name, func(t *testing.T) {
			var rec recorder
			status, _ := export(t, New(Options{Publish: rec.publish}), tt.encoding, tt.body)
			if status != tt.want {
				t.Errorf("status = %q, want %s", status, tt.want)
			}
			if len(rec.events) != 0 {
				t.Errorf("published %d events from a rejected request", len(rec.events))
			}
		})
	}
}
