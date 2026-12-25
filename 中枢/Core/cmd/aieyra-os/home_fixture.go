package main

import (
	"bufio"
	"crypto/sha256"
	"encoding/json"
	"fmt"
	"os"
	"path/filepath"
	"strings"
	"time"

	core "github.com/aieyra/aieyra-os/CORE"
)

// Only called from --aidebug in the newly created disposable project.
// Both variants have the same last 20 turns and the same total archive bytes.
func seedHomeFixture(config, workdir, scene string) error {
	start := time.Now()
	sum := sha256.Sum256([]byte(filepath.Clean(workdir)))
	dir := filepath.Join(core.PrivatePaths(config).Context, "eyra", fmt.Sprintf("%x", sum[:12]))
	if err := os.MkdirAll(dir, 0700); err != nil {
		return err
	}
	const sid = "11111111111111111111111111111111"
	const previous = "22222222222222222222222222222222"
	const turns = 1500
	stamp := time.Date(2026, 1, 1, 10, 0, 0, 0, time.UTC)
	var recent []map[string]any
	var sizes []int64
	write := func(id string, first, last int) error {
		file, err := os.OpenFile(filepath.Join(dir, id+".jsonl"), os.O_WRONLY|os.O_CREATE|os.O_EXCL, 0600)
		if err != nil {
			return err
		}
		defer file.Close()
		buf := bufio.NewWriterSize(file, 128<<10)
		encoder := json.NewEncoder(buf)
		event := func(kind string, value any) error {
			stamp = stamp.Add(time.Second)
			return encoder.Encode(map[string]any{"kind": kind, "value": value, "at": stamp.Format(time.RFC3339)})
		}
		chunk := strings.Repeat("海风渐弱，沿着山脊的步道向东走。", 5)
		for i := first; i <= last; i++ {
			if err = event("meta", map[string]any{"workspace_generation": i, "workspace_agent": sid}); err != nil {
				return err
			}
			turn := fmt.Sprintf("%032x", i)
			for _, user := range []bool{true, false} {
				text := fmt.Sprintf("路线 %04d 从哪里出发？", i)
				role, from, to, mid := "user", "user", "matrix", turn
				if !user {
					role, from, to, mid = "assistant", "matrix", "user", fmt.Sprintf("%032x", i+turns)
					text = fmt.Sprintf("第 %04d 站，从灯塔下的石阶出发。", i)
					if i <= turns-20 {
						for j := 0; j < 32; j++ {
							if err = event("reply_delta", map[string]string{"content": chunk}); err != nil {
								return err
							}
						}
						text += strings.Repeat(chunk, 32)
					}
				}
				if err = event("message", map[string]string{"role": role, "content": text}); err != nil {
					return err
				}
				if i > turns-20 {
					m := map[string]any{"id": mid, "from": from, "to": to, "text": text, "generation": i, "at": stamp.Format(time.RFC3339), "state": "completed"}
					if !user {
						m["turn_id"] = turn
					}
					recent = append(recent, m)
				}
			}
		}
		if err = buf.Flush(); err != nil {
			return err
		}
		stat, err := file.Stat()
		if err != nil {
			return err
		}
		sizes = append(sizes, stat.Size())
		return nil
	}
	var versions []string
	first := 1
	if scene == "homearchive" {
		if err := write(previous, 1, turns-20); err != nil {
			return err
		}
		versions, first = []string{previous}, turns-19
	}
	if err := write(sid, first, turns); err != nil {
		return err
	}
	session := map[string]any{"id": sid, "archive": sid, "title": "沿海路线", "messages": recent, "versions": versions}
	catalog := map[string]any{"version": 1, "revision": 1, "active": sid, "sessions": []any{session}}
	data, err := json.Marshal(catalog)
	if err != nil {
		return err
	}
	if err = os.WriteFile(filepath.Join(dir, "sessions.json"), data, 0600); err != nil {
		return err
	}
	return os.Setenv("AIEYRA_HOME_SAMPLE", fmt.Sprintf("%s,%d,%d,%d", scene, time.Since(start).Milliseconds(), sizes[0], sizes[len(sizes)-1]))
}
