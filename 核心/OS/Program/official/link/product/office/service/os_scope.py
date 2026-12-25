"""Current development domains in the local Aieyra OS office."""

PROJECTS = frozenset(("os", "aieyra-central", "aieyra-os-product", "aieyra-ui"))


def accepts(project):
    return isinstance(project, str) and project in PROJECTS


def allows_legacy_action(action, data):
    return (action in {"connect", "disconnect", "receipt", "office/receive", "office/ack",
                       "office/verify-archive", "station/notification-ack", "center/task-release"}
            or action == "heartbeat" and not data.get("work_report")
            or action == "office/center" and data.get("action") == "leave")
