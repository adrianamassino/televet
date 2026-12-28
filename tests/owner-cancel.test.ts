import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { confirmationEmail, vetCancelledEmail } from "../src/lib/email/templates";

test("owner cancellation: confirmed appointments too, until they start; the refund is never automatic", () => {
  const src = readFileSync("src/app/api/bookings/[id]/cancel/route.ts", "utf8");
  assert.match(src, /b\.owner_id !== user\.id/, "only the owner of the booking");
  assert.match(src, /already_started/, "not after the start");
  assert.doesNotMatch(src, /refundPayment/, "cancelling never refunds a captured payment by itself");
  assert.match(src, /notifyStaffRefundWaiting\(id\)/, "staff are told that a refund waits for approval");
  assert.match(src, /REFUND_NOTICE_MS = 24 \* 3600 \* 1000/, "a refund can be asked up to 24 hours before");
  assert.match(src, /refundWaiting = wasConfirmed && paid && inTime/, "later than that no refund request is opened");
  const rs = readFileSync("src/app/api/bookings/[id]/reschedule-request/route.ts", "utf8");
  assert.match(rs, /b\.owner_id !== user\.id/); assert.match(rs, /not_confirmed/);
  const adm = readFileSync("src/app/api/admin/bookings/[id]/refund/route.ts", "utf8");
  assert.ok(adm.indexOf("requireStaff(req)") > 0 && adm.indexOf("requireStaff(req)") < adm.indexOf("refundPayment(b.payment_ref)"), "only staff approve a refund");
  assert.match(adm, /\.eq\("payment_status", b\.payment_status\)/, "no double refund");
  assert.match(src, /\.eq\("status", b\.status\)/, "no double cancellation");
  assert.match(src, /notifyVetCancelled\(id\)/, "the vet is told by e-mail");
});

test("e-mails: the confirmation carries the manage-or-cancel link; no empty name; eight languages", () => {
  const base = { name: "", when: "x", withName: "Dr A", service: "s", appUrl: "https://televet.co", manageUrl: "https://televet.co/fr/fr/compte" };
  const seen = new Set<string>();
  for (const lang of ["fr", "it", "en", "es", "pt", "de", "pl", "nl"]) {
    const m = confirmationEmail({ ...base, lang });
    assert.ok(m.html.includes('href="https://televet.co/fr/fr/compte"'), lang);
    assert.doesNotMatch(m.html, /\w ,<\/p>/, `${lang}: greeting without a hole`);
    const v = vetCancelledEmail({ lang, vetName: "Dr A", when: "x", client: "C", service: "s", paidOnline: true, dashboardUrl: "https://televet.co/fr/fr/pro/dashboard" });
    seen.add(v.subject);
  }
  assert.equal(seen.size, 8, "one subject per language");
  assert.ok(!confirmationEmail({ ...base, lang: "fr", manageUrl: null }).html.includes("/compte"));
});
