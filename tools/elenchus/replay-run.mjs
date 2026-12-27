/**
 * The pinned package's `check` and `status`, run in this process on one moment of a made-up
 * review. The calls are the ones the package's own command makes (its dist/cli.js), in the same
 * order, with the made-up GitHub in place of `gh`.
 */
import { REPO, madeUpGitHub } from "./made-up-review.mjs";
import { buildCheck, buildStatus, checkHead, checkHeadChanges, formatCheck, formatStatus, loadReview } from "./pinned.mjs";

export async function runCheck(config, point, seen) {
  const gh = madeUpGitHub(point, seen);
  const state = await loadReview(gh, REPO, point.review.pr, config, { ranges: true, gateStatus: false });
  const items = [...buildCheck(state), ...(await checkHead(gh, state))];
  return { items, text: formatCheck(items), exit: items.some((item) => item.severity === "fail") ? 1 : 0 };
}

export async function runStatus(config, point, seen) {
  const gh = madeUpGitHub(point, seen);
  const state = await loadReview(gh, REPO, point.review.pr, config, { ranges: false, gateStatus: true });
  const view = buildStatus(state, await checkHeadChanges(gh, state));
  return { view, text: formatStatus(view), exit: 0 };
}
