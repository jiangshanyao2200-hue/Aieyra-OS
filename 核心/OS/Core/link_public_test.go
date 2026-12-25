package CORE

import (
	"strings"
	"testing"
)

func TestLinkPublicSummaryBoundary(t *testing.T) {
	secrets := []string{"CONFIDENTIAL_SAMPLE", "a\"b-encoded"}
	for _, brief := range []string{
		" CONFIDENTIAL_SAMPLE 领航", "a\\\"b-encoded", "附图 data:image/jpeg;base64,xyz",
		"运行 D:\\Projects\\笔记.txt", "C:/Users/Sample", "\\\\desk\\private", "预览 /home/local/reading",
		"Authorization: Bearer sample-value-for-qa", "口令：合成样本", "交付 sk-test-abcdefghijklmnop",
		"https://a.invalid/?token=test", "https://user:password@example.invalid", "key [redacted]",
		"这 是  私信", "转述 这 是 私信", strings.Repeat("工作进度", 80) + " /mnt/e/personal",
	} {
		if got := publicSeatBrief(groupMessage{Brief: brief, Text: "这 是 私信"}, secrets); got != "" {
			t.Errorf("private brief reached Link: %q", got)
		}
	}
	content := strings.Repeat("内部内容", 180)
	if publicSeatBrief(groupMessage{Brief: briefText(content, talkBriefLimit), Text: content}, nil) != "" {
		t.Fatal("truncation exposed the private message")
	}
	if got := publicSeatBrief(groupMessage{Brief: "检查了   路线\n已完成", Text: content}, nil); got != "检查了 路线 已完成" {
		t.Fatal(got)
	}
	if got := publicSeatText("公开站点 https://example.invalid", nil); got == "" {
		t.Fatal("public URL misidentified as drive letter")
	}
	if len([]rune(publicSeatBrief(groupMessage{Brief: content}, nil))) != 160 {
		t.Fatal("public display cap")
	}
}
