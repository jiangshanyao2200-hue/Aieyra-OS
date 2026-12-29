package modules

import (
	"context"
	"fmt"
	"strings"
	"testing"
)

func TestWave100ValidScopeBlocksLoopbackPrivateLinkLocalCGNATAndLocalhost(t *testing.T) {
	for _, bad := range []string{
		"https://127.0.0.1",
		"https://127.0.0.1:8443",
		"https://localhost",
		"https://sub.localhost",
		"https://10.0.0.1",
		"https://172.16.0.1",
		"https://192.168.1.1",
		"https://169.254.169.254",
		"https://100.64.0.1",
		"https://0.0.0.0",
		"https://255.255.255.255",
		"https://[::1]",
		"https://[fe80::1]",
		"https://[fc00::1]",
		"https://[::ffff:127.0.0.1]",
		"https://[::ffff:169.254.169.254]",
	} {
		if validScope(Permission{Capability: "network.https", Scope: bad}) {
			t.Fatalf("expected restricted origin %q to be rejected", bad)
		}
	}
	for _, good := range []string{
		"https://api.example.com",
		"https://1.1.1.1",
		"https://[2606:4700:4700::1111]",
	} {
		if !validScope(Permission{Capability: "network.https", Scope: good}) {
			t.Fatalf("expected public origin %q to be accepted", good)
		}
	}
}

func TestWave100PackageCollectorEnforcesExactMaxFilesAndRejectsControlPath(t *testing.T) {
	if _, err := ReadSourceFile(context.Background(), `/tmp/bad`+"\n"+`file`, 1024); err == nil {
		t.Fatal("expected control-char source path to be rejected")
	}
	if _, err := ReadSourceFile(context.Background(), `\??\C:\Windows\win.ini`, 1024); err == nil {
		t.Fatal("expected NT \\??\\ source path to be rejected")
	}
	files, add := newPackageCollector(context.Background())
	for i := 0; i < MaxFiles; i++ {
		if err := add(fmt.Sprintf("f%04d.txt", i), strings.NewReader("x"), 1); err != nil {
			t.Fatalf("file %d failed unexpectedly: %v", i, err)
		}
	}
	if len(files) != MaxFiles {
		t.Fatalf("expected %d files, got %d", MaxFiles, len(files))
	}
	// The (MaxFiles + 1)-th file MUST be rejected (fixes off-by-one > vs >=).
	if err := add("overflow.txt", strings.NewReader("x"), 1); err == nil {
		t.Fatal("expected MaxFiles+1 entry to be rejected")
	}
}
