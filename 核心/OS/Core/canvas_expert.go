// AI-CHAIN: workspace.artist -> core.rpc | A project owns one drawing identity. Registration never starts a model. | partners | partners.navigation
package CORE

import (
	"encoding/json"
	"errors"
	"io"
	"os"
	"path/filepath"
	"strings"
	"unicode"
	"unicode/utf8"

	"github.com/aieyra/aieyra-os/CORE/internal/privatefile"
	"github.com/aieyra/aieyra-os/contracts/storage"
)

const defaultArtistName = "Iris"
const legacyArtistName = "绘图专家"
const artistFile = "artist-profile.json"
const artistFileLimit = 4 << 20

// This is local, optional display data. The style is only inserted into an
// editable draft on a user's explicit action. Registration itself never sends
// it to another model or includes it in a public receipt.
type drawingProfile struct {
	Name        string `json:"name"`
	Description string `json:"description,omitempty"`
	Template    string `json:"style_template,omitempty"`
}

type drawingRegistration struct {
	drawingProfile
	Schema   int               `json:"schema,omitempty"`
	Kind     string            `json:"kind"`
	Domain   string            `json:"domain"`
	ID       string            `json:"id"`
	Project  string            `json:"project_id"`
	Request  string            `json:"request_id"`
	Receipts map[string]string `json:"receipts,omitempty"`
}

func drawingIntent(a portableArgs) drawingProfile {
	return drawingProfile{strings.TrimSpace(a.Name), strings.TrimSpace(a.Description), strings.TrimSpace(a.Prompt)}
}

func (p drawingProfile) digest() string {
	return portableHash("artist-profile/v1", p.Name, p.Description, p.Template)
}

func (p drawingProfile) valid() bool {
	if validContactText(p.Name, p.Description) != nil || strings.IndexFunc(p.Name, unicode.IsControl) >= 0 ||
		strings.TrimSpace(p.Name) != p.Name || strings.TrimSpace(p.Description) != p.Description || strings.TrimSpace(p.Template) != p.Template ||
		!utf8.ValidString(p.Template) || utf8.RuneCountInString(p.Template) > 2400 {
		return false
	}
	for _, v := range []string{p.Name, p.Description, p.Template} {
		if strings.IndexFunc(v, func(r rune) bool {
			return (unicode.IsControl(r) && r != '\n' && r != '\r' && r != '\t') || unicode.In(r, unicode.Bidi_Control)
		}) >= 0 {
			return false
		}
	}
	return true
}

// Older profiles stored the job title. Keep the stored bytes and intent
// digest untouched, including for duplicate create requests.
func (p drawingProfile) displayName() string {
	if p.Name == legacyArtistName {
		return defaultArtistName
	}
	return p.Name
}

func (p drawingProfile) accepts(a drawingProfile) bool {
	return (a.Name == "" || a.displayName() == p.displayName()) && (a.Description == "" || a.Description == p.Description) && (a.Template == "" || a.Template == p.Template)
}

var errArtistProfile = errors.New("该项目绘图专家的登记记录无法核验，已保留原件")

// Never accept a file for another project, a symlink, unbounded data or a
// newer registry. Older 0.3.2 records contain only the original request ID.
func readDrawingRegistration(dir, project string) (drawingRegistration, error) {
	var empty, row drawingRegistration
	if err := storage.CheckProfilePath(dir); err != nil {
		return empty, errArtistProfile
	}
	target := filepath.Join(dir, artistFile)
	if err := storage.CheckProfilePath(target); err != nil {
		return empty, errArtistProfile
	}
	meta, err := os.Lstat(target)
	if errors.Is(err, os.ErrNotExist) {
		return empty, os.ErrNotExist
	}
	if err != nil || !meta.Mode().IsRegular() || storage.IsRedirectedEntry(target, meta) || meta.Size() > artistFileLimit {
		return empty, errArtistProfile
	}
	root, err := os.OpenRoot(dir)
	if err != nil {
		return empty, errArtistProfile
	}
	defer root.Close()
	f, err := root.Open(artistFile)
	if err != nil {
		return empty, errArtistProfile
	}
	defer f.Close()
	opened, err := f.Stat()
	if err != nil || !opened.Mode().IsRegular() || !os.SameFile(meta, opened) || opened.Size() > artistFileLimit {
		return empty, errArtistProfile
	}
	data, err := io.ReadAll(io.LimitReader(f, artistFileLimit+1))
	if err != nil || len(data) > artistFileLimit || !utf8.Valid(data) || json.Unmarshal(data, &row) != nil ||
		row.Kind != "canvas_expert" || row.Project != project || row.ID != canvasArtist || row.Domain != "image" ||
		!portableRequest.MatchString(row.Request) || !row.valid() || row.Name == "" {
		return empty, errArtistProfile
	}
	switch row.Schema {
	case 0:
		if row.Receipts != nil || row.drawingProfile != (drawingProfile{Name: legacyArtistName}) {
			return empty, errArtistProfile
		}
		row.Schema = 1
		row.Receipts = map[string]string{row.Request: (drawingProfile{}).digest()}
	case 1:
		if row.Receipts[row.Request] == "" {
			return empty, errArtistProfile
		}
		for id, hash := range row.Receipts {
			if !portableRequest.MatchString(id) || !artistIntentDigest(hash) {
				return empty, errArtistProfile
			}
		}
	default:
		return empty, errArtistProfile
	}
	return row, nil
}

func artistIntentDigest(v string) bool {
	if len(v) != 32 {
		return false
	}
	for _, c := range v {
		if !(c >= '0' && c <= '9' || c >= 'a' && c <= 'f') {
			return false
		}
	}
	return true
}

func drawingExpertView(config, project string) (*drawingProfile, string) {
	dir, err := canvasDirectory(config, project)
	if err != nil {
		return nil, "无法打开项目"
	}
	row, err := readDrawingRegistration(dir, project)
	if errors.Is(err, os.ErrNotExist) {
		return nil, ""
	}
	if err != nil {
		return nil, errArtistProfile.Error()
	}
	row.Name = row.displayName()
	return &row.drawingProfile, ""
}

func (p *portableRun) drawingMember(a portableArgs) (any, error) {
	project, dir, err := p.projectRoot()
	if err != nil {
		return nil, err
	}
	if p.program != "workspace" || a.Domain != "" && a.Domain != "image" || a.Tools != nil || a.ToolsMode != "" {
		return nil, errors.New("当前项目支持绘图专家，权限随项目绘图开关生效")
	}
	grant, err := canvasGrantFor(p.host.config, project)
	if err != nil {
		return nil, err
	}
	return registerDrawingMember(dir, project, grant.Enabled, a)
}

func registerDrawingMember(dir, project string, enabled bool, a portableArgs) (any, error) {
	if !canvasProjectID.MatchString(project) || !portableRequest.MatchString(a.Request) || a.Action != "create" && a.Action != "status" {
		return nil, errors.New("需要原请求号和项目")
	}
	intent := drawingIntent(a)
	if !intent.valid() {
		return nil, errors.New("请缩短姓名或简介，风格模板最多 2400 字，不含控制字符")
	}
	deliveryLock.Lock()
	defer deliveryLock.Unlock()
	row, err := readDrawingRegistration(dir, project)
	missing := errors.Is(err, os.ErrNotExist)
	if err != nil && !missing {
		return nil, err
	}
	digest, known := row.Receipts[a.Request]
	if a.Action == "status" {
		if !known {
			return nil, errors.New("未查到这次登记的项目专家")
		}
	} else if known {
		if digest != intent.digest() {
			return nil, errors.New("该 request_id 已绑定其他登记参数，请用原请求号查询 status")
		}
	} else {
		if missing {
			row = drawingRegistration{Schema: 1, Kind: "canvas_expert", ID: canvasArtist, Project: project, Domain: "image", Request: a.Request, Receipts: map[string]string{}, drawingProfile: intent}
			if row.Name == "" {
				row.Name = defaultArtistName
			}
		} else if !row.accepts(intent) {
			return nil, errors.New("此项目已有绘图专家，未替换原资料。请仅传 request_id 和 domain=image 复用")
		}
		row.Receipts[a.Request] = intent.digest()
		data := rawJSON(row)
		if len(data) > artistFileLimit {
			return nil, errors.New("已达到登记记录容量，原回执均已保留")
		}
		if err := storage.CheckProfilePath(dir); err != nil {
			return nil, errArtistProfile
		}
		target := filepath.Join(dir, artistFile)
		if err := storage.CheckProfilePath(target); err != nil {
			return nil, errArtistProfile
		}
		if err = privatefile.WriteSnapshot(target, data); err != nil {
			return nil, err
		}
	}
	return map[string]any{"kind": row.Kind, "project_id": project, "id": row.ID, "name": row.displayName(), "domain": row.Domain,
		"request_id": a.Request, "enabled": enabled, "reused": !missing, "created": missing}, nil
}
