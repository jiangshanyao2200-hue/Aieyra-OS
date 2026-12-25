package request_test

import (
	"encoding/json"
	"strings"
	"testing"

	"github.com/aieyra/aieyra-os/api/request"
	"github.com/aieyra/aieyra-os/contracts/protocol"
)

func TestResponsesGPTParallelToolsSchemaAndEncryptedReasoning(t *testing.T) {
	tools := []protocol.ToolDefinition{
		{
			Type:        "function",
			Name:        "search",
			Description: "search files",
			Parameters: map[string]any{
				"type":     "object",
				"required": nil,
				"properties": map[string]any{
					"pattern": map[string]any{"type": "string", "pattern": "^(?!node_modules).*$"},
				},
			},
		},
		{
			Type:        "function",
			Name:        "noop",
			Description: "no params",
		},
	}

	// Reasoning GPT model: gets encrypted_content + parallel_tool_calls + sanitized schema.
	p := request.Profile{Model: "gpt-6.3-astra", Protocol: request.ProtocolResponses, Provider: "openai", Generic: true}
	r := request.BuildResponses(p, []protocol.Message{{Role: "user", Content: "hi"}}, true, tools, nil)
	body := wire(t, r)
	if body["parallel_tool_calls"] != true {
		t.Fatalf("expected parallel_tool_calls=true, got %#v", body["parallel_tool_calls"])
	}
	inc, _ := body["include"].([]any)
	hasEncrypted := false
	for _, item := range inc {
		if item == "reasoning.encrypted_content" {
			hasEncrypted = true
		}
	}
	if !hasEncrypted {
		t.Fatalf("expected reasoning.encrypted_content in include for gpt-6.3-astra, got %#v", inc)
	}
	wireTools := body["tools"].([]any)
	// Sorted alphabetically: noop, search
	noopSchema := wireTools[0].(map[string]any)["parameters"].(map[string]any)
	if noopSchema["type"] != "object" {
		t.Fatalf("nil schema must default to object: %#v", noopSchema)
	}
	if _, ok := noopSchema["properties"].(map[string]any); !ok {
		t.Fatalf("nil schema must include empty properties map: %#v", noopSchema)
	}
	searchSchema := wireTools[1].(map[string]any)["parameters"].(map[string]any)
	if _, hasNullReq := searchSchema["required"]; hasNullReq {
		t.Fatalf("null required must be stripped: %#v", searchSchema)
	}
	patField := searchSchema["properties"].(map[string]any)["pattern"].(map[string]any)
	if _, hasLookaround := patField["pattern"]; hasLookaround {
		t.Fatalf("regex lookaround pattern must be stripped: %#v", patField)
	}

	// Non-reasoning legacy GPT model: omits reasoning.encrypted_content, keeps parallel_tool_calls.
	pLegacy := request.Profile{Model: "gpt-4o", Protocol: request.ProtocolResponses, Provider: "openai", Generic: true}
	rLegacy := request.BuildResponses(pLegacy, []protocol.Message{{Role: "user", Content: "hi"}}, true, tools, nil)
	legacyBody := wire(t, rLegacy)
	if _, hasInc := legacyBody["include"]; hasInc {
		t.Fatalf("gpt-4o must not request reasoning.encrypted_content: %#v", legacyBody["include"])
	}
	if legacyBody["parallel_tool_calls"] != true {
		t.Fatalf("gpt-4o with tools should set parallel_tool_calls=true, got %#v", legacyBody["parallel_tool_calls"])
	}

	// Explicit Extra parallel_tool_calls=false must be preserved.
	pOverride := request.Profile{
		Model:    "gpt-5.4",
		Protocol: request.ProtocolResponses,
		Provider: "openai",
		Generic:  true,
		Extra:    map[string]any{"parallel_tool_calls": false},
	}
	rOverride := request.BuildResponses(pOverride, []protocol.Message{{Role: "user", Content: "hi"}}, true, tools, nil)
	overrideBody := wire(t, rOverride)
	if overrideBody["parallel_tool_calls"] != false {
		t.Fatalf("explicit parallel_tool_calls=false overridden: %#v", overrideBody["parallel_tool_calls"])
	}
}

func TestResponsesImageDetailOmittedWhenDisabled(t *testing.T) {
	resolve := func(m protocol.Message) []request.Image {
		if len(m.Images) == 0 {
			return nil
		}
		return []request.Image{{DataURL: "data:image/png;base64,AAAA", Detail: "low"}}
	}
	msgs := []protocol.Message{{Role: "user", Content: "describe", Images: []protocol.ImageAttachment{{Name: "a.png"}}}}

	// ImageDetail=false: must omit "detail" key on input_image.
	pNoDetail := request.Profile{Model: "gpt-5.4", Protocol: request.ProtocolResponses, Provider: "openai", Generic: true, SupportsImages: true, ImageDetail: false}
	rNoDetail := request.BuildResponses(pNoDetail, msgs, false, nil, resolve)
	bNoDetail, err := json.Marshal(rNoDetail)
	if err != nil {
		t.Fatal(err)
	}
	if strings.Contains(string(bNoDetail), `"detail"`) {
		t.Fatalf("input_image must omit detail when ImageDetail=false: %s", string(bNoDetail))
	}

	// ImageDetail=true: includes "detail":"low".
	pDetail := pNoDetail
	pDetail.ImageDetail = true
	rDetail := request.BuildResponses(pDetail, msgs, false, nil, resolve)
	bDetail, err := json.Marshal(rDetail)
	if err != nil {
		t.Fatal(err)
	}
	if !strings.Contains(string(bDetail), `"detail":"low"`) {
		t.Fatalf("input_image must include detail when ImageDetail=true: %s", string(bDetail))
	}
}

func TestGoogleNativeImagesUserAndToolInlineData(t *testing.T) {
	resolve := func(m protocol.Message) []request.Image {
		out := make([]request.Image, 0, len(m.Images))
		for _, img := range m.Images {
			out = append(out, request.Image{DataURL: "data:image/png;base64,DATA_" + img.Name, Label: img.Name})
		}
		return out
	}
	p := request.Profile{Model: "gemini-3.1-pro", Protocol: request.ProtocolGoogle, Provider: "google", Generic: true, SupportsImages: true}
	msgs := []protocol.Message{
		{Role: "user", Content: "check screenshot", Images: []protocol.ImageAttachment{{Name: "user"}}},
		{Role: "assistant", ToolCalls: []protocol.ToolCall{{ID: "call_1", Function: protocol.FunctionCall{Name: "view_image", Arguments: `{}`}}}},
		{Role: "tool", ToolCallID: "call_1", Name: "view_image", Content: `{"ok":true}`, Images: []protocol.ImageAttachment{{Name: "tool"}}},
	}
	body := request.BuildNativeWithImages(p, msgs, true, nil, resolve)
	raw, err := json.Marshal(body)
	if err != nil {
		t.Fatal(err)
	}
	text := string(raw)
	if strings.Contains(text, "Stored images omitted") {
		t.Fatalf("google native request must emit inlineData instead of omission placeholder: %s", text)
	}
	if !strings.Contains(text, `"inlineData":{"data":"DATA_user","mimeType":"image/png"}`) {
		t.Fatalf("missing user inlineData image: %s", text)
	}
	if !strings.Contains(text, `"inlineData":{"data":"DATA_tool","mimeType":"image/png"}`) {
		t.Fatalf("missing tool inlineData image: %s", text)
	}
}

func TestGoogleSchemaSanitizationComprehensive(t *testing.T) {
	p := request.Profile{Model: "gemini-3.1-pro", Protocol: request.ProtocolGoogle, Provider: "google", Generic: true}
	rawParams := json.RawMessage(`{
		"$schema": "http://json-schema.org/draft-07/schema#",
		"$id": "urn:example",
		"type": "object",
		"additionalProperties": false,
		"strict": true,
		"required": null,
		"properties": {
			"mode": {"const": "fast", "deprecated": true, "examples": ["fast"], "$comment": "internal"},
			"note": {"type": ["string", "null"], "pattern": "^(?!bad).*$"},
			"mapField": {"type": "object", "patternProperties": {"^x-": {"type": "string"}}}
		}
	}`)
	tools := []protocol.ToolDefinition{
		{Type: "function", Name: "complex", Parameters: rawParams},
		{Type: "function", Name: "go_nullable", Parameters: map[string]any{
			"type": "object",
			"properties": map[string]any{
				"opt": map[string]any{"type": []string{"integer", "null"}},
			},
		}},
		{Type: "function", Name: "empty_params"},
	}
	body := request.BuildNative(p, []protocol.Message{{Role: "user", Content: "hi"}}, true, tools)
	decls := body["tools"].([]any)[0].(map[string]any)["functionDeclarations"].([]any)

	// Sorted: complex, empty_params, go_nullable
	complexSchema := decls[0].(map[string]any)["parametersJsonSchema"].(map[string]any)
	for _, forbidden := range []string{"$schema", "$id", "additionalProperties", "strict", "required"} {
		if _, exists := complexSchema[forbidden]; exists {
			t.Fatalf("complex schema must strip %q: %#v", forbidden, complexSchema)
		}
	}
	props := complexSchema["properties"].(map[string]any)
	mode := props["mode"].(map[string]any)
	if _, hasConst := mode["const"]; hasConst {
		t.Fatalf("const must be converted to enum: %#v", mode)
	}
	if enum, _ := mode["enum"].([]any); len(enum) != 1 || enum[0] != "fast" {
		t.Fatalf("expected enum=[fast], got %#v", mode)
	}
	for _, forbidden := range []string{"deprecated", "examples", "$comment"} {
		if _, exists := mode[forbidden]; exists {
			t.Fatalf("mode must strip %q: %#v", forbidden, mode)
		}
	}
	note := props["note"].(map[string]any)
	if note["type"] != "string" || note["nullable"] != true {
		t.Fatalf("expected type=string nullable=true, got %#v", note)
	}
	if _, hasPat := note["pattern"]; hasPat {
		t.Fatalf("lookaround pattern must be stripped: %#v", note)
	}
	mapField := props["mapField"].(map[string]any)
	if _, hasPP := mapField["patternProperties"]; hasPP {
		t.Fatalf("patternProperties must be stripped: %#v", mapField)
	}

	emptySchema := decls[1].(map[string]any)["parametersJsonSchema"].(map[string]any)
	if emptySchema["type"] != "object" {
		t.Fatalf("empty_params must normalize to object schema: %#v", emptySchema)
	}
	if _, ok := emptySchema["properties"].(map[string]any); !ok {
		t.Fatalf("empty_params must include properties map: %#v", emptySchema)
	}

	goNullable := decls[2].(map[string]any)["parametersJsonSchema"].(map[string]any)["properties"].(map[string]any)["opt"].(map[string]any)
	if goNullable["type"] != "integer" || goNullable["nullable"] != true {
		t.Fatalf("[]string nullable type must normalize: %#v", goNullable)
	}
}

func TestChatSameOriginPreservesExtraContentAndReasoningDetails(t *testing.T) {
	msgSig := json.RawMessage(`{"google":{"thought_signature":"msg-sig-1"}}`)
	callSig := json.RawMessage(`{"google":{"thought_signature":"call-sig-1"}}`)
	details := json.RawMessage(`[{"type":"reasoning.encrypted","data":"enc-1"}]`)

	history := []protocol.Message{
		{Role: "user", Content: "check"},
		{
			Role:             "assistant",
			Provider:         "https://relay.example/v1|chat_completions|gemini-3-pro",
			ExtraContent:     msgSig,
			ReasoningDetails: details,
			ToolCalls: []protocol.ToolCall{{
				ID:           "call_1",
				Type:         "function",
				ExtraContent: callSig,
				Function:     protocol.FunctionCall{Name: "lookup", Arguments: `{}`},
			}},
		},
		{Role: "tool", ToolCallID: "call_1", Content: `{"ok":true}`},
	}

	// Same-origin non-OpenRouter relay MUST preserve ExtraContent (msg + tool) and ReasoningDetails.
	same := request.Profile{
		Model:    "gemini-3-pro",
		Protocol: request.ProtocolChat,
		Provider: "https://relay.example/v1|chat_completions|gemini-3-pro",
		Generic:  true,
	}
	rSame := request.BuildChat(same, history, true, nil)
	bSame, err := json.Marshal(rSame)
	if err != nil {
		t.Fatal(err)
	}
	sSame := string(bSame)
	for _, want := range []string{"msg-sig-1", "call-sig-1", "enc-1"} {
		if !strings.Contains(sSame, want) {
			t.Fatalf("same-origin chat request dropped %q: %s", want, sSame)
		}
	}

	// Cross-origin relay MUST strip ExtraContent and ReasoningDetails.
	other := request.Profile{
		Model:    "gpt-5.4",
		Protocol: request.ProtocolChat,
		Provider: "https://api.openai.com/v1|chat_completions|gpt-5.4",
		Generic:  true,
	}
	rOther := request.BuildChat(other, history, true, nil)
	bOther, err := json.Marshal(rOther)
	if err != nil {
		t.Fatal(err)
	}
	sOther := string(bOther)
	for _, forbidden := range []string{"msg-sig-1", "call-sig-1", "enc-1", "extra_content", "reasoning_details"} {
		if strings.Contains(sOther, forbidden) {
			t.Fatalf("cross-origin chat request leaked %q: %s", forbidden, sOther)
		}
	}
}

func TestPrepareChatToolsAndChatCacheKeyHelpers(t *testing.T) {
	prepared := request.PrepareChatTools([]protocol.ToolDefinition{
		{Type: "function", Name: "z_fn"},
		{Type: "function", Name: "a_fn", Parameters: map[string]any{"type": "object", "required": nil}},
	})
	if len(prepared) != 2 || prepared[0].Function.Name != "a_fn" || prepared[1].Function.Name != "z_fn" {
		t.Fatalf("PrepareChatTools did not sort deterministically: %+v", prepared)
	}
	raw, err := json.Marshal(prepared)
	if err != nil {
		t.Fatal(err)
	}
	if strings.Contains(string(raw), `"strict"`) {
		t.Fatalf("strict:false must be omitted from wire JSON: %s", string(raw))
	}

	req := request.BuildChat(request.Profile{
		Model:    "gpt-5.4",
		Protocol: request.ProtocolChat,
		Provider: "openai",
		Generic:  true,
		Extra:    map[string]any{"parallel_tool_calls": false},
	}, []protocol.Message{{Role: "user", Content: "hi"}}, true, nil)
	req.SetPromptCacheKey("key-abc")
	req.SetPromptCacheRetention("24h")
	req.SetParallelToolCalls(true) // must NOT overwrite explicit Extra=false

	body := wire(t, req)
	if body["prompt_cache_key"] != "key-abc" || body["prompt_cache_retention"] != "24h" {
		t.Fatalf("chat cache helpers missing: %#v", body)
	}
	if body["parallel_tool_calls"] != false {
		t.Fatalf("SetParallelToolCalls overwrote explicit Extra=false: %#v", body)
	}
}
