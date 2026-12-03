/**
 * Where this generator's output goes: the seed directory, the table each kind of
 * row is written to, and what 00-cleanup.sql truncates.
 *
 * Everything else in this folder is the catalog's own logic: reading the pinned
 * sources, resolving parameters, baselines, lineage and assessment procedures,
 * and the gates that check them.
 */
export const LINE = {
  /** The seed directory written, under app/prisma/seed-sql/. */
  seedDir: "nist-800-53",

  /** The table each kind of row is inserted into. Column names are fixed. */
  tables: {
    user: "User",
    version: "NistVersion",
    family: "ControlFamily",
    control: "NistControl",
    part: "ControlPart",
    assessmentObjective: "AssessmentObjective",
    assessmentMethod: "AssessmentMethod",
    lineage: "ControlLineage",
  },

  /**
   * What 00-cleanup.sql truncates, children before parents. CASCADE would handle
   * the order, but naming it makes the dependency visible to a reader of the
   * file. It is the first file in its seed directory, so it also clears the
   * tables that other generators' files in that directory fill.
   */
  cleanup: [
    "Fips200Requirement",
    "FipsImpactLevel",
    "ControlLineage",
    "NistControlLink",
    "ReferenceLink",
    "NistLink",
    "ZeroTrustMapping",
    "ZTMMGuidance",
    "AssessmentObjective",
    "AssessmentMethod",
    "ControlParameter",
    "ControlPart",
    "NistControl",
    "ControlFamily",
    "NistVersion",
  ],
} as const;
