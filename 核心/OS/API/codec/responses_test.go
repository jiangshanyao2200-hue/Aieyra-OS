package codec

import (
	"bufio"
	"fmt"
	"strings"
	"testing"
)

type infiniteByteReader struct {
	b    byte
	read int
}

func (r *infiniteByteReader) Read(p []byte) (int, error) {
	for i := range p {
		p[i] = r.b
	}
	r.read += len(p)
	return len(p), nil
}

func TestReadBoundedLineAbortsImmediatelyWithoutUnboundedDrain(t *testing.T) {
	src := &infiniteByteReader{b: 'a'}
	r := bufio.NewReaderSize(src, 4096)
	_, tooLong, err := readBoundedLine(r, 8192)
	if !tooLong || err != nil {
		t.Fatalf("expected tooLong=true err=nil, got tooLong=%v err=%v", tooLong, err)
	}
	// Must stop promptly near the 8192 limit instead of looping forever on the infinite reader!
	if src.read > 32768 {
		t.Fatalf("readBoundedLine drained too many bytes beyond limit: %d", src.read)
	}
}

func TestNewResponseDecoderHandlesNilSendAndEnforcesBounds(t *testing.T) {
	dec := NewResponseDecoder(nil)
	// Must not panic when emitting bodyActivity, reasoningActivity, and text deltas with nil send!
	for _, frame := range []string{
		`{"type":"response.output_item.added","sequence_number":0,"output_index":0,"item":{"id":"rs1","type":"reasoning"}}`,
		`{"type":"response.reasoning_text.delta","sequence_number":1,"output_index":0,"content_index":0,"delta":"thinking"}`,
		`{"type":"response.output_item.added","sequence_number":2,"output_index":1,"item":{"id":"m1","type":"message"}}`,
		`{"type":"response.output_text.delta","sequence_number":3,"output_index":1,"content_index":0,"delta":"hello"}`,
	} {
		if _, err := dec.Feed(frame, ""); err != nil {
			t.Fatalf("unexpected error with nil send callback: %v", err)
		}
	}

	// Cumulative text cap must reject growth past 32 MiB.
	dec2 := NewResponseDecoder(nil)
	dec2.totalTextBytes = maxResponseDecodedTextBytes - 4
	if _, err := dec2.Feed(`{"type":"response.output_text.delta","sequence_number":1,"output_index":0,"content_index":0,"delta":"123456"}`, ""); err == nil || !strings.Contains(err.Error(), "32 MiB") {
		t.Fatalf("expected 32 MiB cumulative text cap error, got %v", err)
	}

	// Seen sequence map cap must reject unbounded distinct sequence numbers.
	dec3 := NewResponseDecoder(nil)
	for i := int64(0); i < maxResponseSeenSequences; i++ {
		dec3.seen[i] = [32]byte{}
	}
	dec3.haveSeq = true
	dec3.lastSeq = maxResponseSeenSequences - 1
	if _, err := dec3.Feed(fmt.Sprintf(`{"type":"response.output_text.delta","sequence_number":%d,"output_index":0,"content_index":0,"delta":"x"}`, maxResponseSeenSequences), ""); err == nil || !strings.Contains(err.Error(), "上限") {
		t.Fatalf("expected seen sequence cap error, got %v", err)
	}
}
