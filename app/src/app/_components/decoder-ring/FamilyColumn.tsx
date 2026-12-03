"use client";

import Link from "next/link";

import { product } from "~/config/product";

import type { ControlFamily } from "./LayerCakeVisualization";
import { splitControlId } from "~/lib/control-id";
import {
  matchesQuery,
  matchingEnhancements,
  ownRowPasses,
  type FilterQuery,
} from "./filterPredicate";

interface FamilyColumnProps {
  family: ControlFamily;
  query: FilterQuery;
  /** Control numbers the server matched on prose the diagram's dataset does not carry. */
  textMatches?: ReadonlySet<string>;
  isActive: boolean;
  reflow: boolean;
  /** A control's address, by control number; each chip links to it. */
  hrefFor: (controlNumber: string) => string;
}

/**
 * The four Zero Trust states a chip can show: base only, base and enhancements,
 * enhancements only, and none. Each has its own color and its own glyph, so the state
 * is never carried by color alone (WCAG 1.4.1), and the chip's accessible name says it
 * in words. The fills also step in lightness (darker for more coverage in light, lighter
 * in dark), so they part in grayscale too (globals.css). The legend in
 * LayerCakeVisualization reads this same list, so the two cannot drift, and draws the
 * fills without the hover. Text on each fill is at least 5.4:1 in either theme, and
 * stays above 4.5:1 on hover; a hover that brightens one theme's fill darkens the other's
 * where that keeps it so. docs/architecture/color-tokens.md has the pairs.
 */
export const ZT_STATES = [
  {
    status: "zero-trust-aligned",
    label: "ZT Aligned",
    glyph: "●",
    chip: "border-ink/25 bg-state-aligned text-on-accent",
    hover: "hover:brightness-110",
  },
  {
    status: "zt-aligned-with-enhancements",
    label: "ZT Aligned + Enhancements",
    glyph: "◆",
    chip: "border-ink/25 bg-state-aligned-enh text-on-accent",
    hover: "hover:brightness-150 dark:hover:brightness-90",
  },
  {
    status: "zt-via-enhancements",
    label: "ZT Enhancements",
    glyph: "▲",
    chip: "border-border-strong bg-state-enh text-ink",
    hover: "hover:brightness-110",
  },
  {
    status: "compliance",
    // The product names the mapping a control is missing from.
    label: null,
    glyph: "○",
    chip: "border-border-strong bg-state-none text-state-none-ink",
    hover: "hover:brightness-95",
  },
] as const;

export type ZTState = (typeof ZT_STATES)[number];

/** A control's state, with anything unrecognized read as not mapped. */
export function ztStateOf(status: string): ZTState {
  return ZT_STATES.find((s) => s.status === status) ?? ZT_STATES[3];
}

export default function FamilyColumn({
  family,
  query,
  textMatches,
  isActive,
  reflow,
  hrefFor,
}: FamilyColumnProps) {
  // Reflow collapses the family to just its matching controls; otherwise all controls
  // render and non-matches dim in place.
  const visibleControls =
    isActive && reflow
      ? family.controls.filter((control) =>
          matchesQuery(control, query, textMatches),
        )
      : family.controls;

  return (
    <div
      id={`family-${family.id}`}
      className="flex min-w-[200px] flex-col gap-3"
    >
      {/*
        Family Header. The name leads and the code sits under it: the code is a lookup
        key you already know if you are looking for it, while the name is what someone
        scanning the diagram actually reads. It used to be the other way round, with the
        name at 10px, uppercased, and held at opacity-0 until hover.

        Fixed height rather than fitted to the text, because these sit in a flex row with
        the control stacks hanging beneath — a header sized to its own name would step the
        cake's top edge and misalign every stack. h-24 is sized for the worst case in
        either catalog, PT at 63 characters, which wraps to three lines at this width.
        Mixed case rather than uppercase: it is narrower per character and easier to read
        at this size, which is what buys the third line back.
      */}
      <div className="border-success/40 bg-surface-family text-ink flex h-24 flex-col items-center justify-center gap-1 rounded-lg border px-3 py-2 text-center shadow-sm">
        <span className="text-[13px] leading-tight font-bold">
          {family.name}
        </span>
        <span className="text-ink-muted text-xs leading-none font-semibold tracking-widest">
          {family.id}
        </span>
      </div>

      {/* Individual controls — a clean vertical stack with a small gap between chips. */}
      <div className="flex flex-col gap-1.5">
        {visibleControls.length === 0 ? (
          <div className="text-ink-muted px-2 py-3 text-center text-xs italic">
            No controls
          </div>
        ) : (
          visibleControls.map((control) => {
            // Reflow removes non-matches; otherwise they dim in place (the family keeps
            // its height + frozen position, matches stay vivid).
            const dimmed =
              isActive && !reflow && !matchesQuery(control, query, textMatches);
            // The ring divides by the cake's zoom (LayerCakeVisualization sets
            // --cake-scale) so it stays 2px on screen at the overview zoom. Rounded up
            // to a whole pixel, since the browser snaps an outline down to one and would
            // draw it under 2px. The chips stack closer than the ring reaches, so the
            // focused chip is lifted, or the next chip paints over its lower edge. Lifted,
            // the ring lies over its neighbors, and over a chip close to the focus color
            // it all but vanishes, so a canvas-colored shadow reaching 2px past it draws a
            // band of canvas on each side of the ring: it shows against any chip it covers.
            // That shadow takes the place of shadow-md, so the band also casts shadow-md's
            // drop shadow, grown by the band's width, and the lifted chip keeps one.
            const baseClass =
              "cursor-pointer truncate rounded-md border px-3 py-3 text-center text-sm font-bold shadow-md transition-all focus-visible:relative focus-visible:z-[1] focus-visible:[outline-width:round(up,calc(2px/var(--cake-scale,1)),1px)] focus-visible:[outline-offset:round(up,calc(2px/var(--cake-scale,1)),1px)] focus-visible:[--chip-band:round(up,calc(6px/var(--cake-scale,1)),1px)] focus-visible:[box-shadow:0_0_0_var(--chip-band)_var(--color-surface-canvas),0_4px_6px_calc(var(--chip-band)_-_1px)_rgb(0_0_0/0.1),0_2px_4px_calc(var(--chip-band)_-_2px)_rgb(0_0_0/0.1)]";
            const state = ztStateOf(control.status);
            // A control a Zero Trust filter matches only through an enhancement
            // opens on that enhancement's tab.
            const through =
              isActive && !dimmed && !ownRowPasses(control, query)
                ? matchingEnhancements(control, query)[0]
                : undefined;

            // A link, so a reader can open a control in a new tab or copy its address.
            // No prefetch: the cake shows a few hundred chips, and each would ask the
            // server for its control on sight. Not draggable, so pressing and dragging
            // on a chip pans the cake rather than dragging the link; Firefox also needs
            // the drag start cancelled.
            //
            // A dimmed chip is inert, not only dimmed: it takes no focus or clicks and
            // leaves the accessibility tree, as the filter says it is out of play. That is
            // also why its low contrast passes, since 1.4.3 exempts inactive components.
            // "Collapse to matches" removes these chips for a reader who wants them gone.
            return (
              <Link
                key={control.id}
                href={hrefFor(through ?? control.id)}
                prefetch={false}
                draggable={false}
                onDragStart={(e) => e.preventDefault()}
                inert={dimmed}
                // For a closing dialog to give focus back to (chipFor).
                data-control-chip={control.id}
                className={`${baseClass} ${state.chip} ${state.hover} ${dimmed ? "opacity-30 grayscale" : ""}`}
                title={control.name}
                // Named in full rather than through a visually hidden suffix, whose
                // spacing the name computation does not keep.
                aria-label={`${control.id}, ${control.name}, ${state.label ?? product.baselineChipLabel}${
                  through
                    ? `, matches through enhancement (${splitControlId(through).enhancement})`
                    : ""
                }`}
              >
                <span aria-hidden="true" className="mr-1.5 text-xs">
                  {state.glyph}
                </span>
                {control.id}
              </Link>
            );
          })
        )}
      </div>
    </div>
  );
}
