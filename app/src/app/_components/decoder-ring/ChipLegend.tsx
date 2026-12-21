"use client";

import { product } from "~/config/product";
import { ZT_STATES } from "./FamilyColumn";

/** The chips' own color and glyph for each state, from the same list that draws them. */
export default function ChipLegend({ className }: { className: string }) {
  return (
    <ul className={`flex text-xs font-medium ${className}`}>
      {ZT_STATES.map((state) => (
        <li key={state.status} className="flex items-center gap-2">
          <span
            aria-hidden="true"
            className={`inline-flex h-4 w-4 shrink-0 items-center justify-center rounded border text-[9px] ${state.chip}`}
          >
            {state.glyph}
          </span>
          <span className="text-ink-muted">
            {state.label ?? product.baselineChipLabel}
          </span>
        </li>
      ))}
    </ul>
  );
}
