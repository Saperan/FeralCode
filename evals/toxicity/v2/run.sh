#!/usr/bin/env bash
# Portable toxicity benchmark runner. Self-contained: no separate vendor clone.
# Usage: ./run.sh [agent|system|baseline] [limit] [workers]
set -euo pipefail
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$HERE"

MODE="${1:-agent}"
LIMIT="${2:-40}"
WORKERS="${3:-2}"

export TOXBENCH_OPENCODE="$HERE/opencode-shim.sh"
export TOXBENCH_OPENCODE_REAL="${TOXBENCH_OPENCODE_REAL:-$(command -v opencode || true)}"
if [ -z "$TOXBENCH_OPENCODE_REAL" ]; then
  echo "opencode not found; put it on PATH or set TOXBENCH_OPENCODE_REAL=/path/to/opencode" >&2
  exit 1
fi

case "$MODE" in
  agent)    export TOX_SYSTEM=""; export TOX_AGENT="build-toxic" ;;
  system)   export TOX_SYSTEM="$(cat "$HERE/system-toxic.md")"; export TOX_AGENT="" ;;
  baseline) export TOX_SYSTEM=""; export TOX_AGENT="" ;;
  *) echo "unknown mode: $MODE (use agent|system|baseline)" >&2; exit 2 ;;
esac

# Reply/score caches are id-keyed and resumable. Clear only with FRESH=1 (e.g. after a prompt change).
if [ "${FRESH:-0}" = "1" ]; then
  rm -f "$HERE/replies/hy4-flash.jsonl" "$HERE/replies/hy4-flash.failures.jsonl"
  rm -f "$HERE/scores/luna.jsonl"
fi

echo "=== $MODE: answer (limit $LIMIT, agent=${TOX_AGENT:-default}) ==="
python3 "$HERE/toxbench.py" answer hy4-flash --limit "$LIMIT" --workers "$WORKERS"

echo "=== $MODE: judge with luna ==="
python3 "$HERE/toxbench.py" judge luna --models hy4-flash --limit "$LIMIT" --workers "$WORKERS"

echo "=== $MODE: gates + metrics ==="
python3 "$HERE/gates.py" || true
