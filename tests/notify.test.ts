import { test } from "node:test";
import assert from "node:assert/strict";
import { parseFrom } from "../src/lib/notify";

test("sender: name and address are split for providers that want them apart", () => {
  assert.deepEqual(parseFrom("Televet <no-reply@televet.co>"), { name: "Televet", email: "no-reply@televet.co" });
  assert.deepEqual(parseFrom("no-reply@televet.co"), { email: "no-reply@televet.co" });
  assert.deepEqual(parseFrom('"Televet Pro" <pro@televet.co>'), { name: "Televet Pro", email: "pro@televet.co" });
});
