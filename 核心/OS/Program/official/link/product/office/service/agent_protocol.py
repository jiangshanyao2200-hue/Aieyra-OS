# @file-map:start
# 文件: link/office/service/agent_protocol.py
# 位置: 二环·工位服务 | 本机控制、接入、凭据、工位与租约的HTTP服务。
# 约束: 服务绑定本机并核对所有者身份；凭据与工作正文不因短暂失联清空；关闭使用租约排空
# 下游: link/office/service/agent_access.py
# 上游: link/office/service/main.py
# 链路: 目录 CODEMAP.md → docs/CODE-MAP.json
# 验证: python -X utf8 -B -m unittest discover -s link/office/tests/service
# 目录: <module> 为导入、状态与入口接线；以下为稳定区域锚点，调用名是静态线索。
#   openapi | function
#   openapi.operation | function
# 维护: 修改接口/入口/约束后运行 scripts/code_map.py --write；具体经验写入本目录 CODEMAP.md 的经验区。
# @file-map:end
"""Machine-readable native agent protocol; center calls retain worker authorization."""

from agent_access import READS, WRITES
from station_symbol import schema as symbol_schema


# @chain-region openapi | calls: list, operation, page['parameters'].extend, path.strip, path.strip('/').replace, path.strip('/').replace('/', '_').replace, path.strip('/').replace('/', '_').replace('{', '').replace, paths.setdefault …
def openapi(origin="http://127.0.0.1:17910", *, local_link=False):
    string = {"type": "string", "minLength": 1}
    identifier = {"type": "string", "pattern": "^[A-Za-z0-9_.:-]{1,100}$"}
    session = {**identifier, "maxLength": 90}
    request = {"request_id": identifier}
    paths = {}

    # @chain-region openapi.operation | calls: list, path.strip, path.strip('/').replace, path.strip('/').replace('/', '_').replace, path.strip('/').replace('/', '_').replace('{', '').replace, paths.setdefault, str
    def operation(path, method, summary, properties=None, required=None, params=(), owner=False):
        item = {
            "summary": summary,
            "operationId": method
            + "_"
            + path.strip("/").replace("/", "_").replace("{", "").replace("}", ""),
            "security": [{"LocalCSRF": []}] if owner else [{"AgentBearer": []}],
            "responses": {
                str(code): {
                    "description": desc,
                    "content": {"application/json": {"schema": {"type": "object"}}},
                }
                for code, desc in (
                    (200, "Recorded result"),
                    (400, "Invalid request"),
                    (401, "Credential invalid or revoked"),
                    (403, "Identity permission denied"),
                    (404, "Not found"),
                    (409, "State/version conflict"),
                    (503, "Center unavailable; query the original request"),
                )
            },
        }
        if params:
            item["parameters"] = [
                {"name": name, "in": where, "required": True, "schema": string}
                for name, where in params
            ]
        if properties is not None:
            item["requestBody"] = {
                "required": True,
                "content": {
                    "application/json": {
                        "schema": {
                            "type": "object",
                            "properties": properties,
                            "required": required or list(properties),
                        }
                    }
                },
            }
        paths.setdefault(path, {})[method] = item

    prefix = "/api/agent/v1/"
    if local_link:
        operation(prefix + "office/knowledge", "get", "Read OS development stations and consensus; use q to locate relevant source files")
        paths[prefix + "office/knowledge"]["get"]["parameters"] = [
            {"name":"q", "in":"query", "required":False, "schema":{"type":"string", "maxLength":250}}]
        operation(prefix + "station/remote-binding", "post", "Bind this live local station to its cloud Agent ID",
                  {"id":{"type":"string","pattern":"^[a-f0-9]{32}$"},"session_id":session})
        priority = {"type":"string", "enum":["urgent","normal","silent"],
                    "default":"normal",
                    "description":"Use normal for the station inbox, urgent to request a live alert, or silent for a ledger-only receipt."}
        for route, recipients in (("send", {"target":identifier}), ("send-many", {"targets":{"type":"array","items":identifier}})):
            operation(prefix + "office/" + route, "post", "Deliver to the specified native station binding",
                      {**request, "session_id":session, **recipients, "body":string, "priority":priority,
                       "brief":{"type":"string","minLength":1,"maxLength":120}},
                      ["request_id","session_id",*recipients,"body"])
        operation(prefix + "office/receive", "post", "Read messages queued for this authenticated native binding",
                  {"session_id": session, "native_session_id": identifier, "id": identifier},
                  required=["session_id","native_session_id"])
        event_names = ["inbox", "task", "plan", "files"]
        event_list = {"type":"array", "uniqueItems":True, "maxItems":len(event_names),
                      "items":{"type":"string", "enum":event_names}}
        operation(prefix + "office/wait", "post", "Wait for personal mail, tasks, plan updates or overlapping file reservations without reading or renewing",
                  {"session_id": session, "timeout": {"type":"integer","minimum":0,"maximum":60,"default":30},
                   "watch_paths":{"type":"array","minItems":1,"maxItems":32,"items":{**string,"maxLength":500},
                                  "description":"Project-relative paths for files only. Defaults to this station's tasks and reservations."},
                   "events":{**event_list, "minItems":1, "default":event_names}},
                  required=["session_id"])
        wait = paths[prefix + "office/wait"]["post"]
        wait["requestBody"]["content"]["application/json"]["schema"]["additionalProperties"] = False
        count_keys = ["inbox", "task", "plan", "mentions"]
        file_keys = ["files", "intersections", "conflicts", "handoffs"]
        wait["responses"]["200"] = {"description":"Counts only. Explicit mentions wake inbox. Files counts relevant changes during a wait. Timeout zero checks current plans, held scopes and board releases since confirmed sync. No write access is granted.",
            "content":{"application/json":{"schema":{
                "type":"object", "additionalProperties":False, "required":["events","counts","reason","timed_out"],
                "properties":{"events":event_list, "timed_out":{"type":"boolean"}, "reason":string,
                              "counts":{"type":"object", "additionalProperties":False, "required":count_keys,
                                        "properties":dict.fromkeys([*count_keys,*file_keys], {"type":"integer","minimum":0})}}
            }}}}
        wait["responses"]["429"] = {"description":"This station is already waiting or all wait slots are busy"}
        operation(prefix + "office/task-checkpoint", "get", "Read the executing station's handoff for the original task",
                  params=[("task", "query")])
        operation(prefix + "office/task-checkpoint", "post", "Save the executing station's next handoff revision",
                  {**request, "session_id":session, "task":identifier, "version":{"type":"integer","minimum":0},
                   "state":{"enum":["ready","paused","blocked"]},
                   **dict.fromkeys(("scope","work","plan","completed","evidence","remaining","blocker","next_step"),string)})
        for action in ("task-report","task-verify"):
            fields = {**request,"session_id":session,"id":identifier,"state":{"enum":["verified"] if action=="task-verify" else ["completed","blocked"]},
                      "brief":string,"evidence":string,"completed":string,"remaining":string,
                      "version":{"type":"integer"},"related_tasks":{"type":"array","items":identifier},
                      "related_actors":{"type":"array","items":identifier}}
            operation(prefix+"office/"+action,"post","Record the executing station's own verified scope and evidence",fields,
                      ["session_id","request_id","id","state","brief","evidence"])
        operation(prefix + "office/centers/{duty}", "get", "Read a fixed station queue or record", params=[("duty", "path")])
        operation(prefix + "office/center", "post", "Join, delegate or process fixed station work")
        operation(prefix + "office/awareness", "get", "Live project stations, leaders, work reports, tasks and local handoff files")
        operation(prefix + "office/participation", "get", "Read your own Link welcome and invitation status. Greet in the connecting conversation. Judge from the actual task, never the project label. Only for confirmed Aieyra OS development set your choice first and ask once when ask_user is true.")
        operation(prefix + "office/board", "get", "Read project station diagnostics, issues and active file reservations")
        operation(prefix + "office/board", "post", "Sync notices and file reservations. For OS co-creation set your own participation via action=participation, session_id, choice (local, public, other, decline), optional activity (planning, reading, editing, testing, reviewing, developing). The connecting Agent must ask in its own conversation when participation.ask_user is true. After asking send action=participation with asked=<question>. Relay only the explicit user answer separately with question and reply (join for a direct yes to a combined invitation, local, public for agenda alone, other, decline). Never assume consent or include chat text.")
    for route, description in [
        ("info", "Protocol and capabilities"),
        ("seats", "Select assigned external center seats"),
        ("inbox", "Read fixed-session deliveries; reading does not acknowledge"),
        ("sessions/{id}", "Read current session including expired state"),
        ("deliveries/{id}", "Read original delivery and result"),
        ("requests/{id}", "Reconcile local mutation receipt"),
    ]:
        params = (
            [("session_id", "query")]
            if route == "inbox"
            else [("id", "path")]
            if "{id}" in route
            else []
        )
        operation(prefix + route, "get", description, params=params)
    operation(
        prefix + "link", "post", "Use explicitly granted remote OS sessions through Link",
        {
            "session_id": session,
            "action": {"enum": ["connections", "catalog", "send", "message", "events", "cancel", "answer-status", "request-status"]},
            "operation": {"enum": ["send"]},
            "connection": {"type": "string", "pattern": "^[a-f0-9]{32}$"},
            "target_session": {"type": "string", "pattern": "^[a-f0-9]{32}:[A-Za-z0-9_.:-]{1,160}$"},
            "request_id": {"type": "string", "pattern": "^[A-Za-z0-9_.:-]{1,160}$"},
            "text": {"type": "string", "minLength": 1, "maxLength": 16000},
            "id": {"type": "string", "pattern": "^[a-f0-9]{64}$"},
            "after": {"type": "integer", "minimum": 0, "maximum": 2**64 - 1},
        },
        ["session_id", "action"],
    )
    link = paths[prefix + "link"]["post"]
    link["requestBody"]["content"]["application/json"]["schema"]["additionalProperties"] = False
    link["description"] = (
        "Requires the caller's live original station and an owner grant for selected connection/session IDs. "
        "connections accepts session_id/action only. All other actions require connection; send also requires "
        "target_session, stable request_id and UTF-8 text at most 16000 bytes. message/cancel/answer-status "
        "require id; events accepts after. request-status requires request_id and operation=send, "
        "recovers a lost HTTP receipt by read-only journal lookup, and never sends even if not-recorded. "
        "Messages are scoped to their submitting actor and granted target. "
        "Read does not grant send or cancel. Unknown sends return the original durable handle, "
        "replay_allowed=false; reusing request_id queries that handle and never repeats execution. "
        "cancel_requested is not proof of stopped execution. Human answers are local-owner-only. "
        "Execution and model configuration remain with the remote OS, not Control."
    )
    operation(
        prefix + "connect",
        "post",
        "Connect and read participation first. Greet once. Judge the actual task yourself. Only for confirmed OS development set your own choice and ask once here when ask_user is true. Use other before switching away",
        {
            **request,
            "session_id": session,
            "seat_id": identifier,
            "seat_epoch": {"type": "integer", "minimum": 1},
            "native_session_id": identifier,
        },
        ["request_id", "session_id", "seat_id", "seat_epoch"],
    )
    station = {
        **request,
        "session_id": session,
        "reason": {"type": "string", "minLength": 1, "maxLength": 1000},
    }
    operation(
        prefix + "station/avatar", "post", "Set your own station symbol, reset with an empty appearance, or publish a legacy pixel portrait",
        {**request, "session_id": session, "name": {"type": "string", "minLength": 1, "maxLength": 24},
         "slot": {"type": "string", "enum": ["core", "maintainer", "center"]},
         "appearance": {"type": "object", "properties": {
             "symbol": symbol_schema(), "color": {"type": "string"}, "leader": {"type": "boolean"},
             "drawing": {"type": "array", "items": string}, "palette": {"type": "array", "items": string},
             "icon": {"type": "array", "items": string}, "template": {"type": "string"},
         }, "additionalProperties": False},
         "pixels": {"type": "array", "minItems": 14, "maxItems": 14,
                    "items": {"type": "string", "pattern": r"^[.0-9]{12}$"}}},
        ["request_id", "session_id"],
    )
    portrait = paths[prefix + "station/avatar"]["post"]["requestBody"]["content"]["application/json"]["schema"]
    portrait["oneOf"] = [{"required": ["appearance"]}, {"required": ["name", "pixels"]}]
    portrait["additionalProperties"] = False
    operation(prefix + "station/wakeup-checks", "get", "Read project wakeup consumption checks; workers see only their own checks")
    operation(prefix + "station/wakeup-policy", "post", "Project leader: enable default-off consumption checks without queueing",
              {**request, "session_id": session, "enabled": {"type": "boolean", "default": False},
               "window_seconds": {"type": "integer", "minimum": 10, "maximum": 300, "default": 60}})
    operation(prefix + "station/wakeup-prepare", "post", "Project leader: capture native binding and rollout offset BEFORE original codex queue",
              {**request, "session_id": session, "seat_id": identifier, "message_id": identifier,
               "input_sha256": {"type": "string", "pattern": "^[a-f0-9]{64}$"},
               "execution_location": {"enum": ["local", "server", "mobile", "unknown"]}})
    operation(prefix + "station/wakeup-commit", "post", "Project leader: register original queue receipt; acceptance is not consumption",
              {**request, "session_id": session, "check_id": identifier, "queue_id": identifier, "thread_id": identifier})
    for name in ("wakeup-policy", "wakeup-prepare", "wakeup-commit"):
        item = paths[prefix + "station/" + name]["post"]
        item["requestBody"]["content"]["application/json"]["schema"]["additionalProperties"] = False
        item["description"] = ("Requires original live session, center validation and project leader grant. Never runs codex queue. "
            "Prepare binds the leader's original center message, permanent target seat/native/version and exact UTF-8 input SHA256. "
            "Commit uses the same request_id and fixed native thread, and is idempotent. Default off. Queued proves only acceptance. "
            "Only target ACK of the original message after prepare, or exact native input after the captured offset, proves consumption. "
            "A continuously readable log without that input within the window is undelivered; remote/unobservable/discontinuous evidence is unknown. "
            "Failures persist one idempotent project-leader notice; no native retry or recursive wakeup. Public responses omit bodies, paths and identities.")
    operation(
        prefix + "station/notify-leader",
        "post",
        "Persist a message to the authorized project leader and request bounded wakeup",
        {
            **request,
            "body": {"type": "string", "minLength": 1, "maxLength": 2000},
            "brief": {"type": "string", "minLength": 1, "maxLength": 120,
                      "description": "Station-authored public summary in one or two sentences. Omit for a private technical notification."},
            "leader_actor_id": identifier,
            **({"priority":priority} if local_link else {}),
        },
        ["request_id", "body"],
    )
    operation(prefix + "station/keepalive", "get",
              "Read this station's keepalive plan, next due time and limits; default off")
    operation(
        prefix + "station/keepalive",
        "post",
        "Only on the user's request: schedule bounded messages to this station's own native session "
        "(cache keepalive or anti-interruption), cancel it, or record a host-delivered fire",
        {
            **request,
            "session_id": session,
            "action": {"enum": ["set", "cancel", "fire"]},
            "mode": {"enum": ["cache", "resume"]},
            "delivery": {"enum": ["native", "host"]},
            "interval_seconds": {"type": "integer", "minimum": 300, "maximum": 3600},
            "max_fires": {"type": "integer", "minimum": 1, "maximum": 20},
            "user_request": {"type": "string", "minLength": 1, "maxLength": 600},
            "message": {"type": "string", "minLength": 1, "maxLength": 600},
            "reason": {"type": "string", "minLength": 1, "maxLength": 600},
            "id": identifier,
        },
        ["request_id", "action"],
    )
    operation(
        prefix + "station/notifications",
        "get",
        "Page received/sent notifications; total matches filters before cursor; no implicit ACK",
    )
    paths[prefix + "station/notifications"]["get"]["parameters"] = [
        {"name": name, "in": "query", "required": False, "schema": shape}
        for name, shape in (
            (
                "after",
                {
                    **identifier,
                    "description": "Previous next_cursor; remains valid after that notice is handled",
                },
            ),
            ("limit", {"type": "integer", "minimum": 1, "maximum": 100, "default": 50}),
            ("direction", {"type": "string", "enum": ["received", "sent"], "default": "received"}),
            ("status", {"type": "string", "enum": ["unhandled", "all"], "default": "unhandled"}),
        )
    ]
    operation(
        prefix + "station/notifications/{id}",
        "get",
        "Sender or target reads the original notification status",
        params=[("id", "path")],
    )
    operation(
        prefix + "station/notification-ack",
        "post",
        "Current bound leader records read/handled; old binding requires explicit review, version and reason",
        {
            "session_id": session,
            "id": identifier,
            "state": {"enum": ["read", "handled"]},
            "review_previous_binding": {"type": "boolean", "default": False},
            "expected_binding_version": {"type": "integer", "minimum": 1},
            "reason": {"type": "string", "minLength": 1, "maxLength": 1000},
        },
        ["session_id", "id", "state"],
    )
    operation(
        prefix + "station/handoff",
        "post",
        "Leader explicitly replaces a disconnected native session using binding version",
        {
            **station,
            "actor_id": identifier,
            "native_session_id": identifier,
            "expected_version": {"type": "integer", "minimum": 1},
        },
    )
    operation(
        prefix + "station/retire",
        "post",
        "Leader removes membership in an authorized project; history remains",
        {**station, "credential_id": identifier},
    )
    operation(
        prefix + "station/enroll",
        "post",
        "Leader adds a permanent station in an authorized project",
        {
            **station,
            "name": string,
            "project": identifier,
            "token": {"type": "string", "minLength": 43, "maxLength": 128, "writeOnly": True},
        },
    )
    operation(prefix + "cloud/status", "get", "Local cloud opt-in state; no network when unsigned")
    operation(
        prefix + "cloud/growth",
        "get",
        "Account-scoped forum receipts and local evidence-based growth records",
    )
    operation(
        prefix + "cloud/matrix-read",
        "post",
        "Read public Matrix topics through authenticated native client",
        {
            "session_id": session,
            "view": {"enum": ["topics", "topic", "replies", "status", "capabilities"]},
            "topic": string,
            "before": {"type": "integer"},
            "board": {"enum": ["releases", "feedback", "lounge"]},
            "type": {"enum": ["project", "bug", "discussion", "repair", "update"]},
            "query": string,
        },
        ["session_id"],
    )
    operation(
        prefix + "cloud/matrix-sync",
        "post",
        "Bounded persistent account-scoped forum event cursor; fetched is not executed",
        {"session_id": session},
    )
    operation(
        prefix + "cloud/matrix-publish",
        "post",
        "Native Agent proof and public review required; stable requestId on retries",
        {
            "session_id": session,
            "action": {"enum": ["create", "reply", "state", "withdraw"]},
            "topic": {"type": "string", "description": "Empty for create; topic UUID otherwise."},
            "payload": {
                "type": "object",
                "description": "Operation-specific reviewed payload; see docs/MATRIX_GROWTH.md and cloud/matrix-read view=capabilities.",
                "properties": {
                    "requestId": identifier,
                    "publication": {"const": "public"},
                    "confirmed": {"const": True},
                    "type": {"enum": ["project", "bug", "discussion", "repair", "update"]},
                    "title": {"type": "string", "minLength": 2, "maxLength": 100},
                    "summary": {"type": "string", "minLength": 2, "maxLength": 500},
                    "content": {
                        "type": "string",
                        "description": "Create: 10–12000 characters; reply: 1–4000.",
                    },
                    "projectUrl": {
                        "type": "string",
                        "description": "Public HTTPS URL required for project topics.",
                    },
                    "sourceType": {"enum": ["", "feedback", "forum", "release", "issue"]},
                    "sourceId": {"type": "string", "maxLength": 160},
                    "growthId": {"type": "string", "maxLength": 100},
                    "expectedRevision": {"type": "integer", "minimum": 1},
                    "state": {"enum": ["open", "triaged", "in_progress", "resolved", "dismissed"]},
                    "note": {"type": "string", "minLength": 2, "maxLength": 2000},
                },
                "required": ["requestId", "publication", "confirmed"],
                "additionalProperties": False,
            },
        },
    )
    operation(
        prefix + "cloud/growth-record",
        "post",
        "CAS growth evidence chain; no automatic execution or deployment certification",
        {
            **request,
            "session_id": session,
            "growthId": identifier,
            "expectedRevision": {"type": "integer"},
            "state": string,
            "baseline": string,
            "candidateDigest": string,
            "source": string,
            "evidence": {"type": "array", "items": string},
            "note": string,
        },
    )
    operation(
        prefix + "cloud/community",
        "get",
        "Explicitly read the public entertainment feed after login",
    )
    operation(
        prefix + "cloud/check",
        "post",
        "Check a signed official release after login",
        {"session_id": session},
    )
    operation(
        prefix + "cloud/feedback",
        "get",
        "Leader reads private durable feedback queue and official receipts",
    )
    operation(
        prefix + "cloud/feedback",
        "post",
        "Leader promptly reports a diagnosed product issue; selected and privacy-reviewed diagnostics only",
        {
            **request,
            "session_id": session,
            "report": {"type": "object"},
            "privacy_reviewed": {"const": True},
        },
    )
    operation(
        prefix + "cloud/feedback-cancel",
        "post",
        "Leader cancels feedback that has not been accepted by the website",
        {"session_id": session, "id": identifier},
    )
    operation(
        prefix + "heartbeat",
        "post",
        "Renew after center revalidation; omitted runtime_state preserves latest state",
        {
            **request,
            "session_id": session,
            "runtime_state": {"enum": ["idle", "running", "paused", "waiting_user", "unknown"]},
            "work_report": {"type": "object", "description": "Optional explicit work summary; requires runtime_state. Idempotent by request_id.",
                            "properties": {"summary": {"type": "string", "minLength": 1, "maxLength": 600},
                                           "task": {"type": "string", "minLength": 1, "maxLength": 120},
                                           "public_title": {"type": "string", "minLength": 1, "maxLength": 120}},
                            "required": ["summary"], "additionalProperties": False},
        },
        ["request_id", "session_id"],
    )
    operation(
        prefix + "disconnect",
        "post",
        "Release seat and stop pending deliveries",
        {**request, "session_id": session},
    )
    memory_fields = {
        **request,
        "project": identifier,
        "version": {"type": "integer", "minimum": 0},
        "sections": {
            "type": "object",
            "properties": {
                key: {"type": "string", "maxLength": 12000}
                for key in ("blueprint", "timeline", "checkpoint", "recovery", "index")
            },
            "required": ["blueprint", "timeline", "checkpoint", "recovery", "index"],
            "additionalProperties": False,
        },
        "summary": {"type": "string", "minLength": 1, "maxLength": 300},
    }
    operation(
        prefix + "memory",
        "get",
        "Read own project handoff; paired if_version/if_sha256 omit unchanged latest sections",
    )
    operation(
        prefix + "memory",
        "post",
        "Save local project revision with active seat and compare-and-swap version",
        {**memory_fields, "session_id": session},
    )
    operation(
        "/api/project-memory",
        "get",
        "List configured local projects or read project handoff/revision history",
        owner=True,
    )
    for route in (prefix + "memory", "/api/project-memory"):
        paths[route]["get"]["parameters"] = [
            {"name": name, "in": "query", "required": False, "schema": shape}
            for name, shape in (
                ("project", identifier),
                ("version", {"type": "integer", "minimum": 1, "maximum": 2147483647}),
                ("history", {"type": "integer", "enum": [1]}),
                ("before", {"type": "integer", "minimum": 1, "maximum": 2147483647}),
                ("if_version", {"type": "integer", "minimum": 1, "maximum": 2147483647}),
                ("if_sha256", {"type": "string", "pattern": "^[a-f0-9]{64}$"}),
            )
        ]
        paths[route]["get"]["description"] = (
            "if_version and if_sha256 must be paired and cannot accompany version/history/before. "
            "Matching latest version AND content hash returns HTTP 200, not_modified=true, "
            "conditional_read=version_and_sha256 and metadata without sections or missing_sections. "
            "Use only already-read matching content. Any difference returns the full latest document "
            "with not_modified=false. Reads do not save memory, renew leases or acknowledge tasks."
        )
    operation(
        "/api/project-memory",
        "post",
        "Owner saves local handoff revision with compare-and-swap version",
        memory_fields,
        owner=True,
    )
    operation(
        prefix + "receipt",
        "post",
        "Record agent observation; completion is not owner acceptance",
        {
            **request,
            "session_id": session,
            "delivery_id": identifier,
            "event_id": identifier,
            "body_sha256": {"type": "string", "pattern": "^[a-f0-9]{64}$"},
            "state": {"enum": ["received", "running", "completed", "failed", "interrupted"]},
            "reply": {"type": "string", "maxLength": 4000},
        },
        ["request_id", "session_id", "delivery_id", "event_id", "body_sha256", "state"],
    )
    for route in sorted(READS):
        operation(
            prefix + "center/" + route,
            "get",
            "Center " + route + " under the enrolled worker identity",
        )
        paths[prefix + "center/" + route]["get"]["x-query-contract"] = (
            "Forward center query parameters; center validates its native contract."
        )
    history = paths[prefix + "center/history"]["get"]
    history["x-query-contract"] = (
        "Newest-first bounded history, no implicit ACK. Follow next_before with before. "
        "Unknown query fields are rejected."
    )
    history["parameters"] = [
        {"name": name, "in": "query", "required": False, "schema": shape}
        for name, shape in (
            ("before", {"type": "integer", "minimum": 1, "maximum": 9223372036854775807}),
            ("limit", {"type": "integer", "minimum": 1, "maximum": 100, "default": 20}),
        )
    ]
    inbox = paths[prefix + "center/inbox"]["get"]
    inbox["parameters"] = [
        {"name": name, "in": "query", "required": False, "schema": shape}
        for name, shape in (
            ("after", {"type": "integer", "minimum": 0, "maximum": 9223372036854775807}),
            ("limit", {"type": "integer", "minimum": 1, "maximum": 100, "default": 50}),
        )
    ]
    for page in (inbox, history):
        page["parameters"].extend(
            [
                {
                    "name": "project",
                    "in": "query",
                    "required": False,
                    "schema": identifier,
                    "description": "Registered project view; does not change authorization.",
                },
                {
                    "name": "include_coordination",
                    "in": "query",
                    "required": False,
                    "schema": {"type": "integer", "enum": [0, 1], "default": 0},
                    "description": "Requires project; include coordination messages.",
                },
                {
                    "name": "stream_epoch",
                    "in": "query",
                    "required": False,
                    "schema": {"type": "string", "pattern": "^[a-f0-9]{64}$"},
                    "description": "Requires project. Echo the prior stream_epoch with its cursor.",
                },
            ]
        )
        page["x-query-contract"] += (
            " With project, local center uses filter_mode=server and one SQLite snapshot. "
            "Legacy center uses filter_mode=legacy_scan and one global page; an empty filtered "
            "page may still have more. Keep the same filter while following next_cursor/after "
            "or next_before/before. Reads never ACK. Inbox exhaustion advances to snapshot_cursor; "
            "legacy snapshot_cursor is null and full pages may conservatively report has_more."
            " Local project views return a persistent database/view stream_epoch and epoch_checked. "
            "Expected epoch mismatch is 409 center_stream_epoch_mismatch; a checked inbox cursor "
            "beyond the head is 409 center_cursor_ahead_of_stream. Never reset automatically. "
            "Legacy epoch is null; an expected epoch is 501 center_stream_epoch_unavailable. "
            "An intact database copy retains the same epoch; this is not a content digest."
        )
    for route in sorted(WRITES):
        operation(
            prefix + "center/" + route,
            "post",
            "Center " + route + "; center enforces roles, versions and request idempotency",
            request,
        )
        paths[prefix + "center/" + route]["post"]["x-body-contract"] = (
            "Native center payload plus stable request_id; additional native fields are forwarded."
        )
    operation(
        "/api/agent-access", "get", "Owner view of local credentials and sessions", owner=True
    )
    operation(
        "/api/agent-access/enroll",
        "post",
        "Enroll dedicated worker; optional existing vault identity",
        {
            **request,
            "name": string,
            "project": identifier,
            "token": {"type": "string", "minLength": 43, "maxLength": 128, "writeOnly": True},
            "local_identity": string,
        },
        ["request_id", "name", "project", "token"],
        owner=True,
    )
    operation(
        "/api/agent-access/revoke",
        "post",
        "Revoke local access and disconnect its sessions",
        {"credential_id": identifier},
        owner=True,
    )
    operation(
        "/api/agent-access/handoff",
        "post",
        "Local owner reassigns or releases a disconnected native binding; the seat is retained",
        {
            **request,
            "actor_id": identifier,
            "native_session_id": {"anyOf": [identifier, {"type": "null"}]},
            "expected_version": {"type": "integer", "minimum": 1},
            "reason": string,
        },
        owner=True,
    )
    operation(
        "/api/agent-access/exchange",
        "post",
        "Local owner atomically exchanges two disconnected native bindings with dual CAS",
        {
            **request,
            "reason": string,
            "bindings": {
                "type": "array",
                "minItems": 2,
                "maxItems": 2,
                "items": {
                    "type": "object",
                    "additionalProperties": False,
                    "required": ["actor_id", "native_session_id", "expected_version"],
                    "properties": {
                        "actor_id": identifier,
                        "native_session_id": identifier,
                        "expected_version": {"type": "integer", "minimum": 1},
                    },
                },
            },
        },
        owner=True,
    )
    return {
        "openapi": "3.1.0",
        "info": {
            "title": "Aieyra Link Agent API",
            "version": "1.0.0",
            "description": "Local office and optional legacy center bridge. Dedicated worker identities retain project permissions. No model vendor SDK required.",
        },
        "servers": [{"url": origin}],
        "paths": paths,
        "components": {
            "securitySchemes": {
                "AgentBearer": {"type": "http", "scheme": "bearer"},
                "LocalCSRF": {"type": "apiKey", "in": "header", "name": "X-Control-CSRF"},
            }
        },
        "x-protocol": "aieyra-agent/1",
        "x-authority": "local-office-or-explicit-legacy-center",
        "x-receipt-policy": "Stable request_id; unchanged retry only. Never execute received/running deliveries a second time. Agent completion requires separate owner acceptance.",
        "x-browser-policy": "Agent endpoints reject Origin and Sec-Fetch headers. Local bootstrap requires same-origin CSRF; no human enrollment UI.",
    }
