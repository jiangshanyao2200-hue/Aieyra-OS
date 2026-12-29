package internallink

import "testing"

func TestStage138OriginValidAndMailboxStopped(t *testing.T) {
	validID := func(s string) bool { return s != "" }

	// Nil validID must return false rather than panicking.
	base := Origin{Scope: "s1", From: "a1", Generation: 1, Kind: "message", Hops: 1, TargetGeneration: 1}
	if base.Valid(nil, 1) {
		t.Fatal("Origin.Valid accepted nil validID")
	}
	// Negative TargetGeneration or ReplyGeneration must be rejected.
	if (Origin{Scope: "s1", From: "a1", Generation: 1, Kind: "message", Hops: 0, TargetGeneration: -1}).Valid(validID, 1) {
		t.Fatal("Origin.Valid accepted negative TargetGeneration")
	}
	if (Origin{Scope: "s1", From: "a1", Generation: 1, Kind: "result", Hops: 0, TargetGeneration: 1, ReplyGeneration: -2}).Valid(validID, 1) {
		t.Fatal("Origin.Valid accepted negative ReplyGeneration")
	}
	if !base.Valid(validID, 1) {
		t.Fatal("Origin.Valid rejected valid origin")
	}

	// Unstopped mailbox (StoppedThrough == 0) must NOT falsely stop omitted TargetGeneration == 0.
	unstopped := Mailbox{Actor: "eyra", Generation: 1, StoppedThrough: 0}
	if unstopped.Stopped(Origin{Kind: "message", TargetGeneration: 0}) {
		t.Fatal("unstopped mailbox falsely stopped origin with TargetGeneration == 0")
	}
	if unstopped.Stopped(Origin{Kind: "result", TargetGeneration: 0, ReplyGeneration: 0}) {
		t.Fatal("unstopped mailbox falsely stopped result with ReplyGeneration == 0")
	}

	// Negative ReplyGeneration on a result must fail closed (stopped), never fall back to TargetGeneration!
	stoppedAt2 := Mailbox{Actor: "eyra", Generation: 3, StoppedThrough: 2}
	if !stoppedAt2.Stopped(Origin{Kind: "result", TargetGeneration: 99, ReplyGeneration: -1}) {
		t.Fatal("negative ReplyGeneration bypassed StoppedThrough fence via TargetGeneration fallback")
	}
	if !unstopped.Stopped(Origin{Kind: "result", TargetGeneration: 1, ReplyGeneration: -1}) {
		t.Fatal("negative ReplyGeneration should always be treated as stopped")
	}
	if !stoppedAt2.Stopped(Origin{Kind: "message", TargetGeneration: 2}) {
		t.Fatal("TargetGeneration == StoppedThrough should be stopped")
	}
	if stoppedAt2.Stopped(Origin{Kind: "message", TargetGeneration: 3}) {
		t.Fatal("TargetGeneration > StoppedThrough should NOT be stopped")
	}
}
