/**
 * Which gateway a given donation should be charged through.
 *
 * Two rails take new payments:
 *   - PAYFOR    Ziraat Katılım 3D Secure: every one-time donation, in any
 *                currency (the initiate route converts the total to TRY), as
 *                long as the admin leaves its switch on.
 *   - STRIPE    the main gateway: every recurring donation (monthly), and a
 *                one-time donation when PayFor is switched off or has already
 *                declined it (`forceStripe`).
 *
 * The fallback runs one way: a PayFor decline hands the donor back to the
 * checkout with the same basket and details to finish on Stripe; when Stripe
 * fails too, the donor lands on the donation-failed page. A plan cannot fall
 * back to PayFor  it only takes single 3D charges with the donor present 
 * so a failed Stripe plan goes straight to the donation-failed page.
 *
 * Albaraka used to be selectable as the main gateway; Stripe has replaced it.
 * A stored `mainGateway: "ALBARAKA"` now reads as Stripe. Plans already billed
 * by Albaraka keep their own rail (`planRail`) and are not moved.
 */

import { railForFrequency } from "./donations/recurring-schedule";

/** Gateway an admin can nominate as the main one in the dashboard. */
export type MainGateway = "STRIPE" | "ALBARAKA";

/** Gateway actually used to charge a specific donation. */
export type ResolvedGateway = "STRIPE" | "ALBARAKA" | "PAYFOR";

export const MAIN_GATEWAYS: readonly MainGateway[] = ["STRIPE"] as const;

export function isMainGateway(value: unknown): value is MainGateway {
  return value === "STRIPE" || value === "ALBARAKA";
}

/** The main gateway for new payments: always Stripe, whatever was stored (an old "ALBARAKA" included). */
export function parseMainGateway(value: unknown): MainGateway {
  return isMainGateway(value) && MAIN_GATEWAYS.includes(value) ? value : "STRIPE";
}

export type GatewayResolutionInput = {
  mainGateway: MainGateway;
  payforEnabled: boolean;
  /** ISO currency the donor is giving in, e.g. "TRY". */
  currency: string;
  /**
   * Recurring donations  daily, every Friday or monthly  create a
   * subscription on the main gateway. `ONE_TIME` is the only value
   * that reaches a bank rail.
   */
  donationType?: "ONE_TIME" | "DAILY" | "FRIDAY" | "MONTHLY" | null;
  /**
   * Set once a gateway has already failed and the donor was handed a Stripe
   * PaymentIntent to retry with  that forces Stripe for the rest of the attempt.
   */
  forceStripe?: boolean;
};

export function resolveGateway({
  mainGateway,
  payforEnabled,
  currency,
  donationType = "ONE_TIME",
  forceStripe = false,
}: GatewayResolutionInput): ResolvedGateway {
  if (forceStripe) return "STRIPE";
  // A plan runs on the main gateway at every cadence (`railForFrequency`).
  if (donationType && donationType !== "ONE_TIME") {
    return railForFrequency(donationType, mainGateway);
  }
  // Every one-time donation, whatever its currency, runs on PayFor while the
  // admin switch is on. `currency` is kept on the input for callers' logs.
  void currency;
  if (payforEnabled && donationType === "ONE_TIME") return "PAYFOR";
  return mainGateway;
}

/** Lower-case name used by the analytics/pixel layer. */
export function gatewayAnalyticsName(
  gateway: ResolvedGateway
): "stripe" | "albaraka" | "payfor" {
  return gateway.toLowerCase() as "stripe" | "albaraka" | "payfor";
}

/** True when the gateway needs raw card inputs rendered on our own checkout step. */
export function gatewayUsesOwnCardForm(gateway: ResolvedGateway): boolean {
  return gateway === "PAYFOR" || gateway === "ALBARAKA";
}
