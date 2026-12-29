package images

import (
	"testing"
)

func TestWave97NewGeneratorRejectsPlaintextRemoteHTTPAndAllowsLoopback(t *testing.T) {
	inspect := func([]byte) (string, error) { return "png", nil }
	// Non-loopback plaintext HTTP must be rejected to prevent cleartext Bearer key exposure.
	for _, badURL := range []string{
		"http://api.example.invalid/v1",
		"http://192.0.2.10/v1",
		"http://169.254.169.254/latest",
	} {
		if _, err := NewGenerator(badURL, "sk-secret", nil, inspect); err == nil {
			t.Fatalf("expected plaintext non-loopback URL %q to be rejected", badURL)
		}
	}
	// Loopback HTTP and remote HTTPS remain accepted.
	for _, okURL := range []string{
		"http://127.0.0.1:18080/v1",
		"http://localhost:18080/v1",
		"http://[::1]:18080/v1",
		"https://api.example.invalid/v1",
	} {
		if _, err := NewGenerator(okURL, "sk-secret", nil, inspect); err != nil {
			t.Fatalf("expected valid URL %q to succeed, got %v", okURL, err)
		}
	}
}
