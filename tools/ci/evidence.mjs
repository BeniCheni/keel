import { expectedJobs } from "./matrix.mjs";

export function assessSuccess(jobs) {
  const errors = [];
  for (const name of expectedJobs()) {
    const job = jobs.find((item) => item.name === name);
    if (!job) errors.push(`missing ${name}`);
    else if (job.conclusion !== "success") errors.push(`${name} is ${job.conclusion}`);
  }
  const verify = jobs.filter((item) => item.name === "verify");
  if (verify.length !== 1) errors.push(`verify count ${verify.length}`);
  else if (verify[0].conclusion !== "success") errors.push(`verify is ${verify[0].conclusion}`);
  return errors;
}

export function assessFailure(jobs) {
  const errors = [];
  const needed = expectedJobs().map((name) => jobs.find((item) => item.name === name));
  if (needed.some((job) => !job)) errors.push("missing job");
  const failed = needed.filter((job) => job && job.conclusion === "failure");
  if (failed.length !== 1) errors.push(`failed job count ${failed.length}`);
  const rest = needed.filter((job) => job && job.conclusion !== "failure");
  if (rest.some((job) => job.conclusion !== "success")) errors.push("another job was not success");
  const verify = jobs.filter((item) => item.name === "verify");
  if (verify.length !== 1 || verify[0].conclusion !== "failure") errors.push("verify did not fail");
  return errors;
}
