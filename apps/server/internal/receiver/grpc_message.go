package receiver

import (
	"bytes"
	"compress/gzip"
	"encoding/binary"
	"errors"
	"fmt"
	"io"
	"net/http"
)

// A gRPC message follows a byte telling whether it is compressed and its
// length in four bytes.
const grpcPrefixBytes = 5

var errMessageTooLarge = errors.New("message is too large")

func readGRPCMessage(req *http.Request) ([]byte, error) {
	var prefix [grpcPrefixBytes]byte
	if _, err := io.ReadFull(req.Body, prefix[:]); err != nil {
		return nil, fmt.Errorf("read message prefix: %w", err)
	}
	size := binary.BigEndian.Uint32(prefix[1:])
	if size > maxBodyBytes {
		return nil, errMessageTooLarge
	}
	// Grow with what arrives rather than trust the length.
	message, err := io.ReadAll(io.LimitReader(req.Body, int64(size)))
	if err != nil {
		return nil, fmt.Errorf("read message: %w", err)
	}
	if len(message) < int(size) {
		return nil, fmt.Errorf("read message: %w", io.ErrUnexpectedEOF)
	}
	if prefix[0] == 0 {
		return message, nil
	}
	if encoding := req.Header.Get("Grpc-Encoding"); encoding != "gzip" {
		return nil, fmt.Errorf("%w: %q", errUnsupportedEncoding, encoding)
	}
	return gunzip(message)
}

func gunzip(message []byte) ([]byte, error) {
	gz, err := gzip.NewReader(bytes.NewReader(message))
	if err != nil {
		return nil, fmt.Errorf("read gzip message: %w", err)
	}
	plain, err := io.ReadAll(io.LimitReader(gz, maxBodyBytes+1))
	if err != nil {
		return nil, fmt.Errorf("read gzip message: %w", err)
	}
	if len(plain) > maxBodyBytes {
		return nil, errMessageTooLarge
	}
	return plain, nil
}
