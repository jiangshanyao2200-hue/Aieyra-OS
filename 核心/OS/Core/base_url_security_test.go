package CORE

import "testing"

func testOpenAISettings(baseURL string) *Settings {
	s := Defaults()
	s.Adapter = "openai"
	s.Model = "gpt-test"
	s.ModelContextWindow = 16384
	s.APIKey = "sk-test-secret"
	s.BaseURL = baseURL
	return s
}

func TestSettingsValidateRejectsPlaintextHTTPUinfoBypassAndMalformedURLs(t *testing.T) {
	bypasses := []string{
		"http://localhost:1@attacker.example/v1",
		"http://127.0.0.1:80@attacker.example/v1",
		"http://[::1]:80@attacker.example/v1",
		"http://@attacker.example/v1",
		"http://user:pass@localhost:8080/v1",
		"https://user:pass@api.example.com/v1",
		"https://@api.example.com/v1",
		`http://localhost\@attacker.example/v1`,
		"http://localhost:8080/v1?x=1",
		"http://localhost:8080/v1#frag",
		"https://api.example.com/v1?token=1",
		"https://api.example.com/v1#frag",
		"http://attacker.example/v1",
		"http://localhost.attacker.example/v1",
		"http://127.0.0.2:8080/v1",
		"http://0.0.0.0:8080/v1",
		"http:localhost",
	}
	for _, raw := range bypasses {
		if err := testOpenAISettings(raw).Validate(); err == nil {
			t.Errorf("Settings.Validate() accepted unsafe BaseURL %q", raw)
		}
	}
}

func TestSettingsValidateAcceptsLoopbackIPv6AndValidHTTPS(t *testing.T) {
	allowed := []string{
		"http://localhost/v1",
		"http://localhost:11434/v1",
		"http://LOCALHOST:8080/v1",
		"http://127.0.0.1:8080/v1",
		"http://[::1]/v1",
		"http://[::1]:8080/v1",
		"https://api.deepseek.com",
		"https://api.example.com/v1/@org",
		"https://[::1]:8443/v1",
	}
	for _, raw := range allowed {
		if err := testOpenAISettings(raw).Validate(); err != nil {
			t.Errorf("Settings.Validate() rejected valid BaseURL %q: %v", raw, err)
		}
	}
}

func TestIsLoopbackBaseURLStrictChecks(t *testing.T) {
	for _, okURL := range []string{
		"http://localhost:8080/v1",
		"http://127.0.0.1:11434/v1",
		"http://[::1]:8080/v1",
		"https://[::1]:8443/v1",
	} {
		if !IsLoopbackBaseURL(okURL) {
			t.Errorf("IsLoopbackBaseURL(%q) = false, want true", okURL)
		}
	}
	for _, badURL := range []string{
		"http://localhost:1@attacker.example/v1",
		"http://user:pass@localhost:8080/v1",
		"http://@localhost:8080/v1",
		`http://localhost\@attacker.example/v1`,
		"http://localhost:8080/v1?x=1",
		"http://localhost:8080/v1#frag",
		"http://attacker.example/v1",
	} {
		if IsLoopbackBaseURL(badURL) {
			t.Errorf("IsLoopbackBaseURL(%q) = true, want false", badURL)
		}
	}
}
