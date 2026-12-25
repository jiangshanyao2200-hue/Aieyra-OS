"""Per-replay GPU intervals. Called only after the isolated job check in ui_console."""
import math
import time


class EngineIntervals:
    """Pair existing probe calls. Never sample the whole system or run a timer."""

    def __init__(self, counters=None, clock=time.monotonic_ns):
        self.pdh = counters
        self.clock = clock
        self.query = self.identity = None
        self.channels = []

    def __enter__(self):
        return self

    def __exit__(self, *_):
        self.close()

    def close(self):
        old, self.query, self.identity, self.channels = self.query, None, None, []
        if old is not None:
            self.pdh.CloseQuery(old)

    def sample(self, pid, birth):
        """Use the busiest single engine's mean over the interval, never sum parallel engines."""
        try:
            if type(pid) is not int or not 0 < pid < 2**32 or birth is None:
                raise ValueError("missing job process identity")
            if self.pdh is None:
                import win32pdh
                self.pdh = win32pdh
            pdh = self.pdh
            group, field = "GPU Engine", "Utilization Percentage"
            _, names = pdh.EnumObjectItems(None, None, group, pdh.PERF_DETAIL_WIZARD)
            rows = tuple(sorted({n for n in names if n.lower().startswith(f"pid_{pid}_")}))
            if not rows:
                self.close()
                return {"state": "unavailable", "reason": "no process engine counters"}
            key = (pid, birth, rows)
            if self.identity != key:
                self.close()
                self.query = pdh.OpenQuery()
                for row in rows:
                    path = pdh.MakeCounterPath((None, group, row, None, 0, field))
                    self.channels.append(pdh.AddCounter(self.query, path))
                self.identity = key
                pdh.CollectQueryData(self.query)
                self.at = self.clock()
                return {"state": "baseline", "channels": len(rows)}
            pdh.CollectQueryData(self.query)
            previous, self.at = self.at, self.clock()
            if self.at <= previous:
                raise ValueError("invalid interval")
            usage = [pdh.GetFormattedCounterValue(c, pdh.PDH_FMT_DOUBLE)[1] for c in self.channels]
            if not all(math.isfinite(x) and 0 <= x <= 100 for x in usage):
                raise ValueError("invalid utilization percentage")
            return {"state": "measured", "channels": len(rows), "intervalMs": round((self.at - previous)/1e6, 1),
                    "busiestMeanPct": round(max(usage), 5)}
        except Exception as exc:
            # Unknown counters must not turn the separate GPU memory reading into zero.
            self.close()
            return {"state": "unavailable", "reason": type(exc).__name__}
