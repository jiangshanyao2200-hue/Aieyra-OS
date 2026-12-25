// AI-CHAIN: os.matrix-library -> core.rpc | Read the current scope's day index, never a copied transcript. | eyra | eyra.chat
package memory

import (
	"context"
	"fmt"
	"time"
)

// Use the same indexes updated by normal writes and background PAC merges.
// Deriving the day view inside one transaction also honors corrections, deletion,
// midnight and local clock changes without a second store or a polling process.
func (s *Store) journalCalendar(ctx context.Context, db memorySQL, a memoryRow, project string) (memoryRow, error) {
	now := time.UnixMilli(s.now()).Local()
	end := time.Date(now.Year(), now.Month(), now.Day(), 0, 0, 0, 0, now.Location())
	if cursor := memString(a["cursor"]); cursor != "" {
		day, err := time.ParseInLocation(time.DateOnly, cursor, now.Location())
		if err != nil {
			return nil, fmt.Errorf("请用 YYYY-MM-DD 指定最后一天")
		}
		end = day
	}
	const headings = 4
	days := []memoryRow{}
	for i := 0; i < 7; i++ {
		date := end.AddDate(0, 0, -i)
		start, stop := date.UnixMilli(), date.AddDate(0, 0, 1).UnixMilli()
		rows, err := memoryRows(ctx, db, `
			SELECT id,kind,substr(title,1,48) AS title,updated AS stamp,'read' AS action
			FROM memories WHERE scope IN ('global',?) AND updated>=? AND updated<?
				AND status='active' AND kind IN ('episode','decision','preference','fact','summary')
			UNION ALL
			SELECT id,kind,substr(title,1,48),created,'packet'
			FROM pac_packets WHERE scope IN ('global',?) AND active=1 AND created>=? AND created<?
			ORDER BY stamp DESC, id ASC LIMIT ?`, project, start, stop, project, start, stop, headings+1)
		if err != nil {
			return nil, err
		}
		if len(rows) == 0 {
			continue
		}
		for _, r := range rows {
			delete(r, "stamp")
			if r["kind"] == "episode" {
				r["kind"] = "diary"
			}
		}
		days = append(days, memoryRow{"date": date.Format(time.DateOnly), "items": rows[:min(headings, len(rows))], "more": len(rows) > headings})
	}
	return memoryRow{"ok": true, "days": days, "through": end.Format(time.DateOnly), "previous_week": end.AddDate(0, 0, -7).Format(time.DateOnly)}, nil
}
