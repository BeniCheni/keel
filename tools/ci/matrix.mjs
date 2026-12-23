export const nodeLines = ["24", "26"];
export const oses = ["ubuntu-latest"];

// The one job that holds all of CI's macOS work: `pnpm verify` on both Nodes, then the Swift checks.
export const macosJob = "macos";

export function cellName(os, node) {
  return `cell (${os}, node ${node})`;
}

export function expectedCells() {
  const names = [];
  for (const os of oses) {
    for (const node of nodeLines) names.push(cellName(os, node));
  }
  return names;
}

// Every job that `verify` needs, by the name GitHub reports for it.
export function expectedJobs() {
  return [...expectedCells(), macosJob];
}
