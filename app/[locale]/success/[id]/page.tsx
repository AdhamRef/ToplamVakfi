import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getDonationSummary } from "@/lib/minbar/donation";
import { ensureDonationDocuments } from "@/lib/certificates/issue";
import { successDocumentsFor } from "@/lib/certificates/documents";
import { reconcileStripeDonation } from "@/lib/donations/reconcile-stripe-donation";
import { donationAccess } from "@/lib/certificates/http";
import MinbarMessages from "@/components/minbar/MinbarMessages";
import SuccessPage from "@/components/minbar/success/SuccessPage";
import DonationTrustMark from "@/components/minbar/success/DonationTrustMark";

interface Props {
  params: Promise<{ locale: string; id: string }>;
  /** `t`  the guest's access token the gateway redirect / checkout appended. */
  searchParams: Promise<{ t?: string }>;
}

/** The page's own namespaces, on top of the shell bundle. */
const NAMESPACES = ["cart", "certificates", "Recurring", "tvPayment"] as const;

/**
 * Never indexed: this page belongs to one donation and is reachable by its id.
 * `PRODUCTION_SEO_CONTRACT.md` lists the success screen among the noindex
 * routes.
 */
export const metadata: Metadata = {
  robots: { index: false, follow: false },
};
export const dynamic = "force-dynamic";

/**
 * Donation received  `ToplamVakfi-design/Toplum Vakfı Thank You.dc.html`.
 *
 * This lives at `/success/{id}` rather than at the handoff's own slug because
 * that is the address the payment gateways redirect to on a successful 3-D
 * Secure return (`app/api/payfor/3dpay/ok`, `app/api/albaraka/3d/callback`).
 *
 * An unknown id, or a donation that has not settled, is a 404 rather than a
 * congratulation: a pending bank transfer has its own screen, and telling a
 * donor a payment succeeded when it has not is the one thing this page must
 * never do.
 *
 * The documents (`CERTIFICATES_DOWNLOADS_HANDOFF §5`) are issued here on the
 * server the first time a confirmed donation is shown  the same records the
 * PDF endpoints and the email read, so a reload never mints a second serial.
 * A Stripe donor usually arrives before the webhook; the reconcile call
 * confirms with Stripe directly so the certificate is not a page-refresh away.
 */
export default async function Success({ params, searchParams }: Props) {
  const { locale, id } = await params;
  const { t: token } = await searchParams;
  await reconcileStripeDonation(id).catch(() => undefined);
  const donation = await getDonationSummary(id, locale);
  if (!donation) notFound();

  /* The id is not the key to this page: a signed-in owner or revenue user is
     let in by their session, everyone else by the `?t=` token the checkout or
     the gateway redirect appended (`DEPLOYED_VS_DESIGN_AUDIT.md` § P1.2). A
     404, not a 403  the page must not confirm that the id exists. */
  const access = await donationAccess(id, token);
  if (!access.allowed) notFound();

  const issued = await ensureDonationDocuments(id).catch((error) => {
    console.error("[success] issuing documents failed:", error);
    return null;
  });
  const documents = await successDocumentsFor(id, issued);

  return (
    <MinbarMessages locale={locale} namespaces={NAMESPACES}>
      <DonationTrustMark donationId={id} token={token ?? null} />
      <SuccessPage donation={donation} documents={documents} accessToken={token ?? null} />
    </MinbarMessages>
  );
}
