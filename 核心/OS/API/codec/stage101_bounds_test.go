package codec

import (
	"encoding/json"
	"fmt"
	"io"
	"strings"
	"testing"
)

func TestReadChatDropsOversizedLineAndEventWithoutSmuggling(t *testing.T) {
	// An oversized SSE line carrying a smuggled "data:" payload right after the
	// 16 MiB cutoff (plus a trailing data line in the same event) must be
	// discarded through the end of the event without decoding "INJECTED", while
	// still allowing a subsequent valid event / [DONE] after the blank line.
	smuggledMidLine := `data: {"choices":[{"delta":{"content":"INJECTED_MID"}}]}`
	smuggledSameEvent := "data: {\"choices\":[{\"delta\":{\"content\":\"INJECTED_EVENT\"}}]}\n\n"
	oversized := "data: " + strings.Repeat("a", maxSSELineBytes) + smuggledMidLine + "\n" + smuggledSameEvent +
		"data: {\"choices\":[{\"delta\":{\"content\":\"SAFE\"}}]}\n\ndata: [DONE]\n\n"

	var got strings.Builder
	var warned bool
	err := ReadChat(strings.NewReader(oversized), func(ev Event) bool {
		if ev.Kind == EventDelta {
			got.WriteString(ev.Text)
		}
		if ev.Kind == EventWarn || ev.Kind == EventError {
			warned = true
		}
		return true
	})
	if err != nil {
		t.Fatalf("ReadChat returned unexpected error: %v", err)
	}
	if !warned {
		t.Fatal("expected warning for dropped oversized line")
	}
	if strings.Contains(got.String(), "INJECTED") {
		t.Fatalf("smuggled frame was decoded after oversized line: %q", got.String())
	}
	if got.String() != "SAFE" {
		t.Fatalf("expected subsequent clean event SAFE, got %q", got.String())
	}
}

func TestReadChatSkipsEntireEventOnBufferOverflowWithoutSmuggling(t *testing.T) {
	var sb strings.Builder
	for i := 0; i < 4097; i++ {
		sb.WriteString("data: x\n")
	}
	sb.WriteString("data: {\"choices\":[{\"delta\":{\"content\":\"SMUGGLED\"}}]}\n\ndata: [DONE]\n\n")
	var got strings.Builder
	var warned bool
	err := ReadChat(strings.NewReader(sb.String()), func(ev Event) bool {
		if ev.Kind == EventDelta {
			got.WriteString(ev.Text)
		}
		if ev.Kind == EventWarn || ev.Kind == EventError {
			warned = true
		}
		return true
	})
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if !warned {
		t.Fatal("expected warning when SSE event exceeds 4096 lines")
	}
	if strings.Contains(got.String(), "SMUGGLED") {
		t.Fatalf("smuggled tail of overflowed event was decoded: %q", got.String())
	}
}

func TestReadChatToolsEnforces32MiBCumulativeTextCap(t *testing.T) {
	chunkText := strings.Repeat("a", 1<<20) // 1 MiB per frame
	frame := fmt.Sprintf("data: {\"choices\":[{\"delta\":{\"content\":%q}}]}\n\n", chunkText)
	pr, pw := io.Pipe()
	go func() {
		defer pw.Close()
		for i := 0; i < 34; i++ {
			if _, err := io.WriteString(pw, frame); err != nil {
				return
			}
		}
		_, _ = io.WriteString(pw, "data: [DONE]\n\n")
	}()
	err := ReadChatTools(pr, func(Event) error { return nil })
	if err == nil || !strings.Contains(err.Error(), "32 MiB") {
		t.Fatalf("expected 32 MiB cumulative text cap error in ReadChatTools, got: %v", err)
	}
}

func TestReadAnthropicEnforces32MiBCumulativeTextCap(t *testing.T) {
	chunkText := strings.Repeat("b", 1<<20)
	deltaFrame := fmt.Sprintf("data: {\"type\":\"content_block_delta\",\"index\":0,\"delta\":{\"type\":\"text_delta\",\"text\":%q}}\n\n", chunkText)
	pr, pw := io.Pipe()
	go func() {
		defer pw.Close()
		_, _ = io.WriteString(pw, "data: {\"type\":\"message_start\",\"message\":{\"id\":\"m1\"}}\n\n")
		_, _ = io.WriteString(pw, "data: {\"type\":\"content_block_start\",\"index\":0,\"content_block\":{\"type\":\"text\",\"text\":\"\"}}\n\n")
		for i := 0; i < 34; i++ {
			if _, err := io.WriteString(pw, deltaFrame); err != nil {
				return
			}
		}
		_, _ = io.WriteString(pw, "data: {\"type\":\"message_stop\"}\n\n")
	}()
	_, _, err := ReadAnthropic(pr, func(Event) error { return nil })
	if err == nil || !strings.Contains(err.Error(), "32 MiB") {
		t.Fatalf("expected 32 MiB cumulative text cap error in ReadAnthropic, got: %v", err)
	}
}

func TestReadGoogleEnforces32MiBCumulativeTextCap(t *testing.T) {
	chunkText := strings.Repeat("c", 1<<20)
	frame := fmt.Sprintf("data: {\"responseId\":\"r1\",\"candidates\":[{\"content\":{\"parts\":[{\"text\":%q}]}}]}\n\n", chunkText)
	pr, pw := io.Pipe()
	go func() {
		defer pw.Close()
		for i := 0; i < 34; i++ {
			if _, err := io.WriteString(pw, frame); err != nil {
				return
			}
		}
	}()
	_, _, err := ReadGoogle(pr, func(Event) error { return nil })
	if err == nil || !strings.Contains(err.Error(), "32 MiB") {
		t.Fatalf("expected 32 MiB cumulative text cap error in ReadGoogle, got: %v", err)
	}
}

func TestResponseDecoderAccountsNonDoneItemPartText(t *testing.T) {
	dec := NewResponseDecoder(func(Event) error { return nil })
	bigText := strings.Repeat("z", 17<<20) // 17 MiB each -> 2 items exceed 32 MiB
	itemJSON := func(id string) []byte {
		b, _ := json.Marshal(map[string]any{
			"id":      id,
			"type":    "message",
			"content": []map[string]any{{"type": "output_text", "text": bigText}},
		})
		return b
	}
	if err := dec.Item(0, itemJSON("msg_1"), false); err != nil {
		t.Fatalf("first 17 MiB non-done item unexpectedly failed: %v", err)
	}
	if err := dec.Item(1, itemJSON("msg_2"), false); err == nil || !strings.Contains(err.Error(), "32 MiB") {
		t.Fatalf("second 17 MiB non-done item should fail 32 MiB cap, got: %v", err)
	}
}
