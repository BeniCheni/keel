import { expect, test } from "vitest";
import * as entry from "./index.ts";

test("the entry exports exactly the six names", () => {
  expect(Object.keys(entry).sort()).toEqual(["PRINCIPAL_CENTS", "alertView", "evaluateNote", "finalPayout", "noteMetrics", "payoutSchedule"]);
  expect(entry.PRINCIPAL_CENTS).toBe(100000);
});
