import { describe, expect, it } from "vitest";
import * as ProductModule from "../product";
import * as SlotsModule from "../product-slots";
import { product } from "../product";
import { CATALOG_VOCABULARY } from "../catalog-vocabulary";

describe("the product", () => {
  it("is the one product this repository ships", () => {
    // Nothing selects between products: this repository builds one, for its own
    // deployment. A second configuration or a selector added here would make the
    // product a setting, so each module's exports are pinned.
    expect(Object.keys(ProductModule)).toEqual(["product"]);
    expect(Object.keys(SlotsModule)).toEqual(["productSlots"]);
  });

  it("carries no catalog vocabulary in any slot", () => {
    // The point of this file: a public product other agencies build on ships none.
    const values: string[] = Object.values(product).flatMap(
      (v: string | Record<string, string>) =>
        typeof v === "string" ? [v] : Object.values(v),
    );
    for (const v of values) {
      expect(v).not.toMatch(CATALOG_VOCABULARY);
    }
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
