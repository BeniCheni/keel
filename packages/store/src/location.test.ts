import { win32 } from "node:path";
import { expect, test } from "vitest";
import { storePath } from "./location.ts";

const path = (dir: string, file: string) => ({ kind: "path", dir, file });
const error = (code: string) => ({ kind: "error", code });

test("KEEL_DATA_DIR /tmp/kd is used unchanged on darwin and linux, and is relative on win32", () => {
  for (const platform of ["darwin", "linux"]) {
    expect(storePath({ env: { KEEL_DATA_DIR: "/tmp/kd" }, platform, home: "/home/u" })).toEqual(
      path("/tmp/kd", "/tmp/kd/keel.sqlite"),
    );
  }
  expect(storePath({ env: { KEEL_DATA_DIR: "/tmp/kd" }, platform: "win32", home: "" })).toEqual(error("data-dir-relative"));
});

test("on win32 only a drive letter, colon and backslash is absolute, though node:path's win32.isAbsolute accepts all three", () => {
  expect(storePath({ env: { KEEL_DATA_DIR: "C:\\kd" }, platform: "win32", home: "" })).toEqual(
    path("C:\\kd", "C:\\kd\\keel.sqlite"),
  );
  for (const dir of ["\\\\server\\share\\kd", "C:/kd"]) {
    expect(storePath({ env: { KEEL_DATA_DIR: dir }, platform: "win32", home: "" })).toEqual(error("data-dir-relative"));
  }
  for (const dir of ["C:\\kd", "\\\\server\\share\\kd", "C:/kd"]) expect(win32.isAbsolute(dir)).toBe(true);
});

test("an empty KEEL_DATA_DIR is data-dir-empty and a relative one is data-dir-relative", () => {
  for (const platform of ["darwin", "linux", "win32"]) {
    expect(storePath({ env: { KEEL_DATA_DIR: "" }, platform, home: "/home/u" })).toEqual(error("data-dir-empty"));
    expect(storePath({ env: { KEEL_DATA_DIR: "kd" }, platform, home: "/home/u" })).toEqual(error("data-dir-relative"));
  }
});

test("KEEL_DATA_DIR needs no home", () => {
  expect(storePath({ env: { KEEL_DATA_DIR: "/tmp/kd" }, platform: "darwin", home: "" })).toEqual(
    path("/tmp/kd", "/tmp/kd/keel.sqlite"),
  );
});

test("darwin defaults to Library/Application Support under home", () => {
  expect(storePath({ env: {}, platform: "darwin", home: "/Users/u" })).toEqual(
    path("/Users/u/Library/Application Support/keel", "/Users/u/Library/Application Support/keel/keel.sqlite"),
  );
});

test("linux uses an absolute XDG_DATA_HOME, and otherwise .local/share under home", () => {
  expect(storePath({ env: { XDG_DATA_HOME: "/x" }, platform: "linux", home: "/home/u" })).toEqual(
    path("/x/keel", "/x/keel/keel.sqlite"),
  );
  const fallback = path("/home/u/.local/share/keel", "/home/u/.local/share/keel/keel.sqlite");
  expect(storePath({ env: { XDG_DATA_HOME: "" }, platform: "linux", home: "/home/u" })).toEqual(fallback);
  expect(storePath({ env: {}, platform: "linux", home: "/home/u" })).toEqual(fallback);
  expect(storePath({ env: { XDG_DATA_HOME: "x" }, platform: "linux", home: "/home/u" })).toEqual(fallback);
});

test("win32 uses an absolute APPDATA and needs no home, and otherwise is app-data-unset", () => {
  expect(storePath({ env: { APPDATA: "C:\\Users\\u\\AppData\\Roaming" }, platform: "win32", home: "" })).toEqual(
    path("C:\\Users\\u\\AppData\\Roaming\\keel", "C:\\Users\\u\\AppData\\Roaming\\keel\\keel.sqlite"),
  );
  expect(storePath({ env: {}, platform: "win32", home: "C:\\Users\\u" })).toEqual(error("app-data-unset"));
  expect(storePath({ env: { APPDATA: "" }, platform: "win32", home: "C:\\Users\\u" })).toEqual(error("app-data-unset"));
  expect(storePath({ env: { APPDATA: "Roaming" }, platform: "win32", home: "C:\\Users\\u" })).toEqual(error("app-data-unset"));
});

test("any other platform is platform-unsupported", () => {
  expect(storePath({ env: {}, platform: "freebsd", home: "/home/u" })).toEqual(error("platform-unsupported"));
  expect(storePath({ env: { KEEL_DATA_DIR: "/tmp/kd" }, platform: "freebsd", home: "/home/u" })).toEqual(
    error("platform-unsupported"),
  );
});

test("a home that is needed and empty or relative is home-invalid", () => {
  expect(storePath({ env: {}, platform: "darwin", home: "" })).toEqual(error("home-invalid"));
  expect(storePath({ env: {}, platform: "darwin", home: "Users/u" })).toEqual(error("home-invalid"));
  expect(storePath({ env: {}, platform: "linux", home: "" })).toEqual(error("home-invalid"));
  expect(storePath({ env: { XDG_DATA_HOME: "/x" }, platform: "linux", home: "" })).toEqual(
    path("/x/keel", "/x/keel/keel.sqlite"),
  );
});
