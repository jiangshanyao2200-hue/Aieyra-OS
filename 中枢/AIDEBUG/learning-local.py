"""In-memory hub.local comparison. No profile, model checkpoint or ledger is opened."""
import json
from pathlib import Path
import sys

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE / "local"))
import subconscious


def predict(training, held):
    # Do not forward outcomes, check text, identifiers, durations or a future build's labels.
    def features(row):
        return {"_build": row["build"], "replay_scene": row["scene"], "part": row["signal"]}

    rows = [{"at": i, "features": json.dumps(features(row)), "target": json.dumps(
             {"state": "degraded" if row["failed"] else "nominal"})} for i, row in enumerate(training)]
    if not rows:
        return {"state": "empty-training", "probabilities": [None] * len(held)}
    model = subconscious._fit(rows)
    results = [subconscious._predict(model, features(row)) for row in held]
    def probability(result):
        return next((p for key, p in result.get("probabilities", {}).items()
                     if json.loads(key)["state"] == "degraded"), None)
    return {"algorithm": model["algorithm"], "state": "single-class-training" if len(model["labels"]) < 2
            else "in-memory", "probabilities": [probability(result) for result in results]}


def presence():
    # Exercise the registered station policy against explicit synthetic clocks.
    sys.path.insert(0, str(HERE.parents[1] / "核心/OS/Program/official/link/product/office/service"))
    from station_channel import channel_status
    cases = []
    for reported, age, transport, expected, deadline in (
            ("idle", 5, "connected", "idle", False),
            ("running", 180, "connected", "running", True),
            ("running", 181, "connected", "deferred", True),
            ("running", 1200, "connected", "deferred", False),
            ("running", 1199, "expired", "deferred", True),
            ("running", 1200, "expired", "stale", False),
            ("running", 30, "disconnected", "offline", False)):
        rt = dict(bound=transport == "connected", session_state=transport,
                  runtime_reported_at=1000, last_reported_state=reported,
                  work_report={"at": 1000, "expected_until": 2200})
        value = channel_status(rt, 1000 + age)
        cases.append(dict(reported=reported, age=age, transport=transport, expected=expected,
                          observed=value["state"], expectedDeadline=deadline,
                          observedDeadline=value.get("expected_until") == 2200))
    return cases


if __name__ == "__main__":
    data = json.load(sys.stdin)
    print(json.dumps({"model": predict(data["training"], data["held"]), "presence": presence()}))
