package demo

import "github.com/tkwsa/hotaru/apps/server/internal/event"

// Route is a call path between two services.
type Route struct {
	Source     string     `json:"source"`
	Target     string     `json:"target"`
	TargetKind event.Kind `json:"targetKind"`
	Protocol   string     `json:"protocol"`
	Operations []string   `json:"operations"`
}

// Routes are the initial routes followed by the discovered ones in
// schemas/demo-routes.json, which the browser-only demo in apps/web also
// reads. A test keeps the two in agreement.
var Routes = []Route{
	{"web", "api-gateway", event.KindService, "http", []string{"GET /api/users", "POST /api/orders"}},
	{"api-gateway", "user-service", event.KindService, "http", []string{"GET /users", "GET /users/:id"}},
	{"api-gateway", "order-service", event.KindService, "http", []string{"POST /orders", "GET /orders/:id"}},
	{"order-service", "payment-service", event.KindService, "grpc", []string{"payment.v1.Charge"}},
	{"order-service", "inventory-service", event.KindService, "grpc", []string{"inventory.v1.Reserve"}},
	{"user-service", "postgres", event.KindDatabase, "postgresql", []string{"SELECT users"}},
	{"order-service", "postgres", event.KindDatabase, "postgresql", []string{"INSERT orders"}},
	{"user-service", "redis", event.KindCache, "redis", []string{"GET session"}},
	{"inventory-service", "redis", event.KindCache, "redis", []string{"DECR stock"}},
	{"order-service", "notification-service", event.KindService, "kafka", []string{"publish order.created"}},
	{"notification-service", "mail-provider", event.KindUnreported, "http", []string{"POST /v1/messages"}},
}
