package CORE

import (
	"encoding/json"

	"github.com/aieyra/aieyra-os/api/catalog"
)

type mediaValues struct {
	Size     string `json:"size,omitempty"`
	Quality  string `json:"quality,omitempty"`
	Duration int    `json:"duration,omitempty"`
}

type mediaTemplate struct {
	ID            string      `json:"id"`
	Model         string      `json:"model"`
	ProtocolModel string      `json:"protocol_model,omitempty"`
	Values        mediaValues `json:"values,omitempty"`
}

type mediaParameterSettings struct {
	Values   mediaValues    `json:"values,omitempty"`
	Template *mediaTemplate `json:"template,omitempty"`
}

func (p APIProfile) mediaProtocol(kind, base string) string {
	settings, found := p.MediaParameters[kind]
	if !found && p.ParameterTemplate != "" && (p.Kind == kind || catalog.MuseKind(base, p.Model) == kind) {
		var saved mediaTemplate
		if json.Unmarshal(p.TemplateParameters, &saved) == nil {
			saved.ProtocolModel = saved.Model
			settings.Template = &saved
		}
	}
	template := settings.Template
	if template != nil && catalog.MuseKind(base, p.Model) == "" && catalog.MuseKind(base, template.ProtocolModel) == kind {
		return template.ProtocolModel
	}
	return ""
}
