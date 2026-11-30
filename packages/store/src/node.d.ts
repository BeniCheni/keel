/**
 * Hand-written declarations for the Node builtins this package and its tests use
 * (spec S04, Decision 5). The workspace typechecks with `"types": []` and has no
 * Node type package, so each member used is declared here and nothing else.
 * A declaration file loads nothing at run time.
 */

declare module "node:path" {
  export const win32: {
    isAbsolute(path: string): boolean;
  };
}
