// @vitest-environment node
import { spawnSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { describe, expect, it } from "vitest";

const APP = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const SCRIPT = join(APP, "prisma", "seed-ecs.ts");

// The ECS seed task runs `node prisma/seed-ecs.ts`, and node strips the types itself. Vitest
// transpiles the file, so the other tests would pass on code only node can't load: syntax it
// can't erase, a type imported without `import type`, or a sibling imported by its .js name.
// Loading the file through node, as the task does, catches those. Importing it runs nothing.
describe("seed-ecs.ts under node's own type stripping", () => {
  it("loads with plain node, as the seed task runs it", () => {
    const run = spawnSync(
      process.execPath,
      [
        "--input-type=module",
        "-e",
        `await import(${JSON.stringify(pathToFileURL(SCRIPT).href)})`,
      ],
      { cwd: APP, encoding: "utf8" },
    );
    expect(run.status, run.stderr).toBe(0);
  });
});
