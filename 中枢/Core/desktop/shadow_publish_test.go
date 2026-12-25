package desktop

import (
	"os"
	"path/filepath"
	"runtime"
	"strings"
	"sync"
	"testing"
)

func TestShadowRejectConflictingPayload(t *testing.T) {
	dir := t.TempDir()
	source := filepath.Join(dir, "Aieyra OS.exe")
	cache := filepath.Join(dir, "Runtime")
	if err := os.WriteFile(source, []byte("wanted"), 0700); err != nil {
		t.Fatal(err)
	}
	if err := os.Mkdir(cache, 0700); err != nil {
		t.Fatal(err)
	}
	target := filepath.Join(cache, "aieyra-os-11111111aaaa1111.exe")
	if err := os.WriteFile(target, []byte("edited"), 0700); err != nil {
		t.Fatal(err)
	}
	if path, err := PrepareShadowExecutable(source, cache, "11111111aaaa1111"); err == nil || path != "" {
		t.Fatal("unexpectedly reused or replaced a different image")
	}
	raw, err := os.ReadFile(target)
	if err != nil || string(raw) != "edited" {
		t.Fatalf("local edit lost: %q %v", raw, err)
	}
}

func TestShadowConcurrentDifferentPayloads(t *testing.T) {
	dir := t.TempDir()
	cache := filepath.Join(dir, "Runtime")
	var sources [2]string
	for i, name := range []string{"A", "B"} {
		sources[i] = filepath.Join(dir, name+".exe")
		if err := os.WriteFile(sources[i], []byte(strings.Repeat(name, 8192)), 0700); err != nil {
			t.Fatal(err)
		}
	}
	var wg sync.WaitGroup
	start := make(chan struct{})
	var successes [12]bool
	for i := range successes {
		wg.Go(func() {
			<-start
			_, err := PrepareShadowExecutable(sources[i%2], cache, "11111111aaaa1111")
			successes[i] = err == nil
		})
	}
	close(start)
	wg.Wait()
	items, err := os.ReadDir(cache)
	if err != nil || len(items) != 1 || items[0].Name() != "aieyra-os-11111111aaaa1111.exe" {
		t.Fatalf("unexpected cache contents: %v %v", items, err)
	}
	data, err := os.ReadFile(filepath.Join(cache, items[0].Name()))
	if err != nil || len(data) != 8192 || data[0] != 'A' && data[0] != 'B' || string(data) != strings.Repeat(string(data[:1]), 8192) {
		t.Fatalf("incomplete image, read %d: %v", len(data), err)
	}
	for i, ok := range successes {
		if ok != (byte('A'+i%2) == data[0]) {
			t.Fatalf("conflicting callers accepted a shared tag: %v, final=%c", successes, data[0])
		}
	}
}

func TestShadowPreservesUnrelatedFiles(t *testing.T) {
	dir := t.TempDir()
	keep := []string{"aieyra-os-personal.exe", "aieyra-os-deadbeef.exe", "aieyra-os-2026-12-25.exe", "aieyra-os-stage-00001111.tmp"}
	for _, name := range append([]string{"Aieyra OS.exe"}, keep...) {
		if err := os.WriteFile(filepath.Join(dir, name), []byte("saved"), 0700); err != nil {
			t.Fatal(err)
		}
	}
	for _, tag := range []string{"11111111aaaa1111", strings.Repeat("b", 32)} {
		if _, err := PrepareShadowExecutable(filepath.Join(dir, "Aieyra OS.exe"), dir, tag); err != nil {
			t.Fatal(err)
		}
	}
	for _, name := range keep {
		if raw, err := os.ReadFile(filepath.Join(dir, name)); err != nil || string(raw) != "saved" {
			t.Fatalf("unrelated file %s removed: %q %v", name, raw, err)
		}
	}
}

func TestShadowHandoffProtectsUntilStartReturns(t *testing.T) {
	if runtime.GOOS != "windows" {
		t.Skip("Windows shadow handoff")
	}
	for _, outcome := range []error{nil, os.ErrInvalid} {
		dir := t.TempDir()
		source := filepath.Join(dir, "Aieyra OS.exe")
		if err := os.WriteFile(source, []byte("binary"), 0700); err != nil {
			t.Fatal(err)
		}
		const first = "11111111aaaa1111"
		second := strings.Repeat("b", 32)
		var held string
		_, err := prepareShadowExecutable(source, dir, first, func(path string) error {
			held = path
			if _, err := PrepareShadowExecutable(source, dir, second); err != nil {
				t.Fatal(err)
			}
			if got, err := os.ReadFile(path); err != nil || string(got) != "binary" {
				t.Fatalf("shadow pruned before start: %q %v", got, err)
			}
			return outcome
		})
		if err != outcome || held == "" {
			t.Fatalf("start result: %v, expected %v", err, outcome)
		}
		if _, err := PrepareShadowExecutable(source, dir, second); err != nil {
			t.Fatal(err)
		}
		if _, err := os.Stat(held); !os.IsNotExist(err) {
			t.Fatalf("reservation leaked after start result %v: %v", outcome, err)
		}
	}
}
