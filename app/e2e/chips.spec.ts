/**
 * The cake's chips as the browser draws them: each alignment state's background and text
 * color, and a keyboard-focused chip's outline. Read from the computed style, not the
 * class names, because a stylesheet loaded outside Tailwind's layers overrides its
 * utilities while the classes stay on the element.
 *
 * Each expected color is the semantic color token the state is meant to use (see
 * `docs/architecture/color-tokens.md`), resolved in the same page, so the comparison does
 * not depend on how the browser writes a color.
 */

import { expect, test, type Locator, type Page } from "@playwright/test";

import { chips, openBridge, settledCanvas } from "./cake";

/** Each alignment state, as the Status facet writes it, with its chip's tokens. */
const STATES = [
  {
    status: "zero-trust-aligned",
    background: "state-aligned",
    text: "on-accent",
  },
  {
    status: "zt-aligned-with-enhancements",
    background: "state-aligned-enh",
    text: "on-accent",
  },
  { status: "zt-via-enhancements", background: "state-enh", text: "ink" },
  { status: "compliance", background: "state-none", text: "state-none-ink" },
] as const;

const FOCUS_OUTLINE = "focus";

/** What an undefined custom property leaves `background-color` at. */
const TRANSPARENT = "rgba(0, 0, 0, 0)";

/**
 * What these color tokens compute to. Each is read through `background-color`, which does
 * not inherit: a token that does not exist resolves to transparent without an error, so a
 * renamed token fails here, on the expectation itself, rather than as a color mismatch on
 * the chip. Read through `color`, it would quietly take the page's text color instead.
 */
async function resolveTokens(
  page: Page,
  background: string,
  text: string,
): Promise<{ background: string; text: string }> {
  const [bg, fg] = await page.evaluate(
    (tokens) => {
      const probe = document.createElement("div");
      document.body.append(probe);
      const values = tokens.map((token) => {
        probe.style.backgroundColor = `var(--color-${token})`;
        return getComputedStyle(probe).backgroundColor;
      });
      probe.remove();
      return values;
    },
    [background, text],
  );
  expect(bg, `--color-${background} is defined`).not.toBe(TRANSPARENT);
  expect(fg, `--color-${text} is defined`).not.toBe(TRANSPARENT);
  return { background: bg!, text: fg! };
}

/**
 * A chip's ring is set at 2px divided by the cake's zoom, so it renders at 2px. Chrome
 * snaps an outline down to whole CSS pixels before the zoom shrinks it, so the ring is
 * rounded up to one: on screen it lands at 2px or up to one zoomed pixel over.
 */
function expectRendered2px(length: string, scale: number) {
  const rendered = parseFloat(length) * scale;
  expect(rendered).toBeGreaterThanOrEqual(1.99);
  expect(rendered).toBeLessThan(2 + scale + 0.01);
}

/**
 * Waits out the chip's transitions: it transitions every property, the outline
 * included. A change of zoom restarts the ring's transition and cancels the one before,
 * so this waits until none is left running rather than on the first set.
 */
async function transitionsDone(chip: Locator) {
  await chip.evaluate(async (el) => {
    for (let i = 0; i < 20 && el.getAnimations().length > 0; i++) {
      await Promise.allSettled(el.getAnimations().map((a) => a.finished));
    }
  });
  expect(await chip.evaluate((el) => el.getAnimations().length)).toBe(0);
}

function computed(chip: Locator) {
  return chip.evaluate((el) => {
    const s = getComputedStyle(el);
    return {
      background: s.backgroundColor,
      text: s.color,
      outlineStyle: s.outlineStyle,
      outlineWidth: s.outlineWidth,
      outlineColor: s.outlineColor,
      outlineOffset: s.outlineOffset,
      // The cake's zoom: the ring is drawn at 2px divided by it, so it renders at 2px.
      scale: parseFloat(s.getPropertyValue("--cake-scale")) || 1,
      focusVisible: el.matches(":focus-visible"),
    };
  });
}

/** The first chip in a state: filter to it and collapse the cake to the matches. */
async function firstChipIn(page: Page, status: string): Promise<Locator> {
  await openBridge(page, `/?status=${status}`);
  await page.getByRole("button", { name: "Collapse to matches" }).click();
  // Collapsing animates a refit, and the ring follows the cake's zoom, so its width is
  // only final once the canvas stops.
  await settledCanvas(page);
  const chip = chips(page).first();
  await expect(chip).toBeVisible();
  return chip;
}

for (const state of STATES) {
  test(`a ${state.status} chip draws ${state.background} with ${state.text} text, and keeps it under keyboard focus`, async ({
    page,
  }) => {
    const chip = await firstChipIn(page, state.status);
    const want = await resolveTokens(page, state.background, state.text);
    const outline = (await resolveTokens(page, FOCUS_OUTLINE, FOCUS_OUTLINE))
      .text;

    const idle = await computed(chip);
    expect(idle.background).toBe(want.background);
    expect(idle.text).toBe(want.text);

    // A key press first, so the browser treats the focus that follows as keyboard focus.
    await page.keyboard.press("Shift");
    await chip.focus();
    await transitionsDone(chip);
    const focused = await computed(chip);
    expect(focused.focusVisible).toBe(true);
    expect(focused.background).toBe(want.background);
    expect(focused.text).toBe(want.text);
    expect(focused.outlineStyle).toBe("solid");
    expectRendered2px(focused.outlineWidth, focused.scale);
    expectRendered2px(focused.outlineOffset, focused.scale);
    expect(focused.outlineColor).toBe(outline);
  });
}

/** A desktop window the cake opens in at its overview zoom, about 0.23, where a ring that
 *  scaled with the cake would draw under half a pixel. */
const OPENING_VIEWPORT = { width: 1440, height: 1000 };

/** Non-text contrast (1.4.11): what a focus indicator needs against the colors next to it. */
const MIN_FOCUS_CONTRAST = 3;

/** How far past the chip's edge the screenshot reaches: the ring and the band of canvas
 *  around it end within 6.2px as drawn, so this leaves room on every side. */
const MARGIN = 8;

/** How far, in RGB, a drawn pixel may be from the focus color and still count as the
 *  outline at full strength. An outline drawn under a pixel blends into what is behind
 *  it and lands well outside this. */
const FULL_STRENGTH = 40;

/** The ring's width as drawn, in screen pixels, that every point of every side has to
 *  reach: 2px, less what antialiasing blurs off a ring drawn across pixel edges, which
 *  measures 2.0 to 2.2 here. A ring the browser snapped down to whole CSS pixels before
 *  the zoom shrank it measures 1.75 to 1.85 at its narrowest. */
const MIN_RING_WIDTH = 1.9;

/** A pixel holding less focus color than this counts as the band of canvas the ring is
 *  drawn between: a little over none, for the screenshot's rounding. */
const CANVAS_COVERAGE = 0.05;

/**
 * For each side of the chip, the weakest point of the outline as drawn. At every pixel
 * along the side, the outline's core is the pixel across the band outside the chip that
 * focus changed and that is closest to the focus color. Where no pixel is within
 * FULL_STRENGTH of it, the outline is too thin to draw its color, or something covers it,
 * and that point scores contrast 1 and width 0. Otherwise its contrast is the strongest
 * between the core and the pixels up to two away from it across the band, as drawn with
 * focus: the colors the outline sits next to. Its width is how much focus color the core
 * and the pixels beside it hold, each counted from 0 (the canvas color the ring is drawn
 * between) to 1 (the focus color), so a ring blurred across pixel edges adds up to its
 * width. The sum runs up to two from the core each way and stops at the band of canvas,
 * the first pixel under CANVAS_COVERAGE, so a chip past the band never counts as ring.
 * The side's scores are its lowest points.
 */
async function drawnOutlineContrast(
  page: Page,
  before: Buffer,
  after: Buffer,
  chip: { width: number; height: number },
  colors: { focus: string; canvas: string },
): Promise<
  Record<
    "top" | "right" | "bottom" | "left",
    { contrast: number; width: number }
  >
> {
  return page.evaluate(
    async ({
      before,
      after,
      chip,
      margin,
      colors,
      fullStrength,
      canvasCoverage,
    }) => {
      async function pixels(base64: string) {
        const img = new Image();
        img.src = `data:image/png;base64,${base64}`;
        await img.decode();
        const canvas = document.createElement("canvas");
        canvas.width = img.width;
        canvas.height = img.height;
        const context = canvas.getContext("2d")!;
        context.drawImage(img, 0, 0);
        return context.getImageData(0, 0, img.width, img.height);
      }
      const [a, b] = await Promise.all([pixels(before), pixels(after)]);
      // Colors as the browser computes them: rgb(r, g, b).
      const parse = (color: string) =>
        color.match(/\d+/g)!.slice(0, 3).map(Number);
      const target = parse(colors.focus);
      const canvasColor = parse(colors.canvas);
      // How far a pixel is from the canvas color toward the focus color, 0 to 1.
      const toFocus = target.map((v, i) => v - canvasColor[i]!);
      const spanSq = toFocus.reduce((sum, v) => sum + v * v, 0);
      const coverage = (p: number[]) =>
        Math.min(
          1,
          Math.max(
            0,
            p.reduce(
              (sum, v, i) => sum + (v - canvasColor[i]!) * toFocus[i]!,
              0,
            ) / spanSq,
          ),
        );
      const rgb = (d: Uint8ClampedArray, x: number, y: number) => {
        const i = (y * a.width + x) * 4;
        return [d[i]!, d[i + 1]!, d[i + 2]!];
      };
      const distance = (p: number[], q: number[]) =>
        Math.hypot(p[0]! - q[0]!, p[1]! - q[1]!, p[2]! - q[2]!);
      const channel = (v: number) => {
        const c = v / 255;
        return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
      };
      const luminance = (p: number[]) =>
        0.2126 * channel(p[0]!) +
        0.7152 * channel(p[1]!) +
        0.0722 * channel(p[2]!);
      const contrast = (p: number[], q: number[]) => {
        const [l1, l2] = [luminance(p), luminance(q)];
        return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
      };
      // One point on a side: the pixels across the band, outward from the chip.
      const score = (across: Array<[number, number]>) => {
        let core = -1;
        let best = Infinity;
        across.forEach(([x, y], i) => {
          const now = rgb(b.data, x, y);
          if (distance(now, rgb(a.data, x, y)) < 1) return;
          const d = distance(now, target);
          if (d < best) [core, best] = [i, d];
        });
        if (core < 0 || best > fullStrength) return { contrast: 1, width: 0 };
        const [cx, cy] = across[core]!;
        const ring = rgb(b.data, cx, cy);
        let strongest = 1;
        for (let i = core - 2; i <= core + 2; i++) {
          const at = across[i];
          if (!at || i === core) continue;
          strongest = Math.max(strongest, contrast(ring, rgb(b.data, ...at)));
        }
        // Outward from the core each way, until the band of canvas on that side: the
        // first pixel that holds no focus color. Past the band is a neighboring chip,
        // whose fill would count toward the width if the sum went on.
        let width = coverage(ring);
        for (const step of [-1, 1]) {
          for (let i = core + step; Math.abs(i - core) <= 2; i += step) {
            const at = across[i];
            if (!at) break;
            const held = coverage(rgb(b.data, ...at));
            if (held < canvasCoverage) break;
            width += held;
          }
        }
        return { contrast: strongest, width };
      };
      // The chip's edges within the screenshot, which starts `margin` before it.
      const left = margin;
      const top = margin;
      const right = margin + chip.width;
      const bottom = margin + chip.height;
      // Along each side, skip the rounded corners: a quarter of the side at each end.
      const span = (from: number, to: number) => {
        const inset = Math.ceil((to - from) / 4);
        const out: number[] = [];
        for (let v = from + inset; v <= to - inset; v++) out.push(v);
        return out;
      };
      const range = (from: number, to: number) => {
        const out: number[] = [];
        for (let v = from; v < to; v++) out.push(v);
        return out;
      };
      const weakest = (points: Array<Array<[number, number]>>) => {
        const scores = points.map(score);
        return {
          contrast: Math.min(...scores.map((p) => p.contrast)),
          width: Math.min(...scores.map((p) => p.width)),
        };
      };
      return {
        top: weakest(
          span(left, right).map((x) =>
            range(0, top)
              .reverse()
              .map((y): [number, number] => [x, y]),
          ),
        ),
        bottom: weakest(
          span(left, right).map((x) =>
            range(bottom + 1, a.height).map((y): [number, number] => [x, y]),
          ),
        ),
        left: weakest(
          span(top, bottom).map((y) =>
            range(0, left)
              .reverse()
              .map((x): [number, number] => [x, y]),
          ),
        ),
        right: weakest(
          span(top, bottom).map((y) =>
            range(right + 1, a.width).map((x): [number, number] => [x, y]),
          ),
        ),
      };
    },
    {
      before: before.toString("base64"),
      after: after.toString("base64"),
      chip,
      margin: MARGIN,
      colors,
      fullStrength: FULL_STRENGTH,
      canvasCoverage: CANVAS_COVERAGE,
    },
  );
}

for (const theme of ["light", "dark"] as const) {
  test(`a focused chip's outline draws at full strength and 3:1 at the cake's opening zoom, ${theme}`, async ({
    page,
  }) => {
    await page.setViewportSize(OPENING_VIEWPORT);
    await openBridge(page);
    if (theme === "dark") {
      // Chosen in the header's Theme control, which stores it, then the page loaded again
      // so nothing is mid-transition from light.
      await page.locator('label:has(input[value="dark"])').click();
      await expect(page.locator('html[data-theme="dark"]')).toBeAttached();
      await openBridge(page);
    }
    const chip = chips(page).first();
    // At the overview zoom, or the test measures a ring that never needed fixing. The
    // library starts at 0.5 and the fit takes it lower.
    await expect
      .poll(() =>
        chip.evaluate((el) =>
          parseFloat(getComputedStyle(el).getPropertyValue("--cake-scale")),
        ),
      )
      .toBeLessThan(0.4);
    await settledCanvas(page);
    const { background: canvas, text: focus } = await resolveTokens(
      page,
      "surface-canvas",
      FOCUS_OUTLINE,
    );
    // Away from the cake, so no chip is hovered in either screenshot.
    await page.mouse.move(0, 0);

    const box = (await chip.boundingBox())!;
    // Whole pixels, so both screenshots and the chip's edges line up on the same grid.
    const clip = {
      x: Math.floor(box.x) - MARGIN,
      y: Math.floor(box.y) - MARGIN,
      width: Math.ceil(box.width) + 2 * MARGIN,
      height: Math.ceil(box.height) + 2 * MARGIN,
    };
    const before = await page.screenshot({
      clip,
      animations: "disabled",
      scale: "css",
    });

    await page.keyboard.press("Shift");
    await chip.focus();
    await transitionsDone(chip);
    expect(await chip.evaluate((el) => el.matches(":focus-visible"))).toBe(
      true,
    );
    // Focusing must not move the canvas, or the two screenshots would not line up.
    expect(await chip.boundingBox()).toEqual(box);
    const after = await page.screenshot({
      clip,
      animations: "disabled",
      scale: "css",
    });

    const sides = await drawnOutlineContrast(
      page,
      before,
      after,
      { width: Math.ceil(box.width), height: Math.ceil(box.height) },
      { focus, canvas },
    );
    for (const [side, { contrast, width }] of Object.entries(sides)) {
      expect
        .soft(
          contrast,
          `the outline's ${side} side, contrast at its weakest point`,
        )
        .toBeGreaterThanOrEqual(MIN_FOCUS_CONTRAST);
      expect
        .soft(width, `the outline's ${side} side, width at its narrowest point`)
        .toBeGreaterThanOrEqual(MIN_RING_WIDTH);
    }
  });
}
