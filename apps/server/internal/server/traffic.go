package server

import (
	"context"
	"time"

	"github.com/tkwsa/hotaru/apps/server/internal/event"
	"github.com/tkwsa/hotaru/apps/server/internal/protocol"
)

const reportEvery = time.Second

// Run sends the traffic and the recent failures to the browsers every second until ctx ends.
func (s *Server) Run(ctx context.Context) {
	ticker := time.NewTicker(reportEvery)
	defer ticker.Stop()
	for {
		select {
		case <-ctx.Done():
			return
		case <-ticker.C:
			s.reportTraffic()
		}
	}
}

// HoldBack counts an event that was recorded but is not published, so that
// browsers can tell that they draw only a part.
func (s *Server) HoldBack(event.CommunicationEvent) { s.traffic.HoldBack() }

func (s *Server) reportTraffic() {
	msg, err := protocol.EncodeStats(s.traffic.Take(), s.failures.Read(time.Now()))
	if err != nil {
		s.logger.Error("encode traffic", "error", err)
		return
	}
	s.hub.Broadcast(msg)
}
