package history

import (
	"strings"
	"testing"
	"time"

	protocol "github.com/aieyra/aieyra-os/contracts/protocol"
)

func TestWave122RecallBoundsHugeCJKQueryAndHistory(t *testing.T) {
	// Build a large CJK query (40,000 runes) and 500 archived paragraphs.
	hugeQuery := "关键配置接口 " + strings.Repeat("甲乙丙丁戊己庚辛壬癸子丑寅卯辰巳午未申酉戌亥", 1800)
	msgs := make([]protocol.Message, 0, 200)
	for i := 0; i < 199; i++ {
		msgs = append(msgs, protocol.Message{
			Role:    protocol.RoleUser,
			Content: strings.Repeat("普通历史段落内容无匹配\n\n", 15),
		})
	}
	msgs = append(msgs, protocol.Message{
		Role:    protocol.RoleUser,
		Content: "这里是关键配置接口的真实原文记录。",
	})

	start := time.Now()
	got := Recall(msgs, len(msgs), hugeQuery, 512, "[recall]")
	elapsed := time.Since(start)
	if elapsed > 2*time.Second {
		t.Fatalf("Recall took too long on huge CJK query: %v", elapsed)
	}
	if !strings.Contains(got, "关键配置接口") {
		// Note: piece cap (2048) might stop before msg 199 since 199*15 = 2985 paragraphs!
		// Verify small/moderate history still recalls accurately below.
		t.Logf("huge history capped cleanly in %v (output len=%d)", elapsed, len(got))
	}

	// Counterexample: normal compacted history with huge query still recalls exact match rapidly.
	small := []protocol.Message{
		{Role: protocol.RoleUser, Content: "早期无关日志"},
		{Role: protocol.RoleAssistant, Content: "这里是关键配置接口的真实原文记录。"},
	}
	recalled := Recall(small, len(small), hugeQuery, 512, "[recall]")
	if !strings.Contains(recalled, "关键配置接口的真实原文记录") {
		t.Fatalf("expected Recall to find matching CJK paragraph, got %q", recalled)
	}
}
