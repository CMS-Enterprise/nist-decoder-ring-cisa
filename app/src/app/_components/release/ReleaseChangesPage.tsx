"use client";

import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { useId } from "react";

import { controlHref } from "~/app/_components/decoder-ring/filterParams";
import HelpLink from "~/app/_components/help/HelpLink";
import ThemeToggle from "~/app/_components/theme/ThemeToggle";
import { splitControlId } from "~/lib/control-id";
import { familyOf } from "~/lib/export/record";
import {
  controlOrPart,
  KIND_PHRASE,
  partPath,
} from "~/app/_components/decoder-ring/lineage-text";
import { api, type RouterOutputs } from "~/trpc/react";
import { releaseDateLabel } from "./release-label";

type Withdrawn = RouterOutputs["decoder"]["getReleaseChanges"]["withdrawn"];

const CHIP =
  "border-border bg-surface-muted text-ink inline-block rounded-md border px-2 py-0.5 font-mono text-xs";

const hrefOf = (controlNumber: string, part?: string | null) => {
  const { base, enhancement } = splitControlId(controlNumber);
  return controlHref(base, enhancement, "", part ? partPath(part) : null);
};

function byFamily<T>(items: T[], key: (item: T) => string): [string, T[]][] {
  const groups = new Map<string, T[]>();
  for (const item of items) {
    const family = familyOf(key(item));
    groups.set(family, [...(groups.get(family) ?? []), item]);
  }
  return [...groups];
}

function ChangeList({
  title,
  hint,
  numbers,
  linked,
}: {
  title: string;
  hint: string;
  numbers: string[];
  linked: boolean;
}) {
  const id = useId();
  return (
    <section
      aria-labelledby={id}
      className="border-border bg-surface rounded-xl border p-4"
    >
      <h2 id={id} className="text-ink m-0 text-base font-semibold">
        {title} ({numbers.length})
      </h2>
      <p className="text-ink-muted mt-1 mb-0 text-xs">{hint}</p>
      {numbers.length === 0 ? (
        <p className="text-ink-muted mt-3 mb-0 text-sm">None.</p>
      ) : (
        <dl className="mt-3 mb-0 grid gap-2">
          {byFamily(numbers, (n) => n).map(([family, controls]) => (
            <div
              key={family}
              className="grid grid-cols-[2.5rem_1fr] items-baseline gap-2"
            >
              <dt className="text-ink text-sm font-semibold">{family}</dt>
              <dd className="m-0 flex flex-wrap gap-1.5">
                {controls.map((n) => {
                  if (!linked)
                    return (
                      <span key={n} className={CHIP}>
                        {n}
                      </span>
                    );
                  return (
                    <Link
                      key={n}
                      href={hrefOf(n)}
                      className={`${CHIP} hover:bg-surface hover:underline`}
                    >
                      {n}
                    </Link>
                  );
                })}
              </dd>
            </div>
          ))}
        </dl>
      )}
    </section>
  );
}

function WithdrawnList({
  catalog,
  withdrawn,
}: {
  catalog: string;
  withdrawn: Withdrawn;
}) {
  const id = useId();
  return (
    <section
      aria-labelledby={id}
      className="border-border bg-surface rounded-xl border p-4"
    >
      <details className="group">
        <summary className="flex cursor-pointer list-none items-center gap-2">
          <ChevronRight
            size={16}
            aria-hidden="true"
            className="text-ink-muted shrink-0 transition-transform group-open:rotate-90"
          />
          <h2 id={id} className="text-ink m-0 text-base font-semibold">
            All withdrawn controls in {catalog} ({withdrawn.length})
          </h2>
        </summary>
        <p className="text-ink-muted mt-1 mb-0 text-xs">
          Withdrawn in this release or an earlier one, and where the content
          went.
        </p>
        <dl className="mt-3 mb-0 grid gap-3">
          {byFamily(withdrawn, (w) => w.controlNumber).map(
            ([family, controls]) => (
              <div
                key={family}
                className="grid grid-cols-[2.5rem_1fr] items-baseline gap-2"
              >
                <dt className="text-ink text-sm font-semibold">{family}</dt>
                <dd className="m-0">
                  <ul className="m-0 grid list-none gap-1 p-0 text-sm">
                    {controls.map((w) => (
                      <li key={w.controlNumber} className="text-ink-muted">
                        <Link
                          href={hrefOf(w.controlNumber)}
                          className={`${CHIP} hover:bg-surface hover:underline`}
                        >
                          {w.controlNumber}
                        </Link>{" "}
                        {w.successors.length === 0
                          ? "withdrawn"
                          : w.successors.map((s, i) => (
                              <span key={`${s.controlNumber}-${s.part ?? ""}`}>
                                {i > 0 && "; "}
                                {KIND_PHRASE[s.kind]}{" "}
                                {s.family ? (
                                  `the ${s.controlNumber} family`
                                ) : (
                                  <Link
                                    href={hrefOf(s.controlNumber, s.part)}
                                    className="text-accent font-medium hover:underline"
                                  >
                                    {controlOrPart(s.controlNumber, s.part)}
                                  </Link>
                                )}
                              </span>
                            ))}
                      </li>
                    ))}
                  </ul>
                </dd>
              </div>
            ),
          )}
        </dl>
      </details>
    </section>
  );
}

/** The controls the loaded release added and dropped against the release before it. */
export default function ReleaseChangesPage() {
  const { data, isLoading, error } = api.decoder.getReleaseChanges.useQuery(
    undefined,
    { staleTime: Infinity },
  );
  const since = data?.previousRelease;

  return (
    <div className="bg-surface-canvas text-ink min-h-screen font-sans">
      <header className="border-border bg-surface border-b px-6 py-4 shadow-sm">
        <div className="mx-auto flex max-w-4xl flex-wrap items-baseline justify-between gap-2">
          <h1 className="text-ink m-0 text-2xl font-black tracking-tight">
            What changed
          </h1>
          <div className="flex flex-wrap items-center gap-4">
            <ThemeToggle />
            <HelpLink />
            <Link
              href="/"
              className="text-accent text-sm font-medium hover:underline"
            >
              Back to the controls
            </Link>
          </div>
        </div>
      </header>

      <main
        data-release-changes
        className="mx-auto flex max-w-4xl flex-col gap-4 px-6 py-6"
      >
        {isLoading && <p className="text-ink-muted">Loading the release…</p>}
        {error && (
          <div className="border-error/30 bg-error-subtle rounded-lg border p-6">
            <p className="text-error m-0 font-semibold">
              Failed to load the release
            </p>
            <p className="text-error mt-2 mb-0 text-sm">{error.message}</p>
          </div>
        )}
        {data && (
          <>
            <p className="text-ink-muted m-0 text-sm">
              <span className="text-ink font-semibold">{data.catalog}</span>,
              catalog version {data.catalogVersion}, released{" "}
              {releaseDateLabel(data.releaseDate)}.{" "}
              {since
                ? `Controls are compared with release ${since} by identifier, so a change to a control both releases carry is not listed.`
                : "No earlier release is recorded to compare it with."}
            </p>
            {since && (
              <>
                <ChangeList
                  title={`Added since ${since}`}
                  hint="Open a control to read it."
                  numbers={data.added}
                  linked
                />
                <ChangeList
                  title={`Dropped since ${since}`}
                  hint={`In ${since}, no longer in ${data.catalogVersion}.`}
                  numbers={data.dropped}
                  linked={false}
                />
              </>
            )}
            {data.withdrawn.length > 0 && (
              <WithdrawnList
                catalog={data.catalog}
                withdrawn={data.withdrawn}
              />
            )}
          </>
        )}
      </main>
    </div>
  );
}
