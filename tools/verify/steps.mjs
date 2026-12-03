import { spawnSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

export const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "../..");

function run(command, args) {
  const result = spawnSync(command, args, { cwd: repoRoot, stdio: "inherit" });
  if (result.error || result.status === null) return 127;
  return result.status;
}

function firstNonzero(codes) {
  for (const code of codes) {
    if (code !== 0) return code;
  }
  return 0;
}

export const steps = [
  {
    name: "typecheck",
    run: () =>
      firstNonzero([
        run("pnpm", ["exec", "tsc", "-p", "packages/core", "--noEmit"]),
        run("pnpm", ["exec", "tsc", "-p", "packages/plugin-mln", "--noEmit"]),
        run("pnpm", ["exec", "tsc", "-p", "packages/store", "--noEmit"]),
      ]),
  },
  {
    name: "tests",
    run: () =>
      firstNonzero([
        run("pnpm", ["--filter", "@keel/core", "test"]),
        run("pnpm", ["--filter", "@keel/plugin-mln", "test"]),
        run("pnpm", ["--filter", "@keel/store", "test"]),
      ]),
  },
  {
    name: "tooling",
    run: () => run("pnpm", ["test:tooling"]),
  },
  {
    name: "tripwire",
    run: () => run(process.execPath, ["tools/tripwire/cli.mjs"]),
  },
  {
    name: "network",
    run: () => run(process.execPath, ["tools/network/cli.mjs"]),
  },
  {
    name: "determinism",
    run: () => run(process.execPath, ["tools/fixtures/verify.mjs"]),
  },
  {
    name: "copy",
    run: () => run(process.execPath, ["tools/copy/cli.mjs"]),
  },
  {
    name: "boundaries",
    run: () => run(process.execPath, ["tools/boundary/cli.mjs"]),
  },
  {
    name: "ios-source",
    run: () => run(process.execPath, ["tools/ios/source-check.mjs"]),
  },
  {
    name: "ios-bundle",
    run: () => run(process.execPath, ["tools/ios/bundle-imports.mjs"]),
  },
  {
    name: "ios-signing",
    run: () => run(process.execPath, ["tools/ios/signing-check.mjs"]),
  },
  {
    name: "ios-inline",
    run: () => run(process.execPath, ["tools/ios/inline-check.mjs"]),
  },
];
