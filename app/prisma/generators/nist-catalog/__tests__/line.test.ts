// @vitest-environment node
/**
 * The choices line.ts makes for this codebase, checked beside where they are made.
 *
 * The catalog's seed directory also holds the files other generators write, and
 * the cleanup file is the first in it, so the cleanup clears their tables too.
 */
import { describe, expect, it } from "vitest";
import { LINE } from "../line.js";

describe("line", () => {
  it("truncates the hand-seeded FIPS tables, which no cascade reaches", () => {
    // FipsImpactLevel references nothing, so only a TRUNCATE of its own clears it;
    // without one, a reseed of a populated database stops on its primary key.
    expect(LINE.cleanup).toContain("FipsImpactLevel");
    expect(LINE.cleanup).toContain("Fips200Requirement");
  });

  it("truncates every table the catalog's own rows are written to", () => {
    for (const [kind, table] of Object.entries(LINE.tables))
      if (kind !== "user") expect(LINE.cleanup).toContain(table);
  });

  it("writes the catalog's seed directory", () => {
    expect(LINE.seedDir).toBe("nist-800-53");
  });
});
