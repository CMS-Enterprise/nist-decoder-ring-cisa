#!/usr/bin/env python3
"""Check that every action a workflow uses is pinned to a full commit SHA.

Docs: docs/scripts/check-action-pins.md

Usage: python3 -I scripts/check-action-pins.py [directory ...]   (default: .github)

Reads every .yml and .yaml file under the directories given, commented-out lines included, so
a workflow kept commented out for someone to enable later is held to the same rule. A `uses:`
reference passes when it is pinned to a 40-character commit SHA and followed by a `# v...`
comment naming the release that SHA is. A local action or workflow (`./...`) passes, and so
does a Docker image pinned by `@sha256:` digest. Exits 1 and lists every reference that fails,
and also when it finds no `uses:` line at all, since a check that read nothing would pass on
nothing.
"""

import re
import sys
from pathlib import Path

USES = re.compile(r"^\s*#?\s*(?:-\s+)?uses:\s*(\S+)(.*)$")
SHA = re.compile(r"^[^@\s]+@[0-9a-f]{40}$")
DIGEST = re.compile(r"^docker://\S+@sha256:[0-9a-f]{64}$")
RELEASE_COMMENT = re.compile(r"^\s+#\s*v\d")


def check(directories):
    files = sorted(
        path
        for directory in directories
        for path in Path(directory).rglob("*")
        if path.is_file() and path.suffix in (".yml", ".yaml")
    )
    seen, failures = 0, []
    for path in files:
        for number, line in enumerate(path.read_text(encoding="utf-8").splitlines(), 1):
            match = USES.match(line)
            if not match:
                continue
            seen += 1
            ref, rest = match[1].strip("'\""), match[2]
            if ref.startswith("./") or DIGEST.match(ref):
                continue
            if not SHA.match(ref):
                failures.append(f"{path}:{number}: {ref} is not pinned to a full commit SHA")
            elif not RELEASE_COMMENT.match(rest):
                failures.append(f"{path}:{number}: {ref} has no '# vX.Y' comment naming its release")
    return seen, failures


def main(argv):
    directories = argv[1:] or [".github"]
    seen, failures = check(directories)
    if seen == 0:
        print(f"❌ No uses: line under {' '.join(directories)}, so nothing was checked", file=sys.stderr)
        return 1
    for failure in failures:
        print(f"  {failure}", file=sys.stderr)
    if failures:
        print(f"❌ {len(failures)} of {seen} action references are not pinned to a commit SHA", file=sys.stderr)
        return 1
    print(f"✅ All {seen} action references are pinned to a commit SHA")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
