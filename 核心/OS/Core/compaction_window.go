package CORE

import (
	"context"
	"errors"

	contextprovider "github.com/aieyra/aieyra-os/agent/context/contract"
)

// A single tool batch can move the conversation from below the trigger to
// above the *summary* model's input limit. Plan the largest admissible prefix
// before journalling its archive range. Never probe by sending a request.
func fitCompactionCut(ctx context.Context, provider contextprovider.Provider, history []Message, cut, keep int, fits func(int) bool) int {
	if cut <= 0 || ctx.Err() != nil {
		return 0
	}
	if fits(cut) && ctx.Err() == nil {
		return cut
	}
	recall := RecallPrefix()
	// Compare only closed boundaries approved by the active strategy. This
	// excludes partial tool exchanges and any open tail after the last one.
	best, lo, hi := 0, 0, cut
	for lo+1 < hi && ctx.Err() == nil {
		mid := lo + (hi-lo)/2
		n := provider.Cut(history[:mid], keep, true, recall)
		if n <= best {
			lo = mid
			continue
		}
		if !fits(n) {
			hi = n
			continue
		}
		best, lo = n, mid
	}
	if ctx.Err() != nil {
		return 0
	}
	return best
}

// Always prefer sharing the task prefix. A long tool manifest can itself
// occupy most of a small context. If no whole batch fits with it, summarize
// the new dialogue alone. Existing instructions and receipts stay intact in
// the archive. No new tool is declared or invoked on the summary path.
func pacSummaryPrefix(dialogue []Message) []Message {
	return append([]Message{{Role: RoleSystem, Content: fastCompactInstruction()}}, dialogue...)
}

func pacInputCost(req []Message, definitions string) int {
	if definitions == "" {
		return EstimateMessages(req)
	}
	return EstimateMessages(append([]Message{{Role: RoleSystem, Content: definitions}}, req...))
}

type summaryWindow struct {
	provider  contextprovider.Provider
	history   []Message
	keep, cut int
	exact     bool
	useful    func(int) bool
}

func (w summaryWindow) fit(ctx context.Context, fits func(int) bool) int {
	if w.exact {
		if ctx.Err() == nil && fits(w.cut) && ctx.Err() == nil {
			return w.cut
		}
		return 0
	}
	n := fitCompactionCut(ctx, w.provider, w.history, w.cut, w.keep, fits)
	// A tiny acknowledgement may fit before a large result while leaving
	// nothing to compress. Only a useful fallback is eligible for journalling.
	if n > 0 && n < w.cut && w.useful != nil && !w.useful(n) {
		return 0
	}
	return n
}

func (w summaryWindow) pac(ctx context.Context, limit int, request []Message, start int, definitions string) (int, bool) {
	n := w.fit(ctx, func(n int) bool {
		return pacInputCost(fastCompactRequest(request[:start+n]), definitions) <= limit
	})
	if n > 0 {
		return n, false
	}
	n = w.fit(ctx, func(n int) bool {
		return pacInputCost(fastCompactRequest(pacSummaryPrefix(request[start:start+n])), "") <= limit
	})
	return n, n > 0
}

// Structured strategies encode previous checkpoints, custom instructions
// and an escaped transcript. Size the actual wire projection locally. The
// sentinel terminates preparation before any generation or state mutation.
func (w summaryWindow) structured(ctx context.Context, limit int, previous *Checkpoint) int {
	measured := errors.New("local compaction measurement")
	return w.fit(ctx, func(n int) bool {
		fits := false
		_, err := compactWithProvider(ctx, w.provider, previous, w.history[:n], func(_ context.Context, req []Message) (Message, string, error) {
			fits = EstimateMessages(req) <= limit
			return Message{}, "", measured
		})
		return errors.Is(err, measured) && fits
	})
}
