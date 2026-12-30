#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
command -v gitleaks >/dev/null || { echo "Gitleaks is required." >&2; exit 1; }
SCAN_DIR="$(mktemp -d "${TMPDIR:-/tmp}/assurance-scan.XXXXXX")"
trap 'rm -rf "$SCAN_DIR"' EXIT
export SCAN_DIR
python3 - <<'PY'
import os
import pathlib
import shutil
import subprocess

root = pathlib.Path(os.environ["SCAN_DIR"])
paths = subprocess.check_output(
    ["git", "ls-files", "-z", "--cached", "--others", "--exclude-standard"]
).decode().split("\0")
for name in paths:
    path = pathlib.Path(name)
    if name and path.is_file():
        destination = root / path
        destination.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(path, destination)
PY
gitleaks dir "$SCAN_DIR" --redact --no-banner
gitleaks git . --log-opts="--all" --redact --no-banner
