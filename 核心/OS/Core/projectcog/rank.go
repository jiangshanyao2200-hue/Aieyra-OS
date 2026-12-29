// AI-CHAIN: workspace.canvas -> core.rpc | Local ranking is request scoped; no raw text index on disk. | partners | partners.navigation
package projectcog

import (
	"cmp"
	"context"
	"database/sql"
	"maps"
	"math"
	"slices"
	"strings"

	_ "modernc.org/sqlite"
)

type Ranked struct {
	Path  string
	Score float64
}

// A memory-only BM25 index is short-lived and bounded by the caller. The
// tokenizer supplies only normalized words, never an FTS expression from a user.
func BM25(ctx context.Context, docs map[string]string, terms []string) ([]Ranked, error) {
	rawWords := Terms(strings.Join(terms, " "))
	if len(rawWords) == 0 {
		return nil, nil
	}
	seen := make(map[string]bool, min(len(rawWords), 64))
	words := make([]string, 0, min(len(rawWords), 64))
	for _, w := range rawWords {
		if seen[w] {
			continue
		}
		seen[w] = true
		words = append(words, w)
		if len(words) >= 64 {
			break
		}
	}
	db, err := sql.Open("sqlite", ":memory:")
	if err != nil {
		return nil, err
	}
	defer db.Close()
	db.SetMaxOpenConns(1)
	if _, err = db.ExecContext(ctx, "PRAGMA temp_store=MEMORY; CREATE VIRTUAL TABLE texts USING fts5(path UNINDEXED, content, tokenize='porter unicode61')"); err != nil {
		return nil, err
	}
	tx, err := db.BeginTx(ctx, nil)
	if err != nil {
		return nil, err
	}
	defer tx.Rollback()
	add, err := tx.PrepareContext(ctx, "INSERT INTO texts(path,content) VALUES(?,?)")
	if err != nil {
		return nil, err
	}
	defer add.Close()
	for _, p := range slices.Sorted(maps.Keys(docs)) {
		if _, err = add.ExecContext(ctx, p, strings.Join(Terms(docs[p]), " ")); err != nil {
			return nil, err
		}
	}
	if err = tx.Commit(); err != nil {
		return nil, err
	}
	for i, w := range words {
		words[i] = "\"" + w + "\""
	}
	rows, err := db.QueryContext(ctx, "SELECT path,-bm25(texts) FROM texts WHERE texts MATCH ? ORDER BY bm25(texts),path", strings.Join(words, " OR "))
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var ranked []Ranked
	for rows.Next() {
		var r Ranked
		if err := rows.Scan(&r.Path, &r.Score); err != nil {
			return nil, err
		}
		ranked = append(ranked, r)
	}
	return ranked, rows.Err()
}

// Sparse term vectors are a local reference for measuring recall. No model
// embeddings are inferred from a lexical similarity score.
func Cosine(ctx context.Context, docs map[string]string, terms []string) ([]Ranked, error) {
	df := map[string]int{}
	counts := map[string]map[string]float64{}
	for p, doc := range docs {
		if e := ctx.Err(); e != nil {
			return nil, e
		}
		v := map[string]float64{}
		for _, w := range Terms(doc) {
			v[w]++
		}
		for w := range v {
			df[w]++
		}
		counts[p] = v
	}
	weight := func(v map[string]float64) float64 {
		var norm float64
		for _, w := range slices.Sorted(maps.Keys(v)) {
			n := (1 + math.Log(v[w])) * (1 + math.Log(float64(1+len(docs))/float64(1+df[w])))
			v[w] = n
			norm += n * n
		}
		return math.Sqrt(norm)
	}
	q := map[string]float64{}
	for _, w := range Terms(strings.Join(terms, " ")) {
		q[w]++
	}
	qn := weight(q)
	keys := slices.Sorted(maps.Keys(q))
	var matches []Ranked
	for p, v := range counts {
		n := weight(v)
		var dot float64
		for _, w := range keys {
			dot += v[w] * q[w]
		}
		if dot > 0 {
			matches = append(matches, Ranked{p, dot / (n * qn)})
		}
	}
	slices.SortFunc(matches, func(a, b Ranked) int {
		if n := cmp.Compare(b.Score, a.Score); n != 0 {
			return n
		}
		return cmp.Compare(a.Path, b.Path)
	})
	return matches, nil
}
