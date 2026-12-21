import { describe, expect, it } from "vitest";
import * as ProductModule from "../product";
import * as SlotsModule from "../product-slots";
import { product } from "../product";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { CATALOG_VOCABULARY, SOURCE_VOCABULARY } from "../catalog-vocabulary";

describe("the product", () => {
  it("is the one product this repository ships", () => {
    // Nothing selects between products: this repository builds one, for its own
    // deployment. A second configuration or a selector added here would make the
    // product a setting, so each module's exports are pinned.
    expect(Object.keys(ProductModule)).toEqual(["product"]);
    expect(Object.keys(SlotsModule)).toEqual(["productSlots"]);
  });

  it("carries no catalog vocabulary in any slot", () => {
    // The point of this file: a public product other agencies build on ships none. The
    // report destination is an address, never shown as text, and the public repository's
    // address is the one place a committed file may name its organisation.
    const { destination, ...reportText } = product.reportIssue;
    const values: string[] = (
      Object.values({ ...product, reportIssue: reportText }) as Array<
        string | Record<string, unknown>
      >
    ).flatMap((v) =>
      typeof v === "string"
        ? [v]
        : Object.values(v).filter((x): x is string => typeof x === "string"),
    );
    for (const v of values) {
      expect(v).not.toMatch(CATALOG_VOCABULARY);
    }
    expect(destination).not.toMatch(SOURCE_VOCABULARY);
  });

  it("sends reports to an issue form this repository ships, filling a field it has", () => {
    // The public repository turns blank issues off, so a link that names no form lands on
    // the template chooser with the report dropped, and a form ignores `body`. The form
    // ships from .github/ISSUE_TEMPLATE/ in the export, so the link and its form travel
    // together, and a renamed form or field fails here, not in a reader's browser.
    const url = new URL(product.reportIssue.destination);
    const template = url.searchParams.get("template");
    expect(template).toMatch(/\.ya?ml$/);
    const form = readFileSync(
      resolve(
        dirname(fileURLToPath(import.meta.url)),
        "../../../../.github/ISSUE_TEMPLATE",
        template!,
      ),
      "utf8",
    );
    expect(product.reportIssue.field).toBeTruthy();
    expect(form).toMatch(
      new RegExp(`^\\s*id: ${product.reportIssue.field}\\s*$`, "m"),
    );
  });

  it("says a control the mapping leaves out is not in CISA's mapping, and gives no reason", () => {
    // The app takes in what CISA publishes and writes no mapping of its own, so the copy
    // names the source and claims nothing the source does not say.
    expect(product.baselineChipLabel).toBe("Not in CISA's mapping");
    expect(product.ztUnmappedMessage).toBe(
      "CISA's Zero Trust control mapping does not map this control.",
    );
    for (const v of [product.baselineChipLabel, product.ztUnmappedMessage]) {
      expect(v).not.toMatch(/procedural|not yet/i);
    }
  });

  it("describes the crosswalk by its two frameworks", () => {
    // The banner test reads these parts back from the product, so the words are pinned here.
    expect(product.bannerIntro).toEqual({
      lead: "A visual crosswalk from the",
      source: "NIST SP 800-53 Rev 5.2.0",
      bridge: "security and privacy controls to the",
      target: "CISA Zero Trust Maturity Model 2.0",
      close: ", built for security and compliance teams at any federal agency.",
    });
  });

  it("sends mapping reports to the public repository's issue form", () => {
    expect(product.reportIssue.destination).toBe(
      "https://github.com/CMS-Enterprise/nist-decoder-ring-cisa/issues/new?template=mapping-correction.yml",
    );
    expect(product.reportIssue.field).toBe("report");
  });

  it("fills every slot", () => {
    // A missing slot renders the literal "undefined" on the page rather than failing.
    const entries = Object.entries(product) as Array<
      [string, string | Record<string, string>]
    >;
    for (const [k, v] of entries) {
      expect(v, `${k} is empty`).toBeTruthy();
      if (typeof v !== "string") {
        for (const [kk, vv] of Object.entries(v)) {
          expect(vv, `${k}.${kk} is empty`).toBeTruthy();
        }
      }
    }
  });
});
