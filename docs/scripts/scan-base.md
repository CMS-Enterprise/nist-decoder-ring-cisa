# scan-base

**Script:** `scripts/scan-base.sh` · **Make target:** `make scan-base`

## Purpose

Scan every base image the `Dockerfile` pins by digest, against the scan policy in `trivy.yaml`, in two parts: its OS packages in the pinned image, and its language packages in the stage built directly on it. Only those stages are built, not the app, so a cached run takes seconds. A fixed HIGH or CRITICAL CVE in the runner's base fails the release image's own scan (`container-scan`, and the gate in `ecr-build-push`), which comes only after a full build; this check finds it first. It holds the build stages' base to the same policy, although that image does not ship.

The split keeps two things true at once. A VEX statement for an OS package can name the pinned digest, so it suppresses nothing in any other image: a locally built stage has no registry digest for a statement to name. And a language package a stage removes is not counted: the `base` stage removes npm and corepack, so the packages npm bundles are not reported.

`make pre-push` runs it before the code checks, and step 2 of the release steps in `app/README.dev.md` runs it when a release branch is cut. A CI runner can run it only with a `dhi.io` login, which `.github/workflows-export/gates.yml` gives the image jobs alone.

## Usage

```bash
docker login dhi.io     # once per machine, as for a build
make scan-base
```

To check another file, run the script directly: `scripts/scan-base.sh path/to/Dockerfile`; the build context is that file's directory. `PLATFORM` names the platform each stage is built for (default `linux/arm64`, what ECS runs) and `TRIVY_CONFIG` the policy file (default `trivy.yaml`).

## What it does

It reads every `FROM` line. A line that names an earlier stage, or `scratch`, has nothing to scan. Every other base must be pinned by digest, and the stage built on it must be named. For each pinned base it scans the pinned image's OS packages for `linux/arm64` (`trivy image --config trivy.yaml --pkg-types os`), then builds the stage on it alone (`docker build --target <stage>`, tagged `ztdr-scan-base:<stage>`) and scans that stage's language packages (`--pkg-types library`). Each base is a gate: `base`, on the `-dev` base that `deps`, `builder`, `prod-deps` and `development` build on, and `runtime-base`, on the runtime base, which adds nothing to it so the runner's base can be scanned without building the app. Keep the stage on a pinned base to what changes the base itself. An OS package a stage removes is still counted, since OS packages are scanned as pinned, and one a stage adds is not scanned at all: no stage adds one today, so add an OS package only with a scan that covers it. A finding the policy fails, in any of them, fails the run. A finding assessed as not reachable is recorded in `security/vex.openvex.json`, with its evidence, and then shows under Suppressed Vulnerabilities instead.

Every base is scanned before the exit status is decided, so one run lists everything.

## Exit semantics

- `0`: every pinned base passes the policy.
- `1`: a base has a finding the policy fails; a stage could not be built or scanned (most often a missing `docker login dhi.io`); a base is named by tag rather than digest; a pinned base's stage has no name; or no `FROM` line pins a digest.

A fixed CVE in a base is cleared by moving the pin: `make refresh-image-digests`, then `make container-scan` to scan the image built on it. A finding in a component nothing runs can be cleared by removing it in the stage built on that base.

## Notes

- The scan policy, the VEX file, and the statements in it with their evidence are in [`docs/testing.md`](../testing.md#image-scans).
- `scripts/test_shell_scripts.py` runs the script with `docker` and `trivy` stubbed: that every pinned base takes both scans, with the policy and nothing else, that a failed build or a finding in either scan of either base fails the run only after every base is tried, and the four refusals. It runs in `make ci-test-python` and `make test-scripts`.
