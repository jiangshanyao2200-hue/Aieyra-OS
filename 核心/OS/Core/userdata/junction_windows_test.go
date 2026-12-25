package userdata

import (
	"context"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"syscall"
	"testing"

	"github.com/aieyra/aieyra-os/contracts/storage"
)

// Directory junctions are available on ordinary NTFS desktops even when
// file symlinks are unavailable. Only operate on fresh test directories.
func testProfileJunction(t *testing.T, link, target string) {
	t.Helper()
	if _, err := os.Lstat(link); !os.IsNotExist(err) {
		t.Fatalf("test destination already exists: %v", err)
	}
	cmd := exec.Command("pwsh.exe", "-NoProfile", "-NonInteractive", "-Command",
		"New-Item -ItemType Junction -Path $env:TEST_PROFILE_MOUNT -Target $env:TEST_PROFILE_TARGET -ErrorAction Stop | Out-Null")
	cmd.SysProcAttr = &syscall.SysProcAttr{HideWindow: true}
	cmd.Env = append(os.Environ(), "TEST_PROFILE_MOUNT="+link, "TEST_PROFILE_TARGET="+target)
	if out, err := cmd.CombinedOutput(); err != nil {
		t.Fatalf("junction fixture: %v %s", err, out)
	}
	t.Cleanup(func() {
		if err := os.Remove(link); err != nil {
			t.Error(err)
		}
	})
	// Inspect the directory itself. Windows can deny traversal through an
	// untrusted mount point, independently of the product's own check.
	p, err := syscall.UTF16PtrFromString(link)
	if err != nil {
		t.Fatal(err)
	}
	flags, err := syscall.GetFileAttributes(p)
	const mask = syscall.FILE_ATTRIBUTE_REPARSE_POINT | syscall.FILE_ATTRIBUTE_DIRECTORY
	if err != nil || flags&mask != mask {
		t.Fatalf("junction attributes: %v %#x", err, flags)
	}
	if err := ordinary(link); err == nil {
		t.Error("profile guard accepted a directory junction")
	}
}

func TestWindowsProfileRejectsJunction(t *testing.T) {
	for _, nest := range []string{"", "new"} {
		t.Run("root-"+nest, func(t *testing.T) {
			link, target := filepath.Join(t.TempDir(), "资料 入口"), t.TempDir()
			testProfileJunction(t, link, target)
			if _, err := Init(filepath.Join(link, nest)); err == nil {
				t.Fatal("initialized profile through a junction")
			}
			entries, err := os.ReadDir(target)
			if err != nil || len(entries) > 0 {
				t.Fatalf("changed external directory: %v %v", entries, err)
			}
		})
	}
}

func TestWindowsMigrationRejectsJunction(t *testing.T) {
	for _, nest := range []string{"", "new"} {
		t.Run("root-"+nest, func(t *testing.T) {
			config, dest, files := migrationFixture(t)
			target := t.TempDir()
			testProfileJunction(t, dest, target)
			if _, err := migrate(context.Background(), config, filepath.Join(dest, nest), offlineHooks()); err == nil {
				t.Fatal("migrated through junction")
			}
			assertOriginals(t, files)
			entries, err := os.ReadDir(target)
			if err != nil || len(entries) > 0 {
				t.Fatalf("changes under redirected root: %v %v", entries, err)
			}
		})
	}
}

func TestWindowsMigrationRejectsNestedSourceJunction(t *testing.T) {
	config, dest, files := migrationFixture(t)
	target := t.TempDir()
	nested := filepath.Join(filepath.Dir(dest), "old", "Data", "extra", "挂载")
	testProfileJunction(t, nested, target)
	if err := os.WriteFile(filepath.Join(target, "outside"), []byte("stay"), 0600); err != nil {
		t.Fatal(err)
	}
	if _, err := migrate(context.Background(), config, dest, offlineHooks()); err == nil || !strings.Contains(err.Error(), "redirected path") {
		t.Fatalf("did not reject redirected source before descent: %v", err)
	}
	assertOriginals(t, files)
	if data, err := os.ReadFile(filepath.Join(target, "outside")); err != nil || string(data) != "stay" {
		t.Fatalf("external data changed: %q %v", data, err)
	}
}

func TestWindowsProfileRejectsRedirectedBindings(t *testing.T) {
	for _, name := range []string{"Data", "Config", storage.OwnerDirectory} {
		t.Run(name, func(t *testing.T) {
			root, target := t.TempDir(), t.TempDir()
			config := filepath.Join(root, "Config", "config.json")
			if name == storage.OwnerDirectory {
				p, err := Init(root)
				if err != nil {
					t.Fatal(err)
				}
				testProfileJunction(t, filepath.Join(root, name), target)
				if owners, err := storage.Owners(root); err == nil {
					t.Fatalf("listed redirected owners: %v", owners)
				}
				if release, err := storage.Enter(p.Config); err == nil {
					release()
					t.Fatal("created a redirected owner record")
				}
			} else {
				testProfileJunction(t, filepath.Join(root, name), target)
				if _, err := storage.Inspect(config); err == nil {
					t.Fatal("accepted a redirected legacy layout")
				}
				if _, err := preparePortable(root, func() (string, error) { t.Fatal("tried another location"); return "", nil }, writablePortable); err == nil {
					t.Fatal("opened a redirected portable installation")
				}
			}
			if items, err := os.ReadDir(target); err != nil || len(items) != 0 {
				t.Fatalf("touched external directory: %v, %v", items, err)
			}
		})
	}
}
