package CORE

import (
	"regexp"
	"strings"
)

// A Link desk is a public summary surface. Check the entire submitted field
// before limiting it, including older messages written by another version.
var internalLinkPrivate = regexp.MustCompile(`(?i)(?:[a-z]:\\|[a-z]:/[^/]|\\\\[^\\\s]+\\|file:/|(?:^|[\s"'(])(?:~|\.\.?)/|/(?:home|Users|mnt|private|root|var|tmp|workspaces?)/|data:(?:image|application)/|(?:bearer|basic)\s+[a-z0-9+._=/~-]{6,}|(?:api[_ -]?key|authorization|password|passwd|access[_-]?token|secret|cookie|令牌|密钥|密码|口令)["'\s]*[:=：]|[?&](?:token|key|signature|sig|x-amz-signature)=|[a-z]+://[^/\s:@]+:[^/\s@]+@|-----BEGIN [A-Z0-9 ]*PRIVATE KEY|sk-[a-z0-9_-]{12,}|\[redacted\])`)

func publicSeatText(value string, secrets []string) string {
	if value == "" || internalLinkPrivate.MatchString(value) || redactSecretEncodings(value, secrets) != value {
		return ""
	}
	return strings.Join(strings.Fields(value), " ")
}

func publicSeatBrief(msg groupMessage, secrets []string) string {
	brief := publicSeatText(msg.Brief, secrets)
	if brief == "" {
		return ""
	}
	if msg.Text != "" {
		body := strings.Join(strings.Fields(msg.Text), " ")
		// A private payload accidentally repeated as its own caption must not
		// be promoted to an office announcement, even after truncation.
		if brief == briefText(body, talkBriefLimit) || body != "" && strings.Contains(brief, body) {
			return ""
		}
	}
	return briefText(brief, 160)
}
