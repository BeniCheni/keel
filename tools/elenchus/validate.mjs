#!/usr/bin/env node
/**
 * validate.mjs <comment file> <PR> <pass> <head> [<first> <vendor> <earlier comment file>...]
 *
 * A seat runs this on its comment before posting it, and later seats run it on the PR's Pass 1.7
 * comments (docs/specs/s00.3-seat-records.md, Scope 3 and Records). It reads the comment with the
 * pinned elenchus package's own extractor and schema, reads `.elenchus.json`, and asks the clone's
 * own Git which commits a Pass 1.7 record owes: the repository of the clone this file sits in,
 * wherever the command is run from and whatever a name of its environment that starts with
 * `GIT_` says. It trusts what it does not check: the `git` that `PATH` finds, the seat's own Git
 * settings, which `HOME` and `XDG_CONFIG_HOME` lead to, `origin/main` as last fetched, and the
 * clone's own objects (validator.mjs). It makes no request, so run `git fetch origin` right
 * before it. It prints every reason it finds and exits 1, or prints
 * `ok` and exits 0. Exit 2 means nothing was checked: the arguments, or `.elenchus.json`, could
 * not be used. The rules, and the reading of the arguments, are in validator.mjs.
 *
 * For a Pass 1.7 record, <first> is the head the first Pass 1 read, <vendor> is the builder's
 * (`claude` or `codex`, as `.elenchus.json` names them), and one file follows for every earlier
 * Pass 1.7 comment on the PR, oldest first.
 */
import { readFileSync } from "node:fs";
import { basename } from "node:path";
import { readConfig } from "./pinned.mjs";
import { readArguments, validate } from "./validator.mjs";

/** Exit 2: nothing was checked. `message` says why, where there is more to say than the usage line. */
function usage(message) {
  if (message) console.error(message);
  console.error("usage: node tools/elenchus/validate.mjs <comment file> <PR> <pass> <head> [<first> <vendor> <earlier comment file>...]");
  process.exit(2);
}

/** keel's configuration. Without one that the pinned package can parse, no record can be checked. */
function configuration() {
  try {
    return readConfig();
  } catch (error) {
    console.error(`cannot use .elenchus.json, so nothing was checked: ${String(error.message).split("\n")[0]}`);
    return process.exit(2);
  }
}

function readText(file) {
  try {
    return readFileSync(file, "utf8");
  } catch (error) {
    return usage(`cannot read ${file}: ${error.code ?? error.message}`);
  }
}

function main(argv) {
  const given = readArguments(argv);
  if (given.problem !== undefined) usage(given.problem);
  const { file, pr, pass, head, first, vendor } = given;
  const config = configuration();
  const result = validate({
    text: readText(file),
    pr,
    pass,
    head,
    first,
    vendor,
    earlier: given.earlier.map((name) => ({ name: basename(name), text: readText(name) })),
  }, { config });
  if (result.ok) {
    console.log(`ok: Pass ${pass} record of PR ${pr} at ${head}`);
    return;
  }
  for (const { id, message } of result.reasons) console.log(`refused ${id}: ${message}`);
  process.exitCode = 1;
}

// This file is only ever the command, never an imported module, so it always checks. It does not
// ask whether it is the main script: a test of that kind takes the script for a module when it is
// named through a symlink, and would then check nothing and exit 0.
main(process.argv.slice(2));
