"""Current development domains in the local Aieyra OS office."""

PROJECTS = frozenset(("os", "aieyra-central", "aieyra-os-product", "aieyra-ui"))


def accepts(project):
    return isinstance(project, str) and project in PROJECTS


def allows_legacy_action(action, data):
    return (action in {"connect", "disconnect", "receipt", "office/receive", "office/ack",
                       "office/verify-archive", "station/notification-ack", "center/task-release"}
            or action == "heartbeat" and not data.get("work_report")
            or action == "office/center" and data.get("action") == "leave")


def local_root(project):
    """Only owner-configured local roots can admit ordinary project members."""
    import re
    from pathlib import Path
    key = project.get("id") if isinstance(project, dict) else None
    if (not isinstance(key, str) or not re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9_.-]{0,63}", key)
            or key.lower() in (*PROJECTS, "coordination", "eyra-team") or key.lower().startswith("team-")):
        return None
    root = project.get("root")
    if not isinstance(root, str) or not root or root.startswith(("//", "\\\\")):
        return None
    try:
        path = Path(root)
        if path.is_absolute() and path.is_dir():
            return path.resolve(strict=True)
    except (OSError, RuntimeError, ValueError):
        return None


def collaborates(app, project):
    if accepts(project):
        return True
    client = getattr(getattr(app, "hub", None), "client", None)
    return bool(isinstance(project, str) and getattr(client,"local_project",lambda key:False)(project))


def allows_project_action(app, project, action, data):
    if accepts(project) or allows_legacy_action(action, data):
        return True
    if not collaborates(app,project) or data.get("project",project)!=project:
        return False
    # Project-local reservations, messages, handoff and work reports.
    # No remote pairing, global duties or OS publishing through this path.
    return action in {
        "heartbeat","memory","office/receive","office/wait","office/send","office/send-many",
        "office/check","office/self-test","office/reload","office/board","office/archive",
        "office/organize","office/quotes","office/requirement-review","office/consensus",
        "office/task-context","office/task-publish","office/task-checkpoint","office/task-report","office/task-verify",
        "station/keepalive","station/wakeup-policy","station/wakeup-prepare","station/wakeup-commit",
        "center/task-claim","center/task-report","center/task-verify","center/task-accept","center/task-return"
    }
