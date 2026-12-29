package CORE

import (
	"context"
	"encoding/json"
	"slices"
	"strings"
)

// Desktop Eyra speaks these names to models. Grants, package IDs, receipts and
// desktop activity keep their existing names at the execution boundary.
var eyraToolNames = map[string]string{
	"agents": "manage_agents", "core_link": "delegate_task", "memory": "use_center",
	"report":   "manage_reports",
	"terminal": "use_terminal", "web_search": "search_web", "community": "use_community", "toolbox": "use_toolbox",
}

var eyraWorkActions = []string{"send", "result", "wait", "cancel", "review", "group_post", "group_stop", "package_send", "package_result", "package_cancel"}

func eyraInternalName(name string) string {
	for internal, public := range eyraToolNames {
		if name == public {
			return internal
		}
	}
	return name
}

func eyraGrantNames(args map[string]json.RawMessage) {
	normalize := func(fields map[string]json.RawMessage) {
		var grants []string
		if json.Unmarshal(fields["tools"], &grants) == nil && grants != nil {
			for i, name := range grants {
				grants[i] = eyraInternalName(name)
			}
			fields["tools"] = rawJSON(grants)
		}
	}
	normalize(args)
	var act string
	if json.Unmarshal(args["action"], &act) == nil && act == "package" {
		var command map[string]json.RawMessage
		if json.Unmarshal(args["command"], &command) == nil && command["tools"] != nil {
			normalize(command)
			args["command"] = rawJSON(command)
		}
	}
}

func eyraPublicName(call ToolCall) string {
	name := call.Function.Name
	if name == "agents" {
		action := activityText(programResultArguments(call), "action")
		if strings.HasPrefix(action, "link_") || programDelegationAction(name, action) || slices.Contains(eyraWorkActions, action) {
			return "delegate_task"
		}
	}
	if public := eyraToolNames[name]; public != "" {
		return public
	}
	return name
}

func eyraToolDefinitions(definitions []ToolDefinition, specialist bool) {
	for i := range definitions {
		d := &definitions[i]
		switch d.Name {
		case "apply_patch":
			d.Description = "Apply atomic multi-file patches (`*** Begin Patch` / `*** Add|Update|Delete File:` / `*** End Patch`). Prefer edit_file for quick single-file edits; use apply_patch for multi-file refactors or deletions/moves. Desktop attaches changed HTML files for preview."
		case "terminal":
			d.Description = "Run shell commands or interactive PTYs. action=exec runs cmd (default PowerShell on Windows; use workdir/tty/background/timeout_ms; yield_time_ms is wait time, not timeout) and returns session_id + status/exit_code; wait/input/read/stop operate on session_id. Never rerun side-effecting commands just to fetch truncated output—use action=read with offset."
		case "view_image":
			d.Description = "Inspect local PNG/JPEG/GIF/WebP (path for 1 image or paths for 2-12 contact sheet). Returns mode: native_vision, auxiliary_vision, or ocr_fallback (OCR extracts text only, never visual layout)."
		case "agents":
			if !specialist {
				props := d.Parameters.(map[string]any)["properties"].(map[string]any)
				actions := props["action"].(map[string]any)["enum"].([]string)
				props["action"] = schemaEnum(slices.DeleteFunc(actions, func(a string) bool {
					return slices.Contains(eyraWorkActions, a) || programDelegationAction("agents", a)
				})...)
				delete(props, "brief")
				delete(props, "timeout_ms")
				delete(props, "verdict")
				delete(props, "checks")
				delete(props, "evidence")
				props["contact_id"] = schemaString()
				props["command"] = map[string]any{"type": "object", "description": "identity_enter: trigger, user_reference (exact user quote), success, exit, plan, unresolved; for delegation_failed use failed_agent and failed_generation. package: action=sources/describe/list/status/models/create/configure/switch/restore_version/team and its fields."}
				d.Description = "Manage members and their configuration. overview lists contacts, instances and packages; programs/program describe specialists; models lists model IDs. For contacts, sessions and groups set kind=conversation. Mutations need request_id and reason. contact_create takes name, model_id, prompt_text and tools (grant IDs); contact_update takes id and changed fields, plus the current prompt_hash when editing its prompt. session_create takes contact_id. For an owned one-off helper use create(request_id,model_id,task,prompt,workdir,tools). For identity_enter call alone with contact_id,request_id,reason,task,command. Use delegate_task to assign and follow work."
			} else {
				d.Description = "Inspect the active handoff with identity_status. Return to Eyra with identity_exit(request_id,message), including completed work and remaining tasks."
			}
		case "core_link":
			d.Description = "Coordinate work in this conversation. link_directory lists contacts and members. link_invite(contact_id,request_id) creates an independent member; link_send(id,generation,request_id,message,brief) assigns work. link_read(after) receives messages; link_result(id,generation) reads a result; link_stop/link_release stop or archive a member; link_help asks for help."
			if !specialist {
				props := d.Parameters.(map[string]any)["properties"].(map[string]any)
				actions := props["action"].(map[string]any)["enum"].([]string)
				props["action"] = schemaEnum(append(actions, eyraWorkActions...)...)
				props["kind"], props["text"], props["member"] = schemaEnum("conversation"), schemaString(), schemaString()
				props["verdict"], props["evidence"], props["checks"] = schemaEnum("accepted", "rework"), schemaString(), map[string]any{"type": "array", "items": map[string]any{"type": "object"}}
				d.Description += " Program specialist: program_send(program,request_id,reason,message,brief), program_result(program,generation,timeout_ms), program_cancel(program,generation,request_id,reason). Assign coding to Aria (program=executor). In a paired Workspace project Mira maps and reviews the project for Aria. Program dispatch does not enter their paired conversation. Center (Nova) manages contacts, agents and OS maintenance. Browser (Navi) handles web pages. Link handles office stations and registered servers. Owned helper: send/result/wait/cancel/review by id; wait accepts timeout_ms up to 25000. For a contact session set kind=conversation on send/result/cancel; mutations take generation,request_id,reason. group_post(id,text) and group_stop(id,member) also need request_id,reason. For package instances use package_send/package_result/package_cancel by id, with generation,request_id,reason for changes."
			}
		case "memory":
			d.Description = "Use the Center for memory and context. lookup(query) searches facts, PAC packets and original messages; follow a returned read reference. packet(id) reads a summary and its children; original(key,position) or original(id) reads the original. record/update/forget maintain facts and preferences. seal and merge each run alone. compact/compact_status manage this context."
			if !specialist {
				d.Description += " center_recall(query) reads Center facts, center_quality reads engineering evidence, situation reads the current operating picture, receipt(id) reads a tool receipt in this conversation by its returned receipt key."
			}
		case "toolbox":
			d.Description = "Open, call or close a capability from the current toolbox catalogue. Open multiple manuals as needed; each appears on the next request. For call put the complete tool input in arguments. Choose the section listed for each program or system capability. list returns the available catalogue."
		case "update_plan":
			d.Description = "Three-mode persistent planner: mode=goal (multi-phase Phase A/B/C/D/E long-running Goal loop with optional plan_doc Markdown file sync), mode=plan (high-quality dynamic plan supporting mid-flight revise/insert/replace/move/set_status), mode=todo (lightweight quick checklist). create takes objective, acceptance, steps (todo/plan) or phases (goal); update applies atomic changes with reason (completed requires concrete evidence); complete verifies all acceptance criteria."
		case "community":
			d.Description = "Access the Aieyra community and shared resource catalogue. topics/topic_read/replies read discussions. topic_publish/reply need the user's consent and request_id; receipt reads uncertain submissions. center_list/center_read inspect shared resources; center_acquire downloads for inspection. For publishing, moderation and installation fields open the use_community manual with use_toolbox."
		case "report":
			d.Description = "Publish or read a report in the user's report viewer. action=report takes title, format (md or html) and content. reports lists saved IDs; recall_report(id) reads one."
		}
		if public := eyraToolNames[d.Name]; public != "" {
			d.Name = public
		}
	}
}

// Contact and package work still runs under the existing management grant and
// actor. A member's intrinsic core_link grant only covers its own link_* actions.
func eyraDelegatedWork(ctx context.Context, m agentManagerContext, args map[string]json.RawMessage, action string) (any, error) {
	check := ToolCall{Function: FunctionCall{Name: "agents"}}
	if err := permittedCall(ctx, check); err != nil {
		return nil, err
	}
	if strings.HasPrefix(action, "package_") {
		sub := strings.TrimPrefix(action, "package_")
		if sub == "result" {
			sub = "status"
		}
		args["action"] = rawJSON(sub)
		return m.manager.Call(ctx, m.owner, rawJSON(map[string]any{"action": "package", "command": args}))
	}
	if action == "group_post" || action == "group_stop" {
		args["kind"] = rawJSON("conversation")
	}
	var kind string
	if action == "result" && json.Unmarshal(args["kind"], &kind) == nil && kind == "conversation" {
		args["action"] = rawJSON("status")
	}
	return m.manager.Call(ctx, m.owner, rawJSON(args))
}
