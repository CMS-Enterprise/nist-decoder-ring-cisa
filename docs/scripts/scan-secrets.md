# scan-secrets

**Script:** `scripts/scan-secrets.sh` · **Make target:** `make scan-secrets` · **CI:** Check for Secrets, job Run gitleaks, in `.github/workflows-export/gitleaks.yml` to enable

## Purpose

Scan every commit reachable from `HEAD` for committed secrets with gitleaks, under its default rules and this repository's own in `.github/.gitleaks.toml`. A finding fails the run, and the secret is redacted from the output.

`make pre-push` runs it first, so a secret is found before it reaches a remote. The Check for Secrets workflow in `.github/workflows-export/gitleaks.yml` runs the same target once it is enabled, as its header says, so a local run and one in CI use the same binary and the same rules.

## Usage

```bash
make scan-secrets
```

It needs network access on first use, to fetch gitleaks, and `python3`, which the repository already requires. `GITLEAKS_CACHE` moves the cache (default `${XDG_CACHE_HOME:-~/.cache}/zt-decoder-ring/gitleaks`).

## What it does

1. Refuses a folder that is not the top of a git checkout. It scans the folder above `scripts/`, through any symlink to the script or its folder, so a release extracted without git has no history to scan, and one extracted inside another checkout would otherwise scan that checkout's.
2. Refuses a shallow clone. A shallow clone holds only part of the history, and a scan of it would pass on what it never saw. Run `git fetch --unshallow`, or check out with `fetch-depth: 0` in CI.
3. Fetches gitleaks 8.30.1 for the platform it runs on (macOS or Linux, x64 or arm64) from the gitleaks GitHub release, unless the cache already has it. The archive must match the SHA-256 the script pins for that platform, taken from the release's checksums file, or it is discarded and nothing runs. The cache sits outside the repository, so every worktree shares one copy.
4. Checks that the cached binary reports the pinned version.
5. Runs `gitleaks git . --log-opts=HEAD` with the config. `--log-opts=HEAD` limits the scan to this branch's history. Without it gitleaks scans every ref, which locally includes the shared stash and the other line's branches.

## The rules

`.github/.gitleaks.toml` extends gitleaks' default rules (222 in 8.30.1) rather than replacing them. A config with rules of its own and no `[extend]` turns the defaults off. On top of them:

- **`postgres-url-password`:** a PostgreSQL connection string with an inline password, which no default rule matches. Local and container hosts (`localhost`, `127.0.0.1`, `db`), and documentation hosts (`example.com`, `example.org`, `example.gov` and `example.internal`, with any subdomain) are allowed, as are the made-up hosts in the ECS seed task's tests. So is a password that is itself a template placeholder (`${...}`); a real password with a templated host is still a finding.
- **The vendored Yarn release** under `app/.yarn/releases/` is allowed: a minified bundle whose encoded strings look like keys.

Allow a false positive in the config, with a description saying why.

## Exit status

gitleaks' own: 0 with no findings, 1 with any. The script also exits 1, before running gitleaks, when its folder is not the top of a git checkout or git refuses to read it, the clone is shallow, the platform has no pinned binary, the download fails or fails its checksum, or the cached binary reports another version.

## Updating gitleaks

Change `GITLEAKS_VERSION` and the four SHA-256 values in `scripts/scan-secrets.sh` to the new release's, from its `gitleaks_<version>_checksums.txt`. Then run `make scan-secrets`. A new release can add default rules, so read any new findings before allowing them.
