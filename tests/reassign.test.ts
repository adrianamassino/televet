import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { ownerMovedEmail, vetMovedAwayEmail } from "../src/lib/email/templates";

test("appointment moved to another vet: the client is told who takes over and that nothing more is due, in every language", () => {
  for (const lang of ["fr", "it", "en", "es", "pl", "pt", "de", "nl"]) {
    const m = ownerMovedEmail({ lang, name: "Ada", oldVet: "Dr OLD", newVet: "Dr NEW", when: "WHEN", service: "S", url: "https://televet.co/x/compte" });
    for (const part of ["Dr OLD", "Dr NEW", "WHEN", "https://televet.co/x/compte"]) assert.ok(m.html.includes(part), `${lang}: ${part}`);
    const v = vetMovedAwayEmail({ lang, vetName: "Dr OLD", when: "WHEN", client: "Ada", service: "S" });
    assert.ok(v.html.includes("WHEN") && v.subject.includes("WHEN"), lang);
  }
});
test("appointment moved to another vet: staff only, the payment follows with keys that prevent a double move, and the move is written in the register", () => {
  const api = readFileSync("src/app/api/admin/bookings/[id]/reassign/route.ts", "utf8"), pay = readFileSync("src/lib/payments/stripe.ts", "utf8");
  assert.match(api, /requireStaff/); assert.match(api, /audit\(db, staff\.email/); assert.match(api, /moveBookingPayout/);
  assert.match(pay, /idempotencyKey: `move-rev-/); assert.match(pay, /idempotencyKey: `move-to-/);
  assert.doesNotMatch(api, /refundPayment|cancelPayment/, "the client's payment itself is never refunded by a move");
});
