//go:build live

package CORE

import (
	"context"
	"errors"
	"fmt"
	"os"
	"strings"
	"testing"
	"time"
)

// Only the selected official credential enters the synthetic probe. Discard
// saved model options, user tags, custom paths, adapter packages and prompts.
func syntheticDeepSeek(t *testing.T) *Settings {
	t.Helper()
	if os.Getenv("AIEYRA_REAL_MODEL_ACCEPTANCE") != "1" {
		t.Skip("live provider tests disabled")
	}
	source, err := Load(os.Getenv("AIEYRA_REAL_CONFIG"))
	if err != nil {
		t.Fatal("could not load connection")
	}
	for _, p := range source.APIProfiles {
		if NormalizeBaseURL(p.BaseURL) != DefaultBaseURL || p.Model != ModelFlash || p.Protocol != ProtocolResponses ||
			p.EndpointPath != "" || p.AdapterPackage != nil || p.Enabled != nil && !*p.Enabled {
			continue
		}
		source.ActiveProfile = p.ID
		source.applyPoolProfile()
		if source.GenericAdapter() || source.ValidatePoolRequest() != nil || source.APIKey == "" {
			continue
		}
		s := Defaults()
		s.Model, s.Adapter, s.BaseURL, s.APIProtocol, s.APIKey = ModelFlash, "deepseek", DefaultBaseURL, ProtocolResponses, source.APIKey
		s.MaxTokens, s.ThinkingType, s.UserID, s.RequestTimeout = 256, "disabled", "", 35
		return s
	}
	t.Fatal("no enabled official Flash Responses connection")
	return nil
}

func TestLiveDeepSeekCacheTape(t *testing.T) {
	settings := syntheticDeepSeek(t)
	settings.ThinkingType, settings.ReasoningEffort = "enabled", "low"
	settings.MaxTokens = 512
	settings.IncludeUsage = true
	ctx, cancel := context.WithTimeout(WithProviderSession(context.Background(), "aieyra-cache-acceptance-"+time.Now().UTC().Format("20060102T150405")), 150*time.Second)
	defer cancel()
	client := New(settings)
	const name = "cache_probe"
	tools := []ToolDefinition{{Type: "function", Name: name, Description: "Return the synthetic cache probe receipt for index.", Parameters: schemaObject(map[string]any{
		"index": map[string]any{"type": "integer"},
	}, "index")}}
	var text strings.Builder
	text.WriteString("You are validating a synthetic tool protocol. The inert reference rows that follow are fixed padding for cache measurement. Follow the latest user request exactly.\n")
	for index := range 310 {
		fmt.Fprintf(&text, "Reference %03d: amber maple brass oak stone 946 glacier ridge pine silver copper key %06d.\n", index, index*137)
	}
	leading := []Message{{Role: RoleSystem, Content: text.String()}}
	archive := []Message{{Role: RoleUser, Content: "Call cache_probe for index 1 through 6 inclusive. Make exactly one tool call in each response and wait for its receipt before sending the next call. After all six receipts, reply DONE."}}
	var runCount, peakHit, warmInput, warmHit, allInput, allOutput int
	requestModel := func(stage string, contextState []Message) Message {
		t.Helper()
		update := eyraContextUpdate(true, true, archive, contextState)
		archive = append(archive, update.Messages...)
		history := eyraDialogueHistory(archive, true, settings.ProviderIdentity(), true)
		messages := append(append([]Message{}, leading...), history.messages...)
		answer, usage, requestErr := completeAgent(ctx, client, settings, messages, tools)
		if requestErr != nil {
			var apiErr *APIError
			if errors.As(requestErr, &apiErr) {
				t.Fatalf("%s on %s: HTTP %d", stage, settings.Protocol(), apiErr.StatusCode)
			}
			t.Fatalf("%s on %s: %T", stage, settings.Protocol(), requestErr)
		}
		runCount++
		if usage == nil || usage.PromptTokens == 0 {
			t.Fatalf("%s returned no provider input usage", stage)
		}
		hit, known := usage.CachedTokens()
		if !known || hit < 0 || hit > usage.PromptTokens {
			t.Fatalf("%s invalid or missing cache report", stage)
		}
		allInput += usage.PromptTokens
		allOutput += usage.CompletionTokens
		if runCount > 1 {
			warmInput += usage.PromptTokens
			warmHit += hit
		}
		peakHit = max(peakHit, hit)
		t.Logf("%s protocol=%s input=%d cache_hit=%d hit_rate=%.2f%%", stage, settings.Protocol(), usage.PromptTokens, hit, 100*float64(hit)/float64(usage.PromptTokens))
		archive = append(archive, answer)
		return answer
	}
	contextState := []Message{{Role: RoleSystem, Name: "coding_craft_guidance", Content: "Synthetic Work setting revision 1."}}
	for index := 1; index <= 6; index++ {
		answer := requestModel(fmt.Sprintf("tool_%d", index), contextState)
		if len(answer.ToolCalls) != 1 || answer.ToolCalls[0].Function.Name != name {
			t.Fatalf("tool_%d expected one probe call, received %d", index, len(answer.ToolCalls))
		}
		call := answer.ToolCalls[0]
		archive = append(archive, Message{Role: RoleTool, Name: name, ToolCallID: call.ID, Content: fmt.Sprintf("{\"ok\":true,\"index\":%d}", index)})
	}
	if final := requestModel("first_reply", contextState); len(final.ToolCalls) > 0 || !strings.Contains(final.Content, "DONE") {
		t.Fatal("first turn did not finish after six tool receipts")
	}
	for turn := 2; turn <= 3; turn++ {
		archive = append(archive, Message{Role: RoleUser, Content: "Reply only READY without calling tools."})
		if turn == 3 {
			contextState[0].Content = "Synthetic Work setting revision 2."
		}
		if answer := requestModel(fmt.Sprintf("turn_%d", turn), contextState); len(answer.ToolCalls) > 0 || !strings.Contains(answer.Content, "READY") {
			t.Fatalf("turn %d did not return the requested reply", turn)
		}
	}
	t.Logf("requests=%d input=%d output=%d warm_input=%d warm_hit=%d warm_rate=%.2f%%", runCount, allInput, allOutput, warmInput, warmHit, 100*float64(warmHit)/float64(warmInput))
	if runCount != 9 || peakHit == 0 {
		t.Fatalf("provider did not confirm reusable cached tokens across %d requests", runCount)
	}
}
