package CORE

import (
	"bytes"
	"encoding/json"
	"os"
	"path/filepath"
	"reflect"
	"strings"
	"testing"

	"github.com/aieyra/aieyra-os/CORE/sessionservice"
)

func TestSessionArchiveMessagePreservesJSON(t *testing.T) {
	for _, raw := range []string{
		`{"role":"user","content":"海岸"}`, `{"content":"原文","role":"assistant"}`,
		`{"content":"a\nb\\c\"d\u6d77"}`, `{"role":"user","content":"a","content":"b"}`,
		`{"content":"旧格式"}`, `{"role":"assistant","content":"a","reasoning_content":"b"}`,
		`{"content":"` + string([]byte{0xfe}) + `"}`, `{"role":"user","content":3}`,
	} {
		var got, want Message
		err := decodeArchiveMessage([]byte(raw), &got)
		standard := json.Unmarshal([]byte(raw), &want)
		if (err == nil) != (standard == nil) || !reflect.DeepEqual(got, want) {
			t.Fatalf("divergent decode of %q", raw)
		}
	}
}

func TestSessionArchiveLargeRecordsAndStreamBoundaries(t *testing.T) {
	file := filepath.Join(t.TempDir(), "sample.jsonl")
	var data bytes.Buffer
	var offsets []int64
	write := func(kind string, v any) {
		line, err := sessionservice.Encode(kind, v)
		if err != nil {
			t.Fatal(err)
		}
		offsets = append(offsets, int64(data.Len()))
		data.Write(line)
		data.WriteByte('\n')
	}
	long := strings.Repeat("测试", 36000)
	write("message", Message{Role: RoleUser, Content: long})
	write("reply_delta", Message{Content: long, ReasoningContent: "discard"})
	write("message", Message{Role: RoleAssistant, Content: "received"})
	write("reply_delta", Message{Content: "discard", ReasoningContent: "discard"})
	write("reply_end", struct{}{})
	write("reply_delta", Message{Content: "a", ReasoningContent: "x"})
	write("reply_delta", Message{Content: "b", ReasoningContent: "y"})
	if err := os.WriteFile(file, data.Bytes(), 0600); err != nil {
		t.Fatal(err)
	}
	var records []sessionservice.Record
	_, err := sessionservice.Replay(file, func(r sessionservice.Record) error { records = append(records, r); return nil })
	if err != nil || len(records) != len(offsets) {
		t.Fatalf("framing: %v", err)
	}
	for i, r := range records {
		if r.Offset != offsets[i] || !json.Valid(r.Value) {
			t.Fatalf("corrupt record %d", i)
		}
	}
	r, err := (&SessionArchive{Path: file}).read()
	if err != nil || len(r.Messages) != 2 || r.Messages[0].Content != long || r.Pending.Content != "ab" || r.Pending.ReasoningContent != "xy" {
		t.Fatalf("pending reply: %v", err)
	}
}

// Exercise current on-disk framing separately from the pre-streaming-end archives.
func BenchmarkHomeArchiveReplay(b *testing.B) {
	for _, mode := range []string{"current", "legacy_deltas"} {
		b.Run(mode, func(b *testing.B) {
			file := filepath.Join(b.TempDir(), "sample.jsonl")
			var data bytes.Buffer
			appendRecord := func(kind string, v any) {
				line, err := sessionservice.Encode(kind, v)
				if err != nil {
					b.Fatal(err)
				}
				data.Write(line)
				data.WriteByte('\n')
			}
			chunk := strings.Repeat("海风渐弱，沿着山脊的步道向东走。", 5)
			for i := 1; i <= 1500; i++ {
				appendRecord("meta", map[string]any{"workspace_generation": i})
				appendRecord("message", Message{Role: RoleUser, Content: "路线从哪里出发？"})
				if mode == "legacy_deltas" {
					for j := 0; j < 32; j++ {
						appendRecord("reply_delta", Message{Role: RoleAssistant, Content: chunk})
					}
				}
				appendRecord("message", Message{Role: RoleAssistant, Content: strings.Repeat(chunk, 32)})
			}
			if err := os.WriteFile(file, data.Bytes(), 0600); err != nil {
				b.Fatal(err)
			}
			b.SetBytes(int64(data.Len()))
			b.ReportAllocs()
			b.ResetTimer()
			for b.Loop() {
				r, err := (&SessionArchive{Path: file}).read()
				if err != nil || len(r.Messages) != 3000 || r.Pending.Content != "" {
					b.Fatalf("restore: %v", err)
				}
			}
		})
	}
}
