import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { useRef } from "react";

import { product } from "~/config/product";
import {
  captureSelection,
  pageAddress,
  ReportIssueLink,
} from "../ReportIssueLink";

const report = {
  controlId: "AC-02(01)",
  controlName: "Automated System Account Management",
  oscalId: "ac-2.1",
  catalogVersion: "Example Catalog 1.0",
  location: "Control modal, (01) tab",
};

/** The link inside a dialog-like scope, with a labelled section and text outside it. */
function Harness() {
  const scope = useRef<HTMLDivElement>(null);
  return (
    <>
      <p data-testid="outside">Text on the page behind the dialog.</p>
      <div ref={scope}>
        <div data-report-section="Statement">
          <p data-testid="statement">Manage system accounts automatically.</p>
        </div>
        <p data-testid="unlabelled">Text in no section.</p>
        <ReportIssueLink report={report} scope={scope} />
      </div>
    </>
  );
}

function select(el: HTMLElement) {
  const range = document.createRange();
  range.selectNodeContents(el);
  const sel = window.getSelection()!;
  sel.removeAllRanges();
  sel.addRange(range);
}

/** The decoded report in the link's current address (the `body`, or the issue form field
 *  the line names), its line breaks as LF whichever kind of destination this line uses. */
function bodyOf(link: HTMLElement): string {
  const href = link.getAttribute("href")!;
  return new URLSearchParams(href.slice(href.indexOf("?") + 1))
    .get(product.reportIssue.field ?? "body")!
    .replace(/\r\n/g, "\n");
}

/** Whether the report quotes `text` under `heading`, in whichever form this line quotes it:
 *  in quotation marks in an email, in a fenced block on an issue form. */
function quotes(body: string, heading: string, text: string): boolean {
  return (
    body.includes(`${heading}\n"${text}"`) ||
    body.includes(`${heading}\n\`\`\`\n${text}\n\`\`\``)
  );
}

// A mailto navigation is not something jsdom can follow; stop it after React's handler ran.
const stopNavigation = (e: Event) => e.preventDefault();
beforeEach(() => document.addEventListener("click", stopNavigation));
afterEach(() => {
  document.removeEventListener("click", stopNavigation);
  window.getSelection()?.removeAllRanges();
});

describe("ReportIssueLink", () => {
  it("renders the product's label and a link to its destination", () => {
    render(<Harness />);
    const link = screen.getByRole("link", {
      // A link that opens a new tab says so after its label.
      name: (name) => name.startsWith(product.reportIssue.linkLabel),
    });
    expect(
      link.getAttribute("href")!.startsWith(product.reportIssue.destination),
    ).toBe(true);
    expect(link).toHaveAttribute("title", product.reportIssue.linkHint);
  });

  it("prefills the control, its OSCAL ID, its kind, the version and the location", () => {
    render(<Harness />);
    const body = bodyOf(screen.getByRole("link"));
    expect(body).toContain(
      "Control: AC-02(01) Automated System Account Management",
    );
    expect(body).toContain("OSCAL ID: ac-2.1");
    expect(body).toContain("Type: Enhancement (01) of AC-02");
    expect(body).toContain("Catalog version: Example Catalog 1.0");
    expect(body).toContain("Where: Control modal, (01) tab");
  });

  it("adds the page and the selection, with its section, on click", () => {
    render(<Harness />);
    const link = screen.getByRole("link");
    select(screen.getByTestId("statement"));
    fireEvent.click(link);
    const body = bodyOf(link);
    expect(body).toContain(
      `Page: ${pageAddress(product.reportIssue.destination)}`,
    );
    expect(
      quotes(
        body,
        "Selected text (Statement):",
        "Manage system accounts automatically.",
      ),
    ).toBe(true);
  });

  it("gives the page's path and open tab, and leaves the filters and search out", () => {
    const before = window.location.href;
    window.history.pushState(
      null,
      "",
      `/control/AC-02?pillar=IDENTITY&q=${"long search ".repeat(50)}&enh=01`,
    );
    try {
      render(<Harness />);
      const link = screen.getByRole("link");
      fireEvent.click(link);
      const host = product.reportIssue.destination.startsWith("mailto:")
        ? window.location.origin
        : "";
      expect(bodyOf(link).split("\n")).toContain(
        `Page: ${host}/control/AC-02?enh=01`,
      );
      expect(bodyOf(link)).not.toContain("long search");
    } finally {
      window.history.pushState(null, "", before);
    }
  });

  it("names the host in an email, and leaves it out of a public issue form", () => {
    const before = window.location.href;
    window.history.pushState(null, "", "/control/AC-02?q=search&enh=01");
    try {
      expect(pageAddress("mailto:team@example.gov")).toBe(
        `${window.location.origin}/control/AC-02?enh=01`,
      );
      expect(
        pageAddress(
          "https://github.com/example/repo/issues/new?template=x.yml",
        ),
      ).toBe("/control/AC-02?enh=01");
    } finally {
      window.history.pushState(null, "", before);
    }
  });

  it("uses the selection taken on pointer-down when the press cleared it", () => {
    render(<Harness />);
    const link = screen.getByRole("link");
    select(screen.getByTestId("statement"));
    fireEvent.pointerDown(link);
    // What a browser does between pressing a link and its click.
    window.getSelection()!.removeAllRanges();
    // A pointer's click counts one click; a keyboard's counts none.
    fireEvent.click(link, { detail: 1 });
    expect(bodyOf(link)).toContain("Manage system accounts automatically.");
  });

  it.each([
    ["dragged off the link", () => undefined],
    ["a right-click", (l: HTMLElement) => fireEvent.contextMenu(l)],
    [
      "a middle-click",
      (l: HTMLElement) =>
        fireEvent(l, new MouseEvent("auxclick", { bubbles: true, button: 1 })),
    ],
    ["a cancelled press", (l: HTMLElement) => fireEvent.pointerCancel(l)],
  ])(
    "does not quote a press that made no click (%s) on a later keyboard activation",
    (_, endPress) => {
      render(<Harness />);
      const link = screen.getByRole("link");
      select(screen.getByTestId("statement"));
      fireEvent.pointerDown(link);
      endPress(link);
      window.getSelection()!.removeAllRanges();
      // Enter on the focused link: a click that counts no clicks.
      fireEvent.click(link, { detail: 0 });
      expect(bodyOf(link)).not.toContain("Selected text");
    },
  );

  it("puts the rendered address back after the click, so a later copied link carries no old selection", async () => {
    render(<Harness />);
    const link = screen.getByRole("link");
    const rendered = link.getAttribute("href");
    select(screen.getByTestId("statement"));
    fireEvent.click(link);
    expect(bodyOf(link)).toContain("Selected text");
    await act(() => new Promise((r) => setTimeout(r, 0)));
    expect(link.getAttribute("href")).toBe(rendered);
  });

  it("still opens the report, without the quote, when the selection cannot be encoded", () => {
    render(<Harness />);
    const link = screen.getByRole("link");
    const lone = document.createElement("p");
    lone.textContent = "broken \uD83D text";
    screen.getByTestId("unlabelled").appendChild(lone);
    select(lone);
    expect(() => fireEvent.click(link)).not.toThrow();
    expect(bodyOf(link)).toContain("Control: AC-02(01)");
    expect(bodyOf(link)).not.toContain("Selected text");
  });

  it("does not reuse a pointer-down selection on a later click", () => {
    render(<Harness />);
    const link = screen.getByRole("link");
    select(screen.getByTestId("statement"));
    fireEvent.pointerDown(link);
    fireEvent.click(link, { detail: 1 });
    window.getSelection()!.removeAllRanges();
    fireEvent.click(link, { detail: 1 });
    expect(bodyOf(link)).not.toContain("Selected text");
  });

  it("ignores a selection outside its scope", () => {
    render(<Harness />);
    const link = screen.getByRole("link");
    select(screen.getByTestId("outside"));
    fireEvent.click(link);
    expect(bodyOf(link)).not.toContain("Selected text");
  });

  it("quotes a selection in no section without naming one", () => {
    render(<Harness />);
    const link = screen.getByRole("link");
    select(screen.getByTestId("unlabelled"));
    fireEvent.click(link);
    expect(quotes(bodyOf(link), "Selected text:", "Text in no section.")).toBe(
      true,
    );
  });
});

describe("ReportIssueLink — its label follows the selection", () => {
  /** Select an element's text and tell the page, as a browser does. */
  const selectAndAnnounce = (el: HTMLElement) =>
    act(() => {
      select(el);
      document.dispatchEvent(new Event("selectionchange"));
    });

  it("says the selected text will be quoted while text in its scope is selected", () => {
    render(<Harness />);
    const link = screen.getByRole("link");
    expect(link).toHaveTextContent(product.reportIssue.linkLabel);
    selectAndAnnounce(screen.getByTestId("statement"));
    expect(link).toHaveTextContent(product.reportIssue.selectionLabel);
    expect(link).toHaveAccessibleName(
      new RegExp(`^${product.reportIssue.selectionLabel}, AC-02\\(01\\)`),
    );
  });

  it("goes back when the selection is cleared", () => {
    render(<Harness />);
    const link = screen.getByRole("link");
    selectAndAnnounce(screen.getByTestId("statement"));
    act(() => {
      window.getSelection()!.removeAllRanges();
      document.dispatchEvent(new Event("selectionchange"));
    });
    expect(link).toHaveTextContent(product.reportIssue.linkLabel);
  });

  it("ignores a selection outside its scope", () => {
    render(<Harness />);
    selectAndAnnounce(screen.getByTestId("outside"));
    expect(screen.getByRole("link")).toHaveTextContent(
      product.reportIssue.linkLabel,
    );
  });

  it("keeps its label while the link is pressed, though the press clears the selection", () => {
    vi.useFakeTimers();
    try {
      render(<Harness />);
      const link = screen.getByRole("link");
      selectAndAnnounce(screen.getByTestId("statement"));
      fireEvent.pointerDown(link);
      act(() => {
        window.getSelection()!.removeAllRanges();
        document.dispatchEvent(new Event("selectionchange"));
      });
      expect(link).toHaveTextContent(product.reportIssue.selectionLabel);
      fireEvent.pointerUp(link);
      fireEvent.click(link, { detail: 1 });
      act(() => {
        vi.runAllTimers();
      });
      expect(link).toHaveTextContent(product.reportIssue.linkLabel);
    } finally {
      vi.useRealTimers();
    }
  });
});

describe("captureSelection", () => {
  it("returns nothing without a scope or a selection", () => {
    render(<Harness />);
    expect(captureSelection(null)).toBeNull();
    expect(captureSelection(document.body)).toBeNull();
  });

  it("returns nothing for a selection of only whitespace", () => {
    const el = document.createElement("p");
    el.textContent = "   ";
    document.body.appendChild(el);
    select(el);
    expect(captureSelection(document.body)).toBeNull();
    el.remove();
  });

  it("ignores a selection that starts or ends in the link's own pieces", () => {
    render(<Harness />);
    const own = document.querySelector<HTMLElement>("[data-report-ignore]")!;
    select(own);
    expect(captureSelection(document.body)).toBeNull();
  });

  it("reads a selection that runs across the link without the link's text", () => {
    render(<Harness />);
    const range = document.createRange();
    range.setStartBefore(screen.getByTestId("unlabelled"));
    // End in a node after the link, so the range runs across it.
    const after = document.createElement("p");
    after.textContent = "After the link.";
    document.querySelector("[data-report-ignore]")!.after(after);
    range.setEndAfter(after);
    window.getSelection()!.removeAllRanges();
    window.getSelection()!.addRange(range);
    const captured = captureSelection(document.body);
    expect(captured?.text).toMatch(/^Text in no section\.\s*After the link\.$/);
    expect(captured?.text).not.toContain(product.reportIssue.linkLabel);
    after.remove();
  });

  it("finds the section from a selection inside a text node", () => {
    render(<Harness />);
    const text = screen.getByTestId("statement").firstChild!;
    const range = document.createRange();
    range.setStart(text, 0);
    range.setEnd(text, 6);
    window.getSelection()!.addRange(range);
    expect(captureSelection(document.body)).toEqual({
      text: "Manage",
      section: "Statement",
    });
  });
});
