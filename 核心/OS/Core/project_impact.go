// AI-CHAIN: workspace.canvas -> core.rpc | A navigation hint is a bounded, inspectable path in the indexed project, never execution evidence. | partners | partners.navigation
package CORE

import (
	"crypto/sha256"
	"encoding/hex"
	"fmt"
	"path"
	"slices"
	"strings"
)

func (s surveyIndex) current(name string) bool {
	f := s.Files[name]
	return f.SHA != "" && !s.Invalid[name] && (len(s.Pending) == 0 || s.Previous[name] != f.SHA)
}

// A file mentioned through an extensionless import may have more than one
// plausible source. Do not silently promote one candidate to a real entry.
type surveyGraph struct {
	config   map[string][]string
	down, up map[string][]string
	unclear  map[string][]string
}

func (s surveyIndex) graph() surveyGraph {
	g := surveyGraph{down: map[string][]string{}, up: map[string][]string{}, unclear: map[string][]string{}, config: map[string][]string{}}
	if s.readContent && len(s.ConfigRefs) > 0 {
		paths := map[string]string{}
		for name := range s.Files {
			if s.current(name) {
				paths[portableHash("ref", s.Token, name)] = name
			}
		}
		for from, refs := range s.ConfigRefs {
			if !s.current(from) {
				continue
			}
			for _, ref := range refs {
				if name := paths[ref]; name != "" && name != s.Files[from].Entry {
					g.config[from] = append(g.config[from], name)
				}
			}
		}
	}
	for name, f := range s.Files {
		if !s.current(name) {
			continue
		}
		for _, ref := range append(append(slices.Clone(f.Imports), f.Entry), g.config[name]...) {
			if ref == "" {
				continue
			}
			dep := ref
			if !s.current(ref) {
				var matches []string
				if path.Ext(ref) == "" {
					for _, suffix := range []string{".ts", ".tsx", ".js", ".jsx", ".mjs", ".cjs", ".vue", ".svelte", ".json"} {
						for _, base := range []string{ref, ref + "/index"} {
							if s.current(base + suffix) {
								matches = append(matches, base+suffix)
							}
						}
					}
				}
				if len(matches) != 1 {
					g.unclear[name] = append(g.unclear[name], ref)
					continue
				}
				dep = matches[0]
			}
			if !slices.Contains(g.down[name], dep) {
				g.down[name] = append(g.down[name], dep)
				g.up[dep] = append(g.up[dep], name)
			}
		}
	}
	for _, ids := range g.up {
		slices.Sort(ids)
	}
	return g
}

// Track callers and dependencies separately. Crossing from a caller to all of
// its other imports would invalidate unrelated evidence on every small change.
func (s surveyIndex) basis(g surveyGraph, origin string) string {
	digest, _, _ := s.evidenceGraph(g, origin)
	return digest
}

func (s surveyIndex) evidenceGraph(g surveyGraph, origin string) (string, []string, bool) {
	if !s.current(origin) {
		return "", nil, true
	}
	h := sha256.New()
	var nodes []string
	limited := false
	for direction, edges := range []map[string][]string{g.down, g.up} {
		seen := map[string]bool{origin: true}
		queue := []string{origin}
		for i := 0; i < len(queue); i++ {
			p := queue[i]
			fmt.Fprintf(h, "v2 %d %q %s\n", direction, p, s.Files[p].SHA)
			if direction == 0 || p != origin {
				nodes = append(nodes, p)
			}
			for _, m := range g.unclear[p] {
				fmt.Fprintf(h, "unknown %q\n", m)
			}
			for _, m := range edges[p] {
				if seen[m] {
					continue
				}
				if len(seen) >= 128 {
					limited = true
					break
				}
				seen[m] = true
				queue = append(queue, m)
			}
		}
	}
	if limited {
		fmt.Fprintf(h, "limited %q\n", s.Started)
	}
	return hex.EncodeToString(h.Sum(nil)), nodes, limited
}

func surveyTestPath(name string) bool {
	base := strings.ToLower(path.Base(name))
	return strings.HasSuffix(base, "_test.go") || strings.HasPrefix(base, "test_") ||
		strings.Contains(base, ".test.") || strings.Contains(base, ".spec.") || strings.Contains("/"+name, "/tests/") || strings.Contains("/"+name, "/__tests__/")
}

type surveyLocation struct {
	Path        string `json:"path"`
	SHA         string `json:"sha256"`
	Conditional bool   `json:"conditional,omitempty"`
}

func (s surveyIndex) impact(file string) map[string]any {
	g := s.graph()
	describe := func(name string) surveyLocation {
		f := s.Files[name]
		return surveyLocation{name, f.SHA, f.Dynamic}
	}
	out := map[string]any{"project": s.Project, "revision": s.Revision, "target": describe(file), "pending": len(s.Pending), "unread": s.Unread,
		"scope": "基于当前索引的相对依赖候选。verify 逐一核对摘要后再修改，运行结果单独记录。"}
	limited := s.Limited || len(s.Pending) > 0
	rows := func(list []string, n int) []surveyLocation {
		if len(list) > n {
			limited = true
			list = list[:n]
		}
		result := make([]surveyLocation, len(list))
		for i, name := range list {
			result[i] = describe(name)
		}
		return result
	}
	out["dependencies"] = rows(g.down[file], 8)
	out["direct_users"] = rows(g.up[file], 8)
	bad := g.unclear[file]
	if len(bad) > 6 {
		bad = bad[:6]
		limited = true
	}
	out["unresolved"] = bad
	// Breadth first keeps the shortest known paths, even in a cyclic graph.
	parent := map[string]string{file: ""}
	todo := []string{file}
	var paths [][]string
	var tests []string
	for len(todo) > 0 {
		name := todo[0]
		todo = todo[1:]
		test := surveyTestPath(name)
		if test {
			if len(tests) < 8 {
				tests = append(tests, name)
			} else {
				limited = true
			}
			continue
		}
		switch path.Base(name) {
		case "package.json", "main.go", "index.html", "main.py", "__main__.py", "main.rs":
			if len(paths) < 3 {
				var chain []string
				for x := name; x != ""; x = parent[x] {
					if len(chain) == 12 {
						limited = true
						break
					}
					chain = append(chain, x)
				}
				if chain[len(chain)-1] == file {
					paths = append(paths, chain)
				}
			} else {
				limited = true
			}
		}
		for _, next := range g.up[name] {
			if _, seen := parent[next]; seen {
				continue
			}
			if len(parent) >= 128 {
				limited = true
				break
			}
			parent[next] = name
			todo = append(todo, next)
		}
	}
	out["entry_paths"] = paths
	out["test_candidates"] = rows(tests, 8)
	out["affected_seen"] = len(parent) - 1
	out["limited"] = limited
	return out
}
