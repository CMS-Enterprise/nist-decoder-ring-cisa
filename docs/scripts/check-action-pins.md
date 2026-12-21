# check-action-pins

**Script:** `scripts/check-action-pins.py` · **Make target:** `make check-action-pins`, part of `make ci-check` (the Lint & Typecheck gate in `.github/workflows-export/gates.yml`)

## Purpose

Fail when a workflow uses an action that isn't pinned to a full commit SHA. A tag or a branch can be moved to different code after review; a commit SHA can't. Each pin also needs a `# vX.Y` comment naming the release it is, so a reader and Dependabot can both tell what it is.

## Usage

```bash
make check-action-pins
python3 -I scripts/check-action-pins.py <directory> ...   # another tree; default .github
```

## What it checks

Every `.yml` and `.yaml` file under the directories given, commented-out lines included, so a workflow kept commented out for someone to enable later is held to the same rule. Each `uses:` reference must be one of:

- `owner/repo@<40-character commit SHA> # v<release>`, for an action or a reusable workflow;
- `./...`, an action or workflow in this repository;
- `docker://<image>@sha256:<digest>`.

A pinned action can still install a tool at its latest version, as `setup-*` actions do by default. That is outside this check: set the action's version input to a fixed release.

## Exit status

0 when every reference passes. 1 when any fails, listing each with its file and line, and 1 when it finds no `uses:` line at all, since a check that read nothing would pass on nothing.
