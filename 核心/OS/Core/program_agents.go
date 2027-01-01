// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Core/AGENTS.md | ring 0
// Chains: browser-instance, program
// Regions: programAgentCreateKey; programAgentContextKey; programAgentContext; programContactID; embeddedProgram; ensureProgramContacts; programModel; programToolList; programPermissions; programContact; withProgramAgent; valid; programAgentCall; syncInstalledProgramContacts; installedProgramAvailable
// Impact: python -B scripts/code-atlas.py show Core/program_agents.go
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

package CORE

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"github.com/aieyra/aieyra-os/CORE/extensionhost"
	"github.com/aieyra/aieyra-os/CORE/modules"
	"github.com/aieyra/aieyra-os/CORE/platform"
	"maps"
	"os"
	"path/filepath"
	"slices"
	"sort"
	"strings"

	programagent "github.com/aieyra/aieyra-os/agent/program"
	"github.com/aieyra/aieyra-os/contracts/storage"
	centertool "github.com/aieyra/aieyra-os/tool/base/official/center"
	fstools "github.com/aieyra/aieyra-os/tool/base/official/fs"
	toolboxowner "github.com/aieyra/aieyra-os/tool/toolbox"
)

type programAgentCreateKey struct{}

type programAgentContextKey struct{}
type programAgentContext struct {
	manager *AgentManager
	record  AgentRecord
	program string
}

func programContactID(program string) string {
	sum := sha256.Sum256([]byte("aieyra.program.contact/" + program))
	return hex.EncodeToString(sum[:16])
}

// Resolve stock prompts from the old edition without rewriting the personal
// override. Contact editing, optimistic hashes and request assembly use this
// same projection. Any different user text stays byte-for-byte on disk.
func currentProgramPrompt(id, text string) string {
	var name, digest string
	hash := conversationPromptHash(text)
	switch id {
	case programContactID("center"):
		// Recover Nova's stock chat-only text only in editions with the tools.
		if !programUsesTools(CurrentReleaseStage(), "center") {
			return text
		}
		name, digest = "center", "07415a38ecb3567f093da85c4847ad05cffa0d5322fdadd211dbef70fd6fbd20"
		if text == "你是 Nova，负责中枢态势、联系人与工程维护。以纯聊天模式回应；不具备工具，不声称已经查看、修改或执行操作。" {
			digest = hash
		}
	case programContactID("operations"):
		if !programUsesTools(CurrentReleaseStage(), "operations") {
			return text
		}
		name, digest = "operations", "802fd0d180991030ad4604824ecbea89d06a21654c5717649ffcd0314fe5f86d"
		if hash == "14597d23bc4eced8d10b82e5fcdde8a1aea63362a2d1375b39e62c4f6d5c5ae3" {
			digest = hash
		}
	case programContactID("settings"):
		if !seraEnabled(CurrentReleaseStage()) {
			return text
		}
		// Reproject only known factory texts. Keep personal overrides intact.
		const suffix = "。以纯聊天模式回应；不具备工具，不声称已经查看、修改或执行操作。"
		if text == "你是 Sera，负责设置"+suffix || text == "你是 Sera，负责OS设置、参数、模型连接、诊断和更新"+suffix ||
			text == "你是 Sera，负责全局设置、模型连接、诊断、更新和开发验证"+suffix ||
			text == "你是 设置 Agent，负责OS设置、参数、模型连接、诊断和更新"+suffix ||
			hash == "19ce6bd6baae879e332325d7755faccb738e7a6e42884af9c9fe12474d66092e" ||
			hash == "ffbe6e32832ed0a27aef54249b49c0d3740cddf43058480c37de5ab1025eb854" ||
			hash == "a276e4f2228aab3aa535e927a59b0199c711ad5e31d5414849a9cfb9c8343cda" {
			name, digest = "settings", hash
		}
	case programContactID("executor"):
		name, digest = "executor", "9c0751f25e5be486059c60c02fa80b5bbee47e99c5e97f42dbefa8b2ea91c5d9"
		if hash == "3c142ab807d0ed20bcdf07481ea95abb0ef535937884a9ee285b957b04b69e9c" || hash == "ecdd3571cc67857198403022e6f397d79cd75a408a1ff77757b17a77857bfbee" {
			digest = hash
		}
	case programContactID("browser"):
		name, digest = "browser", "fc25c416949f41b022b24810fe4f5efdc1c1c61d39478ffeec2a302fec1c6cf0"
		// Only known unmodified factory Navi prompts qualify. This
		// changes the projected instructions, never tools or their grants.
		if hash == "7e25334e3e2e7a3cfb9880d181e13da0ca2634e872ccd5ac687cee9ea25dd95b" ||
			hash == "f2ca1f9cd10926ef1613a66cd1b1ee3fa3a2c8c7b647c3aab695f100f33f2867" ||
			hash == "65b541046df1a837b581596e0b47cd90d2a772414e4bafb8bedee99a1afacd85" ||
			hash == "54e0879f1e044f78379d21149a3de9c5eda4e42d6c3093ef92659940a606953b" {
			digest = hash
		}
	case programContactID("link"):
		name, digest = "link", "88b2c4e6fdc4de38bfe260a513e0ddbc5991f45c0dee08b5b065d368cad02f47"
		const chat = "你是 Link，负责协作工位、工单与服务器地址簿。以纯聊天模式回应；不具备工具，不声称已经查看、修改或执行操作。"
		if linoOfficeEnabled(CurrentReleaseStage()) && (text == chat || text == strings.Replace(chat, "你是 Link", "你是 Lino", 1) ||
			hash == "1c5af3142b2e91e43d49fccc1165cb1c86a2e64018c0509abdbaea65c138b3cf" ||
			hash == "1548a661b6b28fe7bcfdfca6ccbecdc380389c0f60a134c5855b05b8fc2210af" ||
			hash == "dfb1b6e12f4dfad159be4fa41ed6a705d2ea373f503b0940c38cedeef8340155" ||
			hash == "bbc4c0ef00da40062943a6f74e08e9aededbb92f8966c656456c24d23badaba7" ||
			hash == "f65d6a6484a114c1c04e54156429625c9a1950923416937ec15c6f66d14b5ca7" ||
			hash == "3cfd75d8c184fb8f958152fe2b9b9f71f6d537b456f31ad4f50b6a518c3b3b28") {
			digest = hash
		} else if text == chat {
			return strings.Replace(text, "你是 Link", "你是 Lino", 1)
		}
	case programContactID("workspace"):
		name, digest = "workspace", "bf4ddffe13d5026a170c0bef5a00b12cea5354325d4d6ed99df543411785c8b4"
		if hash == "76a2785e462d15ec0acbc19bc3fedda3e3aa01e94685ecb44e39fb772da4e4c1" || hash == "3059ddf1d512d55060f7a03b1a0cb4f392a3850246e6779a05590e9f15a3230a" {
			digest = hash
		}
		const stockSuffix = "，负责 Workspace 画布、素材、图像与视频任务。以纯聊天模式回应；不具备工具，不声称已经查看、修改或执行操作。"
		for _, role := range []string{"Aria", "Mira", "画布助手"} {
			stock := "你是 " + role + stockSuffix
			if text == stock || text == strings.Replace(stock, "。以纯", "。。以纯", 1) {
				if !programUsesTools(CurrentReleaseStage(), "workspace") {
					return "你是 Mira，Code 项目观察者，负责调查与复核。只报告当前可核实的信息。"
				}
				digest = hash
				break
			}
		}
		if hash == "046a8c52e0c9d687e4ff52be4dc85a68598a267739a491d5d152721aa36a476d" {
			digest = hash
		}
		if hash == "22f5f4da615536bbb80b3631a9dd6e467a40146ad10b2a1a3a5db9bf4809c1fd" || hash == "c17baf2dedf07b2a7c4680d29ffb4ac80a838a5ec5780a9bc69d21df0f8b4844" {
			digest = hash
		}
	default:
		return text
	}
	if hash == digest {
		if next := NormalizePrompt(runtimePrompt("Program/" + name + ".txt")); next != "" {
			return next
		}
	}
	return text
}

func embeddedProgram(program string) bool {
	if program == "" {
		return false
	}
	definition, _ := programagent.Find(program)
	return !definition.Standalone
}

// Registration creates only a profile. Opening a page never chooses a model,
// sends a greeting or starts a request. User overrides are never reinitialized.
func (m *AgentManager) ensureProgramContacts(extra ...programagent.Definition) error {
	stage := CurrentReleaseStage()
	firstRing := stage.FirstRingOnly()
	var portraits []string // lazily populated once, only when assigning new avatars
	for _, def := range append(programagent.Catalog(), extra...) {
		if firstRing && !chatProgram(def.ID) {
			continue
		}
		id := programContactID(def.ID)
		c, err := m.readContact(id)
		if err != nil {
			return err
		}
		if c.Program != "" {
			if c.Program != def.ID {
				return fmt.Errorf("程序智能体身份冲突：%s", def.ID)
			}
			changed := false
			if c.CreatedBy == "system" && c.Defaults != nil && filepath.IsAbs(c.Defaults.Workdir) {
				dir := filepath.Clean(c.Defaults.Workdir)
				owner := filepath.Dir(filepath.Dir(filepath.Dir(dir)))
				managed := filepath.Join(owner, "files", "programs", def.ID)
				if strings.EqualFold(dir, managed) && (strings.EqualFold(owner, m.dir) ||
					strings.EqualFold(filepath.Base(owner), "conversations") && strings.EqualFold(filepath.Base(filepath.Dir(owner)), "sessions")) {
					if _, e := os.Stat(storage.Relocate(m.config, dir)); os.IsNotExist(e) {
						current := filepath.Join(m.dir, "files", "programs", def.ID)
						if e = os.MkdirAll(current, 0700); e != nil {
							return e
						}
						if dir != current {
							c.Defaults.Workdir, changed = current, true
						}
					}
				}
			}
			// One-time upgrade of untouched official defaults. An edited list
			// remains authoritative; later user removal is never re-added.
			if !firstRing && slices.Contains([]string{"browser", "settings"}, def.ID) && c.ProgramToolsVersion < 1 {
				previous := slices.DeleteFunc(slices.Clone(def.Tools), func(name string) bool { return name == "human" || def.ID == "browser" && name == "server" })
				if c.Defaults != nil && slices.Equal(c.Defaults.Tools, previous) {
					c.Defaults.Tools = slices.Clone(def.Tools)
				}
				c.ProgramToolsVersion = 1
				changed = true
			}
			if def.ID == "browser" && c.ProgramToolsVersion < 2 {
				prior := slices.DeleteFunc(slices.Clone(def.Tools), func(name string) bool { return name == "server" })
				if c.Defaults != nil && slices.Equal(c.Defaults.Tools, prior) {
					c.Defaults.Tools = slices.Clone(def.Tools)
				}
				c.ProgramToolsVersion, changed = 2, true
			}
			if !firstRing && def.ID == "center" && c.ProgramToolsVersion < 2 {
				prior := []string{"view_image", "web_search", "agents", "toolbox", "software_api"}
				if c.Defaults != nil && slices.Equal(c.Defaults.Tools, prior) {
					c.Defaults.Tools = slices.Clone(def.Tools)
				}
				c.ProgramToolsVersion, changed = 2, true
			}
			if !firstRing && c.ProgramToolsVersion < 3 && (def.ID == "browser" || def.ID == "center" || def.ID == "link") {
				// Restore only stock grants when the office and address book move to Link.
				// A user-edited selection continues to belong to that contact.
				prior := slices.Clone(def.Tools)
				switch def.ID {
				case "browser":
					prior = slices.Insert(prior, slices.Index(prior, "browser")+1, "server")
				case "center":
					prior = slices.Insert(prior, slices.Index(prior, "human"), "link")
				case "link":
					prior = []string{"view_image", "web_search", "agents", "toolbox", "software_api"}
				}
				if c.Defaults != nil && slices.Equal(c.Defaults.Tools, prior) {
					c.Defaults.Tools = slices.Clone(def.Tools)
				}
				if (def.ID == "browser" && c.Description == "负责网页操作和用户的服务器管理") ||
					(def.ID == "center" && c.Description == "负责中枢态势、协作工位、联系人与工程维护") {
					c.Description = def.Description
				}
				c.ProgramToolsVersion, changed = 3, true
			}
			if def.ID == "center" && c.CreatedBy == "system" && c.Description == "中枢观诊与领航官，负责全维体检、日志归因、拓扑定位、3D 主板控镜与 Link 协同报障。" {
				c.Description, changed = def.Description, true
			}
			if def.ID == "browser" && c.Description == "浏览器专员，负责网页操作、观察与网页开发调试。" {
				c.Description, changed = def.Description, true
			}

			if c.ProgramRoleVersion < 1 && def.ID == "workspace" && c.CreatedBy == "system" && c.Name == "Aria" && c.Description == def.Description {
				c.Name, changed = def.Name, true
			}
			if (def.ID != "executor" && def.ID != "workspace" && def.ID != "link" || c.ProgramRoleVersion < 1) && def.PreviousName != "" && c.Name == def.PreviousName && c.Name != def.Name {
				c.Name, changed = def.Name, true
			}
			if (def.ID != "executor" && def.ID != "workspace" || c.ProgramRoleVersion < 1) && def.PreviousDescription != "" && c.Description == def.PreviousDescription && c.Description != def.Description {
				c.Description, changed = def.Description, true
			}
			if c.ProgramRoleVersion < 1 && (def.ID == "executor" || def.ID == "workspace") {
				c.ProgramRoleVersion, changed = 1, true
			}
			// Only advance untouched system labels once. A subsequent role edit wins.
			if c.ProgramRoleVersion < 2 && (def.ID == "workspace" || def.ID == "link") {
				if c.CreatedBy == "system" && c.Description == def.Description &&
					(def.ID == "workspace" && c.Name == "画布助手" || def.ID == "link" && c.Name == "Link") {
					c.Name = def.Name
				}
				c.ProgramRoleVersion, changed = 2, true
			}
			if def.ID == "workspace" && c.ProgramRoleVersion < 4 {
				if c.CreatedBy == "system" && c.Description == "为 Aria 核查项目入口、维护证据与任务地图，协调领域专家。" {
					c.Description, changed = def.Description, true
				}
			}
			if def.ID == "workspace" && c.ProgramRoleVersion < 3 {
				if c.CreatedBy == "system" && c.Description == "负责 Workspace 画布、素材、图像与视频任务。" {
					c.Description = def.Description
				}
				c.ProgramRoleVersion, changed = 3, true
			}
			if def.ID == "workspace" && c.ProgramRoleVersion < 4 {
				c.ProgramRoleVersion, changed = 4, true
			}
			if def.ID == "operations" && c.CreatedBy == "system" && c.Defaults != nil {
				if c.ProgramRoleVersion < 4 && strings.EqualFold(filepath.Clean(c.Defaults.Workdir), filepath.Join(m.dir, "files", "programs", "operations")) {
					work, e := opsWorkdir(m.config)
					if e != nil {
						return e
					}
					c.Defaults.Workdir, changed = work, true
				}
				if c.Description == "与用户协作经营门店、网站和线上业务，编排项目画布、分析运营数据、开发插件和核实服务状态。" {
					c.Description, changed = def.Description, true
				}
				if c.ProgramRoleVersion < 3 {
					if c.Name == "运营助手" {
						c.Name = def.Name
					}
					if c.Description == "核对授权提供的运营简报、成本和毛利，提示报价差异与待核实项。" {
						c.Description = def.Description
					}
					c.ProgramRoleVersion, changed = 3, true
				}
				if c.ProgramRoleVersion < 4 {
					c.ProgramRoleVersion, changed = 4, true
				}
				if c.ProgramToolsVersion < 5 && programUsesTools(stage, def.ID) {
					// Only the original chat-only role had no selection mode.
					if c.ToolsMode == "" && len(c.Defaults.Tools) == 0 {
						c.Defaults.Tools = scopedProgramTools(def.ID, def.Tools)
					}
					c.ProgramToolsVersion, changed = 5, true
				}
			}
			if def.ID == "center" && c.ProgramToolsVersion < 5 && c.Defaults != nil {
				// Migrate untouched v3 stock Nova tools to flat first-class Center tools;
				// preserve any user-customized capability edits.
				v3Stock := []string{"view_image", "web_search", "agents", "toolbox", "software_api", "human"}
				v3StockSorted := slices.Clone(v3Stock)
				sort.Strings(v3StockSorted)
				curSorted := slices.Clone(c.Defaults.Tools)
				sort.Strings(curSorted)
				if slices.Equal(c.Defaults.Tools, v3Stock) || slices.Equal(curSorted, v3StockSorted) {
					c.Defaults.Tools = slices.Clone(def.Tools)
				}
				if c.Description == "负责中枢态势、联系人与工程维护" {
					c.Description = def.Description
				}
				c.ProgramToolsVersion = 5
				changed = true
			}
			if def.ID == "settings" && seraEnabled(stage) && c.ProgramToolsVersion < 4 && c.Defaults != nil {
				// Earlier shell releases saved an empty list for the built-in settings chat.
				// Upgrade that exact factory profile once. A user edit or opt-out wins.
				if c.CreatedBy == "system" && c.ToolsMode == "" && seraStockTools(c.Defaults.Tools) {
					c.Defaults.Tools = scopedProgramTools(def.ID, def.Tools)
				}
				if c.CreatedBy == "system" && c.Description == "负责设置" {
					c.Description = def.Description
				}
				c.ProgramToolsVersion, changed = 4, true
			}
			if stage.ShellOnly && computerProgram(def.ID) && c.ProgramToolsVersion < 4 && c.Defaults != nil {
				// Only untouched factory defaults inherit the new project gateway.
				visible := scopedProgramTools(def.ID, def.Tools)
				previous := slices.DeleteFunc(slices.Clone(visible), func(name string) bool { return name == "work_computer" })
				if len(previous) > 0 && slices.Equal(previous, c.Defaults.Tools) {
					c.Defaults.Tools = visible
				}
				c.ProgramToolsVersion = 4
				changed = true
			}
			initialized, e := m.initializeAvatarInBatch(&c, &portraits)
			if e != nil {
				return e
			}
			changed = changed || initialized
			if changed {
				if err = m.writeContact(c); err != nil {
					return err
				}
			}
			continue
		}
		if c.CreatedBy != "" || c.Defaults != nil || c.Builtin != "" {
			return fmt.Errorf("程序智能体标识已被占用：%s", def.ID)
		}
		dir := filepath.Join(m.dir, "files", "programs", def.ID)
		if def.ID == "operations" {
			dir, err = opsWorkdir(m.config)
			if err != nil {
				return err
			}
		}
		if err = os.MkdirAll(dir, 0700); err != nil {
			return err
		}
		prompt := runtimePrompt(def.Prompt)
		if (def.ID == "browser" || def.ID == "settings" || def.ID == "operations" || centerProgram(def.ID)) && stage.ShellOnly {
			def.Tools = scopedProgramTools(def.ID, def.Tools)
		}
		if !programUsesTools(stage, def.ID) {
			if len(def.Tools) > 0 && def.ID != "workspace" && !(def.ID == "settings" && seraEnabled(stage)) {
				prompt = "你是 " + def.Name + "，" + strings.TrimSuffix(def.Description, "。") + "。以纯聊天模式回应；不具备工具，不声称已经查看、修改或执行操作。"
			}
			def.Tools = []string{}
		}
		file, err := childPromptFile(m.config, id)
		if err != nil {
			return err
		}
		if err = os.MkdirAll(filepath.Dir(file), 0700); err != nil {
			return err
		}
		f, err := os.OpenFile(file, os.O_WRONLY|os.O_CREATE|os.O_EXCL, 0600)
		if err == nil {
			_, err = f.WriteString(prompt)
			closeErr := f.Close()
			if err != nil {
				return err
			}
			if closeErr != nil {
				return closeErr
			}
		} else if !os.IsExist(err) {
			return err
		}
		c = conversationContact{ID: id, Program: def.ID, ProgramRoleVersion: 2, ProgramToolsVersion: 1, Name: def.Name, Description: def.Description, CreatedBy: "system", Defaults: &AgentSpec{Tools: slices.Clone(def.Tools), Workdir: dir}}
		if def.ID == "browser" || def.ID == "link" {
			c.ProgramToolsVersion = 3
		}
		if centerProgram(def.ID) {
			c.ProgramToolsVersion = 5
		}
		if stage.ShellOnly && computerProgram(def.ID) {
			c.ProgramToolsVersion = 4
		}
		if def.ID == "operations" {
			c.ProgramRoleVersion = 4
			if programUsesTools(stage, def.ID) {
				c.ProgramToolsVersion = 5
			}
		}
		if _, err = m.initializeAvatarInBatch(&c, &portraits); err != nil {
			return err
		}
		if err = m.writeContact(c); err != nil {
			return err
		}
	}
	return nil
}

// An empty program binding follows Eyra without copying its model ID into the
// contact. Explicit choices remain authoritative, including disabled models.
func (m *AgentManager) programModel(c conversationContact) (string, error) {
	s, err := Load(m.config)
	if err != nil {
		return "", err
	}
	return selectedProgramModel(s, c)
}

func selectedProgramModel(s *Settings, c conversationContact) (string, error) {
	id := s.defaultMotherModel()
	if c.Defaults != nil && c.Defaults.ModelID != "" {
		id = c.Defaults.ModelID
	}
	if s.rolePoolProfile(id) == nil {
		return "", fmt.Errorf("请从模型池选择可用模型")
	}
	return id, nil
}

func chatProgram(id string) bool {
	return id == "settings" || id == "center" || id == "center_lab" || id == "link" || id == "workspace" || id == "iris" || id == "operations" ||
		computerProgram(id) && programUsesTools(CurrentReleaseStage(), id)
}

// Lino's direct tools and the legacy Link manual share portable authorization.
// Never copy dormant, general-purpose host tools into the program session.
func linoOfficeEnabled(stage ReleaseStage) bool {
	return stage.ShellOnly && stage.PortableToolbox && !stage.ChatOnly && programagent.AllowsProgram("link")
}

func programUsesTools(stage ReleaseStage, id string) bool {
	if id == "operations" {
		return !stage.ChatOnly && (stage.ShellOnly || !stage.FirstRingOnly()) && programagent.AllowsProgram(id)
	}
	if !stage.FirstRingOnly() {
		return true
	}
	if stage.ChatOnly || !stage.ShellOnly {
		return false
	}
	if id == "settings" {
		return seraEnabled(stage)
	}
	return computerProgram(id) || centerProgram(id) && programagent.AllowsProgram(id)
}

func programRoleOptions(id string) []string {
	if !CurrentReleaseStage().ShellOnly || (!computerProgram(id) && !centerProgram(id)) {
		return nil
	}
	def, ok := programagent.Find(id)
	if !ok {
		return nil
	}
	return scopedProgramTools(id, def.Tools)
}

func editedProgramTools(c conversationContact, options, requested []string) ([]string, error) {
	if c.Defaults == nil {
		return nil, fmt.Errorf("程序角色没有工具配置")
	}
	// Editing this edition's visible choices must not destroy dormant grants.
	out := slices.DeleteFunc(slices.Clone(c.Defaults.Tools), func(name string) bool { return slices.Contains(options, name) })
	for _, name := range requested {
		if !slices.Contains(options, name) {
			return nil, fmt.Errorf("超出角色工具范围：%s", name)
		}
		if !slices.Contains(out, name) {
			out = append(out, name)
		}
	}
	return out, nil
}

func programToolList(requested []string, program ...string) ([]string, error) {
	if CurrentReleaseStage().ChatOnly {
		return []string{}, nil
	}
	if len(program) > 0 && program[0] == "operations" {
		def, ok := programagent.Find("operations")
		if !ok || !programUsesTools(CurrentReleaseStage(), "operations") {
			return []string{}, nil
		}
		for _, n := range requested {
			if !slices.Contains(def.Tools, n) {
				return nil, fmt.Errorf("未开放的运营工具 %s", n)
			}
		}
		return scopedProgramTools("operations", slices.Clone(requested)), nil
	}
	allowed := append([]string{"work_computer", "view_image", "web_search", "agents", "memory", "toolbox"}, conversationWorkTools...)
	allowed = append(allowed, fstools.ToolNames...)
	allowed = append(allowed, toolboxowner.Names()...)
	out := []string{"view_image", "web_search", "memory"}
	if len(program) > 0 && program[0] == "workstation" {
		out = []string{}
		allowed = []string{"work_computer", "update_plan"}
	} else if len(program) > 0 && program[0] == "center" {
		out = []string{"view_image"}
		allowed = append([]string{"view_image", "human", "agents", "toolbox", "memory"}, centertool.NovaTools...)
	} else if len(program) > 0 && program[0] == "center_lab" {
		out = []string{"view_image"}
		allowed = append([]string{"view_image", "human", "memory"}, centertool.VexTools...)
	}
	for _, name := range requested {
		if !slices.Contains(allowed, name) {
			return nil, fmt.Errorf("未知程序工具：%s", name)
		}
		if !slices.Contains(out, name) {
			out = append(out, name)
		}
	}
	sort.Strings(out)
	return out, nil
}

func programPermissions(ctx context.Context, tools []string) context.Context {
	if CurrentReleaseStage().ChatOnly {
		return WithToolPermissions(ctx, []string{})
	}
	return WithToolPermissions(ctx, append(slices.Clone(tools), "memory"))
}

func (m *AgentManager) programContact(r AgentRecord) (conversationContact, bool) {
	c, err := m.contactOf(r)
	return c, err == nil && c.Program != "" && r.Link == nil && c.ID == programContactID(c.Program) &&
		(r.Spec.GroupID == "" || codingCanvasContact(c) && r.Spec.GroupID == codingScopeID())
}

func (m *AgentManager) withProgramAgent(ctx context.Context, r AgentRecord) context.Context {
	if c, ok := m.programContact(r); ok {
		return context.WithValue(ctx, programAgentContextKey{}, programAgentContext{manager: m, record: r, program: c.Program})
	}
	return ctx
}

func (p programAgentContext) valid(ctx context.Context) error {
	if p.manager == nil || ctx.Err() != nil {
		return fmt.Errorf("程序智能体已停止")
	}
	if err := p.manager.checkConversationAuthority(p.record); err != nil {
		return err
	}
	r, err := p.manager.Status(p.manager.owner, p.record.ID)
	if err != nil || r.Generation != p.record.Generation || !activeAgent(r.State) || r.State == "cancelling" || r.LinkCancelled {
		return fmt.Errorf("程序任务代次已结束")
	}
	c, ok := p.manager.programContact(r)
	if !ok || c.Program != p.program || c.Deleted {
		return fmt.Errorf("程序绑定已失效")
	}
	return nil
}

func (h *WorkspaceHost) programAgentCall(ctx context.Context, m *AgentManager, raw json.RawMessage) (any, error) {
	var p struct {
		Action, Program string
		partnerScope
	}
	if err := json.Unmarshal(raw, &p); err != nil {
		return nil, err
	}
	owner := programagent.Owner(p.Program)
	if p.Action != "programs" && p.Program != "" && (!programagent.AllowsProgram(p.Program) || !programagent.AllowsProgram(owner)) {
		return nil, fmt.Errorf("此版本未启用该程序")
	}
	if CurrentReleaseStage().FirstRingOnly() && p.Action != "programs" && !chatProgram(owner) {
		return nil, fmt.Errorf("此版本未启用该程序")
	}
	if p.Program == "coding" {
		return h.codingProgram(ctx, m, p.Action == "program_open")
	}
	key, scopeErr := h.partnerKey(ctx, owner, p.partnerScope)
	if scopeErr != nil {
		return nil, scopeErr
	}
	conversationContactsMu.Lock()
	defer conversationContactsMu.Unlock()
	if p.Action == "programs" {
		rows, err := m.listContacts()
		if err != nil {
			return nil, err
		}
		out := []map[string]any{}
		for _, row := range rows {
			if id, _ := row["program"].(string); id != "" {
				out = append(out, row)
			}
		}
		return out, nil
	}
	page := p.Program
	p.Program = programagent.Owner(page)
	if page != p.Program && p.Action == "program_open" {
		if err := m.installedProgramAvailable(ctx, page); err != nil {
			return nil, err
		}
	}
	if _, ok := programagent.Find(p.Program); !ok || p.Action == "program_open" {
		if err := m.installedProgramAvailable(ctx, p.Program); err != nil {
			return nil, err
		}
	}
	c, sessions, err := m.liveContact(programContactID(p.Program))
	if err != nil {
		return nil, err
	}
	model, modelErr := m.programModel(c)
	// The drawing project owns Iris's durable turns, tools and drafts.
	// program_open resolves the same contact without forking a generic room.
	if p.Program == "iris" {
		return map[string]any{"ok": true, "configured": modelErr == nil, "contact": m.contactView(c, sessions),
			"view": "workspace-module-view", "project_bound": true}, nil
	}
	// The program keeps its own durable chat. OS conversations using the same
	// specialist are separate records and never become this binding by recency.
	var bound *AgentRecord
	for i := range sessions {
		if sessions[i].Spec.RequestID == key {
			bound = &sessions[i]
			break
		}
	}
	if p.Action == "program_open" && bound == nil {
		if c.Defaults == nil || modelErr != nil {
			return map[string]any{"ok": true, "configured": false, "contact": m.contactView(c, sessions)}, nil
		}
		spec := *c.Defaults
		if !programUsesTools(CurrentReleaseStage(), c.Program) {
			spec.Tools = []string{}
		}
		spec.ModelID = model
		spec.Kind, spec.ProfileID, spec.Title = "conversation", c.ID, c.Name
		spec.RequestID = key
		if !p.empty() {
			// Each project owns its scratch directory too. Never point a program
			// at the asset/receipt store or broaden a user-chosen workspace.
			work := filepath.Join(m.dir, "files", "teams", taskMessageHash(p.Project + "|" + p.Home)[:32])
			if err := os.MkdirAll(work, 0700); err != nil {
				return nil, err
			}
			spec.Workdir = work
		}
		trusted := context.WithValue(programPermissions(ctx, spec.Tools), programAgentCreateKey{}, c.Program)
		r, err := m.Create(trusted, m.owner, spec)
		if err != nil {
			return nil, err
		}
		sessions = append(sessions, r)
		bound = &r
	}
	result := map[string]any{"ok": true, "configured": modelErr == nil, "contact": m.contactView(c, sessions)}
	if bound != nil {
		summary := agentSummary(*bound)
		if bound.ConversationModel != "" {
			model = bound.ConversationModel
			_, modelErr = m.settings(model)
			result["configured"] = modelErr == nil
		}
		summary["model_override"] = bound.ConversationModel != ""
		summary["model_id"] = model
		result["session"] = summary
	}
	return result, nil
}

// Each installed package carries a profile even before a model is configured.
// Its package ID is the persistent binding; names are never used as identity.
func (m *AgentManager) syncInstalledProgramContacts(ctx context.Context) error {
	if CurrentReleaseStage().FirstRingOnly() {
		return nil
	}
	conversationContactsMu.Lock()
	defer conversationContactsMu.Unlock()
	layout := platform.ResolveLayout(platform.AppRoot(), m.config, "")
	if _, err := os.Stat(filepath.Join(layout.Packages, "installed.json")); os.IsNotExist(err) {
		return nil
	}
	result, err := extensionhost.New(layout.Packages, extensionhost.Desktop()).Call(ctx, modules.Request{Action: "list"})
	if err != nil {
		return err
	}
	definitions := []programagent.Definition{}
	enabled := map[string]bool{}
	for _, name := range []string{"settings", "contacts", "link", "workspace", "iris", "operations", "executor", "workstation", "center", "center_lab"} {
		if programagent.AllowsProgram(name) {
			enabled[name] = true
		}
	}
	for _, item := range result.Items {
		if item.Manifest.Kind != "program" {
			continue
		}
		if item.Manifest.ID == "aieyra.coding" {
			enabled["coding"] = item.Enabled
			continue // Coding reuses Cota and Vaya, never a tenth program contact.
		}
		if id := strings.TrimPrefix(item.Manifest.ID, "aieyra."); id != item.Manifest.ID {
			if _, builtin := programagent.Find(programagent.Owner(id)); builtin {
				enabled[id] = item.Enabled
				continue
			}
		}
		if !item.Enabled {
			continue
		}
		enabled[item.Manifest.ID] = true
		definitions = append(definitions, programagent.Definition{ID: item.Manifest.ID, Name: item.Manifest.Name + " Agent", Description: item.Manifest.Summary, Prompt: "Program/generic.txt", Tools: []string{"view_image", "web_search", "agents", "toolbox", "software_api"}})
	}
	if err := m.ensureProgramContacts(definitions...); err != nil {
		return err
	}
	prior := m.enabledProgramContacts.Swap(&enabled)
	if prior == nil || !maps.Equal(*prior, enabled) {
		return m.stopDisabledProgramTurns(enabled)
	}
	return nil
}

// Re-enabling restores the conversation, never an operation from before revocation.
func (m *AgentManager) stopDisabledProgramTurns(enabled map[string]bool) error {
	m.mu.Lock()
	defer m.mu.Unlock()
	var failures []error
	for _, job := range m.jobs {
		record := &job.record
		if record.Spec.Kind != "conversation" || !activeAgent(record.State) || record.State == "cancelling" {
			continue
		}
		program := "coding"
		if !codingRecord(*record) {
			contact, err := m.contactOf(*record)
			if err != nil {
				failures = append(failures, err)
				continue
			}
			program = contact.Program
		}
		if program != "" && (!enabled[program] || program != programagent.Owner(program)) {
			record.LinkCancelled = true
			record.LinkStoppedThrough = record.Generation
			if err := m.cancelJobLocked(job); err != nil {
				failures = append(failures, err)
			}
		}
	}
	return errors.Join(failures...)
}
func (m *AgentManager) installedProgramAvailable(ctx context.Context, id string) error {
	if _, fixed := programagent.Find(programagent.Owner(id)); fixed || id == "coding" {
		// The runtime replaces this snapshot after a successful registry change.
		// Source-only installations without a registry use the built-in programs.
		if enabled := m.enabledProgramContacts.Load(); enabled != nil && !(*enabled)[id] {
			return fmt.Errorf("程序未启用：%s", id)
		}
		return nil
	}
	layout := platform.ResolveLayout(platform.AppRoot(), m.config, "")
	result, err := extensionhost.New(layout.Packages, extensionhost.Desktop()).Call(ctx, modules.Request{Action: "resolve", ID: id})
	if err != nil {
		return err
	}
	if result.Item == nil || result.Item.Manifest.Kind != "program" {
		return fmt.Errorf("程序未登记：%s", id)
	}
	return nil
}
