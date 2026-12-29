package fstools

import (
	"bytes"
	"context"
	"crypto/sha256"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"os"
	"path/filepath"
	"regexp"
	"strings"
	"unicode/utf8"

	"github.com/aieyra/aieyra-os/contracts/storage"
)

// omissionPlaceholderPattern catches lazy LLM placeholders like
// `// ... existing code ...`, `/* rest unchanged */`, `# ... unchanged ...`
// (inspired by Gemini CLI's detectOmissionPlaceholders).
var omissionPlaceholderPattern = regexp.MustCompile(`(?im)^\s*(//|#|/\*|--|<!--)\s*\.\.\.\s*(existing|unchanged|rest|remaining|omitted|more|other|code|same|previous|original|省略|其余|原有)`)

func hasOmissionPlaceholder(oldStr, newStr string) bool {
	placeholders := func(text string) []string {
		var result []string
		for _, line := range strings.Split(text, "\n") {
			if omissionPlaceholderPattern.MatchString(line) {
				result = append(result, strings.TrimSpace(line))
			}
		}
		return result
	}
	previous := make(map[string]int)
	for _, line := range placeholders(oldStr) {
		previous[line]++
	}
	for _, line := range placeholders(newStr) {
		if previous[line] == 0 {
			return true
		}
		previous[line]--
	}
	return false
}

func executeEdit(ctx context.Context, root, rawArgs string, relocate func(string) string) EditResult {
	var args struct {
		Path       string  `json:"path"`
		FilePath   string  `json:"file_path"`
		OldString  string  `json:"old_string"`
		OldText    string  `json:"old_text"`
		NewString  *string `json:"new_string"`
		NewText    *string `json:"new_text"`
		Content    *string `json:"content"`
		ReplaceAll bool    `json:"replace_all"`
		Create     bool    `json:"create"`
	}
	if err := json.Unmarshal([]byte(rawArgs), &args); err != nil {
		return EditResult{OK: false, Error: &ErrorDetail{Code: "invalid_arguments", Message: err.Error()}}
	}
	// Ergonomic alias normalization for Claude/Gemini/OpenAI muscle memory:
	// accept file_path -> path, old_text -> old_string, new_text/content -> new_string.
	if strings.TrimSpace(args.Path) == "" && strings.TrimSpace(args.FilePath) != "" {
		args.Path = args.FilePath
	}
	if args.OldString == "" && args.OldText != "" {
		args.OldString = args.OldText
	}
	var newString string
	switch {
	case args.NewString != nil:
		newString = *args.NewString
	case args.NewText != nil:
		newString = *args.NewText
	case args.Content != nil:
		newString = *args.Content
	default:
		return EditResult{
			OK:   false,
			Path: args.Path,
			Error: &ErrorDetail{
				Code:    "invalid_arguments",
				Message: "缺少 new_string 参数（若确实要删除匹配内容，请显式传入空字符串 \"\"）",
			},
		}
	}
	if len(newString) > MaxEditableFileSize {
		return EditResult{
			OK:   false,
			Path: args.Path,
			Error: &ErrorDetail{
				Code:    "file_too_large",
				Message: "new_string 超过 8 MiB 编辑上限",
			},
		}
	}
	abs, err := resolvePath(root, args.Path, relocate)
	if err != nil {
		return EditResult{OK: false, Path: args.Path, Error: &ErrorDetail{Code: "invalid_path", Message: err.Error()}}
	}
	unlock := lockPath(abs)
	defer unlock()

	if hasOmissionPlaceholder(args.OldString, newString) {
		return EditResult{
			OK:   false,
			Path: abs,
			Error: &ErrorDetail{
				Code:    "omission_placeholder_rejected",
				Message: "检测到 new_string 中包含省略号占位符（如 '// ... existing code ...'），已拒绝写入以防破坏原代码",
				Hint:    "请只替换实际变更的代码片段，不要用占位符概括未改动代码",
			},
		}
	}

	if err := rejectSymlinkAncestors(abs); err != nil {
		if errors.Is(err, errSymlinkNotAllowed) {
			return EditResult{
				OK:   false,
				Path: abs,
				Error: &ErrorDetail{
					Code:    "symlink_not_allowed",
					Message: "不支持直接或经由符号链接目录编辑文件，请改用目标真实文件路径",
				},
			}
		}
		return EditResult{OK: false, Path: abs, Error: &ErrorDetail{Code: "read_failed", Message: err.Error()}}
	}

	info, statErr := os.Lstat(abs)
	if os.IsNotExist(statErr) {
		if args.OldString != "" || !args.Create {
			return EditResult{
				OK:   false,
				Path: abs,
				Error: &ErrorDetail{
					Code:    "not_found",
					Message: "目标文件不存在",
					Hint:    "如要新建文件，请明确传入 create=true 和空 old_string；否则请先用 glob_files 核对路径",
				},
			}
		}
		if err := os.MkdirAll(filepath.Dir(abs), 0755); err != nil {
			return EditResult{OK: false, Path: abs, Error: &ErrorDetail{Code: "mkdir_failed", Message: err.Error()}}
		}
		added := countLines(newString)
		return commitEdit(ctx, EditResult{
			Path:         abs,
			Action:       "created",
			MatchTier:    "create",
			Replacements: 1,
			AddedLines:   added,
			StartLine:    1,
			EndLine:      added,
		}, []byte(newString), 0644, nil)
	}
	if statErr != nil {
		return EditResult{OK: false, Path: abs, Error: &ErrorDetail{Code: "read_failed", Message: statErr.Error()}}
	}
	if storage.IsRedirectedEntry(abs, info) {
		return EditResult{
			OK:   false,
			Path: abs,
			Error: &ErrorDetail{
				Code:    "symlink_not_allowed",
				Message: "不支持直接编辑符号链接或重解析点，请改用目标真实文件路径",
			},
		}
	}
	if info.IsDir() {
		return EditResult{
			OK:   false,
			Path: abs,
			Error: &ErrorDetail{
				Code:    "is_directory",
				Message: "目标路径是目录，无法作为文件编辑",
			},
		}
	}
	if !info.Mode().IsRegular() {
		return EditResult{
			OK:   false,
			Path: abs,
			Error: &ErrorDetail{
				Code:    "not_regular_file",
				Message: "目标不是普通文件，无法编辑",
			},
		}
	}
	if info.Size() > MaxEditableFileSize {
		return EditResult{OK: false, Path: abs, Error: &ErrorDetail{Code: "file_too_large", Message: "文件超过 8 MiB 编辑上限"}}
	}
	rawBytes, readErr := readBoundedRegularFile(abs, MaxEditableFileSize)
	if errors.Is(readErr, errEditTooLarge) {
		return EditResult{OK: false, Path: abs, Error: &ErrorDetail{Code: "file_too_large", Message: "文件超过 8 MiB 编辑上限"}}
	}
	if errors.Is(readErr, errEditNonRegular) {
		return EditResult{OK: false, Path: abs, Error: &ErrorDetail{Code: "not_regular_file", Message: "目标不是普通文件，无法编辑"}}
	}
	if readErr != nil {
		return EditResult{OK: false, Path: abs, Error: &ErrorDetail{Code: "read_failed", Message: readErr.Error()}}
	}
	if isLikelyBinary(rawBytes) {
		return EditResult{
			OK:   false,
			Path: abs,
			Error: &ErrorDetail{
				Code:    "binary_file",
				Message: "检测到二进制文件，无法作为文本编辑",
			},
		}
	}
	baseHash := sha256.Sum256(rawBytes)
	if args.OldString == "" {
		return EditResult{
			OK:   false,
			Path: abs,
			Error: &ErrorDetail{
				Code:    "empty_old_string",
				Message: "文件已存在时 old_string 不能为空",
				Hint:    "请先用 read_file 读取要修改的行，提供精确的 old_string",
			},
		}
	}

	// Preserve original line endings & trailing newline.
	useCRLF := strings.Contains(string(rawBytes), "\r\n")
	hadTrailingNL := strings.HasSuffix(string(rawBytes), "\n")
	origLF := strings.ReplaceAll(string(rawBytes), "\r\n", "\n")
	oldLF := strings.ReplaceAll(args.OldString, "\r\n", "\n")
	newLF := strings.ReplaceAll(newString, "\r\n", "\n")

	if oldLF == newLF {
		return EditResult{OK: false, Path: abs, Error: &ErrorDetail{Code: "no_change", Message: "old_string 与 new_string 完全相同，未修改文件"}}
	}

	updated, tier, count, startLine, endLine, errDetail := applyProgressiveReplace(origLF, oldLF, newLF, args.ReplaceAll)
	if errDetail != nil {
		nearest := findNearestSnippet(origLF, oldLF)
		return EditResult{OK: false, Path: abs, NearestLines: nearest, Error: errDetail}
	}

	// Restore trailing newline when file originally ended with one.
	if hadTrailingNL && updated != "" && !strings.HasSuffix(updated, "\n") {
		updated += "\n"
	}
	out := updated
	if useCRLF {
		out = strings.ReplaceAll(updated, "\n", "\r\n")
	}

	mode := info.Mode().Perm()
	if mode == 0 {
		mode = 0644
	}
	removed := countLines(oldLF) * count
	added := countLines(newLF) * count
	return commitEdit(ctx, EditResult{
		Path:         abs,
		Action:       "edited",
		MatchTier:    tier,
		Replacements: count,
		AddedLines:   added,
		RemovedLines: removed,
		StartLine:    startLine,
		EndLine:      endLine,
	}, []byte(out), mode, baseHash[:])
}

// applyProgressiveReplace implements the 4-tier matching strategy:
// 1) exact -> 2) flexible (indentation-insensitive, restores original indent) ->
// 3) regex (whitespace-flexible token match) -> 4) fuzzy (unique <=10% edit distance).
func applyProgressiveReplace(content, oldStr, newStr string, replaceAll bool) (string, string, int, int, int, *ErrorDetail) {
	// Tier 1: Exact match
	exactCount := strings.Count(content, oldStr)
	if exactCount > 0 {
		if exactCount > 1 && !replaceAll {
			lines := matchLineNumbers(content, oldStr)
			return "", "", 0, 0, 0, &ErrorDetail{
				Code:    "ambiguous_match",
				Message: fmt.Sprintf("old_string 在文件中匹配到 %d 处（行 %s），拒绝盲目替换", exactCount, lines),
				Hint:    "请补充前后 2-3 行上下文使匹配唯一，或设置 replace_all=true",
			}
		}
		idx := strings.Index(content, oldStr)
		startLine := 1 + strings.Count(content[:idx], "\n")
		endLine := startLine + strings.Count(newStr, "\n")
		var replaced string
		if replaceAll {
			replaced = strings.ReplaceAll(content, oldStr, newStr)
		} else {
			replaced = strings.Replace(content, oldStr, newStr, 1)
			exactCount = 1
		}
		return replaced, "exact", exactCount, startLine, endLine, nil
	}

	// Tier 2: Flexible (trimmed lines, preserving original base indentation)
	if updated, cnt, sl, el, multi := flexibleLineReplace(content, oldStr, newStr, replaceAll); cnt > 0 {
		if multi && !replaceAll {
			return "", "", 0, 0, 0, &ErrorDetail{
				Code:    "ambiguous_match",
				Message: fmt.Sprintf("去缩进匹配到 %d 处候选，拒绝盲目替换", cnt),
				Hint:    "请补充更多上下文行以精确定位",
			}
		}
		return updated, "flexible", cnt, sl, el, nil
	}

	// Tier 3: Token-whitespace regex match (single unique occurrence only)
	if updated, ok, sl, el := regexTokenReplace(content, oldStr, newStr); ok {
		return updated, "regex", 1, sl, el, nil
	}

	// Tier 4: Unique fuzzy window match (Levenshtein distance <= 10%)
	if updated, ok, sl, el := fuzzyWindowReplace(content, oldStr, newStr); ok {
		return updated, "fuzzy", 1, sl, el, nil
	}

	return "", "", 0, 0, 0, &ErrorDetail{
		Code:    "match_not_found",
		Message: "未能在文件中找到匹配的 old_string（已尝试 exact / flexible / regex / fuzzy<=10%）",
		Hint:    "请参考 nearest_lines 中的真实文件内容，或用 read_file 重新核对目标行号",
	}
}

func flexibleLineReplace(content, oldStr, newStr string, replaceAll bool) (string, int, int, int, bool) {
	srcLines := strings.Split(content, "\n")
	oldLines := strings.Split(oldStr, "\n")
	if len(oldLines) == 0 || (len(oldLines) == 1 && strings.TrimSpace(oldLines[0]) == "") {
		return "", 0, 0, 0, false
	}
	trimmedOld := make([]string, len(oldLines))
	for i, l := range oldLines {
		trimmedOld[i] = strings.TrimSpace(l)
	}
	var hits []int
	for i := 0; i+len(oldLines) <= len(srcLines); i++ {
		ok := true
		for j := 0; j < len(oldLines); j++ {
			if strings.TrimSpace(srcLines[i+j]) != trimmedOld[j] {
				ok = false
				break
			}
		}
		if ok {
			hits = append(hits, i)
			if replaceAll {
				i += len(oldLines) - 1
			}
		}
	}
	if len(hits) == 0 {
		return "", 0, 0, 0, false
	}
	if len(hits) > 1 && !replaceAll {
		return "", len(hits), 0, 0, true
	}

	// Apply from last hit to first so indices remain valid.
	outLines := append([]string(nil), srcLines...)
	replacementCount := 0
	for k := len(hits) - 1; k >= 0; k-- {
		pos := hits[k]
		reindented := replacementLines(srcLines[pos:pos+len(oldLines)], oldLines, newStr)
		replacementCount = len(reindented)
		tail := append([]string(nil), outLines[pos+len(oldLines):]...)
		outLines = append(append(outLines[:pos], reindented...), tail...)
	}
	sl := hits[0] + 1
	el := sl + max(1, replacementCount) - 1
	return strings.Join(outLines, "\n"), len(hits), sl, el, false
}

func replacementLines(source, old []string, replacement string) []string {
	if replacement == "" {
		return nil
	}
	lines := strings.Split(replacement, "\n")
	oldIndent, sourceIndent := commonIndent(old), commonIndent(source)
	newIndent := commonIndent(lines)
	if !strings.HasPrefix(newIndent, oldIndent) {
		oldIndent = newIndent
	}
	for i, line := range lines {
		if strings.TrimSpace(line) != "" {
			lines[i] = sourceIndent + strings.TrimPrefix(line, oldIndent)
		}
	}
	return lines
}

func commonIndent(lines []string) string {
	best := ""
	set := false
	for _, l := range lines {
		if strings.TrimSpace(l) == "" {
			continue
		}
		indent := l[:len(l)-len(strings.TrimLeft(l, " \t"))]
		if !set {
			best = indent
			set = true
			continue
		}
		length := 0
		for length < min(len(indent), len(best)) && indent[length] == best[length] {
			length++
		}
		best = best[:length]
	}
	return best
}

func regexTokenReplace(content, oldStr, newStr string) (string, bool, int, int) {
	tokens := strings.Fields(oldStr)
	if len(tokens) < 3 || len(tokens) > 80 {
		return "", false, 0, 0
	}
	escaped := make([]string, len(tokens))
	for i, tok := range tokens {
		escaped[i] = regexp.QuoteMeta(tok)
	}
	re, err := regexp.Compile(strings.Join(escaped, `\s+`))
	if err != nil {
		return "", false, 0, 0
	}
	locs := re.FindAllStringIndex(content, 3)
	if len(locs) != 1 {
		return "", false, 0, 0
	}
	start, end := locs[0][0], locs[0][1]
	lineStart := strings.LastIndex(content[:start], "\n") + 1
	if strings.Trim(content[lineStart:start], " \t") == "" {
		start = lineStart
		expandedNL := false
		if strings.HasSuffix(oldStr, "\n") {
			trail := end
			for trail < len(content) && (content[trail] == ' ' || content[trail] == '\t') {
				trail++
			}
			if trail < len(content) && content[trail] == '\n' {
				end = trail + 1
				expandedNL = true
			}
		}
		srcBlock := content[start:end]
		oldBlock := oldStr
		newBlock := newStr
		if expandedNL {
			srcBlock = strings.TrimSuffix(srcBlock, "\n")
			oldBlock = strings.TrimSuffix(oldBlock, "\n")
			newBlock = strings.TrimSuffix(newBlock, "\n")
		}
		reindented := replacementLines(strings.Split(srcBlock, "\n"), strings.Split(oldBlock, "\n"), newBlock)
		replaced := strings.Join(reindented, "\n")
		if expandedNL && newStr != "" {
			replaced += "\n"
		}
		sl := 1 + strings.Count(content[:start], "\n")
		el := sl + strings.Count(strings.TrimSuffix(replaced, "\n"), "\n")
		return content[:start] + replaced + content[end:], true, sl, el
	}
	sl := 1 + strings.Count(content[:start], "\n")
	el := sl + strings.Count(newStr, "\n")
	return content[:start] + newStr + content[end:], true, sl, el
}

func fuzzyWindowReplace(content, oldStr, newStr string) (string, bool, int, int) {
	oldLines := strings.Split(oldStr, "\n")
	if len(oldLines) < 2 || len(oldLines) > 40 || len(oldStr) < 20 || len(oldStr) > 4000 {
		return "", false, 0, 0
	}
	srcLines := strings.Split(content, "\n")
	if len(srcLines) < len(oldLines) || len(srcLines) > 3000 {
		return "", false, 0, 0
	}
	normOld := strings.Join(strings.Fields(oldStr), " ")
	normOldLen := utf8.RuneCountInString(normOld)
	maxDist := max(1, normOldLen/10) // <= 10% tolerance（按字符数计算，避免中文 UTF-8 字节放大容差）

	bestPos, bestDist, secondDist := -1, maxDist+1, maxDist+1
	for i := 0; i+len(oldLines) <= len(srcLines); i++ {
		cand := strings.Join(strings.Fields(strings.Join(srcLines[i:i+len(oldLines)], "\n")), " ")
		diffLen := utf8.RuneCountInString(cand) - normOldLen
		if diffLen < 0 {
			diffLen = -diffLen
		}
		if diffLen > maxDist {
			continue
		}
		d := levenshteinBounded(normOld, cand, maxDist)
		if d < bestDist {
			secondDist = bestDist
			bestDist = d
			bestPos = i
		} else if d < secondDist {
			secondDist = d
		}
	}
	// Only reject as ambiguous if the runner-up is also a genuinely close match
	// (distinct from an overlapping shifted window of the same block).
	if bestPos < 0 || bestDist > maxDist || (secondDist <= maxDist && secondDist <= bestDist+1) {
		return "", false, 0, 0
	}
	newLines := replacementLines(srcLines[bestPos:bestPos+len(oldLines)], oldLines, newStr)
	tail := append([]string(nil), srcLines[bestPos+len(oldLines):]...)
	out := append(append(append([]string(nil), srcLines[:bestPos]...), newLines...), tail...)
	return strings.Join(out, "\n"), true, bestPos + 1, bestPos + max(1, len(newLines))
}

func levenshteinBounded(a, b string, limit int) int {
	ra, rb := []rune(a), []rune(b)
	la, lb := len(ra), len(rb)
	if la-lb > limit || lb-la > limit {
		return limit + 1
	}
	prev := make([]int, lb+1)
	curr := make([]int, lb+1)
	for j := 0; j <= lb; j++ {
		prev[j] = j
	}
	for i := 1; i <= la; i++ {
		curr[0] = i
		rowMin := curr[0]
		for j := 1; j <= lb; j++ {
			cost := 0
			if ra[i-1] != rb[j-1] {
				cost = 1
			}
			v := min(prev[j]+1, min(curr[j-1]+1, prev[j-1]+cost))
			curr[j] = v
			if v < rowMin {
				rowMin = v
			}
		}
		if rowMin > limit {
			return limit + 1
		}
		prev, curr = curr, prev
	}
	return prev[lb]
}

func findNearestSnippet(content, oldStr string) string {
	oldLines := strings.Split(oldStr, "\n")
	anchor := ""
	for _, l := range oldLines {
		if t := strings.TrimSpace(l); len(t) >= 4 {
			anchor = t
			break
		}
	}
	if anchor == "" {
		return ""
	}
	srcLines := strings.Split(content, "\n")
	bestIdx, bestScore := -1, 0
	words := strings.Fields(strings.ToLower(anchor))
	for i, l := range srcLines {
		low := strings.ToLower(l)
		score := 0
		for _, w := range words {
			if len(w) >= 2 && strings.Contains(low, w) {
				score++
			}
		}
		if score > bestScore {
			bestScore = score
			bestIdx = i
		}
	}
	if bestIdx < 0 || bestScore == 0 {
		return ""
	}
	start := max(0, bestIdx-3)
	end := min(len(srcLines), bestIdx+len(oldLines)+3)
	var b strings.Builder
	for i := start; i < end; i++ {
		fmt.Fprintf(&b, "%d: %s\n", i+1, srcLines[i])
	}
	return b.String()
}

func matchLineNumbers(content, needle string) string {
	var nums []string
	offset := 0
	for len(nums) < 8 {
		idx := strings.Index(content[offset:], needle)
		if idx < 0 {
			break
		}
		line := 1 + strings.Count(content[:offset+idx], "\n")
		nums = append(nums, fmt.Sprint(line))
		offset += idx + len(needle)
	}
	return strings.Join(nums, ", ")
}

func countLines(s string) int {
	if s == "" {
		return 0
	}
	n := strings.Count(s, "\n") + 1
	if strings.HasSuffix(s, "\n") {
		n--
	}
	return max(1, n)
}

var errEditConflict = errors.New("目标文件在编辑期间被外部修改，已中止覆盖")

func commitEdit(ctx context.Context, result EditResult, data []byte, mode os.FileMode, expectedSHA256 []byte) EditResult {
	checked, err := stageEdit(ctx, result.Path, data, mode, result.Action == "created", expectedSHA256)
	if errors.Is(err, context.Canceled) || errors.Is(err, context.DeadlineExceeded) {
		return EditResult{Path: result.Path, Error: &ErrorDetail{Code: "cancelled", Message: "操作已取消"}}
	}
	if errors.Is(err, errEditConflict) {
		return EditResult{Path: result.Path, Error: &ErrorDetail{Code: "conflict", Message: err.Error(), Hint: "请重新 read_file 后再应用修改"}}
	}
	if err != nil {
		return EditResult{Path: result.Path, Error: &ErrorDetail{Code: "write_failed", Message: err.Error()}}
	}
	if checked != nil && !checked.OK {
		return EditResult{Path: result.Path, SyntaxCheck: checked, Error: &ErrorDetail{
			Code: "syntax_error", Message: "语法检查失败，文件未写入", Hint: checked.Error,
		}}
	}
	result.OK, result.SyntaxCheck = true, checked
	captureFileDigest(ctx, data)
	return result
}

func stageEdit(ctx context.Context, path string, data []byte, mode os.FileMode, create bool, expectedSHA256 []byte) (*SyntaxCheckResult, error) {
	if err := ctx.Err(); err != nil {
		return nil, err
	}
	if err := rejectSymlinkAncestors(path); err != nil {
		return nil, errEditConflict
	}
	tmp, err := os.CreateTemp(filepath.Dir(path), ".aieyra-edit-*"+filepath.Ext(path))
	if err != nil {
		return nil, err
	}
	tmpName := tmp.Name()
	defer os.Remove(tmpName)
	if _, err = tmp.Write(data); err != nil {
		_ = tmp.Close()
		return nil, err
	}
	if err = tmp.Sync(); err != nil {
		_ = tmp.Close()
		return nil, err
	}
	if err = tmp.Close(); err != nil {
		return nil, err
	}
	checked := runQuickSyntaxCheck(ctx, path, tmpName, data)
	if err = ctx.Err(); err != nil {
		return nil, err
	}
	if checked != nil && !checked.OK {
		return checked, nil
	}
	if err = os.Chmod(tmpName, mode); err != nil {
		return nil, err
	}
	if err := rejectSymlinkAncestors(path); err != nil {
		return checked, errEditConflict
	}
	if create {
		// Publish the complete file without overwriting one created by another process.
		return checked, publishNewFile(tmpName, path, data, mode, os.Link)
	}
	st, statErr := os.Lstat(path)
	if statErr != nil || storage.IsRedirectedEntry(path, st) || st.Mode()&(os.ModeSymlink|os.ModeIrregular) != 0 || !st.Mode().IsRegular() {
		return checked, errEditConflict
	}
	if len(expectedSHA256) > 0 {
		current, readErr := readBoundedRegularFile(path, MaxEditableFileSize)
		if readErr != nil {
			return checked, fmt.Errorf("%w: %v", errEditConflict, readErr)
		}
		curHash := sha256.Sum256(current)
		if !bytes.Equal(curHash[:], expectedSHA256) {
			return checked, errEditConflict
		}
	}
	return checked, os.Rename(tmpName, path)
}

func publishNewFile(tmpName, path string, data []byte, mode os.FileMode, linkFn func(string, string) error) error {
	err := linkFn(tmpName, path)
	if err == nil || errors.Is(err, os.ErrExist) {
		return err
	}
	// Filesystems without hardlink support (exFAT, FAT32, some SMB/FUSE mounts)
	// still support atomic exclusive creation via O_CREATE|O_EXCL.
	f, openErr := os.OpenFile(path, os.O_CREATE|os.O_EXCL|os.O_WRONLY, mode)
	if openErr != nil {
		return openErr
	}
	_, writeErr := f.Write(data)
	syncErr := f.Sync()
	closeErr := f.Close()
	if writeErr != nil {
		_ = os.Remove(path)
		return writeErr
	}
	if syncErr != nil {
		_ = os.Remove(path)
		return syncErr
	}
	if closeErr != nil {
		_ = os.Remove(path)
		return closeErr
	}
	return nil
}

var (
	errEditTooLarge      = errors.New("file exceeds editable size limit")
	errEditNonRegular    = errors.New("path is not a regular file")
	errSymlinkNotAllowed = errors.New("path traverses symlink or reparse point")
)

func rejectSymlinkAncestors(abs string) error {
	for p := abs; ; p = filepath.Dir(p) {
		info, err := os.Lstat(p)
		if err == nil && (info.Mode()&(os.ModeSymlink|os.ModeIrregular) != 0 || storage.IsRedirectedEntry(p, info)) {
			return fmt.Errorf("%w: %s", errSymlinkNotAllowed, p)
		}
		if err != nil && !os.IsNotExist(err) {
			return err
		}
		parent := filepath.Dir(p)
		if parent == p {
			return nil
		}
	}
}

func readBoundedRegularFile(path string, maxBytes int64) ([]byte, error) {
	linfo, err := os.Lstat(path)
	if err != nil {
		return nil, err
	}
	if storage.IsRedirectedEntry(path, linfo) || !linfo.Mode().IsRegular() {
		return nil, errEditNonRegular
	}
	if linfo.Size() > maxBytes {
		return nil, errEditTooLarge
	}
	f, err := os.Open(path)
	if err != nil {
		return nil, err
	}
	defer f.Close()
	fi, err := f.Stat()
	if err != nil {
		return nil, err
	}
	if !fi.Mode().IsRegular() || !os.SameFile(linfo, fi) {
		return nil, errEditNonRegular
	}
	if fi.Size() > maxBytes {
		return nil, errEditTooLarge
	}
	data, err := io.ReadAll(io.LimitReader(f, maxBytes+1))
	if err != nil {
		return nil, err
	}
	if int64(len(data)) > maxBytes {
		return nil, errEditTooLarge
	}
	return data, nil
}
