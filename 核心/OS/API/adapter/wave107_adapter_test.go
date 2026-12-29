package adapter

import (
	"strings"
	"testing"
)

func TestWave107AdapterRejectsDuplicateKeysExtraAuthHeadersAndRemotePlainHTTP(t *testing.T) {
	dup := []byte(`{"schema":"aieyra.api/1","protocol":"responses","protocol":"chat_completions"}`)
	if _, err := Decode(dup); err == nil || !strings.Contains(err.Error(), "duplicate") {
		t.Fatalf("Decode accepted duplicate JSON key: err=%v", err)
	}

	for _, hdr := range []string{"x-auth-token", "x-authorization", "x-access-token", "x-real-ip", "x-client-ip", "x-forwarded", "x-custom-ip-authorization"} {
		d := example()
		d.Headers = map[string]string{hdr: "bad"}
		if err := d.Validate(); err == nil {
			t.Fatalf("Validate accepted sensitive header %q", hdr)
		}
	}

	d := example()
	if _, _, _, err := d.Prepare("http://api.example.com/v1", "responses", "logical", false, map[string]any{}); err == nil {
		t.Fatal("Prepare accepted remote plaintext HTTP base URL")
	}
	// Counterexample: loopback HTTP and remote HTTPS remain permitted
	for _, okBase := range []string{"http://127.0.0.1:18080/v1", "http://localhost:8080/v1", "https://api.example.com/v1"} {
		if _, _, _, err := d.Prepare(okBase, "responses", "logical", false, map[string]any{}); err != nil {
			t.Fatalf("Prepare rejected valid base URL %q: %v", okBase, err)
		}
	}
}
