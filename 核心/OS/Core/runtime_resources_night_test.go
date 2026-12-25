package CORE

import (
	"os"
	"path/filepath"
	"testing"
)

func TestRuntimeConfigResourceIsolation(t *testing.T) {
	root := t.TempDir()
	t.Setenv("AIEYRA_RESOURCE_ROOT", root)
	dir := filepath.Join(root, "Config")
	if err := os.Mkdir(dir, 0700); err != nil {
		t.Fatal(err)
	}
	put := func(value string) {
		t.Helper()
		if err := os.WriteFile(filepath.Join(dir, "默认设置.json"), []byte(value), 0600); err != nil {
			t.Fatal(err)
		}
	}
	for _, name := range []string{"../默认设置.json", filepath.Join(root, "默认设置.json"), ".", "默认设置.json"} {
		if _, err := configResource(name); err == nil {
			t.Fatal("unsafe or missing resource accepted", name)
		}
	}
	put("\xef\xbb\xbf" + `{"language":"zh-CN"}`)
	var first, second map[string]string
	if err := ReadRuntimeConfig("默认设置.json", &first); err != nil {
		t.Fatal(err)
	}
	first["language"] = "changed"
	if err := ReadRuntimeConfig("默认设置.json", &second); err != nil || second["language"] != "zh-CN" {
		t.Fatal("decoded map escaped", err)
	}
	if settings := Defaults(); settings.defaultsErr != nil {
		t.Fatal(settings.defaultsErr)
	}
	put("{")
	if Defaults().defaultsErr == nil {
		t.Fatal("malformed replacement silently reused a previous config")
	}
	put(`{"language":"en"}`)
	var fixed map[string]string
	if err := ReadRuntimeConfig("默认设置.json", &fixed); err != nil || fixed["language"] != "en" {
		t.Fatal("valid replacement not reloaded", err)
	}
}
