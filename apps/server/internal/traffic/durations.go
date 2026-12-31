package traffic

import (
	"math"
	"slices"
)

// Durations counts calls by how long they took: pairs of a bucket and the number
// of calls in it, in the order of the buckets. Counts can be added up over routes
// and time, which percentiles cannot. The browser reads the percentiles from them,
// in apps/web/src/model/durations.ts. Both are tested with
// schemas/fixtures/duration-buckets.json.
type Durations [][2]int

const (
	// firstBucketMs is the longest duration in bucket 0. Each bucket after it
	// ends bucketGrowth times later, so a percentile is off by 5% at most.
	firstBucketMs = 0.1
	bucketGrowth  = 1.1
	// lastBucket has everything longer than about 5 hours.
	lastBucket = 200
)

func bucketOf(ms float64) int {
	if ms <= firstBucketMs {
		return 0
	}
	bucket := math.Ceil(math.Log(ms/firstBucketMs) / math.Log(bucketGrowth))
	return int(min(bucket, lastBucket))
}

func compareBucket(pair [2]int, bucket int) int { return pair[0] - bucket }

func (d *Durations) add(ms float64) {
	bucket := bucketOf(ms)
	i, found := slices.BinarySearchFunc(*d, bucket, compareBucket)
	if !found {
		*d = slices.Insert(*d, i, [2]int{bucket, 0})
	}
	(*d)[i][1]++
}
