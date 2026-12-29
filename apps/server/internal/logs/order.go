package logs

import (
	"cmp"
	"strings"
	"unicode/utf8"
)

// newestFirst orders by time, since services export at different intervals.
func newestFirst(a, b Record) int { return cmp.Compare(b.Time, a.Time) }

// shorten cuts body between characters. It copies what it keeps, so that the
// rest can be freed.
func shorten(body string) string {
	if len(body) <= MaxBodyBytes {
		return body
	}
	end := MaxBodyBytes
	for end > 0 && !utf8.RuneStart(body[end]) {
		end--
	}
	return strings.Clone(body[:end]) + "…"
}
