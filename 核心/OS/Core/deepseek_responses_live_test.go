//go:build live

package CORE

import (
	"context"
	"crypto/rand"
	"encoding/json"
	"fmt"
	"image"
	"image/color"
	"image/draw"
	"image/png"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"
)

// Random digits, generated locally. No user data, file name, tool path or
// expected answer enters the request. The normal view_image reader is used.
func TestLiveDeepSeekVision(t *testing.T)         { verifyDeepSeekImage(t, ProtocolResponses) }
func TestLiveDeepSeekChatVision(t *testing.T)     { verifyDeepSeekImage(t, ProtocolChat) }
func TestLiveDeepSeekMessagesVision(t *testing.T) { verifyDeepSeekImage(t, ProtocolMessages) }
func verifyDeepSeekImage(t *testing.T, wire string) {
	s := syntheticDeepSeek(t)
	s.APIProtocol = wire
	m := shellTestManager(t)
	path := filepath.Join(m.root, "sample.png")
	img := image.NewRGBA(image.Rect(0, 0, 640, 260))
	left, right := color.RGBA{230, 10, 0, 255}, color.RGBA{0, 10, 230, 255}
	var entropy [5]byte
	if _, err := rand.Read(entropy[:]); err != nil {
		t.Fatal(err)
	}
	want := "RED BLUE"
	if entropy[4]&1 == 1 {
		left, right = right, left
		want = "BLUE RED"
	}
	draw.Draw(img, image.Rect(0, 0, 320, 100), image.NewUniform(left), image.Point{}, draw.Src)
	draw.Draw(img, image.Rect(320, 0, 640, 100), image.NewUniform(right), image.Point{}, draw.Src)
	draw.Draw(img, image.Rect(0, 100, 640, 260), image.White, image.Point{}, draw.Src)
	segments := []image.Rectangle{image.Rect(8, 0, 62, 10), image.Rect(60, 8, 70, 58), image.Rect(60, 62, 70, 112), image.Rect(8, 110, 62, 120), image.Rect(0, 62, 10, 112), image.Rect(0, 8, 10, 58), image.Rect(8, 55, 62, 65)}
	digits := []int{63, 6, 91, 79, 102, 109, 125, 7, 127, 111}
	want += " "
	for i, b := range entropy[:4] {
		n := int(b) % 10
		want += fmt.Sprint(n)
		for j, rect := range segments {
			if digits[n]&(1<<j) != 0 {
				draw.Draw(img, rect.Add(image.Pt(98+i*124, 120)), image.Black, image.Point{}, draw.Src)
			}
		}
	}
	f, err := os.Create(path)
	if err != nil {
		t.Fatal(err)
	}
	err = png.Encode(f, img)
	f.Close()
	if err != nil {
		t.Fatal(err)
	}
	ctx, cancel := context.WithTimeout(context.Background(), 45*time.Second)
	defer cancel()
	result, images := m.viewImage(WithToolImages(ctx, true), executionCall("view_image", ImageRequest{Path: path}))
	if !result.OK || len(images) != 1 {
		t.Fatal("image was not prepared")
	}
	messages := []Message{{Role: RoleUser, Content: "Inspect this image. Reply only with two English color names for the top left then the top right and then the four digits below, separated by spaces.", Images: images}}
	answer, usage, err := completeAgent(ctx, New(s), s, messages, nil)
	if err != nil || usage == nil {
		t.Fatalf("image request failed (%T)", err)
	}
	got := strings.Join(strings.Fields(strings.ToUpper(answer.Content)), " ")
	if got != want {
		t.Fatal("color order or digits did not match")
	}
	t.Logf("matched both colors and all four random digits, input=%d output=%d", usage.PromptTokens, usage.CompletionTokens)
}

func TestLiveDeepSeekFunctions(t *testing.T)         { verifyDeepSeekFunction(t, ProtocolResponses) }
func TestLiveDeepSeekChatFunctions(t *testing.T)     { verifyDeepSeekFunction(t, ProtocolChat) }
func TestLiveDeepSeekMessagesFunctions(t *testing.T) { verifyDeepSeekFunction(t, ProtocolMessages) }
func verifyDeepSeekFunction(t *testing.T, wire string) {
	verifyDeepSeekReceipt(t, ModelFlash, wire, ModelFlash, wire)
}

func TestLiveDeepSeekProFunctions(t *testing.T) {
	for _, wire := range []string{ProtocolResponses, ProtocolChat, ProtocolMessages} {
		t.Run(wire, func(t *testing.T) {
			verifyDeepSeekReceipt(t, ModelV4Pro, wire, ModelV4Pro, wire)
		})
	}
}

// A pending receipt can outlive its original profile. Only a synthetic
// function result crosses the boundary, no local file operation takes place.
func TestLiveDeepSeekReceiptHandoff(t *testing.T) {
	for _, tc := range []struct{ from, source, to, target string }{
		{ModelFlash, ProtocolResponses, ModelV4Pro, ProtocolChat},
		{ModelV4Pro, ProtocolChat, ModelFlash, ProtocolMessages},
		{ModelFlash, ProtocolMessages, ModelV4Pro, ProtocolResponses},
	} {
		t.Run(tc.source+"-to-"+tc.target, func(t *testing.T) {
			verifyDeepSeekReceipt(t, tc.from, tc.source, tc.to, tc.target)
		})
	}
}

func verifyDeepSeekReceipt(t *testing.T, from, wire, to, target string) {
	s := syntheticDeepSeek(t)
	s.Model, s.APIProtocol = from, wire
	s.ThinkingType = "enabled"
	s.ReasoningEffort = "low"
	ctx, cancel := context.WithTimeout(context.Background(), 55*time.Second)
	defer cancel()
	defs := []ToolDefinition{{Type: "function", Name: "read_file", Description: "Read a synthetic fixture file.", Parameters: schemaObject(map[string]any{"path": schemaString()}, "path")}}
	history := []Message{{Role: RoleUser, Content: "Call read_file for fixture.txt once, then reply only with the exact code from the file."}}
	client := New(s)
	call, usage, err := completeAgent(ctx, client, s, history, defs)
	if err != nil || usage == nil || len(call.ToolCalls) != 1 {
		t.Fatalf("invalid tool turn (%T)", err)
	}
	c := call.ToolCalls[0]
	var args struct{ Path string }
	if c.Function.Name != "read_file" || json.Unmarshal([]byte(c.Function.Arguments), &args) != nil || args.Path != "fixture.txt" || c.ID == "" {
		t.Fatal("unexpected function or arguments")
	}
	var b [4]byte
	if _, err := rand.Read(b[:]); err != nil {
		t.Fatal(err)
	}
	token := fmt.Sprintf("DS%X", b)
	history = append(history, call, Message{Role: RoleTool, ToolCallID: c.ID, Name: "read_file", Content: token})
	if from != to || wire != target {
		s.Model, s.APIProtocol = to, target
		client = New(s)
	}
	final, u, err := completeAgent(ctx, client, s, history, defs)
	if err != nil || u == nil || strings.TrimSpace(final.Content) != token || len(final.ToolCalls) != 0 {
		if err != nil {
			t.Logf("diagnostic %.180s", redactSecretEncodings(err.Error(), []string{s.APIKey}))
		}
		t.Fatalf("bad function result replay (%T), usage=%t calls=%d chars=%d", err, u != nil, len(final.ToolCalls), len(final.Content))
	}
	t.Logf("function and random receipt matched input=%d output=%d", usage.PromptTokens+u.PromptTokens, usage.CompletionTokens+u.CompletionTokens)
}
