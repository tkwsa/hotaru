package agent

import (
	"cmp"
	"slices"

	"github.com/tkwsa/hotaru/apps/server/internal/logs"
)

// keepFirst returns the limit items that come first by priority, in order.
// It reorders items.
func keepFirst[T any](items []T, limit int, priority, order func(a, b T) int) []T {
	if len(items) > limit {
		slices.SortStableFunc(items, priority)
		items = items[:limit]
	}
	slices.SortStableFunc(items, order)
	return items
}

func newestFirst(a, b logs.Record) int { return cmp.Compare(b.Time, a.Time) }

func severestFirst(a, b logs.Record) int {
	return cmp.Or(cmp.Compare(severityRank(a.Severity), severityRank(b.Severity)), newestFirst(a, b))
}

func severityRank(s logs.Severity) int {
	switch s {
	case logs.SeverityError:
		return 0
	case logs.SeverityWarn:
		return 1
	case logs.SeverityInfo:
		return 2
	case logs.SeverityDebug:
		return 3
	}
	return 3
}
