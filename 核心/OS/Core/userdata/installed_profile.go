// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Core/userdata/AGENTS.md | ring 0
// Chains: module-local; query impact before editing
// Regions: installedProfileFile; installationProfile; installedProfile; PrepareInstalledProfile
// Impact: python -B scripts/code-atlas.py show Core/userdata/installed_profile.go
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

package userdata

import (
	"bytes"
	"encoding/json"
	"fmt"
	"io"
	"os"
	"path/filepath"
	"runtime"
	"strings"
	"unicode/utf8"

	"github.com/aieyra/aieyra-os/CORE/internal/privatefile"
	"github.com/aieyra/aieyra-os/contracts/storage"
)

const installedProfileFile = ".aieyra-installation.json"

type installationProfile struct {
	Schema int    `json:"schema"`
	Root   string `json:"dataRoot"`
	ID     string `json:"profileId"`
}

func installedProfile(root string) (storage.Profile, bool, error) {
	file := filepath.Join(root, installedProfileFile)
	info, err := os.Lstat(file)
	if os.IsNotExist(err) {
		return storage.Profile{}, false, nil
	}
	if err != nil {
		return storage.Profile{}, true, err
	}
	if err := ordinary(file); err != nil {
		return storage.Profile{}, true, err
	}
	if storage.IsRedirectedEntry(file, info) || !info.Mode().IsRegular() || info.Size() > 8192 {
		return storage.Profile{}, true, fmt.Errorf("安装资料声明无效")
	}
	f, err := os.Open(file)
	if err != nil {
		return storage.Profile{}, true, fmt.Errorf("安装资料声明无法读取")
	}
	defer f.Close()
	fst, err := f.Stat()
	if err != nil || !fst.Mode().IsRegular() || !os.SameFile(info, fst) || fst.Size() > 8192 {
		return storage.Profile{}, true, fmt.Errorf("安装资料声明无效")
	}
	raw, err := io.ReadAll(io.LimitReader(f, 8193))
	if err != nil || len(raw) > 8192 || !utf8.Valid(raw) {
		return storage.Profile{}, true, fmt.Errorf("安装资料声明无法读取")
	}
	var binding installationProfile
	dec := json.NewDecoder(bytes.NewReader(raw))
	dec.DisallowUnknownFields()
	if dec.Decode(&binding) != nil || dec.Decode(new(any)) != io.EOF || binding.Schema != 1 ||
		rejectUnsafeRawPath(binding.Root) != nil || !filepath.IsAbs(binding.Root) ||
		binding.ID == "" || hasControlChars(binding.ID) {
		return storage.Profile{}, true, fmt.Errorf("安装资料声明无法读取")
	}
	if err := ordinary(binding.Root); err != nil {
		return storage.Profile{}, true, err
	}
	marker, err := storage.ReadMarker(binding.Root)
	if err != nil || marker == nil || marker.ID != binding.ID {
		return storage.Profile{}, true, fmt.Errorf("找不到安装时选定的资料，请检查资料目录：%s", binding.Root)
	}
	if marker.State == "migrating" {
		return storage.Profile{}, true, fmt.Errorf("安装资料仍在迁移中，请先完成或恢复迁移，原资料已保留：%s", binding.Root)
	}
	if marker.State != "ready" {
		return storage.Profile{}, true, fmt.Errorf("找不到安装时选定的资料，请检查资料目录：%s", binding.Root)
	}
	config, err := storage.ResolveConfig(filepath.Join(binding.Root, marker.Config))
	if err != nil {
		return storage.Profile{}, true, err
	}
	if err := validateConfig(config); err != nil {
		return storage.Profile{}, true, err
	}
	profile, err := storage.Bind(config)
	return profile, true, err
}

// PrepareInstalledProfile binds a fresh product directory to the selected
// private profile. The default in-installation Data directory needs no pointer.
func PrepareInstalledProfile(stage, finalRoot, dataRoot string) error {
	if err := rejectUnsafeRawPath(stage); err != nil {
		return fmt.Errorf("安装暂存目录无效")
	}
	if err := rejectUnsafeRawPath(dataRoot); err != nil {
		return fmt.Errorf("用户资料目录无效")
	}
	if err := rejectUnsafeRawPath(finalRoot); err != nil {
		return fmt.Errorf("安装目录无效")
	}
	absStage, err := filepath.Abs(strings.TrimSpace(stage))
	if err != nil {
		return fmt.Errorf("安装暂存目录无效")
	}
	if err := ordinary(absStage); err != nil {
		return err
	}
	absData, err := filepath.Abs(strings.TrimSpace(dataRoot))
	if err != nil {
		return fmt.Errorf("用户资料目录无效")
	}
	absFinal, err := filepath.Abs(strings.TrimSpace(finalRoot))
	if err != nil {
		return fmt.Errorf("安装目录无效")
	}
	defaultData := filepath.Join(absFinal, "Data")
	sameDefault := absData == defaultData
	if runtime.GOOS == "windows" {
		sameDefault = strings.EqualFold(absData, defaultData)
	}
	if sameDefault {
		_, err := Init(filepath.Join(absStage, "Data"))
		return err
	}
	profile, err := Init(absData)
	if err != nil {
		return err
	}
	if err := validateConfig(profile.Config); err != nil {
		return err
	}
	marker, err := storage.ReadMarker(absData)
	if err != nil {
		return err
	}
	if marker == nil || marker.State != "ready" {
		return fmt.Errorf("用户资料尚未就绪")
	}
	data, err := json.Marshal(installationProfile{Schema: 1, Root: absData, ID: marker.ID})
	if err != nil {
		return err
	}
	file := filepath.Join(absStage, installedProfileFile)
	if err := ordinary(file); err != nil {
		return err
	}
	return privatefile.Write(file, data)
}
