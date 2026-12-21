/**
 * The copy fallback under a mail link. The destination is the product's, so it is mocked
 * here: these tests hold on every line, whichever kind of destination it uses.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { useRef } from "react";
import type * as ProductModule from "~/config/product";

const dest = vi.hoisted(() => ({
  destination: "mailto:team@example.gov",
}));

vi.mock("~/config/product", async (importActual) => {
  const actual = await importActual<typeof ProductModule>();
  return {
    product: {
      ...actual.product,
      reportIssue: {
        ...actual.product.reportIssue,
        get destination() {
          return dest.destination;
        },
      },
    },
  };
});

import { ReportIssueLink } from "../ReportIssueLink";

const report = {
  controlId: "AC-02",
  controlName: "Account Management",
  oscalId: "ac-2",
  catalogVersion: "Example Catalog 1.0",
  location: "Control modal, base tab",
};

function Harness() {
  const scope = useRef<HTMLDivElement>(null);
  return (
    <div ref={scope}>
      <p data-testid="statement">Manage system accounts.</p>
      <ReportIssueLink report={report} scope={scope} />
    </div>
  );
}

const stopNavigation = (e: Event) => e.preventDefault();
let writeText: ReturnType<typeof vi.fn>;

beforeEach(() => {
  dest.destination = "mailto:team@example.gov";
  document.addEventListener("click", stopNavigation);
  writeText = vi.fn().mockResolvedValue(undefined);
  vi.stubGlobal("navigator", { ...navigator, clipboard: { writeText } });
});
afterEach(() => {
  document.removeEventListener("click", stopNavigation);
  window.getSelection()?.removeAllRanges();
  vi.unstubAllGlobals();
});

const fallback = () => document.querySelector("[data-report-fallback]");

describe("ReportIssueLink — copy fallback", () => {
  it("offers nothing until the mail link is used", () => {
    render(<Harness />);
    expect(fallback()).toBeNull();
  });

  it("offers the report to copy, with the address, once the mail link is used", () => {
    render(<Harness />);
    fireEvent.click(screen.getByRole("link"));
    expect(fallback()).toHaveTextContent(
      "Email didn't open? Copy the report and send it to team@example.gov.",
    );
  });

  it("copies the report as sent, selection included, and says so", async () => {
    render(<Harness />);
    const range = document.createRange();
    range.selectNodeContents(screen.getByTestId("statement"));
    window.getSelection()!.addRange(range);
    fireEvent.click(screen.getByRole("link"));
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /copy the report/i }));
    });
    const text = writeText.mock.calls[0]![0] as string;
    expect(text.split("\n").slice(0, 2)).toEqual([
      "To: team@example.gov",
      "Subject: [Decoder Ring report] Example Catalog 1.0 · AC-02 Account Management",
    ]);
    expect(text).toContain('"Manage system accounts."');
    expect(
      screen.getByRole("button", { name: /report copied/i }),
    ).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent(
      "Report copied to the clipboard",
    );
  });

  it("falls back to a selected textarea when the clipboard API refuses", async () => {
    writeText.mockRejectedValue(new Error("not allowed"));
    const exec = vi.fn().mockReturnValue(true);
    document.execCommand = exec;
    render(<Harness />);
    fireEvent.click(screen.getByRole("link"));
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /copy the report/i }));
    });
    expect(exec).toHaveBeenCalledWith("copy");
    expect(document.querySelector("textarea")).toBeNull();
    expect(
      screen.getByRole("button", { name: /report copied/i }),
    ).toBeInTheDocument();
  });

  it("copies from a textarea inside the panel, and gives focus back to the copy button", async () => {
    writeText.mockRejectedValue(new Error("not allowed"));
    let host = null as Element | null;
    let focused = null as Element | null;
    document.execCommand = vi.fn(() => {
      const area = document.querySelector("textarea")!;
      host = area.parentElement;
      focused = document.activeElement;
      expect(area.readOnly).toBe(true);
      expect(area).toHaveAttribute("aria-hidden", "true");
      return true;
    });
    render(<Harness />);
    fireEvent.click(screen.getByRole("link"));
    const button = screen.getByRole("button", { name: /copy the report/i });
    button.focus();
    await act(async () => {
      fireEvent.click(button);
    });
    // Inside the dialog, not on the page body, which the dialog makes inert.
    expect(host).toBe(fallback());
    expect(focused?.tagName).toBe("TEXTAREA");
    expect(document.activeElement).toBe(button);
  });

  it("says when the report could not be copied, and shakes on each failure", async () => {
    writeText.mockRejectedValue(new Error("not allowed"));
    document.execCommand = vi.fn().mockImplementation(() => {
      throw new Error("unsupported");
    });
    render(<Harness />);
    fireEvent.click(screen.getByRole("link"));
    const button = screen.getByRole("button", { name: /copy the report/i });
    await act(async () => {
      fireEvent.click(button);
    });
    expect(button).toHaveTextContent("Copy failed, try again");
    expect(button.querySelector(".motion-safe\\:animate-shake")).not.toBeNull();
    expect(screen.getByRole("status")).toHaveTextContent(
      "The report could not be copied",
    );
    const first = button.firstElementChild;
    await act(async () => {
      fireEvent.click(button);
    });
    // A new element, so the shake plays again; the button itself stays, with its focus.
    expect(button.firstElementChild).not.toBe(first);
    expect(screen.getByRole("button", { name: /copy failed/i })).toBe(button);
  });

  it("tells a screen reader the copy is there once the mail link is used", () => {
    render(<Harness />);
    expect(screen.getByRole("status")).toBeEmptyDOMElement();
    fireEvent.click(screen.getByRole("link"));
    expect(screen.getByRole("status")).toHaveTextContent(
      "If your email did not open, you can copy the report instead.",
    );
  });

  it("brings the copy into view when it opens", () => {
    const scrolled = vi.fn();
    Element.prototype.scrollIntoView = scrolled;
    render(<Harness />);
    fireEvent.click(screen.getByRole("link"));
    expect(scrolled).toHaveBeenCalledWith({ block: "nearest" });
  });

  it("offers the copy in a panel that can be dismissed", () => {
    render(<Harness />);
    fireEvent.click(screen.getByRole("link"));
    expect(fallback()).toHaveTextContent(
      "Email didn't open? Copy the report and send it to team@example.gov.",
    );
    fireEvent.click(screen.getByRole("button", { name: "Dismiss" }));
    expect(fallback()).toBeNull();
  });

  it("gives focus back to the link when the panel is dismissed", () => {
    render(<Harness />);
    const link = screen.getByRole("link");
    fireEvent.click(link);
    const dismiss = screen.getByRole("button", { name: "Dismiss" });
    dismiss.focus();
    fireEvent.click(dismiss);
    expect(document.activeElement).toBe(link);
  });

  it("neither relabels the link nor quotes the panel's address when a reader selects it", () => {
    render(<Harness />);
    const link = screen.getByRole("link");
    fireEvent.click(link);
    act(() => {
      const range = document.createRange();
      range.selectNodeContents(screen.getByText("team@example.gov"));
      window.getSelection()!.removeAllRanges();
      window.getSelection()!.addRange(range);
      document.dispatchEvent(new Event("selectionchange"));
    });
    expect(link).not.toHaveTextContent("Correct selected text");
    fireEvent.pointerDown(link);
    fireEvent.click(link, { detail: 1 });
    const href = link.getAttribute("href")!;
    const body = new URLSearchParams(href.slice(href.indexOf("?") + 1)).get(
      "body",
    )!;
    expect(body).not.toContain("Selected text");
  });

  it("offers no copy for an issue form, which always opens", () => {
    dest.destination = "https://github.com/example/repo/issues/new";
    render(<Harness />);
    fireEvent.click(screen.getByRole("link"));
    expect(fallback()).toBeNull();
  });
});

describe("ReportIssueLink — where the destination opens", () => {
  it("opens an issue form in a new tab, and says so", () => {
    dest.destination = "https://github.com/example/repo/issues/new";
    render(<Harness />);
    const link = screen.getByRole("link", { name: /opens in a new tab/ });
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", "noopener noreferrer");
  });

  it("opens a mail link in place, which leaves no empty tab", () => {
    render(<Harness />);
    const link = screen.getByRole("link");
    expect(link).not.toHaveAttribute("target");
    expect(link).not.toHaveAccessibleName(/new tab/);
  });
});
