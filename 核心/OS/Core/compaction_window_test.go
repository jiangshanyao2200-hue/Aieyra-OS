package CORE

import (
	"context"
	"fmt"
	"strings"
	"testing"

	"github.com/aieyra/aieyra-os/agent/context/structured"
	pac "github.com/aieyra/aieyra-os/agent/official/Eyra/context"
)

func TestCompactionWindowKeepsParallelToolReceiptsTogether(t *testing.T) {
	provider := structured.New()
	history := []Message{{Role: RoleUser, Content: "keep the originals"}}
	allowed := map[int]bool{}
	for k := 0; k < 19; k++ {
		a, b := fmt.Sprint("left-", k), fmt.Sprint("right-", k)
		history = append(history, Message{Role: RoleAssistant, ToolCalls: []ToolCall{{ID: a}, {ID: b}}},
			Message{Role: RoleTool, ToolCallID: b, Content: "second finished before first"},
			Message{Role: RoleTool, ToolCallID: a, Content: "done"})
		allowed[len(history)] = true
	}
	cut := len(history)
	// A last open call must never enter a summary.
	history = append(history, Message{Role: RoleAssistant, ToolCalls: []ToolCall{{ID: "pending"}}})
	if got := provider.Cut(history, 4, true, RecallPrefix()); got != cut {
		t.Fatalf("open tail %d", got)
	}
	for space := 0; space <= len(history); space++ {
		want, checks := 0, 0
		for n := range allowed {
			if n <= space {
				want = max(want, n)
			}
		}
		got := fitCompactionCut(context.Background(), provider, history, cut, 4, func(n int) bool {
			checks++
			if !allowed[n] {
				t.Fatalf("size probe split a batch at %d", n)
			}
			return n <= space
		})
		if got != want || checks > 8 {
			t.Fatalf("room %d returned %d, want %d (%d probes)", space, got, want, checks)
		}
	}
	ctx, stop := context.WithCancel(context.Background())
	stop()
	if n := fitCompactionCut(ctx, provider, history, cut, 4, func(int) bool { t.Fatal("sized a cancelled request"); return true }); n != 0 {
		t.Fatal(n)
	}
}

func TestCompactionWindowPreservesPrefixAndExactMaintenance(t *testing.T) {
	ctx := context.Background()
	requests := []Message{{Role: RoleSystem, Content: strings.Repeat("stable instructions ", 200)}}
	work := []Message{
		{Role: RoleUser, Content: "don't replay"},
		{Role: RoleAssistant, Content: strings.Repeat("first batch ", 400), ToolCalls: []ToolCall{{ID: "a"}}},
		{Role: RoleTool, ToolCallID: "a", Content: "first receipt"},
		{Role: RoleAssistant, Content: strings.Repeat("second batch ", 700), ToolCalls: []ToolCall{{ID: "b"}}},
		{Role: RoleTool, ToolCallID: "b", Content: "second receipt"},
	}
	original := string(rawJSON(work))
	requests = append(requests, work...)
	window := summaryWindow{provider: pac.New(), history: work, keep: 1, cut: len(work)}
	defs := strings.Repeat("expensive declarations ", 300)
	first := pacInputCost(fastCompactRequest(requests[:4]), defs)
	all := pacInputCost(fastCompactRequest(requests), defs)
	small := pacInputCost(fastCompactRequest(pacSummaryPrefix(work[:3])), "")
	if !(all > first && first > small) {
		t.Fatal(small, first, all)
	}
	for _, c := range []struct {
		limit, want int
		solo, exact bool
	}{
		{all, 5, false, false}, {all - 1, 3, false, false}, {first, 3, false, false},
		{small, 3, true, false}, {small - 1, 0, false, false}, {small, 0, false, true},
		{all, 5, false, true},
	} {
		window.exact = c.exact
		at, solo := window.pac(ctx, c.limit, requests, 1, defs)
		if at != c.want || solo != c.solo {
			t.Fatalf("%+v returned %d/%v", c, at, solo)
		}
	}
	// Even though a tiny boundary fits with the old declarations, it cannot
	// leave enough savings. Prefer a whole useful batch on the summary path.
	window.exact = false
	window.useful = func(n int) bool { return n > 3 }
	if n, solo := window.pac(ctx, all-1, requests, 1, defs); n != 5 || !solo {
		t.Fatal(n, solo)
	}
	if string(rawJSON(work)) != original {
		t.Fatal("changed the archive projection")
	}
}

func TestCompactionWindowSizesStructuredTranscript(t *testing.T) {
	ctx := context.Background()
	p := structured.New()
	previous := &Checkpoint{Covered: 6, LastUser: "never replay"}
	h := []Message{{Role: RoleUser, Content: strings.Repeat("内容 <>& ", 250)}, {Role: RoleAssistant, Content: "first"},
		{Role: RoleUser, Content: "continue"}, {Role: RoleAssistant, Content: strings.Repeat("new output ", 2000)}}
	var cost int
	_, _ = compactWithProvider(ctx, p, previous, h[:2], func(_ context.Context, input []Message) (Message, string, error) {
		cost = EstimateMessages(input)
		return Message{}, "", context.Canceled
	})
	if cost < 1 {
		t.Fatal("provider did not encode history")
	}
	window := summaryWindow{provider: p, history: h, cut: len(h), keep: 1}
	if n := window.structured(ctx, cost, previous); n != 2 {
		t.Fatalf("want a complete previous exchange, got %d", n)
	}
	if n := window.structured(ctx, cost-1, previous); n != 0 {
		t.Fatalf("cannot split the first exchange at %d", n)
	}
	if n := window.structured(ctx, 100000, previous); n != 4 {
		t.Fatal(n)
	}
	if previous.Covered != 6 || previous.LastUser != "never replay" {
		t.Fatal("sizing changed checkpoint")
	}
}
