// AI-CHAIN: settings.main -> core.rpc | LoadPrompts 固定本轮 Eyra 分区
package CORE

import (
	"encoding/json"
	"errors"
	"io"
	"os"
	"path/filepath"
	"unicode/utf8"
)

// One file, one read. An intentionally empty generation still wins over every legacy source.
func fixedEyraPrompt(dir string) (PromptStatus, bool, error) {
	file := filepath.Join(dir, "Eyra.sections.json")
	st := PromptStatus{Dir: dir, Agreement: true}
	info, err := os.Lstat(file)
	if os.IsNotExist(err) {
		return st, false, nil
	}
	if err != nil {
		return st, true, err
	}
	invalid := errors.New("Eyra 提示词分区无效，原档案保留，请恢复有效版本")
	if !info.Mode().IsRegular() || info.Size() > 16<<20 {
		return st, true, invalid
	}
	f, err := os.Open(file)
	if err != nil {
		return st, true, err
	}
	defer f.Close()
	data, err := io.ReadAll(io.LimitReader(f, (16<<20)+1))
	if err != nil {
		return st, true, err
	}
	var doc struct {
		Schema   int
		Sections map[string]struct{ Text *string }
	}
	if len(data) > 16<<20 || !utf8.Valid(data) || json.Unmarshal(data, &doc) != nil || doc.Schema != 1 || len(doc.Sections) != 3 {
		return st, true, invalid
	}
	for i, id := range []string{"self", "work", "boundary"} {
		text := doc.Sections[id].Text
		if text == nil || len(*text) > 2<<20 {
			return st, true, invalid
		}
		st.Layers = append(st.Layers, Layer{ID: id, Title: []string{"人格", "工作", "安全"}[i], Path: file, File: filepath.Base(file), Source: "custom", Body: *text})
	}
	st.Text = AssemblePrompt(st.Layers)
	return st, true, nil
}
