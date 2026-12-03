/**
 * Where the layer cake's view sits: a search centres what it leaves on the canvas, and
 * the wheel zooms in steps a reader can control.
 */

import { expect, test, type Page } from "@playwright/test";

import { banner, openBridge } from "./cake";

/**
 * The canvas and what is drawn on it, in page pixels. The canvas is the element that
 * clips the diagram; the drawing is the union of the family columns on it.
 */
async function view(page: Page): Promise<{
  canvas: { left: number; right: number };
  drawn: { left: number; right: number };
  scale: number;
}> {
  return page.evaluate(() => {
    const columns = [
      ...document.querySelectorAll<HTMLElement>('[id^="family-"]'),
    ];
    const transformed = columns[0]?.parentElement?.parentElement;
    const canvas = transformed?.parentElement?.parentElement;
    if (!transformed || !canvas) throw new Error("No layer cake on the page");
    const rects = columns.map((column) => column.getBoundingClientRect());
    const box = canvas.getBoundingClientRect();
    return {
      canvas: { left: box.left, right: box.right },
      drawn: {
        left: Math.min(...rects.map((r) => r.left)),
        right: Math.max(...rects.map((r) => r.right)),
      },
      scale: new DOMMatrix(getComputedStyle(transformed).transform).a,
    };
  });
}

const middle = (span: { left: number; right: number }) =>
  (span.left + span.right) / 2;

/** How long the drawing must hold still to count as settled. */
const SETTLE_QUIET_MS = 200;

/**
 * How long a settle may take before the test fails. Raise it here, or per call, if the
 * view's animations grow; each wait's measured time is on the test's annotations.
 */
const SETTLE_TIMEOUT_MS = 500;

/** Where the page keeps the reap function of each settle wait still running. */
const SETTLE_WATCHERS = "__cakeSettleWatchers";

/**
 * Wait until the diagram stops moving: its transform unchanged for `quietMs`. The view
 * fits on a timer after the page draws, and the zoom library eases toward a target, so
 * a reading taken mid-move would describe neither where it started nor where it ends.
 *
 * It fails fast: if the drawing has not held still for `quietMs` by `timeoutMs`, the
 * wait ends there and the test fails, saying how long it waited and how often the
 * drawing moved. The deadline is kept in the page by a timer of its own, so it holds
 * even if animation frames stop. However the watcher ends, it stops its own timer and
 * frame loop; one left running by a test that failed mid-wait is stopped by
 * `reapSettleWatchers`, and the wait then fails as reaped.
 */
async function settled(
  page: Page,
  {
    quietMs = SETTLE_QUIET_MS,
    timeoutMs = SETTLE_TIMEOUT_MS,
  }: { quietMs?: number; timeoutMs?: number } = {},
): Promise<void> {
  const outcome = await page.evaluate(
    ({ quietMs, timeoutMs, key }) =>
      new Promise<{
        ended: "settled" | "deadline" | "reaped";
        waitedMs: number;
        moves: number;
      }>((resolve, reject) => {
        const drawing =
          document.querySelector('[id^="family-"]')?.parentElement
            ?.parentElement;
        if (!drawing) {
          reject(new Error("No layer cake on the page"));
          return;
        }
        const registry = window as unknown as Record<
          string,
          Set<() => void> | undefined
        >;
        const watchers = (registry[key] ??= new Set());
        const start = performance.now();
        let last = getComputedStyle(drawing).transform;
        let stillSince = start;
        let moves = 0;
        let frame = 0;
        const finish = (ended: "settled" | "deadline" | "reaped") => {
          cancelAnimationFrame(frame);
          clearTimeout(deadline);
          watchers.delete(reap);
          resolve({
            ended,
            waitedMs: Math.round(performance.now() - start),
            moves,
          });
        };
        const reap = () => finish("reaped");
        watchers.add(reap);
        const deadline = setTimeout(() => finish("deadline"), timeoutMs);
        const sample = (now: number) => {
          const current = getComputedStyle(drawing).transform;
          if (current !== last) {
            last = current;
            stillSince = now;
            moves += 1;
          }
          if (now - stillSince >= quietMs) finish("settled");
          else frame = requestAnimationFrame(sample);
        };
        frame = requestAnimationFrame(sample);
      }),
    { quietMs, timeoutMs, key: SETTLE_WATCHERS },
  );
  test.info().annotations.push({
    type: "settle",
    description: `${outcome.ended} after ${outcome.waitedMs}ms (${outcome.moves} moves; limit ${timeoutMs}ms)`,
  });
  if (outcome.ended === "deadline") {
    throw new Error(
      `The diagram did not hold still for ${quietMs}ms within ${timeoutMs}ms (${outcome.moves} moves seen).`,
    );
  }
  if (outcome.ended === "reaped") {
    throw new Error(
      `The settle wait was reaped after ${outcome.waitedMs}ms, before the diagram held still for ${quietMs}ms.`,
    );
  }
}

/**
 * Stop every settle wait still running in the page, and say how many there were. A
 * wait that ends, settled or not, stops itself; this catches one a failing test left
 * behind, so its frame loop and timer do not outlive the test.
 */
async function reapSettleWatchers(page: Page): Promise<number> {
  if (page.isClosed()) return 0;
  return page.evaluate((key) => {
    const registry = window as unknown as Record<
      string,
      Set<() => void> | undefined
    >;
    const watchers = [...(registry[key] ?? [])];
    for (const reap of watchers) reap();
    return watchers.length;
  }, SETTLE_WATCHERS);
}

test.afterEach(async ({ page }) => {
  const reaped = await reapSettleWatchers(page);
  if (reaped > 0) {
    test.info().annotations.push({
      type: "settle",
      description: `reaped ${reaped} settle wait(s) left running`,
    });
  }
});

test("typing a search centres the matching families on the canvas", async ({
  page,
}) => {
  await openBridge(page);

  await page.getByRole("combobox", { name: "Search controls" }).fill("IA-02");
  await expect(banner(page)).toHaveText(/^Showing \d+ of \d+ controls$/);

  // The view moves on an animation after the filter lands, so wait for it to reach the
  // centre, then for it to hold still there: a reading taken mid-move can cross the
  // centre on its way to somewhere else.
  await expect
    .poll(
      async () => {
        const { canvas, drawn } = await view(page);
        return Math.abs(middle(drawn) - middle(canvas));
      },
      { timeout: 5_000 },
    )
    .toBeLessThan(2);
  await settled(page);
  const { canvas, drawn } = await view(page);
  expect(Math.abs(middle(drawn) - middle(canvas))).toBeLessThan(2);
  expect(drawn.left).toBeGreaterThanOrEqual(canvas.left);
  expect(drawn.right).toBeLessThanOrEqual(canvas.right);
});

test("one wheel notch zooms by a step, not to the limit", async ({ page }) => {
  await openBridge(page);
  await settled(page);
  const { canvas, scale: before } = await view(page);

  const columnTop = await page
    .locator('[id^="family-"]')
    .first()
    .evaluate((el) => el.getBoundingClientRect().top);
  await page.mouse.move(middle(canvas), columnTop + 100);
  // One notch of a mouse wheel, as Chromium reports it: 100 pixels.
  await page.mouse.wheel(0, -100);
  await expect
    .poll(async () => (await view(page)).scale)
    .toBeGreaterThan(before);
  await settled(page);
  const after = (await view(page)).scale;

  expect(after - before).toBeGreaterThan(0.05);
  expect(after - before).toBeLessThanOrEqual(0.25);
});
