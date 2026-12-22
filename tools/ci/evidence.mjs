import { expectedJobs } from "./matrix.mjs";

// Every job of a run that carries a needed job's name, name by name. A run shows each needed
// job once, so a name that is there twice is refused: the first match alone could hide a second
// job of that name that failed or was skipped.
function neededJobs(jobs) {
  return expectedJobs().map((name) => ({ name, found: jobs.filter((item) => item.name === name) }));
}

export function assessSuccess(jobs) {
  const errors = [];
  for (const { name, found } of neededJobs(jobs)) {
    if (found.length === 0) errors.push(`missing ${name}`);
    else if (found.length !== 1) errors.push(`${name} count ${found.length}`);
    else if (found[0].conclusion !== "success") errors.push(`${name} is ${found[0].conclusion}`);
  }
  const verify = jobs.filter((item) => item.name === "verify");
  if (verify.length !== 1) errors.push(`verify count ${verify.length}`);
  else if (verify[0].conclusion !== "success") errors.push(`verify is ${verify[0].conclusion}`);
  return errors;
}

export function assessFailure(jobs) {
  const errors = [];
  const needed = neededJobs(jobs);
  if (needed.some(({ found }) => found.length === 0)) errors.push("missing job");
  for (const { name, found } of needed) {
    if (found.length > 1) errors.push(`${name} count ${found.length}`);
  }
  const present = needed.flatMap(({ found }) => found);
  const failed = present.filter((job) => job.conclusion === "failure");
  if (failed.length !== 1) errors.push(`failed job count ${failed.length}`);
  const rest = present.filter((job) => job.conclusion !== "failure");
  if (rest.some((job) => job.conclusion !== "success")) errors.push("another job was not success");
  const verify = jobs.filter((item) => item.name === "verify");
  if (verify.length !== 1 || verify[0].conclusion !== "failure") errors.push("verify did not fail");
  return errors;
}
