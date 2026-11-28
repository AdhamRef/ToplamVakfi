import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
const read = (p: string) => fs.readFileSync(p, "utf8");

// ToplamVakfi: the #274 account invitation is not ported (it needs Minber's donor sign-in-by-code system).

test("the donor's profile opens their WhatsApp conversation, and the page finds it by phone", () => {
  assert.match(read("components/dashboard/ViewUserProfileDialog.tsx"), /\/dashboard\/communication\/conversations\?phone=\$\{encodeURIComponent\(user\.phone\)\}/);
  const page = read("app/(dashboard)/dashboard/communication/conversations/_components/ConversationsWorkspace.tsx");
  assert.match(page, /new URLSearchParams\(window\.location\.search\)\.get\("phone"\)/);
  assert.match(page, /if \(hit\) \{ setActiveId\(hit\.id\); setWantedPhone\(""\); \}/);
});
