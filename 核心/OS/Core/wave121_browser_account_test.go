package CORE

import (
	"encoding/json"
	"testing"
)

func TestWave121ValidateBrowserCallArgsBlocksAieyraAccountProfile(t *testing.T) {
	blocked := []string{
		`{"action":"open","profile":"aieyra-account","url":"https://api.aieyra.cn"}`,
		`{"action":"open","profile":"AIEYRA-ACCOUNT","url":"https://api.aieyra.cn"}`,
		`{"action":"open","profile":" Aieyra-Account ","url":"https://api.aieyra.cn"}`,
		`{"action":"open","Profile":"default","url":"https://example.com"}`,
		`{"action":"evaluate","profile":"aieyra-account","script":"1+1"}`,
		`{"action":"open","profile":123}`,
	}
	for _, raw := range blocked {
		if _, err := validateBrowserCallArgs("", json.RawMessage(raw)); err == nil {
			t.Fatalf("expected validateBrowserCallArgs to reject %s", raw)
		}
	}

	allowed := []string{
		`{"action":"open","profile":"default","url":"https://example.com"}`,
		`{"action":"open","profile":"research-1","url":"https://example.com"}`,
		`{"action":"snapshot","tab_id":"0123456789abcdef"}`,
	}
	for _, raw := range allowed {
		if _, err := validateBrowserCallArgs("", json.RawMessage(raw)); err != nil {
			t.Fatalf("expected validateBrowserCallArgs to allow %s, got err=%v", raw, err)
		}
	}
}
