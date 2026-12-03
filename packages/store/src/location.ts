/**
 * Where the store lives. A pure function of its argument: it never reads the
 * process environment, the platform or the home folder for itself.
 */

export type StorePathError =
  | "data-dir-empty"
  | "data-dir-relative"
  | "app-data-unset"
  | "platform-unsupported"
  | "home-invalid";

export interface StorePathInput {
  env: Readonly<Record<string, string | undefined>>;
  platform: string;
  home: string;
}

export type StorePathResult =
  | { kind: "path"; dir: string; file: string }
  | { kind: "error"; code: StorePathError };

const FILE_NAME = "keel.sqlite";
const DRIVE_ROOT = /^[A-Za-z]:\\/;

type Supported = "darwin" | "linux" | "win32";

function supported(platform: string): platform is Supported {
  return platform === "darwin" || platform === "linux" || platform === "win32";
}

/** `/` on darwin and linux; a drive letter, `:` and `\` on win32. Narrower than node:path on purpose. */
function isAbsolute(platform: Supported, path: string): boolean {
  if (platform === "win32") return DRIVE_ROOT.test(path);
  return path.startsWith("/");
}

function join(platform: Supported, base: string, parts: readonly string[]): string {
  const separator = platform === "win32" ? "\\" : "/";
  let out = base;
  for (const part of parts) out = out.endsWith(separator) ? `${out}${part}` : `${out}${separator}${part}`;
  return out;
}

function at(platform: Supported, dir: string): StorePathResult {
  return { kind: "path", dir, file: join(platform, dir, [FILE_NAME]) };
}

function error(code: StorePathError): StorePathResult {
  return { kind: "error", code };
}

export function storePath(input: StorePathInput): StorePathResult {
  const { env, platform, home } = input;
  const dataDir = env["KEEL_DATA_DIR"];
  // An empty value is an error on every platform, never a request for the default.
  if (dataDir === "") return error("data-dir-empty");
  if (!supported(platform)) return error("platform-unsupported");
  if (dataDir !== undefined) {
    if (!isAbsolute(platform, dataDir)) return error("data-dir-relative");
    return at(platform, dataDir);
  }
  if (platform === "win32") {
    const appData = env["APPDATA"];
    if (appData === undefined || !isAbsolute(platform, appData)) return error("app-data-unset");
    return at(platform, join(platform, appData, ["keel"]));
  }
  if (platform === "linux") {
    const dataHome = env["XDG_DATA_HOME"];
    if (dataHome !== undefined && isAbsolute(platform, dataHome)) return at(platform, join(platform, dataHome, ["keel"]));
  }
  if (!isAbsolute(platform, home)) return error("home-invalid");
  if (platform === "darwin") return at(platform, join(platform, home, ["Library", "Application Support", "keel"]));
  return at(platform, join(platform, home, [".local", "share", "keel"]));
}
