package agent

import "github.com/tkwsa/hotaru/apps/server/internal/event"

type counts struct {
	Calls  int `json:"calls"`
	Errors int `json:"errors"`
}

func (c *counts) add(e *event.CommunicationEvent) {
	c.Calls++
	if e.Status == event.StatusError {
		c.Errors++
	}
}
