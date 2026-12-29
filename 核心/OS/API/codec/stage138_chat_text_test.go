package codec

import (
	"fmt"
	"strings"
	"testing"
)

func TestStage138ReadChatCountsOversizedFramesAndNoDoneAfterError(t *testing.T) {
	// 1. A single oversized line with zero valid frames must count totalFrames=1, badFrames=1 (100% > 5%),
	// emit EventError (with accurate 1/1 ratio, NOT EventWarn or 1/0), and NOT emit EventDone after EventError!
	oversizedLine := "data: " + strings.Repeat("x", maxSSELineBytes+1024) + "\n\n" + "data: [DONE]\n\n"
	var sawErrMsg string
	var sawDone bool
	err := ReadChat(strings.NewReader(oversizedLine), func(e Event) bool {
		if e.Kind == EventError && e.Err != nil {
			sawErrMsg = e.Err.Error()
		}
		if e.Kind == EventDone {
			sawDone = true
		}
		return true
	})
	if err != nil {
		t.Fatalf("unexpected transport error: %v", err)
	}
	if !strings.Contains(sawErrMsg, "1/1") {
		t.Fatalf("expected EventError with accurate 1/1 corrupted frame ratio, got %q", sawErrMsg)
	}
	if sawDone {
		t.Fatal("ReadChat must NOT emit EventDone after EventError")
	}

	// 2. Cumulative text stream cap (32 MiB) prevents unbounded accumulation.
	chunkText := strings.Repeat("a", 1<<20)
	var sb strings.Builder
	for i := 0; i < 35; i++ {
		sb.WriteString(fmt.Sprintf("data: {\"choices\":[{\"delta\":{\"content\":%q}}]}\n\n", chunkText))
	}
	sb.WriteString("data: [DONE]\n\n")
	var capErrSeen, capDoneSeen bool
	capErr := ReadChat(strings.NewReader(sb.String()), func(e Event) bool {
		if e.Kind == EventError {
			capErrSeen = true
		}
		if e.Kind == EventDone {
			capDoneSeen = true
		}
		return true
	})
	if capErr == nil || !capErrSeen || capDoneSeen {
		t.Fatalf("expected cumulative cap error without EventDone: err=%v errSeen=%v doneSeen=%v", capErr, capErrSeen, capDoneSeen)
	}
}
