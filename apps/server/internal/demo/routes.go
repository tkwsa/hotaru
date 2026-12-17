package demo

// Route is a call path between two services.
type Route struct {
	Source     string   `json:"source"`
	Target     string   `json:"target"`
	Protocol   string   `json:"protocol"`
	Operations []string `json:"operations"`
}

// Routes are the initial routes followed by the discovered ones in
// schemas/demo-routes.json, which the browser-only demo in apps/web also
// reads. A test keeps the two in agreement.
var Routes = []Route{
	{"web", "api-gateway", "http", []string{"GET /api/users", "POST /api/orders"}},
	{"api-gateway", "user-service", "http", []string{"GET /users", "GET /users/:id"}},
	{"api-gateway", "order-service", "http", []string{"POST /orders", "GET /orders/:id"}},
	{"order-service", "payment-service", "grpc", []string{"payment.v1.Charge"}},
	{"order-service", "inventory-service", "grpc", []string{"inventory.v1.Reserve"}},
	{"user-service", "postgres", "postgresql", []string{"SELECT users"}},
	{"order-service", "postgres", "postgresql", []string{"INSERT orders"}},
	{"user-service", "redis", "redis", []string{"GET session"}},
	{"inventory-service", "redis", "redis", []string{"DECR stock"}},
	{"order-service", "notification-service", "kafka", []string{"publish order.created"}},
	{"notification-service", "mail-provider", "http", []string{"POST /v1/messages"}},
}
