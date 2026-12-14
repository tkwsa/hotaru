package event

import (
	"errors"
	"math"
	"testing"
)

func validEvent() CommunicationEvent {
	return CommunicationEvent{
		ID:         "event-1",
		Source:     "api-gateway",
		Target:     "order-service",
		Protocol:   "http",
		Operation:  "POST /orders",
		DurationMs: 12,
		Status:     StatusOK,
	}
}

func TestNormalizeTrimsTextFields(t *testing.T) {
	e := validEvent()
	e.Source = "  api-gateway "
	e.Operation = " POST /orders\n"

	got, err := Normalize(e)
	if err != nil {
		t.Fatalf("Normalize() error = %v", err)
	}
	if got.Source != "api-gateway" || got.Operation != "POST /orders" {
		t.Errorf("Normalize() = %+v, want trimmed fields", got)
	}
}

func TestNormalizeClampsNegativeDuration(t *testing.T) {
	e := validEvent()
	e.DurationMs = -3

	got, err := Normalize(e)
	if err != nil {
		t.Fatalf("Normalize() error = %v", err)
	}
	if got.DurationMs != 0 {
		t.Errorf("DurationMs = %v, want 0", got.DurationMs)
	}
}

func TestNormalizeRejectsUndrawableEvents(t *testing.T) {
	tests := map[string]func(*CommunicationEvent){
		"empty id":       func(e *CommunicationEvent) { e.ID = " " },
		"empty source":   func(e *CommunicationEvent) { e.Source = "" },
		"empty target":   func(e *CommunicationEvent) { e.Target = "\t" },
		"unknown status": func(e *CommunicationEvent) { e.Status = "timeout" },
		"NaN duration":   func(e *CommunicationEvent) { e.DurationMs = math.NaN() },
		"inf duration":   func(e *CommunicationEvent) { e.DurationMs = math.Inf(1) },
	}
	for name, mutate := range tests {
		t.Run(name, func(t *testing.T) {
			e := validEvent()
			mutate(&e)
			if _, err := Normalize(e); !errors.Is(err, ErrInvalid) {
				t.Errorf("Normalize() error = %v, want ErrInvalid", err)
			}
		})
	}
}
