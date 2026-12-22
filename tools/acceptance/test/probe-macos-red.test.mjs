import { expect, test } from "vitest";

// A throwaway probe for PR 110: red on macOS under Node 26, green everywhere else.
// It shows that a failed Node 26 part of the macos job does not stop the parts after it.
// This branch is never merged.
test("probe: pnpm verify fails on macOS under Node 26 only", () => {
  const macosNode26 = process.platform === "darwin" && process.versions.node.split(".")[0] === "26";
  expect(macosNode26).toBe(false);
});
