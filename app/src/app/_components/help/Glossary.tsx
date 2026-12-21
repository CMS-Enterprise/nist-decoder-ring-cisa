"use client";

import { useState } from "react";

import { help } from "~/config/help";

/** The glossary's groups, side by side, narrowed by what the reader types. */
export default function Glossary() {
  const [text, setText] = useState("");
  const q = text.trim().toLowerCase();
  const groups = help.glossary.map((group) => ({
    ...group,
    terms: group.terms.filter(({ term, meaning }) =>
      `${term} ${meaning}`.toLowerCase().includes(q),
    ),
  }));
  const count = groups.reduce((n, g) => n + g.terms.length, 0);

  return (
    <>
      <input
        type="search"
        value={text}
        onChange={(e) => setText(e.target.value)}
        aria-label="Find a term"
        placeholder="Find a term"
        className="border-border-strong bg-surface text-ink placeholder:text-ink-muted focus:border-accent mt-3 w-full max-w-xs rounded-lg border px-3 py-1.5 text-sm"
      />
      <p role="status" className="sr-only">
        {q && `${count} ${count === 1 ? "term" : "terms"} found`}
      </p>
      <div className="mt-4 grid items-start gap-4 lg:grid-cols-3">
        {groups.map(({ id, title, terms }) => (
          <section
            key={id}
            id={id}
            aria-labelledby={`${id}-heading`}
            className="border-border bg-surface scroll-mt-4 rounded-xl border p-4"
          >
            <h3
              id={`${id}-heading`}
              className="text-ink-muted m-0 text-xs font-bold tracking-widest uppercase"
            >
              {title}
            </h3>
            {terms.length === 0 ? (
              <p className="text-ink-muted mt-3 mb-0 text-sm">No match.</p>
            ) : (
              <dl className="divide-border mt-2 mb-0 divide-y text-sm">
                {terms.map(({ term, meaning }) => (
                  <div key={term} className="py-2.5 last:pb-0">
                    <dt className="text-ink font-bold">{term}</dt>
                    <dd className="text-ink-muted m-0 mt-0.5 leading-snug">
                      {meaning}
                    </dd>
                  </div>
                ))}
              </dl>
            )}
          </section>
        ))}
      </div>
    </>
  );
}
