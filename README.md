# Zero Trust Decoder Ring

## About the Project

This repository hosts the Zero Trust Decoder Ring, an open-source, three-tier web application maintained by the Centers for Medicare & Medicaid Services. It gives security and compliance teams at any federal agency a visual crosswalk from the NIST SP 800-53 Rev 5.2.0 security and privacy controls to the CISA Zero Trust Maturity Model 2.0.

Open any control to read the catalog's own statement and discussion beside the Zero Trust pillars, functions and maturity stages it supports, with the guidance and references for each stage.

There is no hosted public instance of the Decoder Ring. Each release is built to run locally, the same way on any machine: [Quick start](#quick-start) sets it up, and [Run it locally](#run-it-locally) covers the ways to run it. If a public instance is launched, its address becomes this repository's website link.

## What it does

- **Shows the whole catalog at once.** A "layer cake" of the 20 control families and their 300 base controls, each chip coloured by where its Zero Trust mapping sits: on the base control, on the base and its enhancements, only on its enhancements, or nowhere.
- **Keeps the catalog's own words.** Statements, discussion, parameters and baselines come from NIST's published OSCAL catalog, and each control shows its SP 800-53A assessment procedures.
- **Maps controls to the maturity model.** Each mapped control carries its pillars, functions and maturity stages, CISA's designation for each, and the guidance for each stage. Each enhancement has its own tab.
- **Follows withdrawn controls.** Withdrawn controls stay off the cake but open by link, or from search with **Search withdrawn controls** ticked, and name the controls that took their content where the catalog gives one.
- **Cites its sources.** One pane lists the references the catalog cites; the other lists the Zero Trust references chosen for that control.
- **Filters and searches.** Filter by Zero Trust status, pillar, maturity, designation, baseline (Low, Moderate, High, Privacy) and family, and search by control number, name or text. Every filter and the open control are kept in the URL, so a view can be shared as a link.
- **Exports.** **Export** above the cake opens the Export page, which downloads any selection, from one control to the whole catalog, as XLSX or DOCX.
- **Light and dark themes**, and **sign-in only when configured**: with no OIDC issuer set, the app is anonymous and read-only ([auth-setup.md](docs/runbooks/auth-setup.md)).

## Who it is for

- **Security and compliance teams** planning Zero Trust work control by control.
- **System owners and assessors** who need the catalog text and the maturity-model view in one place.
- **Agency Zero Trust programs** looking for one consistent reading of where each control lands in the model.

NIST SP 800-53 says what a system must do; the CISA Zero Trust Maturity Model describes how an agency's capabilities mature. The guidance that connects them is spread across separate documents, each organised its own way, and the Decoder Ring puts it beside each control.

## The catalog in this build

| What | Count |
| --- | --- |
| Control families | 20 |
| Controls | 1,014 live: 300 base controls and 714 enhancements |
| Withdrawn controls | 182; the 180 the catalog gives a successor show the controls that took their content |
| Controls with a Zero Trust mapping | 345 |

## Quick start

You need Node.js 24 or later, Docker (running), Make, Python 3, and Yarn 1.22.5 or later or Corepack (`corepack enable`). Either runs the Yarn 4 release committed under `app/.yarn/releases`. The two containers and `make pre-push` build on, or scan, Docker Hardened Images, so they need `docker login dhi.io` once, with a Docker account; `make pre-push` also needs Trivy, and network access the first time, to fetch the pinned gitleaks its secret scan runs.

```bash
git clone <this repository's URL>
cd nist-decoder-ring-cisa
make preflight   # checks Node, Yarn and Docker; a terraform or AWS warning only matters for deploys
make setup       # Postgres on :5439, yarn install, app/.env with an AUTH_SECRET, migrations, the seed check, then the seed
make dev         # the dev server with hot reload
```

Open http://localhost:3000. The header reads **Control Families** and **300 controls**: the 714 enhancements sit on their base controls' tabs, and the 182 withdrawn controls open from search or a link. Click a chip to open its control.

For a guided tour of every feature, built on five controls, see [docs/Demo.md](docs/Demo.md).

## Run it locally

The app runs four ways locally: the dev server and its inspector variant on your machine, and two containers in Docker. All four share one Postgres container on `localhost:5439`.

| Mode | Command | URL | Use it for |
| --- | --- | --- | --- |
| Dev server | `make dev` | http://localhost:3000 | Daily work, with hot reload |
| Dev server with the inspector | `make dev-debug` | http://localhost:3001 (inspector on 3002) | Attaching an editor's debugger |
| Hardened image | `make container-up` | http://localhost:13000 | Testing the image that ships: no shell, production dependencies only |
| Debug container | `make container-debug` | http://localhost:13001 | A shell and hot reload inside a container; local only, never deployed |

`make local-status` shows what this repository is running, in every worktree. `make local-stop` stops the dev servers and app containers and leaves the database running; `make db-down` stops the database too. The [Docker environments guide](docs/architecture/docker-environments.md) covers port bands, telling the modes apart, and common issues.

## Everyday commands

```bash
make pre-push          # the secret and base-image scans, then lint, typecheck, unit tests with the coverage floor, and the seed and schema checks
make test-integration  # the integration suite, against a throwaway Postgres
make test-browser      # the browser flows, accessibility scan and HTTP checks, against the built app
make db-reset          # drop this checkout's local database and rebuild it from the migrations and seed
make db-generate       # regenerate the Prisma client, after switching branches or pulling a schema change
make help              # every workflow and destructive reset, grouped by stage
```

[docs/testing.md](docs/testing.md) lists each test area, how to run it, and where a new test goes. Prisma client errors after a branch switch are covered in the [Prisma troubleshooting runbook](docs/runbooks/prisma-client-troubleshooting.md).

## Where the data comes from

The catalog and its references come from public sources, and each catalog seed file records the source file and revision it was generated from. The seed is loaded in file order from `app/prisma/seed-sql/nist-800-53/`.

- **[NIST SP 800-53 Rev 5](https://csrc.nist.gov/pubs/sp/800/53/r5/upd1/final)**: the controls with their statements, discussion, parameters and baselines, from NIST's published OSCAL catalog ([usnistgov/oscal-content](https://github.com/usnistgov/oscal-content)).
- **[NIST SP 800-53A Rev 5](https://csrc.nist.gov/pubs/sp/800/53/a/r5/final)**: the assessment procedures for each control.
- **[CISA Zero Trust Maturity Model](https://www.cisa.gov/zero-trust-maturity-model)**: the pillars, functions and maturity stages each mapping uses.
- **CISA's Zero Trust Maturity Model control mapping** to NIST SP 800-53 Rev 5, as CISA published it: which pillars, functions and maturity stages each control maps to, with CISA's designations. `make zt-overlay` generates it into the seed.
- **The Zero Trust guidance** shown for each pillar and function is this project's own text, written around the maturity model's stages and hand-maintained in `12-ztmm-guidance-updated.sql`. It is not taken from a published source.
- **[OMB M-22-09](https://www.whitehouse.gov/wp-content/uploads/2022/01/M-22-09.pdf)** and CISA's supporting guides: the Zero Trust references cited for each control.

[data-pipeline.md](docs/architecture/data-pipeline.md) covers the pipeline from source files to seed SQL, [reference-links.md](docs/architecture/reference-links.md) how each pane's references are kept current, and [withdrawn-controls.md](docs/architecture/withdrawn-controls.md) how withdrawn controls and their successors are seeded.

## Repository Structure

```
.
├── .github/                # Issue forms, the pull request template, CODEOWNERS, Dependabot, and the gates as commented-out workflows
├── app/                    # Next.js application (UI, tRPC API, Prisma schema and seed)
│   └── prisma/
│       ├── sources/              # Inputs, never generated: the NIST catalog, the Zero Trust mapping, link registries
│       ├── generators/           # Code: nist-catalog/, zt-overlay/, reference-links/, zt-reference-links/, shared/
│       ├── reports/              # What each generator reports (tuples, findings, link registries)
│       └── seed-sql/nist-800-53/ # Generated seed, loaded in file order
├── backend/                # The Lambda that redeploys the app after a database secret rotates
├── docs/
│   ├── architecture/       # How the app, its data and its deployment fit together
│   ├── runbooks/           # Operational runbooks
│   └── scripts/            # One page per script
├── infra/                  # Terraform: bootstrap, environments (dev, prod), modules
├── scripts/                # Repository checks and utilities
└── security/               # VEX statements for image-scan findings assessed as not affecting the image
```

## Built with

- **Next.js** (App Router) and **React**, in **TypeScript** strict mode, styled with **Tailwind CSS**
- **tRPC** for an end-to-end type-safe API
- **Prisma** with **PostgreSQL** 16
- **Auth.js** for optional OIDC sign-in ([auth-strategy.md](docs/architecture/auth-strategy.md))
- **Vitest** for unit and integration tests, and **Playwright** for the browser flows
- **Terraform** for the AWS deployment: ECS on Fargate, an Application Load Balancer and RDS for PostgreSQL ([aws-deployment.md](docs/architecture/aws-deployment.md))

## Documentation Index

| To… | Read |
| --- | --- |
| Tour every feature | [docs/Demo.md](docs/Demo.md) |
| Develop day to day: environment variables, the database, releases | [app/README.dev.md](app/README.dev.md) |
| Choose how to run the app locally | [docs/architecture/docker-environments.md](docs/architecture/docker-environments.md) |
| Run and write tests | [docs/testing.md](docs/testing.md) |
| Understand the data and the seed pipeline | [docs/architecture/data-pipeline.md](docs/architecture/data-pipeline.md) |
| Refresh the reference links | [docs/runbooks/refresh-reference-links.md](docs/runbooks/refresh-reference-links.md) |
| Turn on sign-in | [docs/runbooks/auth-setup.md](docs/runbooks/auth-setup.md) |
| Deploy to AWS | [docs/architecture/aws-deployment.md](docs/architecture/aws-deployment.md) and [docs/runbooks/prod-deploy.md](docs/runbooks/prod-deploy.md) |
| Upgrade a database created from an earlier release | [docs/runbooks/upgrading.md](docs/runbooks/upgrading.md) |
| Look up what a script does | [docs/scripts/README.md](docs/scripts/README.md) |
| See where the project is headed | [docs/roadmap.md](docs/roadmap.md) |
| Contribute a change: the checks it passes, the conventions it follows, how releases reach this repository | [CONTRIBUTING.md](CONTRIBUTING.md) |
| Read the code of conduct everyone taking part follows | [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) |
| See the maintaining team, the roles in the project, the contributors and the community guidelines | [COMMUNITY.md](COMMUNITY.md) |
| See how decisions are made, and the contributor ladder | [GOVERNANCE.md](GOVERNANCE.md) |
| Report a vulnerability privately | [SECURITY.md](SECURITY.md) |
| Read the public domain dedication | [LICENSE.md](LICENSE.md) |

## Development and Software Delivery Lifecycle

The code is maintained upstream, in the repository this one is exported from: changes are reviewed and merged there, and each release is cut and checked there before it is pushed here. Pull requests are opened here. An accepted pull request is applied upstream as a patch, keeping its author, and arrives here with the next release. [CONTRIBUTING.md](CONTRIBUTING.md) has the details.

### Local Development

[Quick start](#quick-start) sets up the local database and starts the development server, [Run it locally](#run-it-locally) covers the four ways to run the app, and [Everyday commands](#everyday-commands) lists the checks and resets. [app/README.dev.md](app/README.dev.md) is the full development guide.

### Coding Style and Linters

- **TypeScript** in strict mode, checked with `tsc --noEmit`.
- **ESLint**, with Next.js's Core Web Vitals rules and typescript-eslint's type-checked recommended and stylistic rules (`app/eslint.config.js`). `make app-check` runs ESLint and the TypeScript compiler.
- **Prettier**, with the Tailwind CSS plugin (`app/prettier.config.js`).
- **A pre-commit hook** in `.husky/` runs ESLint and Prettier over the staged files, then the type check, and the offline link checks when the seed's link sources change. `make setup` points git at it.

### Branching Model

`main` is this repository's default branch. Pull requests target `main`. Each release arrives from upstream as patches applied on top of `main` and is tagged with its version; commits made directly here are kept for what belongs to this repository alone.

## Contributing and help

See [CONTRIBUTING.md](CONTRIBUTING.md) for the checks a change passes, the conventions it follows, how releases reach this repository and where to send questions. [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) applies to everyone taking part, and [SECURITY.md](SECURITY.md) says how to report a vulnerability privately.

## Vision and Mission

### Project Vision

Security and compliance teams at any federal agency plan their Zero Trust work control by control, reading the catalog's own text and the maturity model's guidance side by side instead of across separate documents, each organised its own way. The direction the project is taking is in [docs/roadmap.md](docs/roadmap.md).

### Project Mission

To give security and compliance teams at any federal agency one consistent reading of where each NIST SP 800-53 Rev 5 control lands in CISA's Zero Trust Maturity Model, in the catalog's own words and CISA's published mapping.

### Agency Mission

The agency that maintains this project is named under [About this repository](CONTRIBUTING.md#about-this-repository) in CONTRIBUTING.md.

### Team Mission

The ISPG Zero Trust Team helps its agency move from a perimeter-based security model to continuous authorization, authentication and validation, by giving system owners tools and guidance aligned with CISA's Zero Trust Maturity Model.

## Core Team

The ISPG Zero Trust Team maintains this repository and authors each release. The team and the roles in the project are listed in [COMMUNITY.md](COMMUNITY.md).

## Codeowners

The ISPG Zero Trust Team manages the contents of this repository. [CODEOWNERS](.github/CODEOWNERS) names its GitHub team, whose review GitHub requests on each pull request, and [COMMUNITY.md](COMMUNITY.md) lists the team and the roles in the project.

## Community

[COMMUNITY.md](COMMUNITY.md) lists the maintaining team, the roles in the project, the contributors whose changes have been released here, and the principles the community works by.

### Community Guidelines

All community members are expected to follow the [community guidelines](COMMUNITY.md#zt-decoder-ring-open-source-community-guidelines) in COMMUNITY.md and the [Code of Conduct](CODE_OF_CONDUCT.md).

## Governance

[GOVERNANCE.md](GOVERNANCE.md) says how decisions are made and sets out the contributor ladder.

## Feedback

Comments on the tool itself go in an issue on this repository, through one of its forms: a bug report, a feature request or a documentation request. Report a security issue privately instead, as [SECURITY.md](SECURITY.md) describes. Other questions go to the maintaining team at the address in [CONTRIBUTING.md](CONTRIBUTING.md#about-this-repository).

## Policies

### Open Source Policy

This project is open source, and in the public domain as [License and Public Domain](#license-and-public-domain) describes. `code.json` describes the repository for the federal code inventory.

The policy it is released under is named under [Open Source Policy](CONTRIBUTING.md#open-source-policy) in CONTRIBUTING.md.

### Security and Responsible Disclosure Policy

Report a suspected vulnerability privately, by email to the maintaining team at the address [SECURITY.md](SECURITY.md) gives, and not in a public issue, pull request or discussion. SECURITY.md also says what to include in a report, what is in scope, and where fixes are made.

### Software Bill of Materials (SBOM)

A Software Bill of Materials (SBOM) is a formal record of the components used to build a piece of software and their supply chain relationships. In the spirit of [Executive Order 14028, Improving the Nation's Cybersecurity](https://www.federalregister.gov/documents/2021/05/17/2021-10460/improving-the-nations-cybersecurity), this repository's SBOM is its GitHub dependency graph: under Insights, Dependency graph lists the repository's dependencies, and Export SBOM downloads them in SPDX format. The `SBOM` field in `code.json` gives its address. For more about SBOMs, see [CISA's SBOM page](https://www.cisa.gov/sbom).

## License and Public Domain

In the public domain within the United States, with copyright and related rights waived worldwide through CC0 1.0 Universal: see [LICENSE.md](LICENSE.md).

## Data handling

- **No PHI, and no personal information in the content.** With sign-in configured, the app stores each signed-in person's name, email address and picture from the issuer, the tokens the issuer returns at sign-in (access, ID and, where issued, refresh), and their sessions.
- **Public sources.** Every catalog, mapping and reference row comes from a published source. The Zero Trust guidance text is this project's own, written around CISA's Zero Trust Maturity Model.

## Glossary

| Term | Meaning |
| --- | --- |
| Baseline | One of the Low, Moderate, High and Privacy control baselines, the sets of controls NIST SP 800-53B selects for a system's impact level and for privacy |
| CISA | The Cybersecurity and Infrastructure Security Agency, which publishes the Zero Trust Maturity Model and its mapping to NIST SP 800-53 Rev 5 |
| Control enhancement | A control that adds to a base control, written with its number in parentheses, such as SR-04(04) |
| Control family | One of the catalog's 20 groups of controls, named by a two-letter identifier such as AC (Access Control) |
| Cross-cutting capabilities | Visibility and Analytics, Automation and Orchestration, and Governance: the maturity model's capabilities that span the pillars |
| Designation | How CISA's mapping marks a control for a function: Key provides the function at the maturity stage, Supporting enhances it, and Informative directs how it is implemented |
| Layer cake | The app's view of the whole catalog: the 20 control families and their 300 base controls, each coloured by where its Zero Trust mapping sits |
| Maturity stage | One of the maturity model's four stages: Traditional, Initial, Advanced and Optimal |
| OSCAL | The Open Security Controls Assessment Language, the machine-readable format NIST publishes the catalog in |
| Pillar | One of the maturity model's five pillars: Identity, Devices, Networks, Applications and Workloads, and Data |
| Withdrawn control | A control NIST has withdrawn from the catalog. The app keeps its number and title, and shows the controls that took its content |
| Zero Trust Maturity Model | CISA's model of how an agency's Zero Trust capabilities mature, across five pillars and three cross-cutting capabilities |
