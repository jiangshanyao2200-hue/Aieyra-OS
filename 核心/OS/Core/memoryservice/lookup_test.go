// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Core/memoryservice/AGENTS.md | ring 0
// Chains: module-local; query impact before editing
// Regions: TestMemoryLookupKeepsSourcesProjectsAndPaging; TestMemoryLookupEmptyPageCanReachEarlierOriginal; TestMemoryLookupBoundsAndLegacyScope
// Impact: python -B scripts/code-atlas.py show Core/memoryservice/lookup_test.go
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

package memory

import (
	"context"
	"encoding/json"
	"fmt"
	"math"
	"strings"
	"testing"
	"unicode/utf8"
)

// 统一 lookup：三类分开返回且保留各自出处；项目边界不越；合成游标逐页取完不重不漏，
// 翻完的类不再重复出现；records 不再顺带混入原文（原文只在 transcripts 里出现一次）。
func TestMemoryLookupKeepsSourcesProjectsAndPaging(t *testing.T) {
	s := pacTestStore(t)
	memoryCall(t, s, memoryRow{"action": "record", "kind": "preference", "title": "界面配色", "content": "用户偏好琥珀色强调色", "scope": "project", "source": "explicit user request"}, "project:a", "test")
	memoryCall(t, s, memoryRow{"action": "record", "kind": "preference", "title": "别的项目", "content": "琥珀色只属于项目B", "scope": "project"}, "project:b", "test")
	msgs := []Message{{Role: RoleUser, Content: "主按钮请用琥珀色"}, {Role: RoleAssistant, Content: "好的，主按钮改成琥珀色"}}
	for i := 0; i < 7; i++ {
		msgs = append(msgs, Message{Role: RoleUser, Content: fmt.Sprintf("琥珀色样本 第%d条", i)})
	}
	pacTestTranscript(t, s, "project:a", "session/a", msgs)
	pacTestSeal(t, s, "project:a", "session/a", "A", "阶段完成：主按钮改为琥珀色。", 0, 1)
	pacTestTranscript(t, s, "project:b", "session/b", []Message{{Role: RoleUser, Content: "项目B也提到琥珀色"}})

	page := memoryCall(t, s, memoryRow{"action": "lookup", "query": "琥珀色", "limit": 4}, "project:a", "test")
	records, packets, transcripts := page["records"].([]memoryRow), page["packets"].([]memoryRow), page["transcripts"].([]memoryRow)
	if len(records) != 1 || records[0]["kind"] != "preference" || records[0]["source"] != "explicit user request" {
		t.Fatalf("records 出处或项目边界不对: %v", records)
	}
	if len(packets) != 1 || !strings.HasPrefix(memString(packets[0]["id"]), "pac_") {
		t.Fatalf("packets 未返回或越界: %v", packets)
	}
	if page["transcript_records"] != nil || page["notice"] == nil || len(transcripts) != 4 || page["next_cursor"] == nil {
		t.Fatalf("首页结构不对: %v", page)
	}
	seen := map[int64]bool{}
	roles := map[string]string{}
	for pages := 0; ; pages++ {
		for _, row := range page["transcripts"].([]memoryRow) {
			if row["key"] != "session/a" {
				t.Fatalf("原文越过项目边界: %v", row)
			}
			pos := memInt(row["position"])
			if seen[pos] {
				t.Fatal("翻页重复", pos)
			}
			seen[pos] = true
			roles[memString(row["role"])] = memString(row["source"])
		}
		if pages > 0 && (len(page["records"].([]memoryRow)) != 0 || len(page["packets"].([]memoryRow)) != 0) {
			t.Fatalf("已翻完的类又出现: %v", page)
		}
		if page["next_cursor"] == nil {
			break
		}
		if pages > 5 {
			t.Fatal("游标不收敛")
		}
		page = memoryCall(t, s, memoryRow{"action": "lookup", "query": "琥珀色", "limit": 4, "cursor": page["next_cursor"]}, "project:a", "test")
	}
	if len(seen) != 9 {
		t.Fatalf("原文命中应为 9 条，实际 %d", len(seen))
	}
	if roles["user"] != "用户原话" || !strings.Contains(roles["assistant"], "不是用户提供") {
		t.Fatalf("原文出处标签丢失: %v", roles)
	}
	// 项目 B 只看到自己的。
	b := memoryCall(t, s, memoryRow{"action": "lookup", "query": "琥珀色"}, "project:b", "test")
	if len(b["records"].([]memoryRow)) != 1 || len(b["packets"].([]memoryRow)) != 0 || len(b["transcripts"].([]memoryRow)) != 1 {
		t.Fatalf("项目B越界: %v", b)
	}
	for _, bad := range []memoryRow{{"action": "lookup", "query": ""}, {"action": "lookup", "query": "琥珀色", "cursor": "not-a-cursor"}, {"action": "lookup", "query": "琥珀色", "cursor": "eyJ4IjoiMSJ9"}} {
		if _, err := s.Call(context.Background(), bad, "project:a", "test"); err == nil {
			t.Fatalf("无效输入未拒绝: %v", bad)
		}
	}
	// 原 search history:true 的原文兜底保持不变（不受 lookup 内部标记影响）。
	if r := memoryCall(t, s, memoryRow{"action": "search", "query": "样本 第3条", "history": true}, "project:a", "test"); r["transcript_records"] == nil {
		t.Fatalf("search 原文兜底被改变: %v", r)
	}
}

func TestMemoryLookupEmptyPageCanReachEarlierOriginal(t *testing.T) {
	s := pacTestStore(t)
	if page := memoryCall(t, s, memoryRow{"action": "lookup", "query": "fresh"}, "project:a", "test"); page["next_cursor"] != nil {
		t.Fatal("empty store should finish", page)
	}
	messages := []Message{{Role: RoleUser, Content: "精确回查代号青竹81"}}
	for i := 0; i < 512; i++ {
		messages = append(messages, Message{Role: RoleAssistant, Content: "ordinary later message"})
	}
	for start := 0; start < len(messages); start += 128 {
		var rows []any
		if err := json.Unmarshal(rawJSON(transcriptRows("earlier", start, messages[start:min(start+128, len(messages))], nil)), &rows); err != nil {
			t.Fatal(err)
		}
		memoryCall(t, s, memoryRow{"action": "transcript_append", "rows": rows}, "project:a", "test")
	}
	first := memoryCall(t, s, memoryRow{"action": "lookup", "query": "青竹81"}, "project:a", "test")
	if len(first["transcripts"].([]memoryRow)) != 0 || first["next_cursor"] == nil {
		t.Fatal("empty bounded page lost continuation", first)
	}
	for _, other := range []struct{ query, project string }{{"wrong query", "project:a"}, {"青竹81", "project:b"}} {
		if _, err := s.Call(context.Background(), memoryRow{"action": "lookup", "query": other.query, "cursor": first["next_cursor"]}, other.project, "test"); err == nil {
			t.Fatal("cursor accepted for another query/project")
		}
	}
	last := memoryCall(t, s, memoryRow{"action": "lookup", "query": "青竹81", "cursor": first["next_cursor"]}, "project:a", "test")
	rows := last["transcripts"].([]memoryRow)
	if len(rows) != 1 || last["next_cursor"] != nil || rows[0]["scope"] != "project:a" {
		t.Fatal("earlier original not recovered", last)
	}
	full := memoryCall(t, s, memoryRow{"action": "pac_message", "key": rows[0]["key"], "position": rows[0]["position"]}, "project:a", "test")
	if !strings.Contains(memString(full["content"]), "精确回查代号青竹81") {
		t.Fatal("lookup reference does not retrieve exact original", full)
	}
}

func TestMemoryLookupBoundsAndLegacyScope(t *testing.T) {
	s := pacTestStore(t)
	var messages []Message
	for i := 0; i < 8; i++ {
		messages = append(messages, Message{Role: RoleUser, Content: strings.Repeat("琥珀色🌱", 500)})
	}
	pacTestTranscript(t, s, "project:a", "legacy", messages)
	if err := memoryExec(context.Background(), s.db, "DELETE FROM transcript_scopes WHERE session='legacy'"); err != nil {
		t.Fatal(err)
	}
	r := memoryCall(t, s, memoryRow{"action": "lookup", "query": "琥珀色", "limit": 20}, "project:b", "test")
	rows := r["transcripts"].([]memoryRow)
	if len(rows) != 5 || r["next_cursor"] == nil {
		t.Fatal("per-source cap is not effective")
	}
	for _, row := range rows {
		if row["scope"] != "legacy_global" || len([]rune(memString(row["excerpt"]))) > 600 || row["truncated"] != true {
			t.Fatal("legacy provenance or excerpt bound lost", row)
		}
	}
}

func TestDeepSnippetAndDeepSearchCaseExpansionNoPanic(t *testing.T) {
	// U+023A 'Ⱥ' expands from 2 UTF-8 bytes to 3 UTF-8 bytes ('ⱥ' U+2C65) under Go's strings.ToLower.
	expanded := strings.Repeat("Ⱥ", 610) + "needle-alpha"
	gotExpanded := deepSnippet(expanded, []string{"NEEDLE-ALPHA"})
	if !utf8.ValidString(gotExpanded) || !strings.Contains(gotExpanded, "needle-alpha") {
		t.Fatalf("expanding ToLower snippet invalid or missed match: %q", gotExpanded)
	}

	// U+212A 'K' shrinks from 3 UTF-8 bytes to 1 byte ('k') under Go's strings.ToLower; offset must still land on the match.
	shrunk := strings.Repeat("K", 900) + "needle-kelvin"
	gotShrunk := deepSnippet(shrunk, []string{"needle-kelvin"})
	if !utf8.ValidString(gotShrunk) || !strings.Contains(gotShrunk, "needle-kelvin") {
		t.Fatalf("shrinking ToLower snippet invalid or missed match: %q", gotShrunk)
	}

	// Normal mixed CJK/ASCII counterexample and non-matching fallback.
	normal := strings.Repeat("普通日志", 200) + "青竹标记" + strings.Repeat("尾声", 200)
	gotNormal := deepSnippet(normal, []string{"青竹标记"})
	if !utf8.ValidString(gotNormal) || !strings.Contains(gotNormal, "青竹标记") || !strings.HasPrefix(gotNormal, "…") || !strings.HasSuffix(gotNormal, "…") {
		t.Fatalf("normal snippet unexpected: %q", gotNormal)
	}
	miss := deepSnippet(normal, []string{"不存在的词"})
	if !utf8.ValidString(miss) || strings.HasPrefix(miss, "…") || !strings.HasSuffix(miss, "…") {
		t.Fatalf("non-matching snippet should start at 0 with trailing ellipsis: %q", miss)
	}

	// End-to-end deep_search through Store.Call over persisted transcript containing U+0130.
	s := pacTestStore(t)
	pacTestTranscript(t, s, "project:a", "session/unicode", []Message{
		{Role: RoleUser, Content: expanded},
	})
	res := memoryCall(t, s, memoryRow{"action": "deep_search", "terms": []any{"needle-alpha"}}, "project:a", "test")
	rows, _ := res["transcript"].([]memoryRow)
	if len(rows) != 1 || !strings.Contains(memString(rows[0]["content"]), "needle-alpha") {
		t.Fatalf("deep_search failed on case-expanding transcript: %+v", res)
	}
}

func TestMemoryMatchExcerptUnicodeExpansionAndDeepSearchLikeEscaping(t *testing.T) {
	// U+0130 (İ) expands from 1 rune to 2 runes under strings.ToLower ("i\u0307").
	// Excerpt calculation must still map back to the real rune offset and contain the match.
	body := strings.Repeat("İ", 120) + "target-beacon" + strings.Repeat("尾", 80)
	row := memoryRow{}
	memoryMatchExcerpt(row, "excerpt", body, "target-beacon", 40)
	got := memString(row["excerpt"])
	if !utf8.ValidString(got) || !strings.Contains(got, "target-beacon") {
		t.Fatalf("memoryMatchExcerpt drifted on case-expanding Unicode: %q", got)
	}

	s := pacTestStore(t)
	pacTestTranscript(t, s, "project:a", "session/like", []Message{
		{Role: RoleUser, Content: "normal text with fooXbar and 100X value"},
		{Role: RoleAssistant, Content: "exact literal foo_bar and 100% pass rate"},
	})
	// Wildcard-only terms ("__", "%%") must NOT match arbitrary rows.
	wild := memoryCall(t, s, memoryRow{"action": "deep_search", "terms": []any{"__", "%%"}}, "project:a", "test")
	if rows, _ := wild["transcript"].([]memoryRow); len(rows) != 0 {
		t.Fatalf("wildcard terms matched non-literal rows: %+v", rows)
	}
	// Literal underscore and percent must match only the literal row, not fooXbar / 100X.
	lit := memoryCall(t, s, memoryRow{"action": "deep_search", "terms": []any{"foo_bar", "100%"}}, "project:a", "test")
	litRows, _ := lit["transcript"].([]memoryRow)
	if len(litRows) != 1 || !strings.Contains(memString(litRows[0]["content"]), "foo_bar") {
		t.Fatalf("literal ESCAPE search unexpected result: %+v", litRows)
	}

	// Dream scrubbing must strip GitHub/Google/AWS tokens and Windows/Unix home paths while retaining safe prose.
	rawDream := "今晚梦见一座灯塔，带走了 ghp_1234567890abcdefghij 和 AIzaSyABCDEF1234567890 和 C:\\Users\\alice\\secret.txt 和 /home/bob/.ssh/id_rsa 留在云边。"
	org := memoryCall(t, s, memoryRow{"action": "fast_organize", "dream": rawDream}, "project:a", "test")
	if org["ok"] != true {
		t.Fatalf("fast_organize failed: %+v", org)
	}
	dRes := memoryCall(t, s, memoryRow{"action": "dream", "generate": false}, "project:a", "test")
	dObj, _ := dRes["dream"].(memoryRow)
	dreamText := memString(dObj["content"])
	if !strings.Contains(dreamText, "灯塔") {
		t.Fatalf("dream lost safe prose: %q", dreamText)
	}
	for _, secret := range []string{"ghp_", "AIzaSy", "Users\\alice", "/home/bob"} {
		if strings.Contains(dreamText, secret) {
			t.Fatalf("dream leaked sensitive token/path %q: %q", secret, dreamText)
		}
	}
}

func TestTermsAndLookupRetainMixedCJKAndASCIITokens(t *testing.T) {
	terms := Terms("开启WAL模式并配置SQLite数据库，代号蓝鲸42，升级到v2版")
	has := map[string]bool{}
	for _, term := range terms {
		has[term] = true
	}
	for _, want := range []string{"wal", "sqlite", "42", "v2", "开启", "蓝鲸"} {
		if !has[want] {
			t.Fatalf("Terms missed %q in mixed CJK+ASCII text: %v", want, terms)
		}
	}

	s := pacTestStore(t)
	memoryCall(t, s, memoryRow{
		"action": "record", "kind": "decision", "title": "存储配置",
		"content": "开启WAL模式并配置SQLite数据库，代号蓝鲸42，升级到v2版",
		"scope":   "project",
	}, "project:mix", "test")
	pacTestTranscript(t, s, "project:mix", "session/mix", []Message{
		{Role: RoleUser, Content: "开启WAL模式并配置SQLite数据库，代号蓝鲸42，升级到v2版"},
	})
	pacTestSeal(t, s, "project:mix", "session/mix", "M", "开启WAL模式并配置SQLite数据库，代号蓝鲸42，升级到v2版", 0, 0)

	for _, q := range []string{"WAL", "SQLite", "42", "v2版"} {
		res := memoryCall(t, s, memoryRow{"action": "lookup", "query": q}, "project:mix", "test")
		if len(res["records"].([]memoryRow)) != 1 || len(res["packets"].([]memoryRow)) != 1 {
			t.Fatalf("lookup(%q) missed mixed CJK+ASCII record/packet: records=%d packets=%d", q, len(res["records"].([]memoryRow)), len(res["packets"].([]memoryRow)))
		}
	}
}

func TestDeepSearchAndTranscriptRangeIsolateProjectsAndEnforceStrictInts(t *testing.T) {
	s := pacTestStore(t)
	pacTestTranscript(t, s, "project:alpha", "session/alpha", []Message{
		{Role: RoleUser, Content: "AlphaPrivateSecretNote"},
		{Role: RoleAssistant, Content: "AlphaAck"},
	})
	pacTestTranscript(t, s, "project:beta", "session/beta", []Message{
		{Role: RoleUser, Content: "BetaPublicNote"},
	})
	// Insert an archived fast_memory segment owned by session/alpha.
	if _, err := s.Call(context.Background(), memoryRow{
		"action": "fast_append", "key": "session/alpha", "first_pos": 0, "last_pos": 1, "content": "AlphaArchivedSegmentNote",
	}, "project:alpha", "test"); err != nil {
		t.Fatalf("fast_append alpha: %v", err)
	}
	if _, err := s.db.ExecContext(context.Background(), "UPDATE fast_memory SET status='archived' WHERE session='session/alpha'"); err != nil {
		t.Fatal(err)
	}

	// Cross-project deep_search from project:beta must NOT see project:alpha transcripts or segments.
	betaDeep := memoryCall(t, s, memoryRow{"action": "deep_search", "terms": []any{"AlphaPrivateSecretNote", "AlphaArchivedSegmentNote"}}, "project:beta", "test")
	if rows, _ := betaDeep["transcript"].([]memoryRow); len(rows) != 0 {
		t.Fatalf("deep_search leaked project:alpha transcript to project:beta: %+v", rows)
	}
	if segs, _ := betaDeep["segments"].([]memoryRow); len(segs) != 0 {
		t.Fatalf("deep_search leaked project:alpha fast_memory segment to project:beta: %+v", segs)
	}
	// Counterexample: project:alpha sees its own transcript and archived segment.
	alphaDeep := memoryCall(t, s, memoryRow{"action": "deep_search", "terms": []any{"AlphaPrivateSecretNote", "AlphaArchivedSegmentNote"}}, "project:alpha", "test")
	if rows, _ := alphaDeep["transcript"].([]memoryRow); len(rows) != 1 {
		t.Fatalf("project:alpha deep_search missed own transcript: %+v", alphaDeep)
	}
	if segs, _ := alphaDeep["segments"].([]memoryRow); len(segs) != 1 {
		t.Fatalf("project:alpha deep_search missed own segment: %+v", alphaDeep)
	}

	// Cross-project transcript_range from project:beta must be refused.
	if _, err := s.Call(context.Background(), memoryRow{"action": "transcript_range", "key": "session/alpha", "first_pos": 0, "last_pos": 1}, "project:beta", "test"); err == nil {
		t.Fatal("transcript_range leaked project:alpha transcript to project:beta")
	}
	if res, err := s.Call(context.Background(), memoryRow{"action": "transcript_range", "key": "session/alpha", "first_pos": 0, "last_pos": 1}, "project:alpha", "test"); err != nil || len(res.(memoryRow)["rows"].([]memoryRow)) != 2 {
		t.Fatalf("project:alpha transcript_range failed: res=%+v err=%v", res, err)
	}

	// Strict integer validation rejects fractional floats, strings, and NaN instead of coercing to 0.
	badInputs := []any{1.5, "0", math.NaN(), map[string]any{}}
	for _, bad := range badInputs {
		if _, err := s.Call(context.Background(), memoryRow{"action": "pac_message", "key": "session/alpha", "position": bad}, "project:alpha", "test"); err == nil {
			t.Fatalf("pac_message accepted non-integer position %#v", bad)
		}
		if _, err := s.Call(context.Background(), memoryRow{"action": "transcript_range", "key": "session/alpha", "first_pos": bad, "last_pos": 1}, "project:alpha", "test"); err == nil {
			t.Fatalf("transcript_range accepted non-integer first_pos %#v", bad)
		}
		if _, err := s.Call(context.Background(), memoryRow{"action": "fast_append", "key": "session/beta", "first_pos": bad, "last_pos": 0, "content": "x"}, "project:beta", "test"); err == nil {
			t.Fatalf("fast_append accepted non-integer first_pos %#v", bad)
		}
		if _, err := s.Call(context.Background(), memoryRow{"action": "transcript_append", "rows": []any{map[string]any{"key": "session/beta", "role": RoleUser, "pos": bad, "content": "x"}}}, "project:beta", "test"); err == nil {
			t.Fatalf("transcript_append accepted non-integer pos %#v", bad)
		}
	}
}
