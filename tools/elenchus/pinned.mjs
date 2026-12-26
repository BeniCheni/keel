/**
 * The pinned elenchus package's own code, imported, never copied: its extractor, its schema, its
 * configuration parser and the code behind `status` and `check`. None of these modules makes a
 * request by itself; the package reaches GitHub only through the `gh` object a caller hands it.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const INSTALL = "pnpm --dir tools/elenchus --ignore-workspace install --frozen-lockfile";

function notInstalled(error) {
  if (error?.code !== "ERR_MODULE_NOT_FOUND") throw error;
  console.error(`elenchus is not installed here. From the repository root, run: ${INSTALL}`);
  process.exit(2);
}

const config = await import("elenchus/dist/config.js").catch(notInstalled);
const records = await import("elenchus/dist/records.js").catch(notInstalled);
const schema = await import("elenchus/dist/schema.js").catch(notInstalled);
const load = await import("elenchus/dist/load.js").catch(notInstalled);
const report = await import("elenchus/dist/report.js").catch(notInstalled);
const gateReview = await import("elenchus/dist/gate-review.js").catch(notInstalled);
const format = await import("elenchus/dist/format.js").catch(notInstalled);

export const { parseConfig, vendorForRuntime } = config;
export const { extractRecord, hasUnreadJsonFence } = records;
export const { validateSeatRecord } = schema;
export const { loadReview } = load;
export const { buildCheck, buildStatus } = report;
export const { checkHead, checkHeadChanges } = gateReview;
export const { formatCheck, formatStatus } = format;

/** The top-level fields schema v1.2 requires, read from the package's own schema file. */
export const requiredFields = JSON.parse(
  readFileSync(fileURLToPath(import.meta.resolve("elenchus/schema/seat-record-1.2.json")), "utf8"),
).required;

/** The pinned command itself, for the one place the replay runs it as a seat would. */
export const cliPath = fileURLToPath(import.meta.resolve("elenchus/dist/cli.js"));

export const repoRoot = fileURLToPath(new URL("../..", import.meta.url));

/** keel's configuration, as the pinned package parses it. */
export function readConfig(root = repoRoot) {
  return parseConfig(JSON.parse(readFileSync(join(root, ".elenchus.json"), "utf8")));
}
