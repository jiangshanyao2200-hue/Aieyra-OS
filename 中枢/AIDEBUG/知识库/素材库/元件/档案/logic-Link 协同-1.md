# 功能 · Link 协同

实现和导出清单。公共契约、角色边界和可复用步骤见功能基建素材库。

行号.列号　类型　源符号或目标　参数或注意事项

## Launcher.cs

`核心/OS/Program/official/link/product/desktop/Launcher.cs`

产品与共享层 · 符号清单

```text
1.1　模块 Launcher.cs
```

## link-preload.cjs

`核心/OS/Program/official/link/product/desktop/link-preload.cjs`

产品与共享层 · 符号清单

```text
8.1　消息链路 contextBridge.exposeInMainWorld　'linkDesktop'
10.24　消息链路 ipcRenderer.invoke　'link:growth'
13.7　消息链路 ipcRenderer.on　'link:identity-changed'
14.18　消息链路 ipcRenderer.removeListener　'link:identity-changed'
16.31　消息链路 ipcRenderer.invoke　'link:wallpaper'
19.7　消息链路 ipcRenderer.on　'extension:wallpaper'
20.18　消息链路 ipcRenderer.removeListener　'extension:wallpaper'
24.7　消息链路 ipcRenderer.on　'extension:settingsChanged'
25.18　消息链路 ipcRenderer.removeListener　'extension:settingsChanged'
27.22　消息链路 ipcRenderer.invoke　'link:observing'
28.25　消息链路 ipcRenderer.invoke　'link:avatar-bounds'
29.30　消息链路 ipcRenderer.invoke　'link:programSections'
33.7　消息链路 ipcRenderer.on　'link:appearance'
34.12　消息链路 ipcRenderer.invoke('link:read-appearance') .then(value=>{if(current===undefined&&value)callback(value);}).catch　()=>{}
34.12　消息链路 ipcRenderer.invoke('link:read-appearance') .then　value=>{if(current===undefined&&value)callback(value);}
34.12　消息链路 ipcRenderer.invoke　'link:read-appearance'
36.34　消息链路 ipcRenderer.removeListener　'link:appearance'
40.7　消息链路 ipcRenderer.on　'extension:visibility'
41.18　消息链路 ipcRenderer.removeListener　'extension:visibility'
44.18　消息链路 ipcRenderer.invoke　'link:os-seats'
45.26　消息链路 ipcRenderer.invoke　'link:copy-access'
46.24　消息链路 ipcRenderer.invoke　'link:recover-office'
48.30　消息链路 ipcRenderer.invoke　'link:collaboration'
51.7　消息链路 ipcRenderer.on　'link:identity-changed'
52.18　消息链路 ipcRenderer.removeListener　'link:identity-changed'
```

## link.cjs

`核心/OS/Program/official/link/product/desktop/link.cjs`

产品与共享层 · 符号清单

```text
116.5　消息链路 ipcMain.handle　'link:os-seats'
121.5　消息链路 ipcMain.handle　'link:recover-office'
129.5　消息链路 ipcMain.handle　'link:copy-access'
```

## office-control.cjs

`核心/OS/Program/official/link/product/desktop/office-control.cjs`

产品与共享层 · 符号清单

```text
1.1　模块 office-control.cjs
```

## office-process.cjs

`核心/OS/Program/official/link/product/desktop/office-process.cjs`

产品与共享层 · 符号清单 · 直接引用 link-status.mjs、check-development.mjs、center-bridge.cjs、link.cjs、office-control.cjs 等 6 处

```text
283.20　公共接口 start
283.27　公共接口 stop
283.33　公共接口 restart
283.42　公共接口 health
283.50　公共接口 readRecord
283.62　公共接口 checkCandidate
283.78　公共接口 sources
283.87　公共接口 sourceRevision
283.103　公共接口 startupExitCodes
```

## office-runner.cjs

`核心/OS/Program/official/link/product/desktop/office-runner.cjs`

产品与共享层 · 符号清单

```text
1.1　模块 office-runner.cjs
```

## os-team.cjs

`核心/OS/Program/official/link/product/desktop/os-team.cjs`

产品与共享层 · 符号清单 · 直接引用 program-agent-inventory.mjs、link.cjs

```text
97.19　公共接口 offlineSeats
97.33　公共接口 publish
97.42　公共接口 read
```

## profile.cjs

`核心/OS/Program/official/link/product/desktop/profile.cjs`

产品与共享层 · 符号清单 · 直接引用 link.cjs、office-control.cjs、office-process.cjs

```text
23.19　公共接口 profileRoot
23.32　公共接口 officePort
```

## public-office.cjs

`核心/OS/Program/official/link/product/desktop/public-office.cjs`

产品与共享层 · 符号清单 · 直接引用 office-runner.cjs

```text
185.17　公共接口 publishOffice
185.31　公共接口 publicSeats
```

## research-office.cjs

`核心/OS/Program/official/link/product/desktop/research-office.cjs`

产品与共享层 · 符号清单 · 直接引用 link.cjs、office-control.cjs

```text
101.19　公共接口 configure
101.30　公共接口 enterProfile
101.44　公共接口 runtime
101.53　公共接口 confirm
101.62　公共接口 project
101.71　公共接口 launcher
```

## service-host.cjs

`核心/OS/Program/official/link/product/desktop/service-host.cjs`

产品与共享层 · 符号清单 · 直接引用 link.cjs、office-process.cjs、office-runner.cjs

```text
310.20　公共接口 ServiceHost
310.33　公共接口 health
```

## window-status.cjs

`核心/OS/Program/official/link/product/desktop/window-status.cjs`

产品与共享层 · 符号清单 · 直接引用 link.cjs、office-control.cjs

```text
79.19　公共接口 serve
79.26　公共接口 read
```

## features.json

`核心/OS/Program/official/link/product/office/features.json`

产品与共享层 · 符号清单

```text
1.1　模块 features.json
```

## agent-adapter.py

`核心/OS/Program/official/link/product/office/scripts/agent-adapter.py`

工程工具 · 符号清单

```text
41.1　实现 _station_module　():
53.1　实现 _write_private_bytes　(target, data):
71.1　实现 _read_binding_config　(binding_path):
94.1　实现 _read_bounded_body_file　(path, limit=65536):
108.1　实现 station_at　(profile):
113.1　实现 probe　(config):
133.1　实现 read_receipt　(path, *, batch=False):
149.1　实现 receipt_fields　(receipt):
162.1　实现 report_work　(station, session_id, state, summary, task, request_id, public_title=None, ttl=None):
191.1　实现 run　(args):
403.1　实现 main　():
```

## agent-client.py

`核心/OS/Program/official/link/product/office/scripts/agent-client.py`

工程工具 · 符号清单

```text
67.1　实现 NoRedirect　(HTTPRedirectHandler):
69.1　实现 redirect_request　(self, *args, **kwargs):
74.1　实现 ClientError　(Exception):
76.1　实现 __init__　(self, code, status=0):
81.1　实现 AgentClient　:
83.1　实现 __init__　(self, config):
122.1　实现 call　(self, route, body=None, query=None):
192.1　实现 local_registry　(self):
201.1　实现 task_delegator　(self):
214.1　实现 delegate_task　(self, arguments):
222.1　实现 task_delegation_status　(self, request_id):
230.1　实现 task_delegation_reconcile　(self, request_id):
239.1　实现 read_response　(response):
249.1　实现 nonfinite　(value):
261.1　实现 track_session　(self, session_id):
274.1　实现 _keepalive　(self):
306.1　实现 note_tool_activity　(self):
314.1　实现 close　(self):
330.1　实现 schema　(properties, required=()):
626.1　实现 invoke　(client, name, arguments):
695.1　实现 _serve_mcp　(client, input_stream=None, output_stream=None):
779.1　实现 mcp　(client, input_stream=None, output_stream=None):
788.1　实现 memory_readback　(client, previous):
860.1　实现 finish_session　(client, session_id, request_id):
909.1　实现 keep_lease　(client, session_id, activity_file, max_seconds=3600, idle_seconds=300, stop=None,
930.1　实现 activity　():
940.1　实现 native_activity　():
972.1　实现 activity_problem　(problem, native):
1077.1　实现 cli_json_object　(raw, error_code):
1088.1　实现 cli_body_file　(path, *, max_bytes=1048576):
1112.1　实现 main　():
```

## agent-station.py

`核心/OS/Program/official/link/product/office/scripts/agent-station.py`

工程工具 · 符号清单

```text
88.1　实现 _SkipCoordination　(Exception):
121.1　实现 read_json　(path):
129.1　实现 _replace_durable　(src, dst):
140.1　实现 _write_exclusive_bytes　(target, data):
158.1　实现 atomic　(path, value):
165.1　实现 lock　(path, seconds=5):
200.1　实现 create_station　(
347.1　实现 Station　:
349.1　实现 __init__　(self, profile_path):
416.1　实现 state　(self):
420.1　实现 seat　(self):
438.1　实现 require_live_binding　(self, native):
451.1　实现 registered_project_path　(self, project=None):
462.1　实现 project_space　(self, operation, native, name, revision):
478.1　实现 leader　():
491.1　实现 authorize　():
501.1　实现 workspace　(self, operation, task_id, native, base, workspace_root):
510.1　实现 authorized_task　():
551.1　实现 doctor　(self):
574.1　实现 os_doctor　(self):
621.1　实现 context　(self, result):
634.1　实现 memory_probe　(self, full=False):
665.1　实现 ensure　(
976.1　实现 bounded　(value, fallback):
1012.1　实现 note_activity　(self, sid, *, native=None):
1032.1　实现 start_lease　(self, sid, state):
1063.1　实现 finish　(self, native):
1114.1　实现 hook　(self, payload, *, coordination_read=True):
1189.1　实现 watch　(self, sid):
1197.1　实现 ActivityStop　(threading.Event):
1199.1　实现 wait　(self, timeout=None):
1222.1　实现 probe　():
1305.1　实现 configure　(station, remove=False):
1358.1　实现 psquote　(value):
1450.1　实现 merge　(current, wanted, delete=False):
1601.1　实现 keepalive_wait　(station, max_wait):
1632.1　实现 link_check　(station, engineer=None):
1641.1　实现 main　():
```

## claude-station-hook.py

`核心/OS/Program/official/link/product/office/scripts/claude-station-hook.py`

工程工具 · 符号清单

```text
65.1　实现 _lifecycle_timestamp　(payload):
80.1　实现 _safe_native_token　(native):
87.1　实现 _safe_lifecycle_code　(value):
94.1　实现 record_lifecycle　(station, payload, native, event, *, error_code=None):
126.1　实现 handle　(profile, payload, *, native, after_seq):
254.1　实现 main　():
```

## codex-window-host.cjs

`核心/OS/Program/official/link/product/office/scripts/codex-window-host.cjs`

工程工具 · 符号清单

```text
145.17　公共接口 runWindow
```

## codex-window.py

`核心/OS/Program/official/link/product/office/scripts/codex-window.py`

工程工具 · 符号清单

```text
21.1　实现 window_route　(station, root, native):
32.1　实现 recovery_ticket　(station, root, native):
49.1　实现 recheck　(station, root, native, key, guide):
82.1　实现 run　(args):
115.1　实现 acknowledge　(receipt):
```

## control.py

`核心/OS/Program/official/link/product/office/scripts/control.py`

工程工具 · 符号清单

```text
46.1　实现 link_path　():
51.1　实现 command　(argv, *, cwd=None, env=None, timeout=600):
69.1　实现 verify_link　(target):
77.1　实现 install_link　(output=None):
126.1　实现 doctor　():
150.1　实现 run_service　(port, storage=None):
166.1　实现 main　():
```

## enroll-agent.py

`核心/OS/Program/official/link/product/office/scripts/enroll-agent.py`

工程工具 · 符号清单

```text
36.1　实现 _read_bounded_json　(stream, limit=MAX_HTTP_JSON_BYTES):
43.1　实现 _read_private_json　(path, limit=MAX_CONFIG_BYTES):
69.1　实现 NoRedirect　(HTTPRedirectHandler):
71.1　实现 redirect_request　(self, req, fp, code, msg, headers, newurl):
76.1　实现 save_new　(path, value):
94.1　实现 enroll　(name, project, output, *, port=17930, request_id=None, resume=False, fixed_station=None):
149.1　实现 main　():
```

## export-growth-activity.py

`核心/OS/Program/official/link/product/office/scripts/export-growth-activity.py`

工程工具 · 符号清单

```text
11.1　实现 export_activity　(view, claim, title, files):
36.1　实现 load　(file):
```

## growth-agent.mjs

`核心/OS/Program/official/link/product/office/scripts/growth-agent.mjs`

工程工具 · 符号清单

```text
31.1　导出 growthAgent　binding, action, {fetchImpl=fetch}={}
```

## growth-delta.mjs

`核心/OS/Program/official/link/product/office/scripts/growth-delta.mjs`

工程工具 · 符号清单 · 直接引用 start-growth-sandbox.mjs、growth-agent.mjs

```text
36.1　导出 delta　file, before, after
82.1　导出 checkpoint　root, call, taskId, {isolate=false}={}
103.1　导出 prepare　root, call, checkpoint
```

## link-office.py

`核心/OS/Program/official/link/product/office/scripts/link-office.py`

工程工具 · 符号清单

```text
43.1　实现 CodexConnection　(*args, **kwargs):
48.1　实现 AdapterRepairRequired　(Error):
49.1　实现 __init__　(self, args, native):
63.1　实现 get　(origin, route):
69.1　实现 discover　(aidebug, profile=None):
102.1　实现 codex_binary　(explicit):
129.1　实现 profile_for　(guide, office_id, project, host, native):
140.1　实现 existing_profile　(guide, office_id, project, host, native, *, office_entry=False):
176.1　实现 ensure_codex_adapter　(args, station, guide, native, config, configured, window, lost_window):
221.1　实现 connect　(args, instance, health, guide):
383.1　实现 own_profile　(args, health, guide):
398.1　实现 rename_station　(station, native, name):
417.1　实现 status　(station, args):
430.1　实现 resume_generic_session　(station, native):
463.1　实现 station_busy_state　(row):
473.1　实现 describe_delivery_expectation　(station, target_actor, *, forced_on_demand=False, target=None):
514.1　实现 _fields　(row, *names):
518.1　实现 _compact_claim　(item, sources=None):
534.1　实现 _focus_claim　(row):
543.1　实现 _focus_next　(counts, incoming, current):
565.1　实现 focus_status　(result, since=None):
665.1　实现 compact_shared_payload　(shared, *, reopen=False):
774.1　实现 _compact_station_row　(row):
792.1　实现 board_counts　(shared):
831.1　实现 file_checkpoint　(station, native):
845.1　实现 station_summary　(result, *, report=False):
897.1　实现 compact_command_output　(command, result, *, full=False, reopen=False, args=None):
986.1　实现 build_checkpoint_payload　(args):
1016.1　实现 report_progress　(station, session, args, guide, state, request_id):
1041.1　实现 progress_hint　(args, result, now):
1082.1　实现 start_scope　(station, args, guide, native):
1124.1　实现 turn_sync　(station, args, guide, native):
1234.1　实现 _binding_revision　(value):
1238.1　实现 _onboarding_action　(guide):
1248.1　实现 build_agent_onboarding　(station, view, *, checkpoint_cache=None, requested=None):
1360.1　实现 report_task　(station, task_id, state, evidence, request_id, brief, *, completed=None, remaining=None,
1395.1　实现 coordination_mentions　(station, limit=10):
1435.1　实现 inbox_mentions　(station, limit=10):
1443.1　实现 addressed_message　(station, seq):
1454.1　实现 track_result　(station,args,result,reference):
1467.1　实现 relay　(station, args):
1499.1　实现 inbox　(station, args, guide):
1547.1　实现 publish_appearance　(station, native, style, slot=None):
1555.1　实现 shared_view　(station,guide):
1566.1　实现 project_session　(station, native, *, writing):
1579.1　实现 project_receipt　(station, native, session, resumed, result):
1585.1　实现 project_share　(station, args, guide, action, *, binding=None):
1614.1　实现 station_plan　(station,args,guide,native):
1649.1　实现 station_archive　(station, native, args):
1656.1　实现 text_arguments　(command, required=True, *, dispatch=False):
1662.1　实现 command_parser　():
1887.1　实现 command_args　():
1922.1　实现 FieldError　(ValueError):
1923.1　实现 __init__　(self, code, field, content, limit, reason):
1928.1　实现 check_text　(field, content, limit, *, scope=False, line=False, code=None):
1941.1　实现 validate_inputs　(args):
2022.1　实现 add_quote　(station, args, guide, native):
2059.1　实现 finish_report　(station, args, guide, result):
2077.1　实现 main　():
```

## link_runtime.py

`核心/OS/Program/official/link/product/office/scripts/link_runtime.py`

工程工具 · 符号清单

```text
27.1　实现 verify_link　(binary, expected_sha256):
```

## matrix-proof.cjs

`核心/OS/Program/official/link/product/office/scripts/matrix-proof.cjs`

工程工具 · 符号清单

```text
1.1　模块 matrix-proof.cjs
```

## project_space.py

`核心/OS/Program/official/link/product/office/scripts/project_space.py`

工程工具 · 符号清单

```text
35.1　实现 ProjectSpace　:
37.1　实现 __init__　(self, repository, office, project, *, lock, atomic, read):
57.1　实现 path　(self, *parts):
76.1　实现 record_workspace　(self, task, record):
92.1　实现 status　(self):
103.1　实现 snapshot　(self, name, revision, authorize):
```

## remote_station.py

`核心/OS/Program/official/link/product/office/scripts/remote_station.py`

工程工具 · 符号清单

```text
19.1　实现 ApiError　(ValueError):
21.1　实现 __init__　(self, code, status=0, retry_after=0, unknown=False):
26.1　实现 NoRedirect　(HTTPRedirectHandler):
28.1　实现 redirect_request　(self, *args, **kwargs):
35.1　实现 endpoint　(server):
44.1　实现 response_json　(raw, writing=False):
54.1　实现 retry_seconds　(*values):
59.1　实现 call_once　(server, route, body=None, key="", *, timeout=25):
96.1　实现 committed_receipt　(server, route, body, key, delay):
121.1　实现 call　(server, route, body=None, key=""):
143.1　实现 configure　(parser):
159.1　实现 connect　(station, args, state_dir):
206.1　实现 run　(station, args, native):
```

## station-transfer.py

`核心/OS/Program/official/link/product/office/scripts/station-transfer.py`

工程工具 · 符号清单

```text
38.1　实现 read_private　(path):
48.1　实现 export_station　(profile, output):
71.1　实现 import_station　(bundle, profile, root, host, port):
131.1　实现 main　():
```

## station_mail.py

`核心/OS/Program/official/link/product/office/scripts/station_mail.py`

工程工具 · 符号清单

```text
10.1　实现 ref_number　(value,kind):
17.1　实现 follow　(station,native,ref,step="show",proof=None,*,session=None):
22.1　实现 changed_files　(root,recovery):
32.1　实现 allowed　(path):
35.1　实现 visit　(path):
80.1　实现 window_guide　(guide,actor):
92.1　实现 active_session　(station,native):
96.1　实现 ack_presented　(station, native, address):
124.1　实现 resume_expired　(station,native, *, reporting=False, communication=False):
162.1　实现 note_commit　(station, native, session, result):
174.1　实现 delivery　(station, native, route, body):
196.1　实现 send　(station,native,target,text,request_id,brief=None,priority="normal"):
204.1　实现 recipient_status　(station, target):
210.1　实现 notify_mention　(station,native,original,target,error_type,*,member=None,realtime=False):
235.1　实现 self_test　(station,native,guide,request_id=None,mode=None,engineer=None,client=None,register_only=False):
265.1　实现 inbox_hint　(queue):
278.1　实现 attention　(view,mentions):
296.1　实现 examples　(guide,station,native):
297.1　实现 quote　(text):
309.1　实现 classify_requirement　(view,quote_id,revision,index,kind,result):
```

## station_wait.py

`核心/OS/Program/official/link/product/office/scripts/station_wait.py`

工程工具 · 符号清单

```text
8.1　实现 parse_events　(text):
15.1　实现 parse_timeout　(text):
21.1　实现 add_arguments　(parser):
30.1　实现 wait　(station, native, args):
```

## task_delegation.py

`核心/OS/Program/official/link/product/office/scripts/task_delegation.py`

工程工具 · 符号清单

```text
57.1　实现 DelegationError　(Exception):
59.1　实现 __init__　(self, code):
65.1　实现 require　(condition, code):
71.1　实现 canonical　(value):
76.1　实现 digest　(value):
81.1　实现 read　(path):
107.1　实现 save　(path, value):
127.1　实现 exclusive　(directory):
178.1　实现 native_adapter　(config):
187.1　实现 TaskDelegator　:
189.1　实现 __init__　(self, client, config, adapter_factory=native_adapter):
196.1　实现 identity　(self):
202.1　实现 request_path　(self, actor, request_id):
207.1　实现 receipt_path　(self, reference):
217.1　实现 authorized　(self, actor, project):
228.1　实现 target　(self, task):
244.1　实现 status　(self, request_id):
261.1　实现 reconcile_unsent　(self, request_id):
282.1　实现 delegate　(self, arguments):
364.1　实现 before_send　():
```

## task_worktree.py

`核心/OS/Program/official/link/product/office/scripts/task_worktree.py`

工程工具 · 符号清单

```text
39.1　实现 WorkspaceError　(ValueError):
44.1　实现 run_git　(repository, *arguments, timeout=120):
71.1　实现 git　(repository, *arguments, missing_ok=False, timeout=120):
81.1　实现 outside_repository　(worktree, repository, common):
87.1　实现 worktree_destination　(workspace_root, common, key):
97.1　实现 common_directory　(repository, *, timeout=120):
102.1　实现 workspace_key　(office, project, task):
107.1　实现 task_worktree　(project_root, station_root, office, task, operation, base, workspace_root, *, lock, atomic, read):
```

## verify-release.cjs

`核心/OS/Program/official/link/product/office/scripts/verify-release.cjs`

工程工具 · 符号清单

```text
1.1　模块 verify-release.cjs
```

## window_adapter_example.py

`核心/OS/Program/official/link/product/office/scripts/window_adapter_example.py`

工程工具 · 符号清单

```text
7.1　实现 deliver_to_window　(target, packet):
17.1　实现 main　():
```

## agent_access.py

`核心/OS/Program/official/link/product/office/service/agent_access.py`

产品与共享层 · 符号清单

```text
152.1　实现 stamp　(value=None):
159.1　实现 canonical　(value):
164.1　实现 digest　(value):
169.1　实现 AgentError　(Exception):
171.1　实现 __init__　(self, code, status=400):
176.1　实现 ident　(value):
183.1　实现 text　(value, limit=100):
190.1　实现 AgentAccess　:
191.1　实现 roster_members　(self, db):
205.1　实现 __init__　(self, app):
274.1　实现 remote　(self, identity, route, body=None, query=None, *, require_brief=False):
298.1　实现 enroll　(self, value):
385.1　实现 take_duty　(db, seat):
448.1　实现 memory_readiness　(self, project):
460.1　实现 authenticate　(self, token):
472.1　实现 expire　(self, db):
485.1　实现 close_session　(self, db, session_id, state):
503.1　实现 bind_remote　(self, peer, value):
522.1　实现 remote_binding　(self, cloud_id, actor_id):
536.1　实现 listing　(self):
565.1　实现 revoke　(self, value):
580.1　实现 seats　(self, peer):
647.1　实现 session　(self, peer, session_id, require_live=True):
666.1　实现 validate_center　(self, peer, session):
687.1　实现 mutate　(self, peer, action, value):
939.1　实现 record　(self, db, peer, rid, hashed, result, action, oid):
948.1　实现 record_runtime　(self, db, session_id, state, reported, *, work=False):
966.1　实现 receipt　(self, db, peer, session, value):
1031.1　实现 inbox　(self, peer, session_id):
1113.1　实现 enqueue　(self, binding, delivery, message_id):
1136.1　实现 binding　(self, actor):
1154.1　实现 expired_mail_binding　(self, actor):
1162.1　实现 _expired_binding　(db, actor):
1176.1　实现 validate_binding　(self, binding):
1189.1　实现 native_bindings　(self, include_versions=False):
1198.1　实现 runtimes　(self):
1252.1　实现 native_turn_work_report　(self, binding, session_id, started_at):
1277.1　实现 station_registry　(self, value):
1328.1　实现 station_avatar　(self, peer, value):
1341.1　实现 grid　(rows, limit):
1407.1　实现 station_action　(self, peer, action, value):
1567.1　实现 center　(self, peer, route, body=None, query=None):
1666.1　实现 owner_handoff　(self, value):
1744.1　实现 owner_exchange　(self, value):
1847.1　实现 save_memory　(self, peer, value):
1858.1　实现 authorize　(db):
1877.1　实现 cloud_action　(self, peer, action, value):
1904.1　实现 is_leader　(self, peer, project=None):
1922.1　实现 require_leader　(self, peer):
```

## agent_protocol.py

`核心/OS/Program/official/link/product/office/service/agent_protocol.py`

产品与共享层 · 符号清单

```text
21.1　实现 openapi　(origin="…", *, local_link=False):
29.1　实现 operation　(path, method, summary, properties=None, required=None, params=(), owner=False):
```

## build_queue.py

`核心/OS/Program/official/link/product/office/service/build_queue.py`

产品与共享层 · 符号清单

```text
10.1　实现 alive　(pid):
35.1　实现 build_queue　(view):
```

## canvas_history.py

`核心/OS/Program/official/link/product/office/service/canvas_history.py`

产品与共享层 · 符号清单

```text
6.1　实现 interactions　(*sources):
26.1　实现 install　(db):
98.1　实现 trigger　(name, event, body):
121.1　实现 sync_report　(db, office_path, session_id):
```

## catalog.py

`核心/OS/Program/official/link/product/office/service/catalog.py`

产品与共享层 · 符号清单

```text
29.1　实现 digest　(path):
34.1　实现 server_inventory　(source):
75.1　实现 ssh_endpoints　(source):
120.1　实现 git_remote　(source):
152.1　实现 collect　(sources):
```

## center_messages.py

`核心/OS/Program/official/link/product/office/service/center_messages.py`

产品与共享层 · 符号清单

```text
34.1　实现 PageError　(Exception):
36.1　实现 __init__　(self, code, status=400):
41.1　实现 parse　(route, query):
47.1　实现 single　(key, default):
78.1　实现 metadata　(route, value, mode):
89.1　实现 projects　(value):
98.1　实现 local_page　(client, peer, route, value):
157.1　实现 legacy_page　(remote, peer, route, value):
```

## cloud_link.py

`核心/OS/Program/official/link/product/office/service/cloud_link.py`

产品与共享层 · 符号清单

```text
49.1　实现 CloudError　(Exception):
51.1　实现 __init__　(self, code, status=400):
56.1　实现 NoRedirect　(HTTPRedirectHandler):
58.1　实现 redirect_request　(self, *args, **kwargs):
63.1　实现 CloudLink　:
65.1　实现 __init__　(self, transport=None, vault=None):
81.1　实现 request　(self, path, body=None, token=None):
137.1　实现 authenticated　(self):
146.1　实现 close_stream　(stream):
163.1　实现 invalidate　(self, token=None):
180.1　实现 status　(self):
200.1　实现 start　(self):
242.1　实现 poll　(self):
275.1　实现 logout　(self):
298.1　实现 call　(self, path, body=None):
303.1　实现 check　(self):
323.1　实现 background_check　(self):
```

## cloud_session.py

`核心/OS/Program/official/link/product/office/service/cloud_session.py`

产品与共享层 · 符号清单

```text
31.1　实现 SessionVault　:
33.1　实现 __init__　(self, directory):
39.1　实现 _windows　(self, raw, encrypt):
41.1　实现 Blob　(ctypes.Structure):
60.1　实现 load　(self):
97.1　实现 save　(self, value):
107.1　实现 quote_arg　(val):
128.1　实现 clear　(self):
```

## codex_window.py

`核心/OS/Program/official/link/product/office/service/codex_window.py`

产品与共享层 · 符号清单

```text
18.1　实现 directory　(profile, native):
24.1　实现 live　(root, native):
32.1　实现 write　(path, packet):
42.1　实现 validate　(packet, key, binding):
51.1　实现 deliver　(packet, config):
63.1　实现 confirmed　(suffix):
81.1　实现 listen　(root, native, seconds):
112.1　实现 handle　(root, key, action, binding, acknowledge):
```

## collaboration.py

`核心/OS/Program/official/link/product/office/service/collaboration.py`

产品与共享层 · 符号清单

```text
46.1　实现 now　():
51.1　实现 fields　(value, names):
58.1　实现 artifact_rows　(delivery):
72.1　实现 review_rows　(reviews):
89.1　实现 usage_fields　(usage):
111.1　实现 runtime_capabilities　(client):
145.1　实现 without_observation_time　(value):
158.1　实现 expired　(stamp, seconds=30):
169.1　实现 Projection　:
171.1　实现 __init__　(self, store, config, client_factory=None, source_provider=None):
197.1　实现 sources　(self):
202.1　实现 load_client　(source):
213.1　实现 cached　(self, key):
219.1　实现 save　(self, key, value, kind):
232.1　实现 poll　(self):
448.1　实现 snapshot　(self):
539.1　实现 human_requests　():
```

## delivery_store.py

`核心/OS/Program/official/link/product/office/service/delivery_store.py`

产品与共享层 · 符号清单

```text
41.1　实现 Store　:
43.1　实现 __init__　(self, path):
81.1　实现 db　(self):
83.1　实现 Connection　(sqlite3.Connection):
85.1　实现 __exit__　(self, *args):
97.1　实现 event　(db, kind, object_id):
103.1　实现 submit　(self, request_id, target, body, target_thread_id=None, intake_context=None):
143.1　实现 delivery　(self, request_id):
149.1　实现 claim_pending　(self):
165.1　实现 transition　(self, request_id, state, **fields):
196.1　实现 recover　(self):
209.1　实现 deliveries　(self, states=None):
227.1　实现 cache　(self, value=None):
238.1　实现 wakeup_policy　(self, project):
244.1　实现 save_wakeup_policy　(self, actor, request_id, digest, value):
261.1　实现 wakeup_check　(self, check_id):
267.1　实现 add_wakeup_check　(self, value):
288.1　实现 update_wakeup_check　(self, value):
296.1　实现 wakeup_checks　(self, project=None, observe=False):
```

## device_link.py

`核心/OS/Program/official/link/product/office/service/device_link.py`

产品与共享层 · 符号清单

```text
58.1　实现 LinkError　(Exception):
60.1　实现 __init__　(self, code, status=409):
66.1　实现 NoRedirect　(HTTPRedirectHandler):
68.1　实现 redirect_request　(self, req, fp, code, msg, headers, newurl):
73.1　实现 DeviceLink　:
75.1　实现 __init__　(self, data_root, software_root):
138.1　实现 binary　(self):
150.1　实现 save　(self):
161.1　实现 connection　(self, key):
167.1　实现 command　(self, key, action, *arguments):
172.1　实现 run　(self, command, extra_env=None):
194.1　实现 require_private_prompt　(self):
200.1　实现 require_capability　(self, name, markers, error_code):
220.1　实现 spawn　(self, key, command):
241.1　实现 drain　():
264.1　实现 stop_child　(self, key):
277.1　实现 start　(self, origin):
282.1　实现 restore　():
303.1　实现 restore_enabled　(self, key):
314.1　实现 close　(self):
331.1　实现 status　(self):
386.1　实现 pair　(self, value):
422.1　实现 refresh　(self, key):
426.1　实现 attach　(self, key, view, persist=True):
441.1　实现 gateway　(self, key, service, port=None, persist=True):
471.1　实现 action　(self, action, value):
534.1　实现 agent_action　(self, peer, value):
561.1　实现 view　(self, query):
```

## discovery.py

`核心/OS/Program/official/link/product/office/service/discovery.py`

产品与共享层 · 符号清单

```text
24.1　实现 observed_at　():
29.1　实现 discover　(config, runner=subprocess.run):
```

## evidence.py

`核心/OS/Program/official/link/product/office/service/evidence.py`

产品与共享层 · 符号清单

```text
26.1　实现 read_brief　(configuration):
38.1　实现 reference　(item):
```

## feature_stage.py

`核心/OS/Program/official/link/product/office/service/feature_stage.py`

产品与共享层 · 符号清单

```text
21.1　实现 release_stage　():
```

## feedback.py

`核心/OS/Program/official/link/product/office/service/feedback.py`

产品与共享层 · 符号清单

```text
37.1　实现 Feedback　:
39.1　实现 __init__　(self, app):
55.1　实现 station　(self, actor):
59.1　实现 enqueue　(self, peer, value, version):
126.1　实现 view　(row):
141.1　实现 list　(self, peer):
154.1　实现 cancel　(self, peer, value):
173.1　实现 flush　(self):
294.1　实现 mark　(self, row, state, error):
```

## feedback_contract.py

`核心/OS/Program/official/link/product/office/service/feedback_contract.py`

产品与共享层 · 符号清单

```text
50.1　实现 FeedbackError　(Exception):
52.1　实现 __init__　(self, code, status=400):
57.1　实现 canonical　(value):
62.1　实现 redact　(text):
95.1　实现 prepare　(report):
```

## fixed_stations.py

`核心/OS/Program/official/link/product/office/service/fixed_stations.py`

产品与共享层 · 符号清单

```text
29.1　实现 field　(value, key, limit):
36.1　实现 notice_priority　(value):
43.1　实现 FixedStations　:
44.1　实现 __init__　(self, app):
96.1　实现 restore_revision_sources　(db):
138.1　实现 project_record　(self, item):
148.1　实现 folder　(self, name):
155.1　实现 roles　(self, db, registry):
214.1　实现 route_changes　(db, duty, actor, core):
237.1　实现 overview　(self, registry):
242.1　实现 for_agent　(roles, actor):
248.1　实现 record　(self, db, item):
274.1　实现 read　(self, duty, query, peer=None):
367.1　实现 document_root　(registry):
375.1　实现 document_path　(self, registry, name):
384.1　实现 link_document　(self, registry, name):
392.1　实现 edit_document　(self, db, registry, value, actor):
430.1　实现 prepare_file　(self, registry, value, stack):
457.1　实现 archive_path　(self, item, name):
465.1　实现 open_attachment　(self, item):
493.1　实现 replay　(db, actor, rid, digest):
500.1　实现 user_quote　(db, project, item, rid, body):
507.1　实现 relay_quote　(self, db, role, value, peer):
513.1　实现 verified　(key, body_key, target):
550.1　实现 document_source　(db, value, item, project, revision):
571.1　实现 assign　(self, db, registry, role, value, actor):
600.1　实现 submit　(self, db, registry, role, value, actor, operator, human, prepared):
631.1　实现 update_item　(self, db, role, value, actor, operator, human):
676.1　实现 write　(self, peer, value, human=False):
734.1　实现 notify_handoff　(self):
761.1　实现 notify　(self):
803.1　实现 run　(self):
```

## growth.py

`核心/OS/Program/official/link/product/office/service/growth.py`

产品与共享层 · 符号清单

```text
43.1　实现 Growth　:
45.1　实现 __init__　(self, app):
60.1　实现 identifier　(value):
66.1　实现 status　(self, peer):
113.1　实现 read　(self, peer, value):
131.1　实现 sync　(self, peer, value):
202.1　实现 publish　(self, peer, value):
275.1　实现 record　(self, peer, value):
```

## http_drain.py

`核心/OS/Program/official/link/product/office/service/http_drain.py`

产品与共享层 · 符号清单

```text
20.1　实现 drain_rejected_body　(handler):
```

## hub_client.py

`核心/OS/Program/official/link/product/office/service/hub_client.py`

产品与共享层 · 符号清单

```text
45.1　实现 Hub　:
47.1　实现 __init__　(self, config):
53.1　实现 status　(self):
57.1　实现 chat_history　(self, before=None):
87.1　实现 agent_retire　(self, actor_id, request_id):
94.1　实现 agent_call　(self, identity, path, body=None, *, require_brief=False):
102.1　实现 agent_provision　(self, document, *, on_seat_created=None):
197.1　实现 intake_read　(self, route, fields):
208.1　实现 intake_record　(self, payload):
214.1　实现 intake_receipt　(self, request_id):
218.1　实现 human_snapshot　(self, project, after=""):
228.1　实现 human_get　(self, ident):
233.1　实现 human_decide　(self, payload):
240.1　实现 registry　(self):
252.1　实现 host_operations　(self, host_id):
262.1　实现 management　(self, action, payload):
273.1　实现 reconnect　(self):
278.1　实现 message　(self, delivery):
```

## human_requests.py

`核心/OS/Program/official/link/product/office/service/human_requests.py`

产品与共享层 · 符号清单

```text
62.1　实现 HumanError　(Exception):
64.1　实现 __init__　(self, code, status=409):
69.1　实现 canonical　(value):
76.1　实现 digest　(value):
81.1　实现 iso　(stamp=None):
88.1　实现 identifier　(value):
95.1　实现 decision_shape　(value):
145.1　实现 validate_decision　(value, item):
179.1　实现 project　(item):
239.1　实现 HumanRequests　:
241.1　实现 __init__　(self, store, hub, config, product_commands):
267.1　实现 cached　(self):
273.1　实现 poll　(self):
349.1　实现 snapshot　(self):
381.1　实现 detail　(self, ident):
402.1　实现 decide　(self, ident, value):
407.1　实现 _decide　(self, ident, value):
490.1　实现 record　(self, rid, state, observation=None, error=None):
518.1　实现 decision_status　(self, rid):
```

## link_auto.py

`核心/OS/Program/official/link/product/office/service/link_auto.py`

产品与共享层 · 符号清单

```text
32.1　实现 LinkAuto　:
34.1　实现 __init__　(self, manager):
48.1　实现 binary　(self):
64.1　实现 start　(self, origin):
69.1　实现 serve　():
142.1　实现 status　(self):
152.1　实现 close　(self):
```

## link_lan.py

`核心/OS/Program/official/link/product/office/service/link_lan.py`

产品与共享层 · 符号清单

```text
52.1　实现 candidate　(value):
105.1　实现 LinkLAN　:
107.1　实现 __init__　(self, manager):
115.1　实现 require_capability　(self):
123.1　实现 trust　(self, key):
145.1　实现 snapshot　(self):
168.1　实现 recovery_status　(self, key):
176.1　实现 discover　(self):
226.1　实现 recover　(self, key, candidate_id, restart=True):
287.1　实现 succeeded　(self, key):
301.1　实现 failed　(self, key, error):
314.1　实现 ready　(self, key):
```

## link_owner.py

`核心/OS/Program/official/link/product/office/service/link_owner.py`

产品与共享层 · 符号清单

```text
29.1　实现 run　(port):
39.1　实现 lease　():
```

## link_paths.py

`核心/OS/Program/official/link/product/office/service/link_paths.py`

产品与共享层 · 符号清单

```text
23.1　实现 native_target　():
30.1　实现 product_link_root　(control_root):
35.1　实现 os_source_root　(control_root):
41.1　实现 link_path　(control_root):
```

## link_sessions.py

`核心/OS/Program/official/link/product/office/service/link_sessions.py`

产品与共享层 · 符号清单

```text
53.1　实现 utf8_size　(value):
61.1　实现 stamp　():
66.1　实现 atomic　(path, value):
81.1　实现 validate_extensions　(row):
115.1　实现 reserve_atomic　(path, value):
130.1　实现 LinkSessions　:
132.1　实现 __init__　(self, manager):
138.1　实现 refresh　(self, key, include_offices=True):
183.1　实现 shares　(self, key, row):
190.1　实现 share　(self, key, value, persist=True):
224.1　实现 grant　(self, key, value):
240.1　实现 permission　(self, key, peer, action, target=None):
256.1　实现 index　(self, key, mid):
260.1　实现 message_scope　(self, key, mid, peer, action="message"):
273.1　实现 query　(self, key, action, mid):
280.1　实现 request_status　(self, key, value, peer):
319.1　实现 submit　(self, key, action, value, peer):
423.1　实现 action　(self, action, value, peer=None):
```

## local_hub.py

`核心/OS/Program/official/link/product/office/service/local_hub.py`

产品与共享层 · 符号清单

```text
49.1　实现 LocalClient　:
51.1　实现 __init__　(self, data_dir, projects, *, os_only=False):
113.1　实现 local_project　(self, key):
120.1　实现 load　(self, identity):
130.1　实现 save　(self, identity, result):
135.1　实现 call　(self, identity, path, body=None, *, publish=None, require_brief=False, on_seat_created=None,
174.1　实现 start　(self):
177.1　实现 canvas_work　(self, *, include_contacts=True):
239.1　实现 canvas_activity　(self, seat_id, before=None, recent=False):
293.1　实现 canvas_chat　(self, seat_id, before=None, recent=False, speakers=False, summaries=False):
374.1　实现 chat_history　(self, before=None):
403.1　实现 create_local_hub　(config, data_dir, hub_type, *, os_only=False):
```

## local_switch.py

`核心/OS/Program/official/link/product/office/service/local_switch.py`

产品与共享层 · 符号清单

```text
21.1　实现 project_leader_pair　(registry, sender, target, source_project, target_project):
27.1　实现 LocalSwitch　:
28.1　实现 __init__　(self, office):
163.1　实现 reconcile_deliveries　(self, db):
181.1　实现 index_delivery　(self, row, stamp, db=None):
182.1　实现 timestamp　(key):
219.1　实现 task_deliveries　(self, task):
235.1　实现 canvas_deliveries　(self):
243.1　实现 inbox　(self, actor, binding):
262.1　实现 last_station_probe　(self, actor, native, version):
271.1　实现 require_current_delivery　(db, key):
275.1　实现 migrate_queue　(self, db):
293.1　实现 record_contact　(self, row):
309.1　实现 channels　(self, db=None, actor=None):
333.1　实现 channel　(self, actor, binding, db=None):
336.1　实现 codex_mailbox　(self, actor, binding, db=None):
345.1　实现 verified_window　(self, actor, binding, module, db=None):
363.1　实现 degrade_window　(self, actor, binding, revision, reason, sent, db=None):
370.1　实现 recover_unread　(self, now):
394.1　实现 self_test　(self, peer, binding, value):
518.1　实现 station_identities　(self, db=None):
522.1　实现 canvas　(self, seats, *, include_link_tests=True):
595.1　实现 submit　(self, peer, binding, value):
678.1　实现 task_contact　(db, task_id, sender, target):
694.1　实现 publish　(self, peer, source_binding, value):
746.1　实现 enqueue　(db, actor, payload, created, now):
807.1　实现 publication　(self, sender, rid, task_id=None):
824.1　实现 checkpoint_head　(db, task_id):
833.1　实现 record_task_activity　(db, binding, event, task, summary):
838.1　实现 overlay_task_activity　(self, runtimes):
879.1　实现 checkpoint　(self, actor, value, binding=None):
933.1　实现 require_checkpoint_ready　(db, task_id):
938.1　实现 report_task　(self, peer, binding, value, verify=False):
955.1　实现 persist_notice　(db, actor, payload, task, now):
1003.1　实现 dispatch_report_notice　(self, key=None):
1031.1　实现 start_task　(self, peer, binding, value):
1069.1　实现 receipt　(self, sender, rid):
1100.1　实现 delivery_id　(sender, item_id):
1105.1　实现 run　(self):
1166.1　实现 binding_stamp　(binding):
```

## main.py

`核心/OS/Program/official/link/product/office/service/main.py`

产品与共享层 · 符号清单

```text
174.1　实现 _public_watchdog_continue　(value):
192.1　实现 _public_watchdog_seats　(value):
220.1　实现 _public_watchdog_list　(value, fields):
231.1　实现 _public_watchdog_interruptions　(value):
256.1　实现 validate_resource　(item):
301.1　实现 Application　:
303.1　实现 __init__　(self, config, data_dir, hub=None, queue_runner=None, *, local_link=False):
403.1　实现 self_heal_toggle　(self, peer, value):
422.1　实现 sync_project_memory　(self, project=None):
431.1　实现 refresh_resources　(self):
462.1　实现 register_resource　(self, item):
477.1　实现 hub_failure　(error, fallback_code, fallback_message):
489.1　实现 brief　(self, resource_id):
501.1　实现 watchdog　(self):
594.1　实现 snapshot　(self):
697.1　实现 registry　(self):
715.1　实现 local_agents　(self):
726.1　实现 host_operations　(self, host_id):
743.1　实现 management　(self, action, payload):
772.1　实现 submit　(self, value):
802.1　实现 delivery_bindings　(self):
812.1　实现 delivery_binding　(self, delivery):
841.1　实现 requirement_current　(self, delivery):
856.1　实现 run_queue　(self, binding, delivery):
882.1　实现 dispatch_one　(self):
964.1　实现 refresh_hub　(self, max_age=0):
971.1　实现 _refresh_hub　(self):
1001.1　实现 wake_workers　(self, path=None):
1019.1　实现 sync_interval　(self):
1033.1　实现 tick　(self):
1101.1　实现 run　(self):
1114.1　实现 cloud_monitor　(self):
1121.1　实现 monitor　(self):
1135.1　实现 reconnect_hub　(self):
1149.1　实现 monitor_collaboration　(self):
1198.1　实现 _CanvasPage　(HTMLParser):
1199.1　实现 __init__　(self, source):
1208.1　实现 handle_starttag　(self, tag, attrs):
1220.1　实现 handle_endtag　(self, tag):
1225.1　实现 _pin_canvas　(html, revision, scripts):
1254.1　实现 _check_canvas　(contents, previous):
1275.1　实现 scripts_of　(files):
1299.1　实现 Server　(ThreadingHTTPServer):
1304.1　实现 __init__　(self, port, application, web_root=None):
1335.1　实现 _shared_routes　(self):
1371.1　实现 canvas_revision　(self):
1374.1　实现 _read_canvas　(self):
1393.1　实现 _publish_canvas　(self, snapshot):
1397.1　实现 _refresh_worker　(self):
1446.1　实现 refresh_canvas　(self):
1468.1　实现 _check_initial_canvas　(contents):
1475.1　实现 canvas_document　(self):
1493.1　实现 canvas_script　(self, route, versions):
1499.1　实现 canvas_asset　(self, route):
1505.1　实现 server_close　(self):
1517.1　实现 Handler　(BaseHTTPRequestHandler):
1519.1　实现 log_message　(self, *args):
1523.1　实现 setup　(self):
1528.1　实现 finish　(self):
1535.1　实现 send　(self, status, data, content_type="application/json; charset=utf-8", *, map_hash=None, projection=False, etag=
1567.1　实现 accepts_gzip　(self):
1578.1　实现 guard　(self, write=False):
1607.1　实现 send_attachment　(self, item):
1622.1　实现 guard_local_link　(self, path):
1629.1　实现 local_task_create　(self, value):
1640.1　实现 local_stations　(self, *, overview=False, include_contacts=True):
1705.1　实现 lino_action　(self, payload):
1728.1　实现 step　(phase):
1767.1　实现 canvas_membership　(self, view):
1784.1　实现 os_participation　(self, canvas, actor=None, change=None):
1789.1　实现 agent_invitation　(self,peer,canvas=None,*,connected=True):
1801.1　实现 project_board　(self, peer, payload, project=None):
1826.1　实现 current_tasks　(project_id):
1870.1　实现 debug_status　(self):
1882.1　实现 agent_guard　(self):
1892.1　实现 agent_get　(self, path, peer):
2091.1　实现 memory_get　(self, query, project=None):
2133.1　实现 do_GET　(self):
2506.1　实现 wait_office　(self, peer, value):
2511.1　实现 disconnected　():
2533.1　实现 do_POST　(self):
2566.1　实现 unique_object　(pairs):
2575.1　实现 invalid_constant　(value):
2791.1　实现 main　():
2849.1　实现 feedback_monitor　():
2921.1　实现 finish　(action):
```

## matrix_proof.py

`核心/OS/Program/official/link/product/office/service/matrix_proof.py`

产品与共享层 · 符号清单

```text
28.1　实现 run　(value):
54.1　实现 encode　(body):
59.1　实现 headers　(path, body, session):
```

## monitor.py

`核心/OS/Program/official/link/product/office/service/monitor.py`

产品与共享层 · 符号清单

```text
31.1　实现 collect_monitors　(config, runner=subprocess.run):
33.1　实现 one　(item):
```

## native_chat.py

`核心/OS/Program/official/link/product/office/service/native_chat.py`

产品与共享层 · 符号清单

```text
20.1　实现 confirmed_send　(line, source, bindings):
55.1　实现 read_chunk　(path, source, bindings, position):
82.1　实现 is_office_delivery　(body, received_at, native, actor, office):
118.1　实现 confirmed_rotation　(db, office, native, ref, body, received_at):
158.1　实现 collect_user_inputs　(db, path, native, station, office):
229.1　实现 collect　(switch):
270.1　实现 monitor　(switch):
```

## native_host.py

`核心/OS/Program/official/link/product/office/service/native_host.py`

产品与共享层 · 符号清单

```text
34.1　实现 ReadOnlyCodexConnection　(CodexConnection):
36.1　实现 receive　(self, deadline):
44.1　实现 call　(self, method, params):
63.1　实现 writer_conflict　(error):
68.1　实现 read_codex_state　(executable, native_id, connection=ReadOnlyCodexConnection, *, connection_config=None, include_turn=False):
137.1　实现 NativeHostObserver　:
140.1　实现 __init__　(self, executable, stop, probe=read_codex_state, interval=30, freshness=45, capacity=64,
153.1　实现 observe　(self, native_id, actor_id=None, binding_version=None):
200.1　实现 _run　(self):
```

## native_presence.py

`核心/OS/Program/official/link/product/office/service/native_presence.py`

产品与共享层 · 符号清单

```text
49.1　实现 _codex_root　() -> Path:
54.1　实现 _claude_root　() -> Path:
59.1　实现 locate　(native_id: str) -> tuple[Path | None, str | None]:
89.1　实现 _tail　(path: Path, size: int) -> bytes:
103.1　实现 _codex_turn　(path: Path) -> tuple[bool | None, bool]:
127.1　实现 _claude_turn　(path: Path) -> tuple[bool | None, bool]:
155.1　实现 observe　(native_id: object, now: float | None = None) -> dict | None:
```

## native_wakeup.py

`核心/OS/Program/official/link/product/office/service/native_wakeup.py`

产品与共享层 · 符号清单

```text
46.1　实现 WakeError　(Exception):
50.1　实现 SubagentDirectInputUnavailable　(WakeError):
55.1　实现 CodexConnection　:
59.1　实现 __init__　(self, executable, timeout=8, *, proxy_args=None, env=None):
124.1　实现 _reader　(self):
140.1　实现 _read　(self, count, deadline):
158.1　实现 _write　(self, data):
167.1　实现 _frame　(self, payload, opcode=1):
182.1　实现 send　(self, value):
186.1　实现 receive　(self, deadline):
226.1　实现 call　(self, method, params):
259.1　实现 close　(self):
285.1　实现 NativeWakeup　:
287.1　实现 __init__　(self, config, connection=CodexConnection):
291.1　实现 validate_target　(self, target):
316.1　实现 notify　(self, target, prompt, message_id, before_send):
376.1　实现 ResourceGate　:
380.1　实现 __init__　(self):
384.1　实现 __call__　(self):
405.1　实现 Memory　(ctypes.Structure):
```

## office_codex.py

`核心/OS/Program/official/link/product/office/service/office_codex.py`

产品与共享层 · 符号清单

```text
29.1　实现 connection_options　(config):
64.1　实现 inspect_thread　(client, native):
91.1　实现 deliver　(request, config, connection=CodexConnection):
162.1　实现 main　():
```

## office_extensions.py

`核心/OS/Program/official/link/product/office/service/office_extensions.py`

产品与共享层 · 符号清单

```text
69.1　实现 StationWrites　:
77.1　实现 __init__　(self, clock=time.monotonic):
82.1　实现 charge　(self, actor, kind, size, units=1):
105.1　实现 admit　(self, actor, action, value, size):
137.1　实现 check_paths　(paths, *, field="paths"):
165.1　实现 require　(ok, code):
171.1　实现 digest　(data):
175.1　实现 message_priority　(value):
183.1　实现 optional_brief　(value):
193.1　实现 encode　(value):
198.1　实现 save　(path, value):
212.1　实现 NoRedirect　(HTTPRedirectHandler):
214.1　实现 redirect_request　(self, *args, **kwargs):
219.1　实现 OfficeExtensions　:
221.1　实现 __init__　(self, app, directory):
239.1　实现 guide　(self, origin=""):
383.1　实现 read　(self, name, default):
394.1　实现 binding　(self, actor):
406.1　实现 module　(self, actor):
513.1　实现 invoke　(self, module, operation, value):
539.1　实现 feed　():
587.1　实现 status　(self, origin="", peer=None):
660.1　实现 agent　(self, peer, action, value, *, disconnected=None):
712.1　实现 save_delivery　(self, row, db=None):
721.1　实现 _delivery_transaction　(self, target):
730.1　实现 delivery_destination　(self, peer, target, task, expected_target, registered_only, leader, *, allow_mail=False):
777.1　实现 send　(self, peer, binding, value, check, expected_target=None, *, registered_only=False, leader=False,
966.1　实现 public_delivery　(row, *, replayed=None):
987.1　实现 receive　(self, actor, binding, key):
988.1　实现 available　(row):
1017.1　实现 ack　(self, actor, binding, value):
1084.1　实现 record_check　(self, actor, binding, module, kind, key):
1096.1　实现 delivery_rows　(self, peer):
1103.1　实现 deliveries　(self, peer, query=None):
1131.1　实现 configure_cloud　(self, value):
1161.1　实现 poll_cloud　(self):
1193.1　实现 run　(self):
1200.1　实现 archive　(self, peer, value):
1270.1　实现 verify_archive　(self, actor, key):
1314.1　实现 organize　(self, peer, value):
```

## office_runtime.py

`核心/OS/Program/official/link/product/office/service/office_runtime.py`

产品与共享层 · 符号清单

```text
37.1　实现 _update_record　(operation, *paths, **options):
50.1　实现 InstanceLock　:
54.1　实现 __init__　(self, directory):
75.1　实现 close　(self):
80.1　实现 OfficeRuntime　:
82.1　实现 __init__　(self, port):
110.1　实现 publish　(self, *, ready=False, port=None):
127.1　实现 close　(self):
```

## office_wait.py

`核心/OS/Program/official/link/product/office/service/office_wait.py`

产品与共享层 · 符号清单

```text
22.1　实现 _arguments　(value):
34.1　实现 _scope　(app, peer, session, seat, binding):
45.1　实现 _unread　(db, actor, project, binding):
66.1　实现 _tasks　(db, actor, project):
77.1　实现 _changes　(previous, current):
81.1　实现 _path_filter　(watched):
92.1　实现 related　(paths):
102.1　实现 _FileWatch　:
105.1　实现 __init__　(self, actor, project, paths):
112.1　实现 read_tasks　(self, db):
122.1　实现 read_board　(self, board, once):
155.1　实现 interests　(self):
159.1　实现 update　(self, counts, releases, once, files_only):
183.1　实现 _plans　(db):
190.1　实现 _data_version　(db):
194.1　实现 _open_board　(stack, root, project):
203.1　实现 _result　(events, counts):
226.1　实现 OfficeWait　:
227.1　实现 __init__　(self):
231.1　实现 notify　(self, actor):
239.1　实现 wait　(self, office, peer, value, session, seat, binding, disconnected=None):
260.1　实现 _poll　(self, office, peer, scope, binding, seconds, requested, disconnected, signal, files):
```

## os_agenda.py

`核心/OS/Program/official/link/product/office/service/os_agenda.py`

产品与共享层 · 符号清单

```text
27.1　实现 safe_label　(value, limit):
32.1　实现 public_title　(value):
36.1　实现 _binding　(office, seat):
43.1　实现 resolve　(user, agent):
55.1　实现 invitation　(state=None, *, os_project=True, connected=True):
99.1　实现 canvas_participants　(db, canvas):
125.1　实现 permissions　(db, canvas, *, actor=None, change=None):
226.1　实现 _key　(kind, value):
230.1　实现 _paths　(paths):
240.1　实现 _title　(paths, name):
259.1　实现 co_creation_leader　(view, permissions):
281.1　实现 hub_projection　(board):
291.1　实现 sync_readiness　(board):
313.1　实现 agenda　(view, permissions=None, *, include_local=False, local_reports=()):
322.1　实现 entry　(actor, ref, files, blocked=False):
```

## os_owner.py

`核心/OS/Program/official/link/product/office/service/os_owner.py`

产品与共享层 · 符号清单

```text
30.1　实现 OSOwner　:
32.1　实现 __init__　(self):
62.1　实现 input_line　():
77.1　实现 input_loop　():
111.1　实现 observe　():
123.1　实现 close　(self):
```

## os_scope.py

`核心/OS/Program/official/link/product/office/service/os_scope.py`

产品与共享层 · 符号清单

```text
6.1　实现 accepts　(project):
10.1　实现 allows_legacy_action　(action, data):
17.1　实现 local_root　(project):
36.1　实现 collaborates　(app, project):
43.1　实现 allows_project_action　(app, project, action, data):
```

## os_sessions.py

`核心/OS/Program/official/link/product/office/service/os_sessions.py`

产品与共享层 · 符号清单

```text
28.1　实现 read_json　(path):
40.1　实现 bridge_config　(source):
53.1　实现 OSSessions　:
55.1　实现 __init__　(self, config, data_dir, product_root, store):
84.1　实现 refresh　(self):
163.1　实现 sources　(self):
```

## paths.py

`核心/OS/Program/official/link/product/office/service/paths.py`

产品与共享层 · 符号清单

```text
36.1　实现 _read_bounded_json　(path, limit=MAX_META_JSON):
62.1　实现 installation_root　():
66.1　实现 relocated_os_root　(project, previous):
87.1　实现 user_storage_base　():
96.1　实现 office_client_root　(aidebug=False):
113.1　实现 standalone_data_root　(aidebug=False):
121.1　实现 storage_locator　():
132.1　实现 external_path　(value):
148.1　实现 data_root　():
171.1　实现 shared_directory　():
175.1　实现 station_profile　(alias):
186.1　实现 configuration_file　():
191.1　实现 initialize　(configuration=None):
```

## bridge.py

`核心/OS/Program/official/link/product/office/service/product_bridge/bridge.py`

产品与共享层 · 符号清单

```text
58.1　实现 now　():
63.1　实现 timestamp　(value):
80.1　实现 relative_file　(value):
100.1　实现 no_links　(path):
110.1　实现 opened_path　(file):
135.1　实现 read_artifact　(workdir, artifact, max_bytes=64 << 20):
181.1　实现 Bridge　:
183.1　实现 __init__　(self, config):
245.1　实现 transaction　(self):
263.1　实现 _receipt　(self, db, task_id, kind, payload):
270.1　实现 _row　(self, db, task_id):
276.1　实现 _spec　(self, envelope):
368.1　实现 dispatch　(self, envelope):
407.1　实现 _unknown　(self, tid, code):
418.1　实现 _normalized_record_spec　(spec):
431.1　实现 _ingest　(self, tid, record):
559.1　实现 status　(self, tid):
595.1　实现 snapshot　(self, tid):
621.1　实现 progress　(self, tid):
687.1　实现 artifact　(self, tid, relative, include_content=False):
722.1　实现 review　(self, tid, review):
844.1　实现 receipts　(self, tid, after=0, limit=100):
869.1　实现 execute　(config, request, human_host_ref=None, product_host_ref=None):
918.1　实现 main　():
```

## commands.py

`核心/OS/Program/official/link/product/office/service/product_bridge/commands.py`

产品与共享层 · 符号清单

```text
35.1　实现 identifier　(value):
44.1　实现 initialize　(db):
53.1　实现 snapshot　(bridge, request_id):
77.1　实现 normalized　(value):
116.1　实现 target_key　(value):
123.1　实现 runtime_target　(bridge, agent_id, record, expected=None):
197.1　实现 command　(bridge, value):
305.1　实现 unknown　(bridge, value, code):
321.1　实现 ingest　(bridge, value, record):
453.1　实现 observe　(bridge, request_id):
```

## human_commands.py

`核心/OS/Program/official/link/product/office/service/product_bridge/human_commands.py`

产品与共享层 · 符号清单

```text
47.1　实现 normalized　(reply):
82.1　实现 match　(value, record):
90.1　实现 prepare　(bridge, reply):
141.1　实现 ingest　(bridge, value, record):
196.1　实现 observe　(bridge, value):
204.1　实现 deliver_once　(bridge, value):
```

## human_relay.py

`核心/OS/Program/official/link/product/office/service/product_bridge/human_relay.py`

产品与共享层 · 符号清单

```text
42.1　实现 HumanRelay　:
44.1　实现 __init__　(self, bridge, host, call):
71.1　实现 once　(self, path, body):
102.1　实现 binding　(self, native, seat):
119.1　实现 creation　(self, native, seat):
155.1　实现 publish　(self, native, seat):
175.1　实现 receipt　(self, remote, native):
260.1　实现 process　(self, native, seat):
320.1　实现 observe_runtime　(self):
377.1　实现 run_once　(self):
397.1　实现 run　(bridge, path):
```

## matrix_client.py

`核心/OS/Program/official/link/product/office/service/product_bridge/matrix_client.py`

产品与共享层 · 符号清单

```text
40.1　实现 BridgeError　(Exception):
45.1　实现 require　(condition, code):
51.1　实现 canonical　(value):
58.1　实现 digest　(value):
63.1　实现 process_executable　(pid):
101.1　实现 absolute_path　(value):
107.1　实现 MatrixClient　:
135.1　实现 __init__　(self, config):
185.1　实现 binding　(self):
189.1　实现 clean　(self, value):
204.1　实现 _load_discovery　(self):
259.1　实现 rpc　(self, action, arguments=None):
```

## product_job_poll.py

`核心/OS/Program/official/link/product/office/service/product_bridge/product_job_poll.py`

产品与共享层 · 符号清单

```text
29.1　实现 poll　(bridge, host, call, factory):
142.1　实现 run　(bridge, reference):
183.1　实现 call　(route, body=None):
```

## product_commands.py

`核心/OS/Program/official/link/product/office/service/product_commands.py`

产品与共享层 · 符号清单

```text
34.1　实现 ProductCommandError　(Exception):
39.1　实现 ProductCommands　:
41.1　实现 __init__　(self, sources):
46.1　实现 sources　(self):
50.1　实现 call　(self, source_id, request):
102.1　实现 command　(self, value):
108.1　实现 dispatch　(self, value):
114.1　实现 status　(self, source_id, request_id):
118.1　实现 matrix_status　(self, source_id):
122.1　实现 human_sync　(self, source_id):
126.1　实现 product_job_sync　(self, source_id):
```

## product_jobs.py

`核心/OS/Program/official/link/product/office/service/product_jobs.py`

产品与共享层 · 符号清单

```text
27.1　实现 now　():
32.1　实现 ProductJobs　:
34.1　实现 __init__　(self, store, products):
40.1　实现 poll　(self):
81.1　实现 facts　(v):
97.1　实现 snapshot　(self):
```

## project_board.py

`核心/OS/Program/official/link/product/office/service/project_board.py`

产品与共享层 · 符号清单

```text
29.1　实现 require　(ok, code, status=400):
34.1　实现 normalize　(value):
43.1　实现 overlaps　(a, b):
48.1　实现 replay_advice　(queue,actor,claims):
64.1　实现 task_paths　(task):
70.1　实现 task_claims　(view):
80.1　实现 facts　(s):
93.1　实现 select_station　(stations, target):
100.1　实现 roster　(stations, claims=()):
144.1　实现 keyed　(seq, row):
152.1　实现 decode　(row):
156.1　实现 claim_groups　(claims):
176.1　实现 active　(db, kind):
196.1　实现 number　(value):
201.1　实现 observe　(folder, seats, deliveries, now):
224.1　实现 trends　(db, view, result):
247.1　实现 snapshot　(db, actor, params, preview=False):
270.1　实现 recovery　(db, actor, view, snapshot):
284.1　实现 handoff　(row):
310.1　实现 publish　(db, view, value):
371.1　实现 transaction　(folder, readonly=False):
387.1　实现 check_task_claim　(folder, actor, task):
399.1　实现 board　(view, value, *, current_tasks=None):
```

## project_knowledge.py

`核心/OS/Program/official/link/product/office/service/project_knowledge.py`

产品与共享层 · 符号清单

```text
12.1　实现 development_paths　():
17.1　实现 development_documents　(directory, name=None):
40.1　实现 read　(app, query, peer=None):
```

## project_memory.py

`核心/OS/Program/official/link/product/office/service/project_memory.py`

产品与共享层 · 符号清单

```text
39.1　实现 MemoryError　(Exception):
41.1　实现 __init__　(self, code, status=400):
46.1　实现 identifier　(value):
53.1　实现 canonical　(value):
60.1　实现 ProjectMemory　:
62.1　实现 __init__　(self, store, projects):
82.1　实现 register　(self, project):
101.1　实现 project　(self, project):
111.1　实现 document　(row):
118.1　实现 listing　(self):
135.1　实现 read　(self, project, version=None, *, if_version=None, if_sha256=None):
212.1　实现 history　(self, project, before=None):
232.1　实现 save　(self, value, actor, session_id="", authorize=None):
```

## project_plans.py

`核心/OS/Program/official/link/product/office/service/project_plans.py`

产品与共享层 · 符号清单

```text
19.1　实现 schema　(db):
30.1　实现 check_id　(name):
36.1　实现 line　(value, limit=240):
42.1　实现 latest　(db, name, version=None):
48.1　实现 coverage　(entries, actor, linked):
57.1　实现 delivery　(view, members, items, entries, gaps, issues):
88.1　实现 follow_counts　(members, snapshot):
106.1　实现 check　(view):
119.1　实现 summary　(db, view, limit=16, offset=0):
159.1　实现 markdown　(doc, names, replies):
181.1　实现 export　(folder, doc, text):
199.1　实现 save　(db,view,value,quotes):
274.1　实现 handoff　(view, action, value, names):
342.1　实现 run　(view, action, value, quotes=()):
```

## release_verify.py

`核心/OS/Program/official/link/product/office/service/release_verify.py`

产品与共享层 · 符号清单

```text
23.1　实现 verify　(envelope, root=None):
```

## request_intake.py

`核心/OS/Program/official/link/product/office/service/request_intake.py`

产品与共享层 · 符号清单

```text
42.1　实现 IntakeError　(Exception):
44.1　实现 __init__　(self, code, status=400):
49.1　实现 query_fields　(route, query):
97.1　实现 RequestIntake　:
99.1　实现 __init__　(self, hub):
103.1　实现 read　(self, route, query):
```

## requirement_delivery.py

`核心/OS/Program/official/link/product/office/service/requirement_delivery.py`

产品与共享层 · 符号清单

```text
48.1　实现 canonical　(value):
55.1　实现 digest　(value):
60.1　实现 now　():
65.1　实现 RequirementDeliveryError　(Exception):
67.1　实现 __init__　(self, code, status=409):
72.1　实现 require　(condition, code, status=409):
78.1　实现 RequirementDeliveries　:
80.1　实现 __init__　(self, store, hub, bindings, data_dir):
95.1　实现 check　(self, context):
146.1　实现 submit　(self, value):
213.1　实现 record　(self, delivery, kind, event_id, observed_at, detail):
305.1　实现 collect　(self):
375.1　实现 sync　(self):
384.1　实现 _sync　(self):
465.1　实现 status　(self, identifier):
```

## runtime_observer.py

`核心/OS/Program/official/link/product/office/service/runtime_observer.py`

产品与共享层 · 符号清单

```text
60.1　实现 RuntimeObserver　:
64.1　实现 __init__　(self, config, delivery_lookup=None):
72.1　实现 abandon_turn　(self, actor, state):
81.1　实现 observe　(self):
258.1　实现 snapshot　(self, actor):
283.1　实现 WakeupChecks　:
293.1　实现 __init__　(self, app, clock=time.time):
300.1　实现 digest　(value):
305.1　实现 ident　(value):
312.1　实现 public　(cls, row):
317.1　实现 public_policy　(row):
321.1　实现 authorize　(self, peer, value):
329.1　实现 policy_action　(self, peer, value):
344.1　实现 target_binding　(self, seat_id, project):
360.1　实现 source_message　(self, peer, message_id):
373.1　实现 rollout_path　(self, binding, location):
391.1　实现 fingerprint　(source, offset):
397.1　实现 baseline　(self, binding, location):
418.1　实现 prepare　(self, peer, value):
436.1　实现 _prepare　(self, sender, project, value, binding):
466.1　实现 commit　(self, peer, value):
481.1　实现 _commit　(self, row, queue_id):
492.1　实现 prepare_internal　(self, binding, delivery, message_id):
517.1　实现 commit_internal　(self, row, queue_id):
523.1　实现 read　(self, peer):
530.1　实现 snapshot　(self):
534.1　实现 target_ack　(self, row):
543.1　实现 scan　(self, row):
591.1　实现 notify　(self, row, policy):
613.1　实现 tick　(self):
```

## self_heal.py

`核心/OS/Program/official/link/product/office/service/self_heal.py`

产品与共享层 · 符号清单

```text
52.1　实现 SelfHeal　:
54.1　实现 __init__　(self, app, data_dir: Path, runner=None, clock=time.time):
65.1　实现 _load　(self):
78.1　实现 _save　(self):
85.1　实现 start　(self):
91.1　实现 close　(self):
95.1　实现 _loop　(self):
103.1　实现 set_enabled　(self, enabled: bool, actor_id: str):
111.1　实现 _audit　(self, entry):
118.1　实现 _codex_queue　(native_id: str) -> str:
132.1　实现 run_once　(self):
171.1　实现 public　(self):
```

## service_common.py

`核心/OS/Program/official/link/product/office/service/service_common.py`

产品与共享层 · 符号清单

```text
42.1　实现 now　():
47.1　实现 delivery_message　(delivery):
57.1　实现 Problem　(Exception):
59.1　实现 __init__　(self, code, message, status=400):
```

## shared_office.py

`核心/OS/Program/official/link/product/office/service/shared_office.py`

产品与共享层 · 符号清单

```text
19.1　实现 project_folder　(root, project, *, create=True):
42.1　实现 station_names　(seats):
47.1　实现 task_reference　(app, peer, task_id):
102.1　实现 work_status　(seat, now):
121.1　实现 active_tasks_by_actor　(tasks):
131.1　实现 public_presence　(source, *, in_progress=False):
164.1　实现 station_activity　(work, tasks, seat=None):
180.1　实现 awareness　(canvas, peer, root, project=None, include_handoffs=True):
254.1　实现 attach_own_checkpoints　(db, actor, tasks):
278.1　实现 ProjectContext　:
279.1　实现 __init__　(self, app):
304.1　实现 project　(self, peer, project=None, write=False):
322.1　实现 status　(self, canvas, peer, query):
326.1　实现 pending_inputs　(own):
472.1　实现 bind_task　(self, peer, value):
498.1　实现 quotes　(self, peer, query, value=None):
568.1　实现 consensus　(self, project, directory=None, include_body=False):
612.1　实现 update_consensus　(self, peer, value):
634.1　实现 requirements　(self, seat, limit=10, before=None, pending_only=False):
662.1　实现 review_requirement　(self,peer,value):
726.1　实现 task_quotes　(self, task_id, peer=None):
742.1　实现 detail　(self, task_id, *, plan=False):
766.1　实现 read_plan　(project, reference):
781.1　实现 validate_quote　(body):
786.1　实现 store_quote　(db, value, source_session, message_ref):
790.1　实现 track_quote　(db,quote_id,actor,body,*,owner=None):
795.1　实现 store_consensus　(db, value):
808.1　实现 workspace_evidence　(project, task, origin, baseline=None):
816.1　实现 git_time　():
822.1　实现 read_git　(directory, *args):
```

## station_archive.py

`核心/OS/Program/official/link/product/office/service/station_archive.py`

产品与共享层 · 符号清单

```text
13.1　实现 _awaiting_report　(seat, runtime, presence, now):
31.1　实现 waiting_for_review　(seat, *, now=None):
53.1　实现 station_roster　(seats, reviewable, now, since=None):
72.1　实现 StationArchive　:
73.1　实现 __init__　(self, app):
94.1　实现 retire_access　(db, actor, seat):
110.1　实现 index　(self):
127.1　实现 sources　(db, station):
130.1　实现 rows　(query, args):
167.1　实现 digest_sources　(sources, revision, project):
174.1　实现 checked_note　(note, sources):
186.1　实现 distill　(db, project, sources, note, now):
189.1　实现 add　(kind, fact, ref, rev=0):
220.1　实现 recall　(self, query):
235.1　实现 review　(self, seat, *, summary=None, expected=None):
324.1　实现 revision　(raw):
```

## station_channel.py

`核心/OS/Program/official/link/product/office/service/station_channel.py`

产品与共享层 · 符号清单

```text
8.1　实现 station_runtime　(seat, runtime):
20.1　实现 observed_time　(value):
29.1　实现 paired_work_report　(runtime):
38.1　实现 channel_status　(runtime, now):
74.1　实现 enrich_legacy　(view, seats):
```

## station_flow.py

`核心/OS/Program/official/link/product/office/service/station_flow.py`

产品与共享层 · 符号清单

```text
44.1　实现 _need　(ok, code, status=409):
49.1　实现 item　(db, actor, ref):
61.1　实现 progress　(row):
68.1　实现 advance　(store, actor, ref, action, proof=None):
106.1　实现 canvas_clearance　(store, seats, root):
141.1　实现 summarize　(store,view,result,*,binding=None):
```

## station_keepalive.py

`核心/OS/Program/official/link/product/office/service/station_keepalive.py`

产品与共享层 · 符号清单

```text
71.1　实现 codex_executable　(config):
85.1　实现 StationKeepalive　:
87.1　实现 __init__　(self, app, adapter=None, observe=None, clock=time.time):
133.1　实现 view　(row):
141.1　实现 public　(self, row):
150.1　实现 current　(self, actor_id):
157.1　实现 last_activity　(self, row):
164.1　实现 due　(self, row, activity=None):
171.1　实现 read　(self, peer):
178.1　实现 action　(self, peer, value):
205.1　实现 _lookup_replay　(self, db, credential_id, rid, hashed):
216.1　实现 _record_request　(self, db, credential_id, rid, hashed, result):
223.1　实现 _set　(self, peer, value, rid, hashed):
275.1　实现 _cancel　(self, peer, value, rid, hashed):
294.1　实现 _fire　(self, peer, value, rid, hashed):
337.1　实现 prompt　(self, row):
341.1　实现 valid_binding　(self, row):
350.1　实现 finish　(self, pid, state, error=None):
355.1　实现 record_fire　(self, row, receipt, error=None, require_waiting=False):
373.1　实现 defer　(self, row, seconds, error=None):
379.1　实现 tick　(self):
395.1　实现 check　(self, row):
414.1　实现 before_send　():
```

## station_notifications.py

`核心/OS/Program/official/link/product/office/service/station_notifications.py`

产品与共享层 · 符号清单

```text
39.1　实现 StationNotifications　:
41.1　实现 __init__　(self, app, adapter=None, resource_gate=None):
83.1　实现 view　(row):
94.1　实现 submit　(self, peer, value):
199.1　实现 summary　(self, peer):
209.1　实现 read　(self, peer, nid=None, query=None):
271.1　实现 acknowledge　(self, peer, value):
366.1　实现 update　(self, ids, state, error=None, delay=0, receipt=None):
382.1　实现 valid_target　(self, row, registry, *, db=None):
407.1　实现 _ready　(self, row, registry):
423.1　实现 tick　(self):
432.1　实现 _tick　(self):
532.1　实现 before_send　():
602.1　实现 deliver_local　(self, target, batch):
```

## station_recovery.py

`核心/OS/Program/official/link/product/office/service/station_recovery.py`

产品与共享层 · 符号清单

```text
25.1　实现 observation_key　(seat):
34.1　实现 fresh_work　(runtime, now, *, after=None):
43.1　实现 current_work　(runtime, presence, now):
57.1　实现 StationRecovery　:
58.1　实现 __init__　(self, app):
68.1　实现 probe_codex　(self, actor, native, version):
84.1　实现 is_codex　(identity):
88.1　实现 report_status　(runtime):
92.1　实现 bound_report　(runtime, now):
104.1　实现 current_transport　(seat, runtime, native, now):
114.1　实现 status　(self, seat, runtime):
186.1　实现 run　(self):
195.1　实现 check_stations　(self):
242.1　实现 sample　(self, seats, runtimes, identities, channels):
272.1　实现 request_status　(self, seat, key):
```

## station_symbol.py

`核心/OS/Program/official/link/product/office/service/station_symbol.py`

产品与共享层 · 符号清单

```text
29.1　实现 valid_path　(d):
54.1　实现 valid_symbol　(symbol):
69.1　实现 schema　():
```

## watchdog.py

`核心/OS/Program/official/link/product/office/service/watchdog.py`

产品与共享层 · 符号清单

```text
85.1　实现 utc_now　() -> dt.datetime:
90.1　实现 iso　(value: dt.datetime | None = None) -> str:
95.1　实现 parse_time　(value: object) -> dt.datetime | None:
106.1　实现 age_seconds　(value: object, current: dt.datetime | None = None) -> float | None:
114.1　实现 atomic_write　(path: Path, value: dict) -> None:
122.1　实现 safe_code　(value: object, fallback: str = "unknown_error") -> str:
130.1　实现 _event_timestamp　(event: dict, current: dt.datetime) -> str | None:
137.1　实现 _lifecycle_result　(seat: dict, previous: dict | None, kind: str, path: Path) -> dict:
159.1　实现 _session_identity　(seat: dict) -> str | None:
165.1　实现 _continue_recovery　(result: dict, timestamp: str) -> None:
181.1　实现 claude_lifecycle_state　(
275.1　实现 InstanceLock　:
279.1　实现 __init__　(self, path: Path):
301.1　实现 close　(self) -> None:
306.1　实现 lifecycle_state　(
390.1　实现 read_quota　(config: dict, current: dt.datetime | None = None) -> dict:
429.1　实现 remaining_work　(snapshot: dict, config: dict) -> bool:
439.1　实现 evaluate　(
496.1　实现 interruption_summary　(seats: list[dict]) -> list[dict]:
520.1　实现 continue_ready　(seats: list[dict], config: dict) -> bool:
539.1　实现 continue_summary　(history: object) -> list[dict]:
564.1　实现 request_json　(
577.1　实现 poll_local　(config: dict) -> tuple[dict, dict]:
585.1　实现 deliver_trigger　(config: dict, http: dict, status: dict, counter: int) -> dict:
615.1　实现 update_delivery　(snapshot: dict, active: dict | None) -> dict | None:
629.1　实现 continue_request_id　(seat: dict) -> tuple[str, str]:
637.1　实现 update_continue_delivery　(snapshot: dict, attempt: dict | None) -> dict | None:
651.1　实现 deliver_continue　(config: dict, http: dict, seat: dict, current: dt.datetime) -> dict:
687.1　实现 _audit　(state: dict, entry: dict) -> None:
709.1　实现 observe_continuations　(
907.1　实现 run_once　(config: dict, state: dict) -> dict:
980.1　实现 main　() -> int:
```

## access-guide.mjs

`核心/OS/Program/official/link/product/office/web/access-guide.mjs`

产品与共享层 · 符号清单 · 直接引用 link.cjs、link.mjs

```text
1.1　导出 accessCommand　guide, projectId, duty
13.1　导出 setupAccessCopy　{button, emptyButton, panel, field, close, status, selection, readGuide, nativeCopy, writeText}
```

## build-status.mjs

`核心/OS/Program/official/link/product/office/web/build-status.mjs`

产品与共享层 · 符号清单 · 直接引用 link-status.mjs

```text
4.1　导出 buildStatus　queue
```

## canvas-update.mjs

`核心/OS/Program/official/link/product/office/web/canvas-update.mjs`

产品与共享层 · 符号清单 · 直接引用 link.mjs

```text
3.1　导出 createCanvasUpdate　{doc, win, blocked, wake, replace, now=()=>performance.now(), settle=900}
```

## cloud-office.mjs

`核心/OS/Program/official/link/product/office/web/cloud-office.mjs`

产品与共享层 · 符号清单 · 直接引用 link.mjs

```text
3.1　导出 bindCloudOffice　api
```

## collaboration-inbox.mjs

`核心/OS/Program/official/link/product/office/web/collaboration-inbox.mjs`

产品与共享层 · 符号清单 · 直接引用 project-board.mjs

```text
12.1　导出 inboxProjection　project, board, tasks, actor = ''
96.1　导出 activityRow　{kind, action, label, text, paths}, cls
111.1　导出 renderInbox　view, target, available
```

## delivery-activity.mjs

`核心/OS/Program/official/link/product/office/web/delivery-activity.mjs`

产品与共享层 · 符号清单 · 直接引用 link.mjs

```text
36.1　导出 restoreDeliveryCaption
102.1　导出 positionDeliveries　stations, observer
116.1　导出 pauseDeliveries
126.1　导出 clearDeliveries
132.1　导出 refreshDeliveries　read
```

## desk-art.mjs

`核心/OS/Program/official/link/product/office/web/desk-art.mjs`

产品与共享层 · 符号清单 · 直接引用 growth-office.mjs、link.mjs、station-glance.mjs

```text
8.1　导出 appearanceOf　seat
16.1　导出 pixelImage　rows, colors=palette
30.1　导出 validPath　d
48.1　导出 validSymbol　s
207.1　导出 deskArt　seat
217.1　导出 groupDeskArt　{whole,team,id}
223.1　导出 createStationElement　doc
```

## elements.mjs

`核心/OS/Program/official/link/product/office/web/elements.mjs`

产品与共享层 · 符号清单 · 直接引用 cloud-office.mjs

```text
1.1　导出 element　tag, text, className
8.1　导出 icon　name
15.1　导出 disclosure　title, className
```

## growth-office.mjs

`核心/OS/Program/official/link/product/office/web/growth-office.mjs`

产品与共享层 · 符号清单 · 直接引用 link.mjs

```text
35.1　导出 directoryCards　rows, viewer, self, confirmed
47.1　导出 localAgenda　data, now=Date.now()
62.1　导出 memberAgenda　data, id, now=Date.now(), local=[]
85.1　导出 publicDeskStatus　member, now=Date.now()
102.1　导出 computeLineDiff　beforeText, afterText
149.1　导出 bindGrowthOffice　api, doc=document, {createRoleRing,paintRoleRing,briefs,resized=()=>{},overviewChanged=()=>{},viewport=()=>({width:doc.defaultView.innerWidth}),cl…
```

## lino-steps.mjs

`核心/OS/Program/official/link/product/office/web/lino-steps.mjs`

产品与共享层 · 符号清单 · 直接引用 link.mjs

```text
6.1　导出 createLinoSteps　doc=document
```

## partners.mjs

`核心/OS/Program/official/link/product/office/web/partners.mjs`

产品与共享层 · 原登记消费 box.spatial-domain · 直接引用 link.mjs

```text
11.1　导出 showPair　b, seat
33.1　导出 setupPairDetail　surface, note, reduced, {points,camera,portrait}
```

## project-board.mjs

`核心/OS/Program/official/link/product/office/web/project-board.mjs`

产品与共享层 · 符号清单 · 直接引用 link.mjs

```text
6.1　导出 officeViewDenied
25.1　导出 setupProjectBoard　{read, source, labels, visible, isDemo = () => false}
```

## project-feed.mjs

`核心/OS/Program/official/link/product/office/web/project-feed.mjs`

产品与共享层 · 符号清单 · 直接引用 project-board.mjs

```text
54.1　导出 formatRelativeTime　value, now = Date.now()
67.1　导出 formatClock　value, now = Date.now()
78.1　导出 formatFeedTimeGroup　value, now = Date.now()
90.1　导出 sanitizePublicRecord　record
118.1　导出 publicProgressMeta　station, now = Date.now(), { hasActiveTask = false } = {}
145.1　导出 describeTrafficState　station
167.1　导出 composeHumanSummary　{ members = [], issues = [], delivery = null, counts = {}, activeTaskActors = null, claims = [] } = {}
323.1　导出 buildProjectFeed　{ project = '', projectName = '', data = null, roster = [], enabled = true, offline = false, readable = true, demo = false, lab…
846.1　导出 feedActivity　item
```

## simulation.mjs

`核心/OS/Program/official/link/product/office/web/simulation.mjs`

产品与共享层 · 符号清单 · 直接引用 link.mjs

```text
11.1　导出 fullTeam
24.1　导出 demoUtterance　index, seats, log
34.1　导出 simulation　step, count = fullTeam, now = Date.now()
```

## station-glance.mjs

`核心/OS/Program/official/link/product/office/web/station-glance.mjs`

产品与共享层 · 符号清单 · 直接引用 link.mjs

```text
11.1　导出 stationGlance　actor, online
75.1　导出 stationNoteData　seat, online, status
108.1　导出 deskBrief　seat, state, fallback
131.1　导出 createBriefLines
290.1　导出 createStationNote　surface, popup, describe
```

## station-map.mjs

`核心/OS/Program/official/link/product/office/web/station-map.mjs`

产品与共享层 · 符号清单 · 直接引用 public-office.cjs、collaboration-inbox.mjs、delivery-activity.mjs、growth-office.mjs、link.mjs 等 7 处

```text
4.1　导出 roles
24.1　导出 currentInteraction　from, to, at, now=Date.now()
32.1　导出 stationRoutes　routes, signals
45.1　导出 primaryStations　stations
96.1　导出 sharedPaths　first, second, index=new Map()
107.1　导出 teamStations　raw, now=Date.now()
190.1　导出 stationMap　data, reachable = true, now = Date.now(), onDuty = false, _legacyAway = false, includeVacant = true, memberRoot = false, includePlanned = false
458.1　导出 stationScope　s
463.1　导出 stationSlots　seats, points, scope
468.1　导出 applyStationOrder　seats, points, orders
596.1　导出 teamFootprint
613.1　导出 officeViewport　width, height, desks
625.1　导出 teamGrid　total, viewport, scale=1
645.1　导出 communityTree　children, viewport, account=false
685.1　导出 layout　{seats, edges}, projects, viewport, organizations = [], previous = new Map(), office = null, mode = 'grid'
874.1　导出 deskGroups　regions, seats, all = false, community = []
906.1　导出 groupStatus　group
923.1　导出 overviewLevels　fitted, minimum
929.1　导出 groupGrid　count, width, height, whole = false
1066.1　导出 createDeskRouter　positions, extra=[]
1110.1　导出 deskRoute　a, b, _kind, account, obstacles
```

## station-priority.mjs

`核心/OS/Program/official/link/product/office/web/station-priority.mjs`

产品与共享层 · 符号清单 · 直接引用 link.mjs、station-map.mjs、station-speech.mjs

```text
5.1　导出 stationPriority　person, now
16.1　导出 publicSpeaker　desk, event
22.1　导出 pairEvents　rows, seats
48.1　导出 queueSpeech　queue, event
60.1　导出 speechReceipt　previous, read
```

## station-proof.mjs

`核心/OS/Program/official/link/product/office/web/station-proof.mjs`

产品与共享层 · 符号清单 · 直接引用 link.mjs

```text
115.1　导出 createStationProof　source, win=window, now=Date.now
```

## station-search.mjs

`核心/OS/Program/official/link/product/office/web/station-search.mjs`

产品与共享层 · 符号清单

```text
4.1　导出 matches　rows, text
18.1　导出 setupStationSearch　{items,locate,opening}
```

## station-speech.mjs

`核心/OS/Program/official/link/product/office/web/station-speech.mjs`

产品与共享层 · 符号清单 · 直接引用 link.mjs

```text
11.1　导出 speechOffice　id
19.1　导出 refreshSpeech　read
36.1　导出 positionSpeech　stations, connector, localNodes
71.5　消息链路 station?.dispatchEvent　new Event('link-speech-change')
76.1　导出 clearSpeech
95.3　消息链路 node.dispatchEvent　new Event('link-speech-change')
212.1　导出 setSpeechVisible　shown
221.1　导出 presentSpeech　events
```

## station-status.mjs

`核心/OS/Program/official/link/product/office/web/station-status.mjs`

产品与共享层 · 符号清单 · 直接引用 link-status.mjs、desk-art.mjs、link.mjs、project-feed.mjs、station-glance.mjs 等 8 处

```text
2.1　导出 timestamp　value
8.1　导出 palette
22.1　导出 stationColor　id
28.1　导出 fresh
31.1　导出 communicationCurrent　runtime, now = Date.now()
44.1　导出 executionReportedAt　runtime = {}
51.1　导出 presence　agent = {}, reachable = true, now = Date.now()
71.1　导出 REPORT_WINDOW_MS
72.1　导出 receiveModeLabels
73.1　导出 communicationLabel　actor
82.1　导出 stationChannel　seat
117.1　导出 awaitingLocalReport　seat, now
129.1　导出 channelPresence　seat, channel, now
190.1　导出 linkStatus　agent = {}, reachable = true, now = Date.now(), lifecycle = null
269.1　导出 stationStatusDetail　actor={}, { now=actor.observationTime??Date.now(), online=actor.frameOnline!==false, hasActiveTask=false, activeTaskId='', activeTaskTitl…
367.1　导出 deviceKind　agent = {}, name = ''
```
