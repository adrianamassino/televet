import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { ownerProposalEmail, vetProposalAnswerEmail } from "../src/lib/email/templates";

const LANGS = ["fr", "it", "en", "es", "pl", "pt", "de", "nl"];
test("proposal of another time: the client's e-mail shows both times and a way to answer, in every language", () => {
  for (const lang of LANGS) {
    const m = ownerProposalEmail({ lang, name: "Ada", practice: "Dr Test", now: "NOW-TIME", next: "NEXT-TIME", note: "NOTE-TEXT", service: "S", url: "https://televet.co/x/compte" });
    for (const part of ["NOW-TIME", "NEXT-TIME", "NOTE-TEXT", "Dr Test", "https://televet.co/x/compte"]) assert.ok(m.html.includes(part), `${lang}: ${part}`);
    assert.ok(m.subject.includes("NEXT-TIME"));
    const yes = vetProposalAnswerEmail({ lang, vetName: "Dr Test", accepted: true, when: "W", client: "Ada", service: "S", dashboardUrl: "https://televet.co/d" });
    const no = vetProposalAnswerEmail({ lang, vetName: "Dr Test", accepted: false, when: "W", client: "Ada", service: "S", dashboardUrl: "https://televet.co/d" });
    assert.notEqual(yes.subject, no.subject, `${lang}: accepted and kept are told apart`);
  }
});
test("proposal of another time: texts in the eight languages on both sides, nothing moves on the payment, the client accepts or picks another free time (never keep-the-same-time)", () => {
  const vet = readFileSync("src/components/vet/ProposeTime.tsx", "utf8"), owner = readFileSync("src/components/OwnerAccount.tsx", "utf8");
  for (const lang of LANGS) { assert.match(vet, new RegExp(`\\n  ${lang}: \\{ open: `), `vet panel in ${lang}`); assert.match(owner, new RegExp(`\\n  ${lang}: \\{ title: "\\{who\\}`), `client answer in ${lang}`); }
  const api = readFileSync("src/app/api/bookings/[id]/proposal/route.ts", "utf8");
  assert.doesNotMatch(api, /refund|cancelPayment|capturePayment|status: "cancelled"/, "answering a proposal never touches the payment nor cancels");
  assert.match(api, /reminder_24h_sent_at: null/, "reminders start again for the new time");
  assert.match(api, /computeSlots/, "a time picked by the client is checked against the vet's free times");
  assert.doesNotMatch(owner, /Garder l'horaire|Mantieni l'orario|Keep the current time/, "no button to keep a time the vet cannot make");
});
