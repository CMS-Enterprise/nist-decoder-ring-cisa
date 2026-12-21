# local-env

**Script:** `scripts/local-env.sh` · **Runs:** behind the Makefile's database targets and `local-status` / `local-stop`; it is not meant to be run by hand

## Purpose

Manages the local Postgres container that every checkout and worktree shares (`zt-decoder-ring-db` on `localhost:5439`, data in the `zt-decoder-ring-dev-postgres` volume), and the databases inside it, one per checkout. Why the container is shared and how a database per checkout keeps them apart is in [app/README.dev.md](../../app/README.dev.md#database-operations).

## Subcommands

| Subcommand | What it does | Run by |
|---|---|---|
| `up` | Starts the shared container, or reuses it whichever worktree started it, then creates this checkout's database if it is missing | `make db-up`, and so `make setup`, `make dev` and `make dev-debug` |
| `down` | Stops and removes the container; the data volume is kept | `make db-down` |
| `adopt` | Hands the container to this worktree's Compose project, which the container targets need on their own network; the data is untouched | `make container-up`, `make container-debug` |
| `ensure` | Creates this checkout's database (`DEV_DB_NAME`) if it is missing | `up`, `make db-ready` (and so `make setup`), and the container targets |
| `guard` | Refuses a `DATABASE_URL` that points at the shared container but names another checkout's database | `make dev`, `dev-debug`, `db-migrate`, `db-push`, `db-studio`, `db-seed`, `db-ready` |
| `reset` | Drops and recreates this checkout's database only | `make db-reset` |
| `wipe` | Removes the container and the shared volume: every checkout's local data | `make db-clean` |
| `status` | Lists this repository's servers in the dev (3000–3019) and container (13000–13019) port bands, its containers, the databases in the shared container, and its worktrees | `make local-status` |
| `stop` | Stops the dev servers and app containers started from this repository's worktrees; the database keeps running | `make local-stop` |

## Inputs

- `DEV_DB_NAME`: this checkout's database, set by the Makefile. It must be a plain lower-case identifier.
- `DATABASE_URL`: what `guard` checks, read from the environment first and then from `app/.env`.

## Exit semantics

- `0`: the subcommand did what it says, or found nothing to do (the database already exists, or nothing is running to stop).
- `1`, with the reason on stderr, when:
  - `DEV_DB_NAME` is not a plain identifier;
  - `guard` finds a `DATABASE_URL` naming another database on the shared container;
  - `adopt` finds an app container from another worktree using the database, since recreating the container would cut that app off;
  - the container is not running, or does not accept connections within 60 seconds;
  - the subcommand is unknown.

## Notes

- The repository root is the folder above `scripts/`, wherever that sits and through any symlink to the script or its folder, so a release extracted without git, or into a folder inside another checkout, reads its own `app/.env`. Where that folder has no `.git` of its own, git is not asked, `status` lists no worktrees and `stop` counts only processes and containers under it as this repository's.
- In a git checkout, every subcommand needs git 2.31 or later; a release without git needs no git. `status` and `stop` also need `ps`, and `lsof` or `ss`. Both listers are used where both exist; on Ubuntu under WSL2, `lsof` has been seen to miss the Next.js dev server's listener while `ss` lists it.
- `stop` reaches every worktree of this repository, not only the one it runs from.
- Its tests are in `scripts/test_shell_scripts.py`, run by `make test-scripts`.
