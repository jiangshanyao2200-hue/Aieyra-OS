// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Contracts/storage/AGENTS.md | ring 0
// Chains: module-local; query impact before editing
// Regions: MigrationBarrier; OwnerDirectory; Owner; ownerLease; ownerLeases; CheckAvailable; Enter; enterProfile; Owners
// Impact: python -B scripts/code-atlas.py show Contracts/storage/ownership.go
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

package storage

import (
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"io"
	"os"
	"path/filepath"
	"strings"
	"sync"
)

const MigrationBarrier = ".aieyra-migration.json"
const OwnerDirectory = ".aieyra-profile-owners"

type Owner struct {
	Schema int    `json:"schema"`
	PID    int    `json:"pid"`
	Config string `json:"config"`
}

type ownerLease struct {
	users int
	file  string
}

var ownerLeases = struct {
	sync.Mutex
	roots map[string]*ownerLease
}{roots: map[string]*ownerLease{}}

// CheckAvailable never interprets a partial migration as a legacy layout.
func CheckAvailable(root string) error {
	if err := CheckProfilePath(root); err != nil {
		return err
	}
	_, err := os.Lstat(filepath.Join(root, MigrationBarrier))
	if os.IsNotExist(err) {
		return nil
	}
	if err != nil {
		return err
	}
	return fmt.Errorf("profile migration requires recovery or selection of the destination configuration; original retained")
}

// Enter publishes ownership before the first filesystem effect. A migrator
// publishes its barrier before scanning owners. The second barrier check closes
// the race: either the new owner withdraws, or migration sees it and refuses.
// Records have unique names; only their owner removes them during normal use.
func Enter(config string) (func(), error) {
	p, err := Bind(config)
	if err != nil {
		return nil, err
	}
	return enterProfile(p)
}

func enterProfile(p Profile) (func(), error) {
	ownerLeases.Lock()
	defer ownerLeases.Unlock()
	if err := CheckAvailable(p.Root); err != nil {
		return nil, err
	}
	key := pathKey(p.Root)
	l := ownerLeases.roots[key]
	if l == nil {
		dir := filepath.Join(p.Root, OwnerDirectory)
		if err := CheckProfilePath(dir); err != nil {
			return nil, err
		}
		if err := os.MkdirAll(dir, 0700); err != nil {
			return nil, err
		}
		if err := CheckProfilePath(dir); err != nil {
			return nil, fmt.Errorf("profile owner directory is redirected")
		}
		var nonce [16]byte
		if _, err := rand.Read(nonce[:]); err != nil {
			return nil, err
		}
		name := fmt.Sprintf("%d-%s.json", os.Getpid(), hex.EncodeToString(nonce[:]))
		file := filepath.Join(dir, name)
		tmp := filepath.Join(dir, "."+name+".tmp")
		f, err := os.OpenFile(tmp, os.O_CREATE|os.O_EXCL|os.O_WRONLY, 0600)
		if err != nil {
			return nil, err
		}
		data, _ := json.Marshal(Owner{Schema: 1, PID: os.Getpid(), Config: p.Config})
		_, err = f.Write(data)
		if err == nil {
			err = f.Sync()
		}
		if closed := f.Close(); err == nil {
			err = closed
		}
		if err == nil {
			err = os.Rename(tmp, file)
		}
		if err == nil {
			err = CheckAvailable(p.Root)
		}
		if err != nil {
			_ = os.Remove(tmp)
			_ = os.Remove(file)
			return nil, err
		}
		l = &ownerLease{file: file}
		ownerLeases.roots[key] = l
	}
	l.users++
	var once sync.Once
	return func() {
		once.Do(func() {
			ownerLeases.Lock()
			defer ownerLeases.Unlock()
			l.users--
			if l.users == 0 {
				_ = os.Remove(l.file)
				delete(ownerLeases.roots, key)
			}
		})
	}, nil
}

// Owners does not delete stale records. Migration may ignore a dead PID only
// while holding its kernel owner lock and published barrier. Unknown state is
// an error, and a reused live PID conservatively retains ownership.
func Owners(root string) ([]Owner, error) {
	dir := filepath.Join(root, OwnerDirectory)
	if err := CheckProfilePath(dir); err != nil {
		return nil, err
	}
	entries, err := os.ReadDir(dir)
	if os.IsNotExist(err) {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}
	rootDir, err := os.OpenRoot(dir)
	if os.IsNotExist(err) {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}
	defer rootDir.Close()
	var out []Owner
	for _, e := range entries {
		if strings.HasPrefix(e.Name(), ".") {
			continue
		}
		file := filepath.Join(dir, e.Name())
		st, err := rootDir.Lstat(e.Name())
		if os.IsNotExist(err) {
			continue
		}
		if err != nil {
			return nil, err
		}
		if IsRedirectedEntry(file, st) || !st.Mode().IsRegular() || st.Size() > 4096 {
			return nil, fmt.Errorf("invalid profile owner record")
		}
		f, err := rootDir.Open(e.Name())
		if os.IsNotExist(err) {
			continue
		}
		if err != nil {
			return nil, err
		}
		opened, statErr := f.Stat()
		if statErr != nil || !opened.Mode().IsRegular() || !os.SameFile(st, opened) || opened.Size() > 4096 {
			_ = f.Close()
			return nil, fmt.Errorf("invalid profile owner record")
		}
		data, readErr := io.ReadAll(io.LimitReader(f, 4097))
		_ = f.Close()
		if readErr != nil {
			return nil, readErr
		}
		var o Owner
		if len(data) > 4096 || json.Unmarshal(data, &o) != nil || o.Schema != 1 || o.PID <= 0 || o.Config == "" {
			return nil, fmt.Errorf("incomplete profile owner record; retry after startup has settled")
		}
		if !ProcessAbsent(o.PID) {
			out = append(out, o)
		}
	}
	return out, nil
}
