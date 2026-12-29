package privacy

import (
	"encoding/json"
	"net/url"
	"strings"
	"testing"
)

func TestRedactSecretEncodingsCoversURLAndSlashEscapedVariants(t *testing.T) {
	secret := "k+1/2=3?a&b"
	qEsc := url.QueryEscape(secret)
	pEsc := url.PathEscape(secret)
	lowerQEsc := strings.ToLower(qEsc)
	slashEsc := strings.ReplaceAll(secret, "/", `\/`)
	nestedJSON, _ := json.Marshal(map[string]string{
		"url":  "https://api.example/v1?key=" + qEsc,
		"path": "https://api.example/v1/" + pEsc,
	})

	payload := strings.Join([]string{
		"raw=" + secret,
		"q=" + qEsc,
		"lq=" + lowerQEsc,
		"p=" + pEsc,
		`json={"u":"` + slashEsc + `"}`,
		"nested=" + string(nestedJSON),
	}, "\n")

	redacted := RedactSecretEncodings(payload, []string{secret})
	for _, leak := range []string{secret, qEsc, lowerQEsc, pEsc, slashEsc} {
		if strings.Contains(redacted, leak) {
			t.Fatalf("leaked secret variant %q in:\n%s", leak, redacted)
		}
	}
	if !strings.Contains(redacted, "[redacted]") || !strings.Contains(redacted, "https://api.example/v1?key=[redacted]") {
		t.Fatalf("unexpected redaction output:\n%s", redacted)
	}
	// Counterexample: unrelated plain prose remains intact.
	plain := RedactSecretEncodings("hello normal world", []string{secret})
	if plain != "hello normal world" {
		t.Fatalf("unrelated text altered: %q", plain)
	}
}
