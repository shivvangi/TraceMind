# TraceMind Evaluation & Demo Scenarios

## Controlled Demo Scenarios
1. **Database Connection Pool Exhaustion (`sample_data/incidents/db_pool_exhaustion/`)**
   - `application.log` + `worker.log`
   - Expected behavior:
     - Deterministic correlator detects `db_pool_exhaustion`, `connection_timeout`, `cascading_http_500`, and `error_spike`.
     - Leading hypothesis (#1, HIGH confidence) identifies connection pool exhaustion / long-running worker queries as the root cause.
     - Downstream HTTP 500 responses are classified as symptoms rather than root cause.
     - All cited `event_id`s resolve to exact `filename:line_number` records.

2. **Ambiguous Gateway Latency (`sample_data/incidents/ambiguous_latency/`)**
   - `gateway.log` (only INFO and 2 latency WARNINGs, 0 ERROR/CRITICAL events)
   - Expected behavior:
     - Investigation sets `insufficient_evidence = true` and returns `"Insufficient evidence to determine the root cause."` without fabricating hypotheses.
