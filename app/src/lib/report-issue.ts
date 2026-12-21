import { splitControlId } from "./control-id";

/**
 * The prefilled report behind "Suggest a correction".
 *
 * The app sends nothing itself: the link opens the reader's own mail client or issue
 * form with the report filled in, and a person on the team turns it into a ticket. Each
 * line names where reports go in its product file; this module builds the link for
 * either kind of destination. Pure; covered by report-issue.test.ts.
 */

/** What the app knows about the control a report is about. */
export interface ReportContext {
  /** The control as the catalog numbers it, e.g. "AC-02" or "AC-02(01)". */
  controlId: string;
  controlName: string;
  /** The OSCAL identifier, e.g. "ac-2.1": the same in every catalog version. */
  oscalId: string | null;
  /** The control's database row id, e.g. "ctrl_ac-02_01__v52": one version's row. */
  rowId?: string | null;
  catalogVersion: string;
  /** The control's catalog status when it is worth saying, e.g. "Withdrawn"; else null. */
  status?: string | null;
  /** Where in the app the reader was, e.g. "Control modal, (01) tab". */
  location: string;
  /** The page's address when the link was used. */
  page?: string | null;
  /** The text the reader had selected, if any. */
  selectedText?: string | null;
  /** The labelled section the selection sits in, if it sits in one. */
  selectedSection?: string | null;
}

/** Where a line sends reports: a `mailto:` address or an `https:` new-issue form. */
export interface ReportDestination {
  destination: string;
  subjectPrefix: string;
  /**
   * For an issue form: the id of the form field the report fills. A GitHub issue form
   * ignores `body` and fills fields only by id, and the form asks what looks wrong in a
   * field of its own, so the report carries only the control's details. Omitted, the
   * report goes in `body`, with the question first.
   */
  field?: string;
}

/** How a report's text is laid out for where it goes. */
export interface BodyStyle {
  /** The line break: CRLF in a mailto body (RFC 6068), LF elsewhere. */
  newline?: string;
  /** Markdown, as a GitHub issue renders it: the quote goes in a fenced block, so a
   *  `#` and a number, or an `@name`, in the selected text neither links an issue nor
   *  notifies anyone. */
  markdown?: boolean;
  /** Whether the report opens with "What looks wrong?" and room to answer it. */
  prompt?: boolean;
}

/** The most selected text a report quotes. */
export const MAX_SELECTION = 500;

/**
 * The longest link the report builds. Mail clients cut `mailto:` links well before
 * browsers do (Outlook around 2,000 characters), and an issue form's address has its own
 * limit, so one budget serves both. Only the quoted selection shrinks to meet it.
 */
export const MAX_HREF = 2000;

/** Whitespace runs collapsed, then cut to `max` characters with an ellipsis. Cuts by code
 *  point, so a cut never splits a surrogate pair into an invalid character. */
export function clipSelection(text: string, max = MAX_SELECTION): string {
  const flat = text.replace(/\s+/g, " ").trim();
  const chars = Array.from(flat);
  return chars.length > max
    ? `${chars.slice(0, max).join("").trimEnd()}…`
    : flat;
}

/** "Base control", or "Enhancement (01) of AC-02". */
export function controlKind(controlId: string): string {
  const { base, enhancement } = splitControlId(controlId);
  return enhancement === null
    ? "Base control"
    : `Enhancement (${enhancement}) of ${base}`;
}

/**
 * "[prefix] <catalog version> · <control> <name>". The version leads, so reports on the
 * same control in different catalog versions stay apart (a mail client threads by
 * subject), and the team can track one ticket per version.
 */
export function reportSubject(
  ctx: ReportContext,
  dest: ReportDestination,
): string {
  return `${dest.subjectPrefix} ${ctx.catalogVersion} · ${ctx.controlId} ${ctx.controlName}`;
}

/** A code fence longer than any run of backticks in `text`, so the text cannot close it. */
function fenceFor(text: string): string {
  const longest = Math.max(
    0,
    ...(text.match(/`+/g) ?? []).map((r) => r.length),
  );
  return "`".repeat(Math.max(3, longest + 1));
}

/**
 * The report's text, with the reader's own description first, where the cursor lands.
 * The divider is underscores, not hyphens: in Markdown a line of hyphens under text turns
 * that text into a heading, so a reader who typed right above it would get one.
 */
export function reportBody(
  ctx: ReportContext,
  { newline = "\n", markdown = false, prompt = true }: BodyStyle = {},
): string {
  const lines = prompt ? ["What looks wrong?", "", "", "", "___"] : [];
  lines.push(
    `Control: ${ctx.controlId} ${ctx.controlName}`,
    `OSCAL ID: ${ctx.oscalId ?? "unknown"}`,
    `Database ID: ${ctx.rowId ?? "unknown"}`,
    `Type: ${controlKind(ctx.controlId)}`,
  );
  if (ctx.status) lines.push(`Status: ${ctx.status}`);
  lines.push(
    `Catalog version: ${ctx.catalogVersion}`,
    `Where: ${ctx.location}`,
  );
  if (ctx.page) lines.push(`Page: ${ctx.page}`);
  const quoted = ctx.selectedText ? clipSelection(ctx.selectedText) : "";
  if (quoted) {
    const fence = fenceFor(quoted);
    lines.push(
      ctx.selectedSection
        ? `Selected text (${ctx.selectedSection}):`
        : "Selected text:",
      ...(markdown ? [fence, quoted, fence] : [`"${quoted}"`]),
    );
  }
  return lines.join(newline);
}

/** The address a `mailto:` destination writes to; null for an issue form. */
export function mailAddress(dest: ReportDestination): string | null {
  if (!dest.destination.startsWith("mailto:")) return null;
  return decodeURIComponent(
    dest.destination.slice("mailto:".length).split("?")[0]!,
  );
}

/**
 * The whole report as text to paste into an email, for a reader whose computer opens
 * nothing for a mail link. Not bound by MAX_HREF: nothing carries it in an address.
 */
export function reportText(
  ctx: ReportContext,
  dest: ReportDestination,
): string {
  const to = mailAddress(dest);
  return [
    ...(to ? [`To: ${to}`] : []),
    `Subject: ${reportSubject(ctx, dest)}`,
    "",
    reportBody(ctx),
  ].join("\n");
}

function hrefFor(ctx: ReportContext, dest: ReportDestination): string {
  const subject = encodeURIComponent(reportSubject(ctx, dest));
  const join = dest.destination.includes("?") ? "&" : "?";
  if (dest.destination.startsWith("mailto:")) {
    // RFC 6068: line breaks in a mailto body are CRLF, percent-encoded.
    const body = encodeURIComponent(reportBody(ctx, { newline: "\r\n" }));
    return `${dest.destination}${join}subject=${subject}&body=${body}`;
  }
  const body = encodeURIComponent(
    reportBody(ctx, { markdown: true, prompt: !dest.field }),
  );
  return `${dest.destination}${join}title=${subject}&${dest.field ?? "body"}=${body}`;
}

/** The link, with the selection cut shorter, then dropped, until it fits MAX_HREF. */
function fitSelection(ctx: ReportContext, dest: ReportDestination): string {
  let href = hrefFor(ctx, dest);
  let selection = ctx.selectedText ? clipSelection(ctx.selectedText) : "";
  while (href.length > MAX_HREF && selection) {
    // Each character can encode to as many as twelve, so shrink in proportion to the
    // overflow rather than one character at a time.
    const chars = Array.from(selection.replace(/…$/, ""));
    const keep = Math.floor(chars.length * (MAX_HREF / href.length) * 0.9);
    selection = keep >= 20 ? `${chars.slice(0, keep).join("").trimEnd()}…` : "";
    href = hrefFor({ ...ctx, selectedText: selection || null }, dest);
  }
  return href;
}

/**
 * The link that opens a prefilled report. A selection that would take the link past
 * MAX_HREF is cut shorter, then dropped; if the link still does not fit, the page line goes
 * and the selection gets another try without it. The control's identifiers are never cut.
 * The page is encoded twice over inside the body, so a long address (a search left in it)
 * can fill the budget alone, and a link a mail client cuts breaks mid-escape.
 */
export function reportHref(
  ctx: ReportContext,
  dest: ReportDestination,
): string {
  const href = fitSelection(ctx, dest);
  return href.length > MAX_HREF && ctx.page
    ? fitSelection({ ...ctx, page: null }, dest)
    : href;
}
