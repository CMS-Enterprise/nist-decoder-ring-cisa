# How to Contribute

Setup, the local database and the development server are in the [README](./README.md#quick-start). This page covers what a change has to pass and the conventions it follows. Everyone taking part follows the [code of conduct](./CODE_OF_CONDUCT.md); report a security issue privately, as [SECURITY.md](./SECURITY.md) describes.

## Getting Started

The [README](./README.md) describes what the project does and how the repository is laid out. The sections below cover building the project, the workflow for a change, and how issues and pull requests are written.

### Team Specific Guidelines

The ISPG Zero Trust Team maintains this repository. It decides which pull requests are accepted, applies them upstream and publishes each release. [COMMUNITY.md](./COMMUNITY.md) lists the team and the roles in the project, and [GOVERNANCE.md](./GOVERNANCE.md) says how decisions are made.

### Building dependencies

The toolchain is Node.js 24 or later (`.nvmrc` pins it), Yarn 1.22.5 or later or Corepack, either of which runs the Yarn 4 release committed under `app/.yarn/releases`, Docker, Make and Python 3. The README's [Quick start](./README.md#quick-start) lists them, with the `dhi.io` login the containers need. A change to the image also needs Trivy, and a change under `infra/` needs Terraform.

- `make preflight` checks the toolchain and changes nothing.
- `make setup` installs the application's dependencies, among its other first-run steps.
- `make ci-install` installs them from `app/yarn.lock`, and fails if the lockfile would change.

### Building the Project

- `make setup` once, then `make dev`: the development server with hot reload, at http://localhost:3000.
- `make container-build`: the hardened image that ships, which runs `next build` inside it. Its base images need a `dhi.io` login, as [Before you open a pull request](#before-you-open-a-pull-request) says.
- `make container-up`: that image run locally, migrated and seeded, at http://localhost:13000.

### Workflow and Branching

1. Create a branch from `main`, in a fork unless you have write access to this repository.
2. Make the change, with its tests; see [Testing Conventions](#testing-conventions).
3. Run the gates in [Before you open a pull request](#before-you-open-a-pull-request).
4. Open a pull request against `main` and fill in its template; see [Writing Pull Requests](#writing-pull-requests).
5. An accepted pull request is applied upstream as a patch and arrives here with the next release, as [Releases](#releases) describes.

### Testing Conventions

[docs/testing.md](./docs/testing.md) lists each test area, the `make` target that runs it, the gate that stops a change that breaks it, and where a new test goes. In brief:

- A unit test runs under Vitest, beside the module it tests, usually in a `__tests__/` folder.
- A test that needs a real Postgres is named `*.integration.test.ts` and runs in `make test-integration`.
- A browser flow is a Playwright spec in `app/e2e/`, named `*.spec.ts`.
- The Python checkers and the shell scripts are tested by `scripts/test_*.py`.
- `make ci-test` enforces the coverage floors: 95% of lines and statements, 90% of functions and 88% of branches.

### Coding Style and Linters

The README's [Coding Style and Linters](./README.md#coding-style-and-linters) lists the tools and the pre-commit hook. `make app-check` runs ESLint and the TypeScript compiler, and `yarn format:check`, run in `app/`, runs Prettier. The project's own conventions are under [Conventions](#conventions).

### Writing Issues

Open an issue with one of the repository's forms: Bug Report, Feature Request or Documentation Request. An Epic form groups related issues, and blank issues are turned off. A bug report asks for a description, the steps to reproduce it, the expected and the actual behavior, and the environment. Do not report a security issue in an issue: follow [SECURITY.md](./SECURITY.md).

The maintainers track the project's work in GitHub issues and pull requests, and use no other tracker, such as Jira.

### Writing Pull Requests

Open the pull request against `main` and fill in its [template](.github/PULL_REQUEST_TEMPLATE.md); its comments say what each section needs.

## Before you open a pull request

Run the gates from the repository root. Each is a `make` target, so it runs the same way on a laptop as in a pipeline:

```bash
make app-check       # ESLint and the TypeScript compiler
make ci-test         # unit tests with the coverage floor, the Python checkers' and shell scripts' tests, and the vocabulary gate
make db-seed-check   # the seed checks, against the seed SQL committed
make scan-secrets    # committed secrets in the branch's history, with a pinned gitleaks
```

To run one test area on its own, or all of them with `make test-matrix`, see [docs/testing.md](./docs/testing.md). It also says where a new test belongs.

A change to the Dockerfile or the image also runs `make container-build`, `make container-verify` and `make container-scan`. The base images come from `dhi.io` (Docker Hardened Images), which needs a login; this repository holds none, so those gates need your own `dhi.io` access.

The repository runs no CI of its own. The gates are written out, commented, in [`.github/workflows-export/gates.yml`](./.github/workflows-export/gates.yml) and the secret scan in [`.github/workflows-export/gitleaks.yml`](./.github/workflows-export/gitleaks.yml), where Actions does not run them; to run them in a fork's CI, move the files into `.github/workflows/` and follow their headers.

## Conventions

- **One catalog.** This build carries NIST SP 800-53 Rev. 5 and CISA's Zero Trust Maturity Model mapping. The vocabulary of other catalogs stays out of source, tests, comments and seed data; `app/src/config/catalog-vocabulary.ts` lists the terms and `make ci-test` enforces it.
- **Generated seed files are regenerated, not edited.** [`docs/architecture/data-pipeline.md`](./docs/architecture/data-pipeline.md) maps every seed file to its source and the generator that writes it.
- **Comments say what the code does and why.** Issue and pull request numbers go in the pull request, not in code, comments or docs.
- **Schema changes are Prisma migrations**, additive where they can be.

## Reviewing Pull Requests

GitHub requests a review from the team that [CODEOWNERS](./.github/CODEOWNERS) names on each pull request, and the maintaining team reviews it here. An accepted pull request is then applied upstream, where it goes through the same review and checks as any other change. It is not merged here: it is closed when the release that carries it arrives, naming that release.

## Releases

Releases in this repository are updated by pushes from upstream and by commits unique to this repository, which are kept for what belongs to this repository alone. The code is maintained upstream, in the repository it was exported from: changes are reviewed and merged there, and each release is cut there and checked before it is pushed here. A release arrives as the upstream changes since the last one, applied as patches on top of this history, and is tagged here with its version.

Open pull requests here as usual. An accepted pull request is applied upstream as a patch, keeping you as its author, goes through the same review and checks as any other change, and arrives here with the next release. It is closed then, naming that release.

### Shipping Releases

The maintaining team cuts each release upstream, checks it there, and pushes it here, tagged with its version (for example `v0.1.17`). Fixes are made on the default branch, as [SECURITY.md](./SECURITY.md) says.

A release ships at least once a month, and often sooner. A fix arrives with the next release.

## Documentation

The [README](./README.md#documentation-index) indexes the documentation. Architecture notes, runbooks, the testing guide and one page per script are under `docs/`, and [app/README.dev.md](./app/README.dev.md) is the development guide. A new script gets its own page under `docs/scripts/`, and its header comment points to that page. To ask for new or better documentation, open a Documentation Request issue.

## Policies

### Open Source Policy

This project is open source, and in the public domain as [Public domain](#public-domain) describes.

We adhere to the [CMS Open Source Policy](https://github.com/CMSgov/cms-open-source-policy).

### Security and Responsible Disclosure Policy

Report a suspected vulnerability privately, as [SECURITY.md](./SECURITY.md) describes, and not in a public issue, pull request or discussion.

## Public domain

As a work of the United States government, this project is in the public domain within the United States, and copyright and related rights in the work worldwide are waived through the [CC0 1.0 Universal public domain dedication](https://creativecommons.org/publicdomain/zero/1.0/), as [LICENSE.md](./LICENSE.md) says.

## About this repository

Everything committed here is public: no credentials, internal hostnames, account numbers or other non-public information. The published repository's history starts at a single commit, so a change carried over from the repository it was exported from arrives as a patch (`git format-patch`, then `git am`), never by commit SHA.

The Centers for Medicare & Medicaid Services (CMS) maintains this project, through the ISPG Zero Trust Team in its Office of Information Technology, Information Security and Privacy Group (CMS/OIT/ISPG).

Questions go to the CMS ISPG Zero Trust Team at [ISPGZeroTrust@cms.hhs.gov](mailto:ISPGZeroTrust@cms.hhs.gov).
