// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Core/memoryservice/AGENTS.md | ring 0
// Chains: module-local; query impact before editing
// Regions: transcriptHistory; transcriptHistoryOriginal; payloadOriginalText
// Impact: python -B scripts/code-atlas.py show Core/memoryservice/history.go
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

package memory

import (
	"context"
	"encoding/json"
	"fmt"
	"strconv"
	"strings"
)

func transcriptHistoryCursorClause(before string) (string, []any) {
	if len(before) > 21 && before[20] == ':' {
		if atMicros, err := strconv.ParseInt(before[:20], 10, 64); err == nil && atMicros >= 0 {
			sec, rem := atMicros/1000000, atMicros%1000000
			if rem > 0 {
				return " AND t.at<=?", []any{sec}
			}
			rest := before[21:]
			if strings.HasPrefix(rest, "memory:") {
				tail := rest[len("memory:"):]
				if sep := strings.LastIndex(tail, ":"); sep > 0 && len(tail)-sep-1 == 12 {
					if pos, posErr := strconv.ParseInt(tail[sep+1:], 10, 64); posErr == nil && pos >= 0 {
						sess := tail[:sep]
						return " AND (t.at<? OR (t.at=? AND (t.session<? OR (t.session=? AND t.pos<?))))", []any{sec, sec, sess, sess, pos}
					}
				}
			} else if rest < "memory:" {
				return " AND t.at<?", []any{sec}
			} else {
				return " AND t.at<=?", []any{sec}
			}
		}
	}
	return ` AND (printf('%020d',t.at*1000000)||':memory:'||t.session||':'||printf('%012d',t.pos))<?`, []any{before}
}

// The UI reads the existing memory transcript through its owner. There is no
// second chat database and these operations are not exposed as model tools.
func (s *Store) transcriptHistory(ctx context.Context, db memorySQL, a memoryRow, project string) (any, error) {
	limit := int(memInt(a["limit"]))
	if limit < 1 || limit > 51 {
		return nil, fmt.Errorf("invalid history limit")
	}
	prefix, err := memClean(a["exclude_prefix"], 200, "当前会话", true)
	if err != nil {
		return nil, err
	}
	before := memString(a["before"])
	if len(before) > 512 {
		return nil, fmt.Errorf("invalid history cursor")
	}
	scoped := project != "" && project != "global"
	query := `SELECT t.session,t.pos,t.at,t.role,t.name,t.content,t.truncated FROM transcript t`
	args := []any{}
	if scoped {
		query += ` LEFT JOIN transcript_scopes o ON o.session=t.session WHERE (o.scope IN ('global',?) OR o.scope IS NULL) AND `
		args = append(args, project)
	} else {
		query += ` WHERE `
	}
	query += `substr(t.session,1,length(?))<>? AND t.role IN ('user','assistant') AND trim(t.content)<>'' AND NOT(t.role='assistant' AND ltrim(t.content) LIKE '→ 调用 %')`
	args = append(args, prefix, prefix)
	if before != "" {
		clause, clauseArgs := transcriptHistoryCursorClause(before)
		query += clause
		args = append(args, clauseArgs...)
	}
	query += ` ORDER BY t.at DESC,t.session DESC,t.pos DESC LIMIT ?`
	args = append(args, limit)
	rows, err := memoryRows(ctx, db, query, args...)
	if err != nil {
		return nil, err
	}
	return memoryRow{"ok": true, "rows": rows}, nil
}
func (s *Store) transcriptHistoryOriginal(ctx context.Context, db memorySQL, a memoryRow, project string) (any, error) {
	id := memString(a["entry_id"])
	if !strings.HasPrefix(id, "memory:") || len(id) > 512 {
		return nil, fmt.Errorf("invalid history entry")
	}
	at := strings.LastIndex(id, ":")
	if at <= len("memory:") || at == len(id)-1 {
		return nil, fmt.Errorf("invalid history entry")
	}
	key := id[len("memory:"):at]
	pos, err := strconv.ParseInt(id[at+1:], 10, 64)
	if err != nil || pos < 0 {
		return nil, fmt.Errorf("invalid history position")
	}
	var row memoryRow
	if project != "" && project != "global" {
		row, err = memoryOne(ctx, db, `SELECT t.content,t.truncated,p.payload FROM transcript t LEFT JOIN transcript_scopes o ON o.session=t.session LEFT JOIN transcript_payloads p ON p.session=t.session AND p.pos=t.pos WHERE t.session=? AND t.pos=? AND t.role IN ('user','assistant') AND (o.scope IN ('global',?) OR o.scope IS NULL)`, key, pos, project)
	} else {
		row, err = memoryOne(ctx, db, `SELECT t.content,t.truncated,p.payload FROM transcript t LEFT JOIN transcript_payloads p ON p.session=t.session AND p.pos=t.pos WHERE t.session=? AND t.pos=? AND t.role IN ('user','assistant')`, key, pos)
	}
	if err != nil {
		return nil, err
	}
	if row == nil {
		return nil, fmt.Errorf("历史原文已不可用")
	}
	// 检索预览去掉了首尾空白；查看原文时从完整脱敏消息取回逐字内容（R46：末尾换行丢失）。
	// 只在两者去空白后一致时采用，附图/工具调用等补充说明照旧走预览。
	if text, ok := payloadOriginalText(memString(row["payload"])); ok && memInt(row["truncated"]) == 0 && strings.TrimSpace(text) == memString(row["content"]) {
		row["content"] = text
	}
	delete(row, "payload")
	return memoryRow{"ok": true, "row": row}, nil
}

func payloadOriginalText(payload string) (string, bool) {
	var m struct {
		Content   json.RawMessage `json:"content"`
		ToolCalls []any           `json:"tool_calls"`
		Images    []any           `json:"image_attachments"`
	}
	var text string
	if payload == "" || json.Unmarshal([]byte(payload), &m) != nil || len(m.ToolCalls) > 0 || len(m.Images) > 0 || json.Unmarshal(m.Content, &text) != nil {
		return "", false
	}
	return text, true
}
