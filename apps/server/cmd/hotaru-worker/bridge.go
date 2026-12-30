//go:build js && wasm

package main

import (
	"context"
	"net/http"
	"syscall/js"

	"github.com/tkwsa/hotaru/apps/server/internal/embed"
	"github.com/tkwsa/hotaru/apps/server/internal/server"
)

// bridge is called from JavaScript. Each function returns at once and answers
// through a callback, because a Go function called from JavaScript must not block.
type bridge struct {
	ui     http.Handler
	otlp   http.Handler
	server *server.Server
}

// serve(isOtlp, method, url, headers, body, done) answers one request with
// done(status, headers, body). Headers are [name, value] pairs.
func (b *bridge) serve(_ js.Value, args []js.Value) any {
	handler := b.ui
	if args[0].Bool() {
		handler = b.otlp
	}
	body := make([]byte, args[4].Length())
	js.CopyBytesToGo(body, args[4])
	request := embed.Request{
		Method: args[1].String(), URL: args[2].String(), Header: headerOf(args[3]), Body: body,
	}
	go answer(handler, request, args[5])
	return nil
}

func answer(handler http.Handler, request embed.Request, done js.Value) {
	response, err := embed.Serve(context.Background(), handler, request)
	if err != nil {
		response = embed.Response{Status: http.StatusBadRequest, Body: []byte(err.Error())}
	}
	body := js.Global().Get("Uint8Array").New(len(response.Body))
	js.CopyBytesToJS(body, response.Body)
	done.Invoke(response.Status, pairsOf(response.Header), body)
}

// watch(send, close) sends every message for one browser to send(text), and
// returns a function that stops it. close(reason) tells that it ended early.
func (b *bridge) watch(_ js.Value, args []js.Value) any {
	ctx, cancel := context.WithCancel(context.Background())
	w := &watch{send: args[0], cancel: cancel}
	w.stop = js.FuncOf(w.stopped)
	go w.run(ctx, b.server, args[1])
	return w.stop
}

type watch struct {
	send   js.Value
	cancel context.CancelFunc
	stop   js.Func
}

func (w *watch) run(ctx context.Context, srv *server.Server, onClose js.Value) {
	watcher, err := srv.Watch()
	if err == nil {
		err = watcher.Run(ctx, w.write)
	}
	if err != nil {
		onClose.Invoke(err.Error())
	}
}

func (w *watch) write(msg []byte) { w.send.Invoke(string(msg)) }

func (w *watch) stopped(js.Value, []js.Value) any {
	w.cancel()
	w.stop.Release()
	return nil
}

func headerOf(pairs js.Value) http.Header {
	header := http.Header{}
	for i := range pairs.Length() {
		pair := pairs.Index(i)
		header.Add(pair.Index(0).String(), pair.Index(1).String())
	}
	return header
}

func pairsOf(header http.Header) js.Value {
	var pairs []any
	for name, values := range header {
		for _, value := range values {
			pairs = append(pairs, []any{name, value})
		}
	}
	return js.ValueOf(pairs)
}
