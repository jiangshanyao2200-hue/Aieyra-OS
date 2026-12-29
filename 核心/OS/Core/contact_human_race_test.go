// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Core/AGENTS.md | ring 0
// Chains: module-local; query impact before editing
// Regions: TestContactHumanDeletionPending; TestContactHumanDeletionPendingReplay; deletionAfterContactSnapshot; TestContactDeleteStaleAdmission
// Impact: python -B scripts/code-atlas.py show Core/contact_human_race_test.go
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

package CORE

import (
	"context"
	"encoding/json"
	"net/http"
	"os"
	"path/filepath"
	"testing"
	"time"
)

func TestContactHumanDeletionPending(t *testing.T) {
	m, r, requests := waitingHuman(t)
	// Durable state between the deletion intent and CancelGeneration, also
	// reachable after a process restart at that boundary.
	m.mu.Lock()
	j := m.jobs[r.ID]
	j.record.Spec.Kind = "conversation"
	j.record.DeletionPending = true
	err := m.saveLocked(j)
	m.mu.Unlock()
	if err != nil {
		t.Fatal(err)
	}
	m.Close()
	m, err = NewAgentManager(m.config, testMatrixOwner, nil)
	if err != nil {
		t.Fatal(err)
	}
	defer m.Close()
	m.mu.Lock()
	j = m.jobs[r.ID]
	done := j.done
	pending := j.record.DeletionPending
	m.mu.Unlock()
	if !pending {
		t.Fatal("restart lost the deletion marker")
	}
	h := &WorkspaceHost{config: m.config, conversations: m}
	var payload map[string]any
	if err := json.Unmarshal(rawJSON(humanTestReply(r)), &payload); err != nil {
		t.Fatal(err)
	}
	payload["action"], payload["id"] = "human_reply", r.ID
	if _, err := h.conversationCall(context.Background(), rawJSON(payload)); err == nil {
		t.Error("decision accepted after durable deletion intent")
	}
	m.mu.Lock()
	replaced := j.done != done
	m.mu.Unlock()
	after, err := m.Wait(context.Background(), m.owner, r.ID, 5000)
	if err != nil || replaced || after.State != "waiting_user" || after.HumanRequests[0].DecisionID != "" || requests.Load() != 2 {
		t.Fatalf("reply mutated pending deletion: done replaced=%t state=%s requests=%d err=%v", replaced, after.State, requests.Load(), err)
	}
	if _, err := m.deleteContactSession(context.Background(), r.ID, "retry-delete"); err != nil {
		t.Fatal(err)
	}
}

func TestContactHumanDeletionPendingReplay(t *testing.T) {
	m, r, requests := waitingHuman(t)
	p := humanTestReply(r)
	if _, err := m.ReplyHuman(m.owner, p); err != nil {
		t.Fatal(err)
	}
	if after, err := m.Wait(context.Background(), m.owner, r.ID, 5000); err != nil || after.State != "completed" {
		t.Fatal("human decision failed", err)
	}
	m.mu.Lock()
	j := m.jobs[r.ID]
	j.record.DeletionPending = true
	err := m.saveLocked(j)
	m.mu.Unlock()
	if err != nil {
		t.Fatal(err)
	}
	reply, err := m.ReplyHuman(m.owner, p)
	if err != nil || reply.DecisionID != p.RequestID || reply.State != "resolved" || requests.Load() != 3 {
		t.Fatal("replay did not return the original receipt", err)
	}
}

func deletionAfterContactSnapshot(t *testing.T, m *AgentManager, id string, advance func()) {
	t.Helper()
	// A legacy contact without defaults forces deleteContactSession to commit
	// them after reading the target, before it takes the group exclusion lock.
	path := filepath.Join(m.contactDir(), id+".json")
	if _, err := os.Stat(path); !os.IsNotExist(err) {
		t.Fatal("expected a legacy contact without defaults", err)
	}
	result := make(chan error, 1)
	func() {
		conversationGroupsMu.Lock()
		defer conversationGroupsMu.Unlock()
		go func() {
			_, err := m.deleteContactSession(context.Background(), id, "delete")
			result <- err
		}()
		deadline := time.Now().Add(5 * time.Second)
		for {
			if _, err := os.Stat(path); err == nil {
				break
			} else if !os.IsNotExist(err) || time.Now().After(deadline) {
				t.Fatal("deletion did not reach snapshot barrier", err)
			}
			time.Sleep(time.Millisecond)
		}
		advance()
	}()
	select {
	case err := <-result:
		if err == nil {
			t.Fatal("stale deletion discarded a newly admitted turn")
		}
	case <-time.After(10 * time.Second):
		t.Fatal("deletion did not finish")
	}
	after, err := m.Status(m.owner, id)
	if err != nil || after.DeletionPending || after.LinkCancelled {
		t.Fatal("new activity was cancelled or fenced", err)
	}
	if _, err := os.Stat(filepath.Join(m.dir, id+".json")); err != nil {
		t.Fatal("new record lost", err)
	}
}

func TestContactDeleteStaleAdmission(t *testing.T) {
	t.Run("new generation", func(t *testing.T) {
		base, dir := matrixTestManager(t, func(w http.ResponseWriter, _ *http.Request) {
			fixtureAnswer(w, "contact", "delivered", nil)
		})
		h := NewWorkspaceHost(base.config, "", " ")
		t.Cleanup(h.Close)
		m, err := h.conversationManager()
		if err != nil {
			t.Fatal(err)
		}
		r, err := m.Create(conversationPermissions(context.Background()), m.owner, AgentSpec{Kind: "conversation", RequestID: "legacy-chat", Title: "fixture", ModelID: "local-model", Workdir: dir})
		if err != nil {
			t.Fatal(err)
		}
		deletionAfterContactSnapshot(t, m, r.ID, func() {
			next, err := m.SendGeneration(m.owner, r.ID, "next", "next message", r.Generation)
			if err != nil || next.Generation != r.Generation+1 {
				t.Fatal("new generation not admitted", err)
			}
		})
		after, err := m.Wait(context.Background(), m.owner, r.ID, 5000)
		if err != nil || after.State != "completed" || after.Turns["next"] != "next message" {
			t.Fatal("new generation did not complete", after.State, err)
		}
		if _, err := m.deleteContactSession(context.Background(), r.ID, "confirmed"); err != nil {
			t.Fatal(err)
		}
	})
	for _, action := range []string{"queue", "reply"} {
		t.Run(action, func(t *testing.T) {
			m, r, _ := waitingHuman(t)
			m.mu.Lock()
			m.jobs[r.ID].record.Spec.Kind = "conversation"
			m.mu.Unlock()
			deletionAfterContactSnapshot(t, m, r.ID, func() {
				if action == "queue" {
					next, err := m.SendGeneration(m.owner, r.ID, "next", "queue this", r.Generation)
					if err != nil || next.Generation != r.Generation || len(next.PendingMessages) != 1 {
						t.Fatal("same-generation input not admitted", err)
					}
				} else if _, err := m.ReplyHuman(m.owner, humanTestReply(r)); err != nil {
					t.Fatal("human reply not admitted", err)
				}
			})
			after, err := m.Wait(context.Background(), m.owner, r.ID, 5000)
			if err != nil || after.Generation != r.Generation {
				t.Fatal("wrong generation", err)
			}
			if action == "queue" && (after.Turns["next"] != "queue this" || len(after.PendingMessages) != 1) {
				t.Fatal("queued message lost")
			}
			if action == "reply" && after.HumanRequests[0].State != "resolved" {
				t.Fatal("human decision lost", after.State)
			}
		})
	}
}
