//go:build live

package CORE

import (
	"context"
	"crypto/rand"
	"encoding/json"
	"fmt"
	"os"
	"reflect"
	"strings"
	"sync/atomic"
	"testing"
	"time"
)

// Synthetic fixture calls only. Never attach Home's prompt or workspace. The
// local loopback stub controls every executable command in this test.
func TestLiveDeepSeekDispatch(t *testing.T) {
	if os.Getenv("AIEYRA_ACCEPTANCE_EDITION") != "Research" {
		t.Skip("synthetic dispatch test requires the research fixture")
	}
	s := syntheticDeepSeek(t)
	client := New(s)
	ctx, cancel := context.WithTimeout(context.Background(), 45*time.Second)
	defer cancel()
	var count atomic.Int32
	verifyExecutorDispatch(t, func(args map[string]any) (ToolCall, error) {
		if count.Add(1) > 2 {
			return ToolCall{}, fmt.Errorf("unexpected dispatch retry")
		}
		def := executorDispatchDefinition()
		def.Description = "Controlled dispatch fixture. Use exactly the arguments provided."
		text := "Call delegate_task once with this exact JSON, including all values without translation. Do not add fields: " + string(rawJSON(args))
		reply, usage, err := completeAgent(ctx, client, s, []Message{{Role: RoleUser, Content: text}}, []ToolDefinition{def})
		if err != nil || usage == nil || len(reply.ToolCalls) != 1 {
			return ToolCall{}, fmt.Errorf("invalid response (%T)", err)
		}
		c := reply.ToolCalls[0]
		var actual, expected any
		if c.ID == "" || c.Function.Name != "delegate_task" || json.Unmarshal([]byte(c.Function.Arguments), &actual) != nil || json.Unmarshal(rawJSON(args), &expected) != nil || !reflect.DeepEqual(actual, expected) {
			return ToolCall{}, fmt.Errorf("unexpected parameters blocked")
		}
		c.Function.Arguments = string(rawJSON(actual))
		return c, nil
	})
	if count.Load() != 2 {
		t.Fatal("dispatch and receipt must each run exactly once")
	}
	t.Log("official call arguments, isolated dispatch, terminal receipt and program result passed")
}

func TestLiveDeepSeekHandoff(t *testing.T) {
	s := syntheticDeepSeek(t)
	ctx, cancel := context.WithTimeout(context.Background(), 80*time.Second)
	defer cancel()
	var b [4]byte
	if _, err := rand.Read(b[:]); err != nil {
		t.Fatal(err)
	}
	token := fmt.Sprintf("K%02d%02d%02d", b[0]%100, b[1]%100, b[2]%100)
	s.IncludeUsage = true
	var history []Message
	for i, step := range []struct{ model, wire, base string }{
		{ModelFlash, ProtocolResponses, DefaultBaseURL},
		{ModelV4Pro, ProtocolResponses, DefaultBaseURL},
		{ModelFlash, ProtocolChat, DefaultBaseURL},
		{ModelV4Pro, ProtocolChat, DefaultBaseURL},
		{ModelFlash, ProtocolMessages, DefaultBaseURL},
		{ModelV4Pro, ProtocolMessages, DefaultBaseURL},
		{ModelFlash, ProtocolResponses, DefaultBaseURL},
	} {
		s.Model, s.APIProtocol, s.BaseURL = step.model, step.wire, step.base
		question := "Repeat only the reference code from my first message."
		if i == 0 {
			question = "Reply with only the reference code between the tags. <code>" + token + "</code>"
		}
		history = append(history, Message{Role: RoleUser, Content: question})
		answer, usage, err := completeAgent(ctx, New(s), s, history, nil)
		if err != nil || usage == nil || len(answer.ToolCalls) != 0 || strings.TrimSpace(answer.Content) != token {
			if err != nil {
				t.Logf("diagnostic %.150s", redactSecretEncodings(err.Error(), []string{s.APIKey}))
			}
			t.Fatalf("handoff step %d %s %s failed (%T): usage=%t calls=%d chars=%d containsExactToken=%t", i+1, step.model, step.wire, err, usage != nil, len(answer.ToolCalls), len(answer.Content), strings.Contains(answer.Content, token))
		}
		history = append(history, answer)
		t.Logf("step %d %s %s input=%d output=%d", i+1, step.model, step.wire, usage.PromptTokens, usage.CompletionTokens)
	}
}
