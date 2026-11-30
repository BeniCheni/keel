import { name, regen, seed, trees, version } from "../generators/terms/generate.mjs";
import {
  name as goldenName,
  regen as goldenRegen,
  seed as goldenSeed,
  trees as goldenTrees,
  version as goldenVersion,
} from "../generators/golden/generate.mjs";
import {
  name as closesName,
  regen as closesRegen,
  seed as closesSeed,
  trees as closesTrees,
  version as closesVersion,
} from "../generators/closes/generate.mjs";

/**
 * Each generator is { name, version, seed, trees, regen(root) }.
 * Output trees are what fixtures:trees prints.
 * The terms generator, version 2, owns fixtures/synthetic/terms.
 * The golden generator, version 2, owns fixtures/golden.
 * The closes generator, version 1, owns fixtures/synthetic/closes.
 */
export const generators = [
  { name, version, seed, trees, regen },
  { name: goldenName, version: goldenVersion, seed: goldenSeed, trees: goldenTrees, regen: goldenRegen },
  { name: closesName, version: closesVersion, seed: closesSeed, trees: closesTrees, regen: closesRegen },
];
