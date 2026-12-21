import { describe, expect, it } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { withNuqsTestingAdapter } from "nuqs/adapters/testing";

import HelpPage from "../HelpPage";
import { FACETS } from "~/app/_components/decoder-ring/facetLabels";
import { help } from "~/config/help";
import { product } from "~/config/product";

const strings = (value: unknown): string[] =>
  typeof value === "string"
    ? [value]
    : value && typeof value === "object"
      ? Object.values(value).flatMap(strings)
      : [];

const renderHelp = (searchParams = "") =>
  render(<HelpPage />, {
    wrapper: withNuqsTestingAdapter({ searchParams }),
  });
const TERMS = help.glossary.flatMap((g) => g.terms);
const shownTerms = () =>
  screen.queryAllByRole("term").map((t) => t.textContent);

describe("HelpPage", () => {
  it("shows every task and glossary term", () => {
    renderHelp();
    const guide = screen.getByRole("region", { name: "Guide" });
    for (const { title } of help.guide)
      expect(
        within(guide).getByRole("heading", { level: 3, name: title }),
      ).toBeInTheDocument();
    expect(shownTerms()).toEqual(TERMS.map((t) => t.term));
  });

  it("marks the app's own names rather than showing the asterisks", () => {
    renderHelp();
    expect(screen.getByText("Copy Guidance Text").tagName).toBe("STRONG");
    expect(screen.getByRole("main")).not.toHaveTextContent("**");
  });

  it("offers a way to reach the team, with the address to copy when it is an email", () => {
    renderHelp();
    const { label, href, address } = help.contact;
    const link = screen.getByRole("link", { name: new RegExp(`^${label}`) });
    expect(link).toHaveAttribute("href", href);
    expect(href.startsWith("mailto:")).toBe(Boolean(address));
    if (address) expect(screen.getByText(address)).toBeInTheDocument();
    else expect(link).toHaveAccessibleName(/opens in a new tab/);
  });

  it("narrows the glossary to the terms that match, by name or meaning", () => {
    renderHelp();
    const find = screen.getByRole("searchbox", { name: "Find a term" });
    fireEvent.change(find, { target: { value: "cybersecurity" } });
    expect(shownTerms()).toEqual(["CISA"]);
    expect(screen.getByRole("status")).toHaveTextContent("1 term found");
    fireEvent.change(find, { target: { value: "zzz" } });
    expect(shownTerms()).toEqual([]);
    expect(screen.getByRole("status")).toHaveTextContent("0 terms found");
    fireEvent.change(find, { target: { value: "" } });
    expect(shownTerms()).toHaveLength(TERMS.length);
  });

  it("jumps to each section, in the page's order, and leads back to the controls", () => {
    const { container } = renderHelp();
    const nav = screen.getByRole("navigation", { name: "On this page" });
    const hrefs = within(nav)
      .getAllByRole("link")
      .map((link) => link.getAttribute("href")!);
    const inPageOrder = [...container.querySelectorAll(hrefs.join())];
    expect(hrefs).toEqual(inPageOrder.map((el) => `#${el.id}`));
    expect(
      screen.getByRole("link", { name: "Back to the controls" }),
    ).toHaveAttribute("href", "/");
  });

  it("keeps the reader's filters on the way back to the controls", () => {
    renderHelp("?family=AC&q=audit");
    expect(
      screen.getByRole("link", { name: "Back to the controls" }),
    ).toHaveAttribute("href", "/?family=AC&q=audit");
  });

  it("lists each glossary group alphabetically, each term once", () => {
    for (const { terms } of help.glossary) {
      const names = terms.map((t) => t.term);
      expect(names).toEqual(
        [...names].sort((a, b) => a.localeCompare(b, "en")),
      );
    }
    expect(new Set(TERMS.map((t) => t.term)).size).toBe(TERMS.length);
  });

  it("defines every acronym the app's own text uses", () => {
    const text = [
      // Not the banner's all-capitals words, nor the report link's address.
      ...strings({
        ...product,
        bannerEyebrow: "",
        reportIssue: product.reportIssue.linkHint,
      }),
      ...strings(FACETS),
      ...strings(help.guide),
      ...help.contact.points,
    ]
      .join("\n")
      .replace(/\b[A-Z]{2}-\d+/g, ""); // control numbers
    const defined = TERMS.map((t) => t.term).join("\n");
    const missing = [...new Set(text.match(/\b[A-Z]{2,}\b/g))].filter(
      (acronym) => !new RegExp(`\\b${acronym}\\b`).test(defined),
    );
    expect(missing).toEqual([]);
  });

  it("explains every facet, pillar stage and baseline a reader can filter by", () => {
    const text = strings(help).join("\n");
    for (const { name } of Object.values(FACETS)) expect(text).toContain(name);
    for (const stage of Object.values(FACETS.maturity.labels))
      expect(text).toContain(stage);
    for (const baseline of product.catalogBaselines)
      expect(text).toContain(baseline);
  });
});
