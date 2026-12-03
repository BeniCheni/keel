import { spawnSync } from "node:child_process";
import { expect, test } from "vitest";

const SCRIPT = [
  'const { DatabaseSync } = require("node:sqlite");',
  'const database = new DatabaseSync(":memory:");',
  'const row = database.prepare("SELECT sqlite_version() AS version").get();',
  "database.close();",
  "process.stdout.write(String(row.version));",
].join(" ");

/** The suite's environment without the two settings that could hide a warning. */
function plainEnvironment(): Record<string, string | undefined> {
  const env = { ...process.env };
  delete env["NODE_OPTIONS"];
  delete env["NODE_NO_WARNINGS"];
  return env;
}

test("node:sqlite opens :memory: and reads sqlite_version() on the suite's Node, exit 0 and nothing on stderr", () => {
  const result = spawnSync(process.execPath, ["-e", SCRIPT], { env: plainEnvironment(), encoding: "utf8" });
  expect(result.error).toBeUndefined();
  expect(result.stderr).toBe("");
  expect(result.status).toBe(0);
  expect(result.stdout).toMatch(/^3\.[0-9]+\.[0-9]+$/);
});

test("control: the same check sees a warning when the script raises one", () => {
  const result = spawnSync(process.execPath, ["-e", `${SCRIPT} process.emitWarning("synthetic");`], {
    env: plainEnvironment(),
    encoding: "utf8",
  });
  expect(result.status).toBe(0);
  expect(result.stderr).toContain("synthetic");
});
