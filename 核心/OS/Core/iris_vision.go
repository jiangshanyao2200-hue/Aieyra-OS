// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Core/AGENTS.md | ring 0
// Chains: module-local; query impact before editing
// Regions: visionRouteKey; visionResult; astraModel; probeVisionRoute; visionAuthorized; irisCanView; verifySelectedVision; visionCheck; visionChallenge; visionProbe
// Impact: python -B scripts/code-atlas.py show Core/iris_vision.go
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

package CORE

import (
	"bytes"
	"context"
	"crypto/rand"
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"image"
	"image/color"
	"image/draw"
	"image/jpeg"
	"net/http"
	"path/filepath"
	"strings"
	"time"

	"github.com/aieyra/aieyra-os/api/catalog"
)

// Only a digest lives in this manager's short-lived cache. ProviderIdentity
// distinguishes profiles, connections and custom paths but omits key rotation.
type visionRouteKey [sha256.Size]byte
type visionResult struct {
	done     chan struct{}
	until    time.Time
	verified bool
}

func (s *Settings) astraModel() bool {
	if s == nil || !s.GenericAdapter() {
		return false
	}
	switch strings.TrimPrefix(s.Model, "openai/") {
	case "gpt-6-astra", "gpt-6.2-astra", "gpt-6.2-astra-pro", "gpt-6.3-astra":
		return true
	}
	return false
}

func (s *Settings) probeVisionRoute() visionRouteKey {
	if !s.astraModel() || s.ModelPoolVersion != 1 ||
		(s.APIProtocol != ProtocolResponses && s.APIProtocol != ProtocolChat) ||
		catalog.MuseKind(s.BaseURL, s.Model) != "" {
		return visionRouteKey{}
	}
	p := s.activePoolProfile()
	if p == nil || p.AdapterPackage != nil || !chatModelProfile(s, p.ID) ||
		s.ValidatePoolRequest() != nil {
		return visionRouteKey{}
	}
	// The saved vision bool has no "unknown" state. Only an explicit negative
	// declaration for this channel rules out a synthetic check.
	if entry, ok := lookupCatalogProfile(p); ok && (entry.TextOnly || entry.Vision != nil && !*entry.Vision) {
		return visionRouteKey{}
	}
	return sha256.Sum256(rawJSON([]string{s.ProviderIdentity(), s.APIKey}))
}

func (s *Settings) visionAuthorized() bool {
	return s.verifiedVision != (visionRouteKey{}) && s.verifiedVision == s.probeVisionRoute()
}

// The caller has already resolved the selected chat profile and enforced any
// drawing grant. Only this turn's private settings may receive a pixel permit.
func (h *WorkspaceHost) irisCanView(ctx context.Context, manager *AgentManager, s *Settings, q *irisTurn, requested bool) (bool, error) {
	if s == nil {
		return false, nil
	}
	s.verifiedVision = visionRouteKey{}
	if q == nil || !q.Reference || len(q.Preview) == 0 && len(q.Previews) == 0 || !h.toolEnabled("view_image") {
		return false, nil
	}
	if SupportsToolImages(s) {
		return true, nil
	}
	if !requested || q.Action != "iris_turn" || q.Profile != s.ActiveProfile || manager == nil || manager.config != h.config ||
		s.Path() != manager.config || h.mode != HostOS || h.terminal {
		return false, nil
	}
	key := s.probeVisionRoute()
	if key == (visionRouteKey{}) {
		return false, nil
	}
	// Don't spend a request on an empty or malformed reference.
	parts := q.Previews
	if len(parts) == 0 {
		parts = [][]byte{q.Preview}
	} else if len(q.Preview) != 0 || len(parts) < 2 || len(parts) > 8 || len(q.PreviewLayout) != len(parts) {
		return false, nil
	}
	for _, part := range parts {
		c, e := jpeg.DecodeConfig(bytes.NewReader(part))
		if e != nil || len(part) > 3<<20 || c.Width < 1 || c.Height < 1 || c.Width > 896 || c.Height > 896 {
			return false, nil
		}
	}
	if ctx.Err() != nil {
		return false, ctx.Err()
	}
	ok, err := manager.verifySelectedVision(ctx, s, key, q.SessionID, nil)
	if err != nil {
		return false, err
	}
	if ctx.Err() != nil {
		return false, ctx.Err()
	}
	// A settings edit or tool revocation while the synthetic request was
	// pending must stop the real request, even when the answer was correct.
	if !h.toolEnabled("view_image") {
		return false, errors.New("看图权限、对话模型或连接已变化，请重新发送")
	}
	if ok {
		s.verifiedVision = key
	}
	return ok, nil
}

// No profile search, implicit model change or transmission of a user image.
// The route in a frozen conversation can be older than the live connection.
func (m *AgentManager) verifySelectedVision(ctx context.Context, s *Settings, key visionRouteKey, session string, job *agentJob) (bool, error) {
	if key == (visionRouteKey{}) || ctx.Err() != nil || s.Path() != m.config {
		return false, ctx.Err()
	}
	current := func() bool {
		live, err := m.settings(s.ActiveProfile)
		return err == nil && live.probeVisionRoute() == key && s.probeVisionRoute() == key
	}
	if !current() {
		return false, errors.New("看图模型或连接已变化，请重新发送")
	}
	ok := m.visionCheck(ctx, key, func() bool { return m.visionProbe(ctx, s, key, session, job) })
	if ctx.Err() != nil {
		return false, ctx.Err()
	}
	if !current() {
		return false, errors.New("看图模型或连接已变化，请重新发送")
	}
	return ok, nil
}

// Coalesce concurrent turns. A failed sample is inconclusive, so throttle
// briefly without recording permanent negative capability or retrying it.
func (m *AgentManager) visionCheck(ctx context.Context, key visionRouteKey, check func() bool) bool {
	m.mu.Lock()
	if m.visionCache == nil {
		m.visionCache = make(map[visionRouteKey]*visionResult)
	}
	now := time.Now()
	for k, entry := range m.visionCache {
		if !entry.until.IsZero() && !now.Before(entry.until) {
			delete(m.visionCache, k)
		}
	}
	if entry := m.visionCache[key]; entry != nil {
		m.mu.Unlock()
		select {
		case <-entry.done:
			return entry.verified
		case <-ctx.Done():
			return false
		}
	}
	entry := &visionResult{done: make(chan struct{})}
	m.visionCache[key] = entry
	m.mu.Unlock()

	ok := check()
	m.mu.Lock()
	defer m.mu.Unlock()
	entry.verified = ok && ctx.Err() == nil
	entry.until = time.Now().Add(time.Minute)
	if ctx.Err() != nil {
		delete(m.visionCache, key)
	} else if ok {
		entry.until = time.Now().Add(30 * time.Minute)
	}
	close(entry.done)
	return entry.verified
}

// Eight independent colour tiles give 65,536 possible answers. Only the
// pixels carry their order. Use the same JPEG transport as a real preview.
func visionChallenge() ([]byte, string, error) {
	var entropy [8]byte
	if _, err := rand.Read(entropy[:]); err != nil {
		return nil, "", err
	}
	palette := []color.RGBA{{240, 0, 0, 255}, {0, 180, 0, 255}, {0, 0, 240, 255}, {255, 230, 0, 255}}
	img := image.NewRGBA(image.Rect(0, 0, 384, 192))
	draw.Draw(img, img.Bounds(), image.White, image.Point{}, draw.Src)
	var want [8]byte
	for i, r := range entropy {
		n := r % 4
		want[i] = "RGBY"[n]
		tile := image.Rect(4, 4, 92, 92).Add(image.Pt(96*(i%4), 96*(i/4)))
		draw.Draw(img, tile, image.NewUniform(palette[n]), image.Point{}, draw.Src)
	}
	var b bytes.Buffer
	err := jpeg.Encode(&b, img, nil)
	return b.Bytes(), string(want[:]), err
}

func (m *AgentManager) visionProbe(parent context.Context, selected *Settings, key visionRouteKey, session string, job *agentJob) bool {
	ctx, cancel := context.WithTimeout(withoutRequestRetry(WithProviderTurnState(WithProviderSession(parent, ""))), 25*time.Second)
	defer cancel()
	body, want, err := visionChallenge()
	if err != nil {
		return false
	}
	img, release, err := irisPreviewInDir(filepath.Join(PrivatePaths(m.config).GeneratedImages, ".iris-tmp"), body)
	if err != nil {
		return false
	}
	defer release()
	s := selected.Clone()
	s.UserID, s.ModelOptions, s.ResponseFormat = "", nil, "text"
	s.MaxTokens = min(s.NativeOutputLimit(), 512)
	s.verifiedVision = key
	if !s.visionAuthorized() || ctx.Err() != nil {
		return false
	}
	msgs := []Message{{Role: RoleUser, Content: "Read the 2 rows of 4 solid color squares, left to right, top row first. Reply with exactly eight letters. R=red, G=green, B=blue, Y=yellow.", Images: []ImageAttachment{img}}}
	matches := func(answer Message, err error) bool {
		return err == nil && ctx.Err() == nil && len(answer.ToolCalls) == 0 && len(answer.IncompleteTools) == 0 &&
			strings.Join(strings.Fields(strings.ToUpper(answer.Content)), "") == want
	}
	if job != nil {
		// Use the actual job budget, worker boundary and usage ledger. This
		// isolated session never borrows the live conversation's cache key.
		var nonce [16]byte
		if _, err := rand.Read(nonce[:]); err != nil {
			return false
		}
		answer, _, err := m.agentRequest(WithProviderSession(ctx, hex.EncodeToString(nonce[:])), job, s, msgs, nil, "vision_probe")
		return matches(answer, err)
	}
	client := newModelClient(s, m.providerHTTP)
	client.http.CheckRedirect = func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }
	start := time.Now()
	traced, trace := startModelRequestTrace(ctx, start)
	answer, u, err := completeAgentObserved(traced, client, s, msgs, nil, trace.observe)
	usage := finalizeModelUsage(ctx, agentUsage(1, "iris_vision_probe", time.Since(start), u), s, trace.snapshot(), trace.attempt(), err, trace.sawPartial(), msgs, nil, answer, u)
	m.appendBackgroundUsage(session, defaultArtistName, s, usage)
	return matches(answer, err)
}
