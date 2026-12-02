/**
 * Hand-written declarations for the Node builtins this package and its tests use
 * (spec S04, Decision 5). The workspace typechecks with `"types": []` and has no
 * Node type package, so each member used is declared here and nothing else.
 * A declaration file loads nothing at run time.
 */

declare module "node:sqlite" {
  type SqlInput = null | number | bigint | string | Uint8Array;
  type SqlOutput = null | number | bigint | string | Uint8Array;

  export class StatementSync {
    all(...params: SqlInput[]): Record<string, SqlOutput>[];
    get(...params: SqlInput[]): Record<string, SqlOutput> | undefined;
    run(...params: SqlInput[]): { changes: number | bigint; lastInsertRowid: number | bigint };
  }

  export class DatabaseSync {
    /**
     * `timeout` is the busy timeout in milliseconds, a whole number up to 2147483647, and
     * `readOnly` opens the database read-only; both pinned Nodes accept both.
     */
    constructor(path: string, options?: { readOnly?: boolean; timeout?: number });
    exec(sql: string): void;
    prepare(sql: string): StatementSync;
    close(): void;
  }
}

declare module "node:fs" {
  export interface Stats {
    mode: number;
    nlink: number;
    size: number;
    isFile(): boolean;
    isDirectory(): boolean;
    isSymbolicLink(): boolean;
  }

  export function readFileSync(path: string | URL): Uint8Array;
  export function readdirSync(path: string | URL): string[];
  export function writeFileSync(path: string, data: string | Uint8Array, options?: { mode?: number }): void;
  export function lstatSync(path: string): Stats;
  export function statSync(path: string): Stats;
  export function existsSync(path: string): boolean;
  export function realpathSync(path: string): string;
  export function mkdirSync(path: string, options?: { mode?: number; recursive?: boolean }): string | undefined;
  export function mkdtempSync(prefix: string): string;
  export function rmSync(path: string, options?: { recursive?: boolean; force?: boolean }): void;
  export function chmodSync(path: string, mode: number): void;
  export function openSync(path: string, flags: string, mode?: number): number;
  export function fchmodSync(descriptor: number, mode: number): void;
  export function closeSync(descriptor: number): void;
  export function symlinkSync(target: string, path: string): void;
  export function linkSync(existing: string, path: string): void;
  export function copyFileSync(source: string, destination: string): void;
}

declare module "node:path" {
  export function dirname(path: string): string;
  export function join(...paths: string[]): string;
  export function resolve(...paths: string[]): string;
  export const win32: {
    isAbsolute(path: string): boolean;
  };
}

declare module "node:os" {
  export function platform(): string;
  export function tmpdir(): string;
}

declare module "node:crypto" {
  interface Hash {
    update(data: Uint8Array): Hash;
    digest(encoding: "hex"): string;
  }

  export function createHash(algorithm: "sha256"): Hash;
}

declare module "node:child_process" {
  export function spawnSync(
    command: string,
    args: readonly string[],
    options: { env: Record<string, string | undefined>; encoding: "utf8" },
  ): { status: number | null; stdout: string; stderr: string; error?: Error };

  interface ChildStream {
    setEncoding(encoding: "utf8"): void;
    on(event: "data", listener: (chunk: string) => void): void;
  }

  export interface ChildProcess {
    readonly stdout: ChildStream;
    readonly stderr: ChildStream;
    on(event: "close", listener: (code: number | null) => void): void;
    on(event: "error", listener: (error: Error) => void): void;
    kill(signal: "SIGKILL"): boolean;
  }

  export function spawn(
    command: string,
    args: readonly string[],
    options: { env: Record<string, string | undefined>; stdio: ["ignore", "pipe", "pipe"] },
  ): ChildProcess;
}

/** The members of `process` the tests read. */
declare var process: {
  readonly platform: string;
  readonly execPath: string;
  env: Record<string, string | undefined>;
  umask(mask?: number): number;
  /** Absent on win32. */
  getuid?(): number;
};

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
