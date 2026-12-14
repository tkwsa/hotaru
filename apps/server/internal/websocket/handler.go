package websocket

import (
	"context"
	"errors"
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
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		conn, err := websocket.Accept(w, r, &websocket.AcceptOptions{OriginPatterns: originPatterns})
		if err != nil {
			logger.Warn("websocket upgrade failed", "error", err, "remote", r.RemoteAddr)
			return
		}
		defer func() { _ = conn.CloseNow() }()

		subscription := hub.Subscribe()
		defer subscription.Close()

		// Browsers send nothing; CloseRead handles control frames and cancels
		// ctx when the browser goes away.
		ctx := conn.CloseRead(r.Context())

		first, err := snapshot()
		if err != nil {
			logger.Error("build snapshot", "error", err)
			_ = conn.Close(websocket.StatusInternalError, "snapshot unavailable")
			return
		}
		if err := write(ctx, conn, first); err != nil {
			logWriteError(logger, err)
			return
		}

		pinger := time.NewTicker(pingInterval)
		defer pinger.Stop()
		for {
			select {
			case <-ctx.Done():
				return
			case <-pinger.C:
				if err := ping(ctx, conn); err != nil {
					logWriteError(logger, err)
					return
				}
			case <-subscription.Dropped():
				_ = conn.Close(websocket.StatusTryAgainLater, "client fell behind")
				return
			case msg := <-subscription.Messages():
				if err := write(ctx, conn, msg); err != nil {
					logWriteError(logger, err)
					return
				}
			}
		}
	})
}

func write(ctx context.Context, conn *websocket.Conn, msg []byte) error {
	ctx, cancel := context.WithTimeout(ctx, writeTimeout)
	defer cancel()
	return conn.Write(ctx, websocket.MessageText, msg)
}

func ping(ctx context.Context, conn *websocket.Conn) error {
	ctx, cancel := context.WithTimeout(ctx, writeTimeout)
	defer cancel()
	return conn.Ping(ctx)
}

func logWriteError(logger *slog.Logger, err error) {
	if errors.Is(err, context.Canceled) || websocket.CloseStatus(err) != -1 {
		return
	}
	logger.Warn("websocket write failed", "error", err)
}
