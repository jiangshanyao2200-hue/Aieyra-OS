package projectcog

import (
	"context"
	"fmt"
	"strings"
	"testing"
)

func TestBM25DeduplicatesAndCapsLargeTermLists(t *testing.T) {
	docs := map[string]string{
		"a.txt": "alpha beta gamma architecture overview",
		"b.txt": "unrelated content only",
	}
	var many []string
	for i := 0; i < 500; i++ {
		many = append(many, fmt.Sprintf("alpha token%d", i))
	}
	ranked, err := BM25(context.Background(), docs, []string{strings.Join(many, " ")})
	if err != nil {
		t.Fatalf("BM25 failed on large repetitive term list: %v", err)
	}
	if len(ranked) != 1 || ranked[0].Path != "a.txt" {
		t.Fatalf("unexpected BM25 ranking: %+v", ranked)
	}
}
