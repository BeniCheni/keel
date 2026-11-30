/**
 * Hand-written declarations for the Node builtins this package and its tests use
 * (spec S04, Decision 5). The workspace typechecks with `"types": []` and has no
 * Node type package, so each member used is declared here and nothing else.
 * A declaration file loads nothing at run time.
 */

declare module "node:fs" {
  export function readFileSync(path: string | URL): Uint8Array;
  export function readdirSync(path: string | URL): string[];
}

declare module "node:path" {
  export const win32: {
    isAbsolute(path: string): boolean;
  };
}

/**
 * `TextDecoder` with the two options the store decodes with. TypeScript's default
 * DOM library declares the same shape, so these declarations merge with it.
 */
interface TextDecoderOptions {
  fatal?: boolean;
  ignoreBOM?: boolean;
}

interface TextDecoder {
  decode(input?: Uint8Array): string;
}

declare var TextDecoder: {
  prototype: TextDecoder;
  new (label?: string, options?: TextDecoderOptions): TextDecoder;
};
