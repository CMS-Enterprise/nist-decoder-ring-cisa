/**
 * What counts as catalog vocabulary, defined once.
 *
 * Three tests asserted this independently and had already drifted apart: two matched
 * case-sensitively and one did not. A term added to one copy and not the others is a term
 * nothing catches, and a gate that is quietly narrower than its siblings reads as
 * coverage it does not have. One definition removes that failure mode rather than
 * documenting it.
 *
 * The app's tests and the server's catalog boundary both read this one list, so what the
 * tests ban and what the server refuses to serve cannot drift into lists that merely
 * overlap.
 */

/**
 * Organisations, products and hosts this repository must never name. This array and the
 * boundary tests' ban patterns are the declared allowlist: they have to name what they ban.
 *
 * Each term is matched as a whole word, so a plural or a run-together spelling is a
 * different word and is listed on its own: `ADOs` is not caught by `ADO`, nor `CMSCloud`
 * by `CMS`. `IDM`, `SLS` and the gold images are one organisation's internal systems and
 * platform, which earlier guidance text named.
 */
export const CATALOG_MARKERS = [
  "CMS Cloud",
  "CMSCloud",
  "CloudTamer",
  "CyberGeek",
  "IS2P2",
  "cms.gov",
  "CMS",
  "ADO",
  "ADOs",
  "HVA",
  "ARS",
  "Kion",
  "IDM",
  "SLS",
  "Gold Image",
  "Gold Images",
] as const;

/**
 * The one place a marker may appear in a committed file: the public repository's own
 * address. It lives in the `CMS-Enterprise` GitHub organisation, so the issue form readers
 * report mapping problems to carries "CMS" in its path. Only that repository's address
 * passes; the term stays banned everywhere else, the organisation's name on its own
 * included. The exception is for the file sweeps alone (`offendingLines`): the server's
 * catalog boundary and the checks on rendered text use `CATALOG_VOCABULARY`, which has
 * none, since nothing the app serves or shows as text needs it.
 */
const ALLOWED_AFTER: Partial<Record<(typeof CATALOG_MARKERS)[number], string>> =
  {
    CMS: "-Enterprise/nist-decoder-ring-cisa",
  };

const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * Word-boundary a term unless it carries punctuation of its own. `cms.gov` is a host, and
 * bounding its right edge would stop it matching inside a URL path; every other term is a
 * word, so "regenerated" must not match ADO and "CMSish" must not match CMS.
 */
function pattern(
  term: (typeof CATALOG_MARKERS)[number],
  withException: boolean,
): string {
  const escaped = escape(term);
  const bounded = /^[\w ]+$/.test(term) ? `\\b${escaped}\\b` : escaped;
  const allowed = withException ? ALLOWED_AFTER[term] : undefined;
  // The address must end there: "nist-decoder-ring-cisa-fork" is another repository.
  return allowed ? `${bounded}(?!${escape(allowed)}(?![\\w-]))` : bounded;
}

/**
 * Case-insensitive. These name organisations and products, and a name does not stop
 * being one when someone writes it uncapitalised.
 */
export const CATALOG_VOCABULARY = new RegExp(
  CATALOG_MARKERS.map((t) => pattern(t, false)).join("|"),
  "i",
);

/** The same terms, letting the public repository's own address through: for committed files. */
export const SOURCE_VOCABULARY = new RegExp(
  CATALOG_MARKERS.map((t) => pattern(t, true)).join("|"),
  "i",
);

/**
 * The lines of a file that carry catalog vocabulary, as `line  content` for a report.
 *
 * Comments count. A comment is committed, read and searched like any other line, and
 * the sweep used to skip them, which is how a module whose only mentions were comments
 * passed a gate that existed to notice it.
 */
export function offendingLines(text: string): string[] {
  const out: string[] = [];
  for (const [i, line] of text.split("\n").entries()) {
    if (SOURCE_VOCABULARY.test(line)) out.push(`${i + 1}  ${line.trim()}`);
  }
  return out;
}
