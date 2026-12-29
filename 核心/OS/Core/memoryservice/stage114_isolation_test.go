package memory

import "testing"

func TestFastMemoryAndTranscriptActionsEnforceProjectIsolation(t *testing.T) {
	s := pacTestStore(t)
	pacTestTranscript(t, s, "project:alpha", "alpha/s1", []Message{
		{Role: RoleUser, Content: "alpha private prompt"},
		{Role: RoleAssistant, Content: "alpha private reply"},
	})
	pacTestTranscript(t, s, "project:beta", "beta/s1", []Message{
		{Role: RoleUser, Content: "beta secret prompt"},
		{Role: RoleAssistant, Content: "beta secret reply"},
	})

	// Alpha transcript_pending & transcript_backlog must only see alpha/s1, never beta/s1.
	pendingAlpha := memoryCall(t, s, memoryRow{"action": "transcript_pending", "exclude_prefix": "cur/"}, "project:alpha", "test")
	if memString(pendingAlpha["key"]) != "alpha/s1" {
		t.Fatalf("expected alpha pending key alpha/s1, got %v", pendingAlpha["key"])
	}
	backlogAlpha := memoryCall(t, s, memoryRow{"action": "transcript_backlog", "exclude_prefix": "cur/"}, "project:alpha", "test")
	if memInt(backlogAlpha["rows"]) != 2 {
		t.Fatalf("expected alpha backlog=2 rows (isolated from beta), got %v", backlogAlpha["rows"])
	}

	// Alpha must NOT be able to skip or fast_append beta's transcript session.
	if _, err := s.Call(t.Context(), memoryRow{"action": "transcript_skip", "key": "beta/s1", "covered": 2}, "project:alpha", "test"); err == nil {
		t.Fatal("expected transcript_skip to reject cross-project session")
	}
	if _, err := s.Call(t.Context(), memoryRow{"action": "fast_append", "key": "beta/s1", "first_pos": 0, "last_pos": 1, "content": "hijack", "source": "compact"}, "project:alpha", "test"); err == nil {
		t.Fatal("expected fast_append to reject cross-project session")
	}

	// Beta appends its own segment; alpha must not see it in fast_snapshot or retire it in fast_organize.
	betaSeg := memoryCall(t, s, memoryRow{"action": "fast_append", "key": "beta/s1", "first_pos": 0, "last_pos": 1, "content": "beta confidential summary", "source": "compact"}, "project:beta", "test")
	alphaSnap := memoryCall(t, s, memoryRow{"action": "fast_snapshot"}, "project:alpha", "test")
	if segs := alphaSnap["segments"].([]memoryRow); len(segs) != 0 {
		t.Fatalf("expected alpha fast_snapshot to exclude beta segments, got %v", segs)
	}
	if _, err := s.Call(t.Context(), memoryRow{"action": "fast_organize", "retire": []any{betaSeg["id"]}}, "project:alpha", "test"); err == nil {
		t.Fatal("expected fast_organize to reject retiring cross-project segment")
	}

	// Beta sees its own segment and can retire it cleanly.
	betaSnap := memoryCall(t, s, memoryRow{"action": "fast_snapshot"}, "project:beta", "test")
	if segs := betaSnap["segments"].([]memoryRow); len(segs) != 1 {
		t.Fatalf("expected beta fast_snapshot to include its own segment, got %v", segs)
	}
	memoryCall(t, s, memoryRow{"action": "fast_organize", "retire": []any{betaSeg["id"]}}, "project:beta", "test")

	// Non-integer covered in transcript_skip must be rejected.
	if _, err := s.Call(t.Context(), memoryRow{"action": "transcript_skip", "key": "alpha/s1", "covered": "bad"}, "project:alpha", "test"); err == nil {
		t.Fatal("expected transcript_skip to reject non-integer covered")
	}
}
