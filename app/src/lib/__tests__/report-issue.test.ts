import { describe, expect, it } from "vitest";

import {
  clipSelection,
  controlKind,
  mailAddress,
  MAX_HREF,
  MAX_SELECTION,
  reportBody,
  reportHref,
  reportSubject,
  reportText,
  type ReportContext,
  type ReportDestination,
} from "../report-issue";

const mail: ReportDestination = {
  destination: "mailto:team@example.gov",
  subjectPrefix: "[Report]",
};
const form: ReportDestination = {
  destination: "https://github.com/example/repo/issues/new",
  subjectPrefix: "[Report]",
};

const base: ReportContext = {
  controlId: "AC-02",
  controlName: "Account Management",
  oscalId: "ac-2",
  catalogVersion: "Example Catalog 1.0",
  location: "Control modal, base tab",
};

/** The decoded query parameters of a built link. */
function params(href: string): URLSearchParams {
  return new URLSearchParams(href.slice(href.indexOf("?") + 1));
}

describe("controlKind", () => {
  it("calls a control without an enhancement number a base control", () => {
    expect(controlKind("AC-02")).toBe("Base control");
  });

  it("names an enhancement's number and its base", () => {
    expect(controlKind("AC-02(01)")).toBe("Enhancement (01) of AC-02");
  });
});

describe("clipSelection", () => {
  it("collapses whitespace runs and trims", () => {
    expect(clipSelection("  a\n\n b\t c  ")).toBe("a b c");
  });

  it("leaves text at the limit whole", () => {
    const text = "x".repeat(MAX_SELECTION);
    expect(clipSelection(text)).toBe(text);
  });

  it("cuts longer text to the limit and marks the cut", () => {
    const clipped = clipSelection("x".repeat(MAX_SELECTION + 50));
    expect(clipped).toBe(`${"x".repeat(MAX_SELECTION)}…`);
  });

  it("never splits a character made of two UTF-16 units", () => {
    // Each emoji is a surrogate pair; a cut by UTF-16 unit would leave half of one.
    const clipped = clipSelection("😀".repeat(10), 3);
    expect(clipped).toBe("😀😀😀…");
  });
});

describe("reportSubject", () => {
  it("leads with the line's prefix, then the catalog version, then the control", () => {
    expect(reportSubject(base, mail)).toBe(
      "[Report] Example Catalog 1.0 · AC-02 Account Management",
    );
  });
});

describe("reportBody", () => {
  it("puts the reader's description first and the control's details under it", () => {
    const lines = reportBody(base).split("\n");
    expect(lines[0]).toBe("What looks wrong?");
    expect(lines).toEqual(
      expect.arrayContaining([
        "Control: AC-02 Account Management",
        "OSCAL ID: ac-2",
        "Type: Base control",
        "Catalog version: Example Catalog 1.0",
        "Where: Control modal, base tab",
      ]),
    );
  });

  it("gives the database row id, and says when it is not known", () => {
    expect(reportBody({ ...base, rowId: "ctrl_ac-02_v10" })).toContain(
      "Database ID: ctrl_ac-02_v10",
    );
    expect(reportBody(base)).toContain("Database ID: unknown");
  });

  it("says when the OSCAL ID is not known", () => {
    expect(reportBody({ ...base, oscalId: null })).toContain(
      "OSCAL ID: unknown",
    );
  });

  it("gives the page, and quotes a selection with its section", () => {
    const body = reportBody({
      ...base,
      page: "https://example.gov/control/AC-02",
      selectedText: "The organization  manages\naccounts.",
      selectedSection: "Statement",
    });
    expect(body).toContain("Page: https://example.gov/control/AC-02");
    expect(body).toContain(
      'Selected text (Statement):\n"The organization manages accounts."',
    );
  });

  it("quotes a selection outside any section without naming one", () => {
    expect(reportBody({ ...base, selectedText: "accounts" })).toContain(
      'Selected text:\n"accounts"',
    );
  });

  it("leaves out an empty selection", () => {
    expect(reportBody({ ...base, selectedText: "   " })).not.toContain(
      "Selected text",
    );
  });

  it("joins lines with the newline it is given", () => {
    const crlf = reportBody(base, { newline: "\r\n" });
    expect(crlf).toContain("Control: AC-02");
    expect(crlf.split("\r\n")[0]).toBe("What looks wrong?");
  });

  it("divides the question from the details with a line Markdown cannot read as a heading", () => {
    // Hyphens under a line of text make that text a heading in Markdown.
    const lines = reportBody(base).split("\n");
    expect(lines).toContain("___");
    expect(lines).not.toContain("----");
  });

  it("says a control's status when it has one worth saying", () => {
    expect(reportBody({ ...base, status: "Withdrawn" })).toContain(
      "Type: Base control\nStatus: Withdrawn\n",
    );
    expect(reportBody(base)).not.toContain("Status:");
  });

  it("leaves the question out when the form asks it itself", () => {
    const body = reportBody(base, { prompt: false });
    expect(body.split("\n")[0]).toBe("Control: AC-02 Account Management");
    expect(body).not.toContain("What looks wrong?");
  });

  it("fences a quote in Markdown, so it neither links an issue nor mentions anyone", () => {
    // Split so the export's citation check does not read it as one of this repo's issues.
    const quote = "See #" + "12, ask @someone";
    const body = reportBody(
      { ...base, selectedText: quote },
      { markdown: true },
    );
    expect(body).toContain("Selected text:\n```\n" + quote + "\n```");
  });

  it("uses a fence longer than any backticks in the quote", () => {
    const body = reportBody(
      { ...base, selectedText: "a ``` b" },
      { markdown: true },
    );
    expect(body).toContain("Selected text:\n````\na ``` b\n````");
  });
});

describe("reportHref", () => {
  it("builds a mail link with the subject and a CRLF body, percent-encoded", () => {
    const href = reportHref(base, mail);
    expect(href.startsWith("mailto:team@example.gov?subject=")).toBe(true);
    // Spaces are %20, never "+", which mail clients show literally.
    expect(href).not.toContain("+");
    expect(href).toContain("%0D%0A");
    const p = params(href);
    expect(p.get("subject")).toBe(
      "[Report] Example Catalog 1.0 · AC-02 Account Management",
    );
    expect(p.get("body")).toBe(reportBody(base, { newline: "\r\n" }));
  });

  it("adds to a mail address that already carries a query", () => {
    const href = reportHref(base, {
      ...mail,
      destination: "mailto:team@example.gov?cc=lead@example.gov",
    });
    expect(href).toContain("?cc=lead@example.gov&subject=");
    expect(params(href).get("cc")).toBe("lead@example.gov");
  });

  it("builds an issue form link with a title and an LF body", () => {
    const href = reportHref(base, form);
    expect(href.startsWith(`${form.destination}?title=`)).toBe(true);
    const p = params(href);
    expect(p.get("title")).toBe(
      "[Report] Example Catalog 1.0 · AC-02 Account Management",
    );
    expect(p.get("body")).toBe(reportBody(base, { markdown: true }));
  });

  it("fills an issue form's field by its id, without the question the form asks", () => {
    const href = reportHref(
      { ...base, selectedText: "accounts" },
      {
        ...form,
        destination: `${form.destination}?template=report.yml`,
        field: "details",
      },
    );
    const p = params(href);
    expect(p.get("template")).toBe("report.yml");
    expect(p.get("body")).toBeNull();
    expect(p.get("details")).toBe(
      reportBody(
        { ...base, selectedText: "accounts" },
        { markdown: true, prompt: false },
      ),
    );
  });

  it("adds to a form address that already carries a query", () => {
    const href = reportHref(base, {
      ...form,
      destination: `${form.destination}?template=report.yml`,
    });
    expect(href).toContain("?template=report.yml&title=");
    expect(params(href).get("template")).toBe("report.yml");
  });

  it("encodes characters that would end a parameter early", () => {
    const href = reportHref(
      { ...base, selectedText: "a & b = c ? d # e" },
      mail,
    );
    expect(params(href).get("body")).toContain('"a & b = c ? d # e"');
  });

  it("keeps a long selection within the link budget and keeps the identifiers", () => {
    // Characters that encode to nine bytes each push the link far past the budget.
    const href = reportHref(
      { ...base, selectedText: "€".repeat(MAX_SELECTION) },
      mail,
    );
    expect(href.length).toBeLessThanOrEqual(MAX_HREF);
    const body = params(href).get("body")!;
    expect(body).toContain("OSCAL ID: ac-2");
    expect(body).toContain("Catalog version: Example Catalog 1.0");
    expect(body).toMatch(/Selected text:\r\n"€+…"/);
  });

  it("drops the page line, and keeps the quote, when the page alone overflows", () => {
    // A page address that leaves no room for any quote.
    const href = reportHref(
      {
        ...base,
        page: `https://example.gov/?q=${"x".repeat(MAX_HREF)}`,
        selectedText: "accounts",
      },
      mail,
    );
    expect(href.length).toBeLessThanOrEqual(MAX_HREF);
    const body = params(href).get("body")!;
    expect(body).not.toContain("Page:");
    expect(body).toContain('"accounts"');
    expect(body).toContain("OSCAL ID: ac-2");
  });

  it("stays within the budget with a page address whose escapes double inside the body", () => {
    // Each %20 in the page becomes %2520 in the link.
    const href = reportHref(
      {
        ...base,
        page: `https://example.gov/control/AC-02?q=${encodeURIComponent("account review ".repeat(40))}`,
        selectedText: "accounts",
      },
      mail,
    );
    expect(href.length).toBeLessThanOrEqual(MAX_HREF);
    expect(params(href).get("body")).toContain('"accounts"');
  });

  it("leaves a selection that fits untouched", () => {
    const href = reportHref({ ...base, selectedText: "accounts" }, mail);
    expect(params(href).get("body")).toContain('"accounts"');
  });
});

describe("mailAddress", () => {
  it("reads the address out of a mail destination", () => {
    expect(mailAddress(mail)).toBe("team@example.gov");
  });

  it("drops any query a mail destination carries, and decodes the address", () => {
    expect(
      mailAddress({
        ...mail,
        destination: "mailto:team%2Bdr@example.gov?cc=x",
      }),
    ).toBe("team+dr@example.gov");
  });

  it("gives nothing for an issue form", () => {
    expect(mailAddress(form)).toBeNull();
  });
});

describe("reportText", () => {
  it("gives the address, the subject and the body, as an email would carry them", () => {
    const text = reportText({ ...base, selectedText: "accounts" }, mail);
    expect(text).toBe(
      [
        "To: team@example.gov",
        "Subject: [Report] Example Catalog 1.0 · AC-02 Account Management",
        "",
        reportBody({ ...base, selectedText: "accounts" }),
      ].join("\n"),
    );
  });

  it("names no address for an issue form", () => {
    expect(reportText(base, form).startsWith("Subject: ")).toBe(true);
  });

  it("keeps a selection the link would have had to cut", () => {
    const selectedText = "€".repeat(MAX_SELECTION);
    expect(reportText({ ...base, selectedText }, mail)).toContain(
      `"${selectedText}"`,
    );
  });
});
