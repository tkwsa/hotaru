package websocket

import (
	"log/slog"
	"net/http"
	"time"

	"github.com/coder/websocket"
)

const (
	// writeTimeout bounds each write and ping; a browser that cannot keep up
	// within it is disconnected.
	writeTimeout = 5 * time.Second
	// pingInterval finds browsers that vanished without closing the
	// connection, which would otherwise hold a subscriber while nothing is
	// published.
	pingInterval = 30 * time.Second
)

// Handler upgrades requests to WebSocket, sends the message from snapshot
// first, and then streams what the hub broadcasts. The connection subscribes
// before it takes the snapshot, so no broadcast falls in between.
//
// originPatterns lists the cross-origin hosts allowed to connect, such as
// "localhost:5173". Same-origin requests are always allowed.
func Handler(hub *Hub, snapshot func() ([]byte, error), originPatterns []string, logger *slog.Logger) http.Handler {
	return &handler{hub: hub, snapshot: snapshot, originPatterns: originPatterns, logger: logger}
}

type handler struct {
	hub            *Hub
	snapshot       func() ([]byte, error)
	originPatterns []string
	logger         *slog.Logger
}

func (h *handler) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	conn, err := websocket.Accept(w, r, &websocket.AcceptOptions{OriginPatterns: h.originPatterns})
	if err != nil {
		h.logger.Warn("websocket upgrade failed", "error", err, "remote", r.RemoteAddr)
		return
	}
	defer closeNow(conn)

	subscription := h.hub.Subscribe()
	defer subscription.Close()

	// Browsers send nothing; CloseRead handles control frames and cancels
	// ctx when the browser goes away.
	ctx := conn.CloseRead(r.Context())

	first, err := h.snapshot()
	if err != nil {
		h.logger.Error("build snapshot", "error", err)
		_ = conn.Close(websocket.StatusInternalError, "snapshot unavailable")
		return
	}
	if err := write(ctx, conn, first); err != nil {
		logWriteError(h.logger, err)
		return
	}
	if err := stream(ctx, conn, subscription); err != nil {
		logWriteError(h.logger, err)
	}
}

func closeNow(conn *websocket.Conn) { _ = conn.CloseNow() }
