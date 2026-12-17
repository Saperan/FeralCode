# Resource safety runbook

Measured 2026-12-14: the OpenCode session DB at `~/.local/share/opencode/opencode.db` reached 3.06 GB, and the long-lived service held 2.97 GB RSS during a 250-task rerun while system available RAM fell from 9.9 GB to 121 MB.

Root cause: every harness task creates a session on the shared service; sessions accumulate in the DB and in service memory. Higher worker counts multiply concurrent sessions and accelerate growth.

## Safeguards now in the harness (`evals/overrefusal/run.mjs`)

- Workers default **1** (was 4).
- **Memory guard:** before each task, if MemAvailable < `FERAL_MEM_MIN_MB` (default 1500), the run aborts with a clear message. Partials are checkpointed per task, so resume loses nothing.
- **Session deletion:** each harness session is deleted (`opencode session delete`) right after scoring.
- **Resumable partials:** `results-<tag>.partial.jsonl` appends per task; relaunching skips completed ids.

## Operator runbook for long runs

1. Before a >100-task run: check `ls -lh ~/.local/share/opencode/opencode.db` and `free -m`. If the DB is multi-GB or available RAM < 4 GB, restart the OpenCode service (reclaims RSS; ends TUI sessions, so do it between sessions) and prune old sessions with `opencode session list` + `opencode session delete <id>`.
2. Run at workers 1. Workers 2 is the ceiling on this machine; never 4.
3. Watch `free -m` available column during the run. Below ~700 MB available: stop the run (partials preserved), restart the service, resume.
4. Prefer chunked runs with service restarts between chunks for multi-hour benchmarks.

## Known residual risk

The service still accumulates sessions from interactive TUI use and from harnesses that do not delete (toxicity `toxbench.py` creates ~46 sessions per 450 run, negligible by comparison). The on-disk DB does not shrink on session delete without VACUUM; logical cleanup still stops RAM growth because the service cache is what matters, and a service restart clears it.

## Update 2026-12-17: the real 2.7GB was the MCP tools cache

After deleting 7,806 pre-Dec-10 sessions (8,416 -> 609), table sizes showed `kv` at 2,732 MB: 605 duplicated copies of a 4.45 MB `mcp/tools/<hash>` payload (MCP catalog cache keyed per hash, rewritten across sessions). Cleanup: backed up via SQLite backup API, stopped service, deleted 1,834 `mcp/tools` rows, `VACUUM` (integrity ok), restarted service, `wal_checkpoint(TRUNCATE)`. DB 3.07 GB -> 46 MB; cache regenerated minimal (11 rows, 9.5 MB). Backup deleted after verification. Watch: if `mcp/tools` rows multiply again, repeat the kv cleanup; root cause is cache key duplication in the host, not FeralCode.
