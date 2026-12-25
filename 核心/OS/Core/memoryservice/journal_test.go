// AI-CHAIN: os.matrix-library -> core.rpc | Local date and scope boundaries in a synthetic memory store. | eyra | eyra.chat
package memory

import (
	"context"
	"fmt"
	"path/filepath"
	"strings"
	"testing"
	"time"
)

func TestJournalCalendar(t *testing.T) {
	ctx := context.Background()
	midnight := time.Date(2026, 12, 21, 0, 0, 0, 0, time.Local)
	now := midnight.UnixMilli() - 1
	s := nativeMemory(t, filepath.Join(t.TempDir(), "calendar.sqlite"), &now, now)
	const project = "project:home"
	record := func(p, title string) any {
		return memoryCall(t, s, memoryRow{"action": "record", "title": title, "kind": "episode", "content": "private-body"}, p, "home")["record"].(memoryRow)["id"]
	}
	record("project:other", "wrong-project")
	record("global", "shared-note")
	now++
	id := record(project, "today")
	packet := memoryRow{"id": "daily-root", "scope": project, "kind": "stage", "title": "chapter", "content": "packet-body", "keywords": "", "level": 0, "created": now, "first_at": now, "last_at": now, "source": "test", "session": "home", "first_pos": 0, "last_pos": 1, "active": 1, "digest": "test"}
	if err := s.pacInsert(ctx, s.db, packet); err != nil {
		t.Fatal(err)
	}
	calendar := func(cursor string) []memoryRow {
		return memoryCall(t, s, memoryRow{"action": "journal_calendar", "cursor": cursor}, project, "home")["days"].([]memoryRow)
	}
	days := calendar("")
	body := fmt.Sprint(days)
	if len(days) != 2 || days[0]["date"] != "2026-12-21" || days[1]["date"] != "2026-12-20" || !strings.Contains(body, "shared-note") || !strings.Contains(body, "chapter") || !strings.Contains(body, "today") || strings.Contains(body, "-body") || strings.Contains(body, "wrong-project") {
		t.Fatal(body)
	}
	if rows := calendar("2026-12-20"); len(rows) != 1 || strings.Contains(fmt.Sprint(rows), "today") {
		t.Fatal(rows)
	}
	if _, err := s.Call(ctx, memoryRow{"action": "journal_calendar", "cursor": "12-21"}, project, "home"); err == nil {
		t.Fatal("invalid date accepted")
	}
	memoryCall(t, s, memoryRow{"action": "forget", "id": id, "expected_revision": 1}, project, "home")
	if strings.Contains(fmt.Sprint(calendar("")), "today") {
		t.Fatal("deleted heading visible")
	}
	for i := 0; i < 6; i++ {
		record(project, fmt.Sprint(i))
	}
	if day := calendar("")[0]; day["more"] != true || len(day["items"].([]memoryRow)) != 4 {
		t.Fatal(day)
	}
}
