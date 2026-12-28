package main

import "context"

// step is one downstream call a handler makes: an HTTP call to another
// service, a published message, or a database query.
type step struct {
	method, target, path string
	system, statement    string
	topic                string
}

func callStep(method, target, path string) step {
	return step{method: method, target: target, path: path}
}

func queryStep(system, statement string) step {
	return step{system: system, statement: statement}
}

func publishStep(topic string) step {
	return step{topic: topic}
}

func (s *service) do(ctx context.Context, st step) error {
	if st.target != "" {
		return s.call(ctx, st.method, st.target, st.path)
	}
	if st.topic != "" {
		return s.publish(ctx, st.topic)
	}
	return s.query(ctx, st.system, st.statement)
}
