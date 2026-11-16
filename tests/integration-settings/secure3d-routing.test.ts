import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolveGateway } from "../../lib/payment-gateway";
import { stripeFallbackPath, wantsStripeFallback } from "../../lib/payfor";

/**
 * Gateway routing: every one-time gift runs on PayFor (3D), whatever its
 * currency; every plan runs on Stripe. A PayFor decline is handed back to the
 * checkout to finish on Stripe with the same basket and details; when Stripe
 * fails too, the donor reaches the donation-failed page. A plan never reaches
 * PayFor, which only takes single 3D charges.
 */

const base = { mainGateway: "STRIPE" as const, payforEnabled: true };

test("a one-time gift runs on PayFor in any currency", () => {
  for (const currency of ["TRY", "USD", "EUR", "GBP", "SAR"]) {
    assert.equal(resolveGateway({ ...base, currency, donationType: "ONE_TIME" }), "PAYFOR");
  }
});

test("a plan runs on Stripe, and so does a one-time gift once PayFor is off or has declined it", () => {
  for (const donationType of ["DAILY", "FRIDAY", "MONTHLY"] as const) {
    assert.equal(resolveGateway({ ...base, currency: "TRY", donationType }), "STRIPE");
  }
  assert.equal(resolveGateway({ ...base, payforEnabled: false, currency: "TRY", donationType: "ONE_TIME" }), "STRIPE");
  assert.equal(resolveGateway({ ...base, currency: "USD", donationType: "ONE_TIME", forceStripe: true }), "STRIPE");
});

test("fallback: only an attempt that asked for it returns to the checkout", () => {
  assert.equal(wantsStripeFallback({ payforRequest: { fallbackToStripe: true } }), true);
  assert.equal(wantsStripeFallback({ payforRequest: { fallbackToStripe: false } }), false);
  assert.equal(wantsStripeFallback({ payforRequest: {} }), false);
  assert.equal(wantsStripeFallback(null), false);
  assert.equal(stripeFallbackPath("en", "abc123"), "/en/checkout?fallback=abc123");
});

test("checkout: the fallback pins Stripe, and a Stripe failure ends on the donation-failed page", () => {
  const page = readFileSync("components/minbar/checkout/CheckoutPage.tsx", "utf8");
  assert.match(page, /forceStripe: fellBackFrom3d/);
  assert.match(page, /\{ fallbackToStripe: gateway === "PAYFOR" \}/);
  assert.match(page, /donation-failed\?donationId=/);
  assert.doesNotMatch(page, /secure3dOffered/);
});
