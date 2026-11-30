import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "vitest";
import { check, splitTrees, treesOf, verifyDeterminism, verifyRegistered } from "../../fixtures/check.mjs";
import { NESTED_RUN_TIMEOUT_MS, commitAll, git, repoRoot, run, tempGit, write } from "./helpers.mjs";

test("fixtures:trees prints the registered trees", () => {
  expect(treesOf([])).toEqual(["fixtures"]);
  const result = run("pnpm", ["-s", "fixtures:trees"]);
  expect(result.status).toBe(0);
  expect(result.stdout).toBe("fixtures/synthetic/terms\nfixtures/golden\nfixtures/synthetic/closes\n");
  expect(splitTrees(result.stdout)).toEqual(["fixtures/synthetic/terms", "fixtures/golden", "fixtures/synthetic/closes"]);
  expect(splitTrees("\n")).toEqual([""]);
}, NESTED_RUN_TIMEOUT_MS);

test("a clean regeneration exits 0", () => {
  const repo = tempGit();
  try {
    const generators = [
      {
        name: "demo",
        version: 1,
        seed: "s",
        trees: ["fixtures/demo"],
        regen(root) {
          write(root, "fixtures/demo/out.txt", "synthetic\n");
        },
      },
    ];
    verifyRegistered(repo.root, generators);
    commitAll(repo.root, "add output");
    expect(verifyRegistered(repo.root, generators).status).toBe(0);
  } finally {
    repo.cleanup();
  }
}, NESTED_RUN_TIMEOUT_MS);

function committedDemo() {
  const repo = tempGit();
  write(repo.root, "fixtures/demo/out.txt", "synthetic\n");
  commitAll(repo.root, "add output");
  const generators = [
    {
      name: "demo",
      version: 1,
      seed: "s",
      trees: ["fixtures/demo"],
      regen() {},
    },
  ];
  return { repo, generators };
}

test("a tracked edit fails the determinism check", () => {
  const { repo, generators } = committedDemo();
  try {
    write(repo.root, "fixtures/demo/out.txt", "edited\n");
    expect(verifyRegistered(repo.root, generators).status).not.toBe(0);
  } finally {
    repo.cleanup();
  }
}, NESTED_RUN_TIMEOUT_MS);

test("a deletion fails the determinism check", () => {
  const { repo, generators } = committedDemo();
  try {
    git(repo.root, ["rm", "fixtures/demo/out.txt"]);
    expect(verifyRegistered(repo.root, generators).status).not.toBe(0);
  } finally {
    repo.cleanup();
  }
}, NESTED_RUN_TIMEOUT_MS);

test("a staged change fails while git diff --exit-code stays clean", () => {
  const { repo, generators } = committedDemo();
  try {
    write(repo.root, "fixtures/demo/out.txt", "staged\n");
    git(repo.root, ["add", "fixtures/demo/out.txt"]);
    const diff = git(repo.root, ["diff", "--exit-code", "--", "fixtures/demo"]);
    expect(diff.status).toBe(0);
    expect(verifyRegistered(repo.root, generators).status).not.toBe(0);
  } finally {
    repo.cleanup();
  }
}, NESTED_RUN_TIMEOUT_MS);

test("an untracked file fails while git diff --exit-code stays clean", () => {
  const { repo, generators } = committedDemo();
  try {
    write(repo.root, "fixtures/demo/extra.txt", "new\n");
    const diff = git(repo.root, ["diff", "--exit-code", "--", "fixtures/demo"]);
    expect(diff.status).toBe(0);
    expect(verifyRegistered(repo.root, generators).status).not.toBe(0);
  } finally {
    repo.cleanup();
  }
}, NESTED_RUN_TIMEOUT_MS);

test("dirt outside a registered tree is ignored, including a tree name with a space", () => {
  const repo = tempGit();
  try {
    const generators = [
      {
        name: "pair",
        version: 1,
        seed: "s",
        trees: ["fixtures/demo", "fixtures/my tree"],
        regen() {},
      },
    ];
    write(repo.root, "notes/outside.txt", "dirt\n");
    expect(verifyRegistered(repo.root, generators).status).toBe(0);
    write(repo.root, "fixtures/my tree/a.txt", "dirt\n");
    expect(verifyRegistered(repo.root, generators).status).not.toBe(0);
  } finally {
    repo.cleanup();
  }
}, NESTED_RUN_TIMEOUT_MS);

test("a git failure outside a repository is nonzero", () => {
  const dir = mkdtempSync(join(tmpdir(), "keel-nogit-"));
  try {
    expect(check(dir, ["fixtures"]).status).toBe(128);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}, NESTED_RUN_TIMEOUT_MS);

test("an empty path from the registry fails with git's status", () => {
  const repo = tempGit();
  try {
    expect(check(repo.root, [""]).status).toBe(128);
    expect(check(repo.root, splitTrees("\n")).status).toBe(128);
  } finally {
    repo.cleanup();
  }
}, NESTED_RUN_TIMEOUT_MS);

test("a failing fixtures:regen fails the determinism check even when the tree is clean", () => {
  const repo = tempGit();
  try {
    write(
      repo.root,
      "package.json",
      JSON.stringify({
        name: "keel-regen-probe",
        private: true,
        scripts: { "fixtures:regen": 'node -e "process.exit(3)"', "fixtures:trees": "echo fixtures" },
      }),
    );
    commitAll(repo.root, "add package");
    const result = verifyDeterminism(repo.root);
    expect(result.status).not.toBe(0);
    expect(check(repo.root, ["fixtures"]).status).toBe(0);
  } finally {
    repo.cleanup();
  }
}, NESTED_RUN_TIMEOUT_MS);

test("an edited or stale iOS bundle fails the determinism check, and a fresh one passes", () => {
  const bundle = "apps/ios/Keel/Resources/core.js";
  const repo = tempGit();
  try {
    write(repo.root, "package.json", JSON.stringify({
      name: "keel-bundle-probe",
      private: true,
      scripts: {
        "fixtures:regen": 'node -e "process.exit(0)"',
        "fixtures:trees": 'node -e "console.log(\'fixtures\')"',
      },
    }));
    write(repo.root, "pnpm-workspace.yaml", 'packages:\n  - "apps/ios/bundle"\n');
    write(repo.root, "apps/ios/bundle/package.json", JSON.stringify({
      name: "@keel/ios-bundle",
      private: true,
      scripts: { build: "node build.mjs" },
    }));
    write(
      repo.root,
      "apps/ios/bundle/build.mjs",
      'import { writeFileSync } from "node:fs";\nwriteFileSync(new URL("../Keel/Resources/core.js", import.meta.url), "fresh\\n");\n',
    );
    write(repo.root, bundle, "fresh\n");
    commitAll(repo.root, "add a bundle and its recipe");
    expect(verifyDeterminism(repo.root)).toEqual({ status: 0, stdout: "" });
    write(repo.root, bundle, "fresh\nedited\n");
    expect(verifyDeterminism(repo.root)).toEqual({ status: 1, stdout: `${bundle} differs from a fresh build\n` });
    write(repo.root, bundle, "stale\n");
    commitAll(repo.root, "commit a bundle the recipe does not build");
    expect(verifyDeterminism(repo.root)).toEqual({ status: 1, stdout: `${bundle} differs from a fresh build\n` });
  } finally {
    repo.cleanup();
  }
}, NESTED_RUN_TIMEOUT_MS);

test("the production determinism check is clean on this repo", () => {
  const result = verifyDeterminism(repoRoot);
  expect(result.status).toBe(0);
}, NESTED_RUN_TIMEOUT_MS);

test("a failing fixtures:trees fails even when it prints a clean tree", () => {
  const repo = tempGit();
  try {
    write(repo.root, "package.json", JSON.stringify({
      name: "keel-trees-probe",
      private: true,
      scripts: {
        "fixtures:regen": 'node -e "process.exit(0)"',
        "fixtures:trees": 'node -e "console.log(\'fixtures\'); process.exit(4)"',
      },
    }));
    commitAll(repo.root, "add package");
    expect(check(repo.root, ["fixtures"]).status).toBe(0);
    expect(verifyDeterminism(repo.root).status).not.toBe(0);
  } finally {
    repo.cleanup();
  }
}, NESTED_RUN_TIMEOUT_MS);
