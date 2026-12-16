package websocket

import (
	"context"
	"errors"
	"log/slog"
	"time"

	"github.com/coder/websocket"
)

// stream sends what the hub broadcasts, and pings, until the browser goes away
// or falls behind.
func stream(ctx context.Context, conn *websocket.Conn, subscription *Subscription) error {
	pinger := time.NewTicker(pingInterval)
	defer pinger.Stop()
	for {
		select {
		case <-ctx.Done():
			return nil
		case <-pinger.C:
			if err := ping(ctx, conn); err != nil {
				return err
			}
		case <-subscription.Dropped():
			_ = conn.Close(websocket.StatusTryAgainLater, "client fell behind")
			return nil
		case msg := <-subscription.Messages():
			if err := write(ctx, conn, msg); err != nil {
				return err
			}
		}
	}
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
