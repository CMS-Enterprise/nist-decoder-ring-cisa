"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type MouseEvent,
  type RefObject,
} from "react";
import { Check, Clipboard, PencilLine, X } from "lucide-react";

import { product } from "~/config/product";
import {
  mailAddress,
  reportHref,
  reportText,
  type ReportContext,
} from "~/lib/report-issue";

type Captured = { text: string; section: string | null } | null;

/** The link's own pieces (the pill, its panel, its status line): never what a report is about. */
const OWN = "[data-report-ignore]";

const elementOf = (node: Node) =>
  node instanceof Element ? node : node.parentElement;

/**
 * The reader's selection, if it lies inside `scope`, with the label of the innermost
 * `data-report-section` around it. A selection that runs out of `scope` is ignored: it
 * is not about this control. So is one that starts or ends in the link's own pieces, such
 * as the address in the fallback panel, which a click selects whole; one that only runs
 * across them is read without their text.
 */
export function captureSelection(scope: HTMLElement | null): Captured {
  const sel = typeof window === "undefined" ? null : window.getSelection();
  if (!scope || !sel || sel.isCollapsed || sel.rangeCount === 0) return null;
  const range = sel.getRangeAt(0);
  const container = range.commonAncestorContainer;
  if (!scope.contains(container)) return null;
  if (
    elementOf(range.startContainer)?.closest(OWN) ||
    elementOf(range.endContainer)?.closest(OWN)
  )
    return null;
  const own = Array.from(scope.querySelectorAll(OWN)).some((el) =>
    range.intersectsNode(el),
  );
  let text: string;
  if (own) {
    const copy = range.cloneContents();
    copy.querySelectorAll(OWN).forEach((el) => el.remove());
    text = (copy.textContent ?? "").trim();
  } else {
    text = sel.toString().trim();
  }
  if (!text) return null;
  const el = container instanceof Element ? container : container.parentElement;
  const section =
    el?.closest<HTMLElement>("[data-report-section]")?.dataset.reportSection ??
    null;
  return { text, section };
}

/**
 * Whether the reader has text selected inside `scope`, kept current as they select, and
 * `hold`, which keeps the answer as it is until the pointer is released. Pressing the link
 * clears the selection before the click, so without the hold the label would change under
 * the reader's pointer, saying the selection is gone when the report still quotes it, and
 * the pill would change width mid-press.
 */
function useHasSelection(scope: RefObject<HTMLElement | null>): {
  has: boolean;
  hold: () => void;
} {
  const [has, setHas] = useState(false);
  const held = useRef(false);
  const update = useCallback(() => {
    if (!held.current) setHas(captureSelection(scope.current) !== null);
  }, [scope]);
  useEffect(() => {
    document.addEventListener("selectionchange", update);
    return () => document.removeEventListener("selectionchange", update);
  }, [update]);
  const hold = useCallback(() => {
    held.current = true;
    const release = () => {
      document.removeEventListener("pointerup", release);
      document.removeEventListener("pointercancel", release);
      // After the click, which the same release dispatches.
      setTimeout(() => {
        held.current = false;
        update();
      }, 0);
    };
    document.addEventListener("pointerup", release);
    document.addEventListener("pointercancel", release);
  }, [update]);
  return { has, hold };
}

/**
 * The page's address for a report: the path and the open tab. The rest of the query is
 * the reader's filters and search, which say nothing about the control and can run long
 * enough to crowd the quote out of the link. An email goes to the team, so it also names
 * the host, which tells one deployment from another. An issue form is posted in public,
 * and a deployment's hostname is not ours to publish, so it gets the path alone.
 */
export function pageAddress(destination: string): string {
  const { origin, pathname, search } = window.location;
  const enh = new URLSearchParams(search).get("enh");
  const host = destination.startsWith("mailto:") ? origin : "";
  return `${host}${pathname}${enh ? `?enh=${encodeURIComponent(enh)}` : ""}`;
}

/**
 * Write to the clipboard, falling back to a selected textarea outside a secure context or
 * when the clipboard refuses. The textarea goes in `host`, inside the dialog, where it is
 * not made inert, and off to the side, so selecting it neither scrolls the page nor reads
 * out; focus goes back to where it was.
 */
async function copyText(text: string, host: HTMLElement): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const back =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    const area = document.createElement("textarea");
    area.value = text;
    area.readOnly = true;
    area.setAttribute("aria-hidden", "true");
    area.tabIndex = -1;
    Object.assign(area.style, {
      position: "fixed",
      top: "0",
      left: "0",
      opacity: "0",
      pointerEvents: "none",
    });
    host.appendChild(area);
    area.focus({ preventScroll: true });
    area.select();
    try {
      return document.execCommand("copy");
    } catch {
      return false;
    } finally {
      host.removeChild(area);
      back?.focus({ preventScroll: true });
    }
  }
}

type CopyState = "idle" | "copied" | "failed";

// Outlined, so it reads as an action beside the control's name; the label stays on one
// line, so the pill keeps its shape however narrow the header gets.
const LINK_CLASS =
  "border-accent/45 bg-surface text-accent hover:border-accent hover:text-accent-strong inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1 text-[13px] font-semibold whitespace-nowrap";

/**
 * "Suggest a correction": a link to this line's report destination, prefilled with the
 * control it was used on. It sits in the control's header, so it is on screen as the modal
 * opens at every size. While the reader has text in the modal selected, it says so, since
 * the report quotes that text.
 *
 * Pressing a link clears the page's selection before its click handler runs, so the
 * selection is taken on pointer-down and used on the click that press makes. A keyboard
 * activation leaves the selection in place, so the click reads it directly, and never
 * reads a pointer-down's: a press that ended in no click (dragged off, a right-click, a
 * middle-click) would otherwise leave an old selection for it to quote. The address is set
 * on the click itself, so the link opens with what was selected then, and is put back to
 * the rendered one straight after, so a later middle-click or copied link carries the
 * control alone, not an earlier click's selection and page.
 *
 * An issue form opens in a new tab, so the reader keeps their place in the app. A mail
 * link does not: it opens no page, and some browsers leave an empty tab behind it.
 *
 * A mail link opens nothing, silently, on a computer with no mail app set to handle it,
 * and the page cannot tell whether one opened. So after a mail link is used, the same
 * report is offered to copy, with the address to send it to, in a small panel under the
 * pill.
 */
export function ReportIssueLink({
  report,
  scope,
}: {
  report: Omit<ReportContext, "selectedText" | "selectedSection" | "page">;
  scope: RefObject<HTMLElement | null>;
}) {
  const pressed = useRef<Captured>(null);
  const linkRef = useRef<HTMLAnchorElement>(null);
  const fallbackRef = useRef<HTMLDivElement>(null);
  const address = mailAddress(product.reportIssue);
  const { has: hasSelection, hold } = useHasSelection(scope);
  const renderedHref = reportHref(report, product.reportIssue);
  // The report as last sent, selection included, so the copy matches the email.
  const [sent, setSent] = useState<ReportContext | null>(null);
  const [copy, setCopy] = useState<CopyState>("idle");
  // Each copy attempt is a new key below, so a second failure shakes again.
  const [attempt, setAttempt] = useState(0);

  // The panel can open below the visible part of a scrolled pane; bring it into view.
  useEffect(() => {
    if (sent) fallbackRef.current?.scrollIntoView?.({ block: "nearest" });
  }, [sent]);

  const label = hasSelection
    ? product.reportIssue.selectionLabel
    : product.reportIssue.linkLabel;
  // The visible label leads the name (2.5.3); the control and a new tab are added to it.
  const name = `${label}, ${report.controlId}${address ? "" : " (opens in a new tab)"}`;

  const onPointerDown = () => {
    pressed.current = captureSelection(scope.current);
    hold();
  };
  // A press that makes no click leaves nothing behind.
  const forget = () => {
    pressed.current = null;
  };

  const onClick = (e: MouseEvent<HTMLAnchorElement>) => {
    // detail is the click count: 0 for a keyboard activation, which has no press.
    const fromPress = e.detail > 0 ? pressed.current : null;
    const captured = captureSelection(scope.current) ?? fromPress;
    pressed.current = null;
    let ctx: ReportContext = {
      ...report,
      page: pageAddress(product.reportIssue.destination),
      selectedText: captured?.text ?? null,
      selectedSection: captured?.section ?? null,
    };
    const link = e.currentTarget;
    try {
      link.href = reportHref(ctx, product.reportIssue);
    } catch {
      // Text that cannot be encoded (a lone surrogate) costs the quote, not the report.
      ctx = { ...ctx, selectedText: null, selectedSection: null };
      link.href = reportHref(ctx, product.reportIssue);
    }
    // The browser has taken the address for this click by the time this runs.
    setTimeout(() => {
      link.href = renderedHref;
    }, 0);
    if (address) {
      setSent(ctx);
      setCopy("idle");
    }
  };

  const onCopy = async () => {
    if (!sent || !fallbackRef.current) return;
    const ok = await copyText(
      reportText(sent, product.reportIssue),
      fallbackRef.current,
    );
    setCopy(ok ? "copied" : "failed");
    setAttempt((n) => n + 1);
  };

  const fallback =
    sent && address ? (
      <p className="text-ink-muted text-xs leading-5">
        Email didn&apos;t open?{" "}
        <button
          type="button"
          onClick={() => void onCopy()}
          // Set in the sentence's own size and line, on its baseline: a button does not
          // inherit the paragraph's font size here.
          className={`rounded p-0 align-baseline text-[length:inherit] leading-[inherit] font-semibold underline underline-offset-2 ${
            copy === "copied"
              ? "text-success"
              : copy === "failed"
                ? "text-error"
                : "text-accent hover:text-accent-strong"
          }`}
        >
          {/* Keyed rather than the button, so the button keeps focus. Inline-block, not
              flex, so its baseline is the text's and it can still move when it shakes. */}
          <span
            key={attempt}
            className={`inline-block ${
              copy === "failed" ? "motion-safe:animate-shake" : ""
            }`}
          >
            {copy === "copied" ? (
              <Check
                size={13}
                aria-hidden="true"
                className="motion-safe:animate-pop-in mr-1 inline-block align-[-0.125em]"
              />
            ) : (
              <Clipboard
                size={13}
                aria-hidden="true"
                className="mr-1 inline-block align-[-0.125em]"
              />
            )}
            {copy === "copied"
              ? "Report copied"
              : copy === "failed"
                ? "Copy failed, try again"
                : "Copy the report"}
          </span>
        </button>{" "}
        and send it to{" "}
        <span className="text-ink font-medium select-all">{address}</span>.
      </p>
    ) : null;

  return (
    <div className="relative ml-auto" data-report-ignore>
      <a
        ref={linkRef}
        href={renderedHref}
        onPointerDown={onPointerDown}
        onPointerCancel={forget}
        onContextMenu={forget}
        onAuxClick={forget}
        onClick={onClick}
        title={product.reportIssue.linkHint}
        aria-label={name}
        {...(address ? {} : { target: "_blank", rel: "noopener noreferrer" })}
        data-report-issue
        className={LINK_CLASS}
      >
        <PencilLine size={14} aria-hidden="true" className="shrink-0" />
        {label}
      </a>
      {fallback ? (
        // A panel under the pill, so the header keeps its height when it opens.
        <div
          ref={fallbackRef}
          data-report-fallback
          className="border-border bg-surface absolute top-full right-0 z-20 mt-2 flex w-72 max-w-[calc(100vw-4rem)] items-start gap-2 rounded-lg border p-3 text-left shadow-lg"
        >
          {fallback}
          <button
            type="button"
            onClick={() => {
              setSent(null);
              // The button goes with the panel; without this, focus falls to the page body.
              linkRef.current?.focus();
            }}
            aria-label="Dismiss"
            className="text-ink-muted hover:bg-surface-muted hover:text-ink -m-1 shrink-0 rounded p-1"
          >
            <X size={14} aria-hidden="true" />
          </button>
        </div>
      ) : null}
      <span role="status" className="sr-only">
        {copy === "copied"
          ? "Report copied to the clipboard"
          : copy === "failed"
            ? "The report could not be copied"
            : sent && address
              ? "If your email did not open, you can copy the report instead."
              : ""}
      </span>
    </div>
  );
}
