// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Core/AGENTS.md | ring 0
// Chains: module-local; query impact before editing
// Regions: SetBrowserBridge; browserSession; browserToolSession; callBrowser
// Impact: python -B scripts/code-atlas.py show Core/settings_browser.go
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

package CORE

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"os"
	"path/filepath"
	"strings"
	"time"

	"github.com/aieyra/aieyra-os/contracts/storage"
)

var blockedBrowserAgentActions = map[string]bool{
	"settings":            true,
	"profiles":            true,
	"profile_create":      true,
	"profile_update":      true,
	"password_use":        true,
	"password_clear":      true,
	"plugin_save":         true,
	"plugin_remove":       true,
	"plugin_approve":      true,
	"source_approve":      true,
	"open_servers":        true,
	"close_instance":      true,
	"access_revoke":       true,
	"download_reveal":     true,
	"clear_browsing_data": true,
	"takeover":            true,
	"release":             true,
}

func pathInsidePrivateRoot(root, candidate string) bool {
	if root == "" {
		return false
	}
	rel, err := relCaseAware(root, candidate)
	if err != nil {
		return false
	}
	return rel == "." || (rel != ".." && !strings.HasPrefix(rel, ".."+string(filepath.Separator)) && !filepath.IsAbs(rel))
}

func hasPathControlChars(raw string) bool {
	for _, r := range raw {
		if r < 0x20 || r == 0x7f {
			return true
		}
	}
	return false
}

func sameFileOrAncestor(candidate string, candidateStat os.FileInfo, root string) bool {
	rootStat, err := os.Stat(root)
	if err != nil {
		return false
	}
	if candidateStat != nil && os.SameFile(candidateStat, rootStat) {
		return true
	}
	for cur := filepath.Clean(candidate); ; cur = filepath.Dir(cur) {
		if st, err := os.Stat(cur); err == nil && os.SameFile(st, rootStat) {
			return true
		}
		parent := filepath.Dir(cur)
		if parent == cur {
			break
		}
	}
	return false
}

func browserPrivateRoots(configPath string) []string {
	if configPath == "" || !filepath.IsAbs(configPath) {
		return nil
	}
	seen := map[string]bool{}
	roots := make([]string, 0, 8)
	add := func(dir string) {
		dir = strings.TrimSpace(dir)
		if dir == "" || !filepath.IsAbs(dir) {
			return
		}
		clean := filepath.Clean(dir)
		key := strings.ToLower(clean)
		if seen[key] {
			return
		}
		seen[key] = true
		roots = append(roots, clean)
		if real, err := filepath.EvalSymlinks(clean); err == nil && real != "" {
			realClean := filepath.Clean(real)
			realKey := strings.ToLower(realClean)
			if !seen[realKey] {
				seen[realKey] = true
				roots = append(roots, realClean)
			}
		}
	}
	cfgDir := filepath.Dir(filepath.Clean(configPath))
	add(cfgDir)
	if strings.EqualFold(filepath.Base(cfgDir), "Config") {
		add(filepath.Dir(cfgDir))
	}
	if bound, err := storage.Bind(configPath); err == nil {
		add(bound.Root)
		add(bound.Overrides)
	}
	paths := PrivatePaths(configPath)
	for _, dir := range []string{
		paths.Memory,
		paths.Attachments,
		paths.GeneratedImages,
		paths.Sessions,
		paths.Agents,
		paths.Packages,
		paths.Runtime,
		paths.Browser,
		paths.Gallery,
	} {
		add(dir)
	}
	return roots
}

func validateBrowserUploadPath(configPath, rawPath string) error {
	if hasPathControlChars(rawPath) {
		return fmt.Errorf("浏览器上传仅允许本机绝对文件路径")
	}
	p := strings.TrimSpace(rawPath)
	if p == "" || !filepath.IsAbs(p) || isUNCOrDevicePath(p) {
		return fmt.Errorf("浏览器上传仅允许本机绝对文件路径")
	}
	if err := checkOrdinaryLocalAncestors(p); err != nil {
		return fmt.Errorf("浏览器上传不允许符号链接或网络路径")
	}
	st, err := os.Lstat(p)
	if err != nil || !st.Mode().IsRegular() || st.Mode()&os.ModeSymlink != 0 || storage.IsRedirectedEntry(p, st) {
		return fmt.Errorf("浏览器上传目标须为本机普通文件")
	}
	// Resolve Windows 8.3 short names (e.g. AIEYRA~1) and symlinks via EvalSymlinks.
	canonicalP, err := filepath.EvalSymlinks(p)
	if err != nil || canonicalP == "" || isUNCOrDevicePath(canonicalP) {
		return fmt.Errorf("浏览器上传目标路径无法解析")
	}
	if configPath != "" && filepath.IsAbs(configPath) {
		if cfgStat, statErr := os.Stat(configPath); statErr == nil && os.SameFile(st, cfgStat) {
			return fmt.Errorf("浏览器上传不允许读取私密资料目录")
		}
		for _, root := range browserPrivateRoots(configPath) {
			if pathInsidePrivateRoot(root, p) || pathInsidePrivateRoot(root, canonicalP) || sameFileOrAncestor(canonicalP, st, root) {
				return fmt.Errorf("浏览器上传不允许读取私密资料目录")
			}
		}
	}
	return nil
}

func validateBrowserCallArgs(configPath string, args json.RawMessage) (json.RawMessage, error) {
	obj, err := decodeStrictJSONObject(args)
	if err != nil {
		return nil, fmt.Errorf("浏览器参数必须为合法对象")
	}
	action, hasAction, err := strictCanonicalString(obj, "action")
	if err != nil {
		return nil, fmt.Errorf("浏览器 action 参数无效")
	}
	if blockedBrowserAgentActions[action] {
		return nil, fmt.Errorf("模型调用不支持该浏览器管理动作: %s", action)
	}
	for k, rawVal := range obj {
		if !strings.EqualFold(k, "profile") {
			continue
		}
		if k != "profile" {
			return nil, fmt.Errorf("浏览器 profile 参数名无效")
		}
		var prof string
		if err := json.Unmarshal(rawVal, &prof); err != nil {
			return nil, fmt.Errorf("浏览器 profile 参数无效")
		}
		if strings.EqualFold(strings.TrimSpace(prof), "aieyra-account") {
			return nil, fmt.Errorf("模型调用不允许访问 Aieyra 账号浏览身份")
		}
	}
	if action == "upload" {
		for k, rawVal := range obj {
			kl := strings.ToLower(k)
			if kl != "path" && kl != "file" && kl != "paths" && kl != "files" {
				continue
			}
			if k != kl {
				return nil, fmt.Errorf("浏览器上传路径参数名无效")
			}
			var single string
			if json.Unmarshal(rawVal, &single) == nil {
				if err := validateBrowserUploadPath(configPath, single); err != nil {
					return nil, err
				}
				continue
			}
			var list []string
			if err := json.Unmarshal(rawVal, &list); err != nil {
				return nil, fmt.Errorf("浏览器上传路径列表无效")
			}
			for _, item := range list {
				if err := validateBrowserUploadPath(configPath, item); err != nil {
					return nil, err
				}
			}
		}
	}
	if hasAction {
		obj["action"] = rawJSON(action)
	}
	return rawJSON(obj), nil
}

// Only the authenticated desktop bridge registers this private local capability.
// It does not require a cloud login and is never returned to the model.
func (s *SettingsService) SetBrowserBridge(raw string) error {
	u, err := url.Parse(raw)
	if err != nil || u.Scheme != "http" || u.Hostname() != "127.0.0.1" || u.Port() == "" || len(u.Path) != 65 || u.RawQuery != "" || u.Fragment != "" || u.User != nil || strings.Trim(u.Path[1:], "0123456789abcdef") != "" {
		return fmt.Errorf("invalid local browser connection")
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	if s.closed {
		return fmt.Errorf("browser host closed")
	}
	s.browserURL = raw
	return nil
}

// Main Eyra shares the workspace browser even before its first model turn.
// Other agents keep their existing identity and cannot inherit these tabs.
func browserSession(ctx context.Context, fallback string) string {
	if c, ok := ctx.Value(workspaceContextKey{}).(workspaceContext); ok && c.workspace != nil && c.role == WorkspaceMatrix {
		c.workspace.mu.Lock()
		defer c.workspace.mu.Unlock()
		if c.workspace.state.ID != "" {
			return c.workspace.state.ID
		}
	}
	return fallback
}

// The native program and its Agent share the program scope. An OS chat with
// the same specialist owns separate tabs, even while the native program works.
func browserToolSession(ctx context.Context, fallback string) (string, error) {
	if bound, ok := ctx.Value(programAgentContextKey{}).(programAgentContext); ok && bound.program == "browser" {
		if err := bound.valid(ctx); err != nil {
			return "", err
		}
		if bound.record.Spec.RequestID == "program/browser" {
			return "program/browser", nil
		}
		return bound.record.ID, nil
	}
	return browserSession(ctx, fallback), nil
}

func (s *SettingsService) callBrowser(ctx context.Context, owner string, args json.RawMessage) (json.RawMessage, error) {
	s.mu.Lock()
	raw, closed := s.browserURL, s.closed
	s.mu.Unlock()
	if closed || raw == "" {
		return nil, fmt.Errorf("browser host unavailable")
	}
	cleanArgs, err := validateBrowserCallArgs(s.config, args)
	if err != nil {
		return nil, err
	}
	// Scope travels on the authenticated envelope, never in model arguments.
	bound, ok := ctx.Value(programAgentContextKey{}).(programAgentContext)
	navi := ok && bound.program == "browser"
	envelope := map[string]any{"owner": owner, "arguments": cleanArgs, "navi": navi}
	if navi {
		current, err := browserToolSession(ctx, "")
		if err != nil || current == "" || current != owner {
			return nil, fmt.Errorf("invalid browser task identity")
		}
		if bound.record.ID != "" {
			envelope["browser_task"] = fmt.Sprintf("%s:%d", bound.record.ID, bound.record.Generation)
		}
	}
	return postDesktop(ctx, raw, envelope)
}

// The authenticated desktop pipe carries a typed envelope outside model input.
// Browser actions never select another program, even with arbitrary arguments.
func postDesktop(ctx context.Context, raw string, envelope map[string]any) (json.RawMessage, error) {
	requestLimit, responseLimit, timeout := 1<<20, 1<<20, 50*time.Second
	images := envelope["channel"] == "canvas-image"
	if images {
		// The workspace uses the existing private host pipe. Larger bounds only
		// apply to a canvas image and its paid response, never browser actions.
		requestLimit, responseLimit, timeout = 3<<20, 58<<20, 610*time.Second
	}
	data, err := json.Marshal(envelope)
	if err != nil || len(data) > requestLimit {
		return nil, fmt.Errorf("invalid browser request")
	}
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, raw, bytes.NewReader(data))
	if err != nil {
		return nil, fmt.Errorf("invalid browser connection")
	}
	req.Header.Set("Content-Type", "application/json")
	if images {
		req.Header.Set("X-Aieyra-Canvas", "image")
	}
	client := &http.Client{Timeout: timeout, CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }}
	resp, err := client.Do(req)
	if err != nil {
		return nil, fmt.Errorf("browser connection interrupted; outcome unknown, inspect before retrying")
	}
	defer resp.Body.Close()
	result, err := io.ReadAll(io.LimitReader(resp.Body, int64(responseLimit)+1))
	if err != nil || resp.StatusCode != http.StatusOK || len(result) > responseLimit || !json.Valid(result) {
		return nil, fmt.Errorf("invalid browser response; outcome unknown, inspect before retrying")
	}
	return result, nil
}
