import { unstable_cache } from "next/cache";
import { prisma } from "@/lib/prisma";
import { messagesFor } from "@/i18n/locale-messages";
import {
  CONTENT_LOCALES,
  parseHomeContent,
  parsePartners,
  pickText,
  type HomeContentConfig,
  type PartnerItem,
  type PartnersConfig,
  type PartnerView,
} from "./site-content";

/**
 * Server reads of the dashboard-edited site content (`site-content.ts`).
 * A database that is down yields the defaults: the pages still render as they
 * did before anything was edited.
 */

async function readSettings(): Promise<{ homeContent: unknown; partners: unknown }> {
  try {
    const row = await prisma.globalSettings.findFirst({
      orderBy: { createdAt: "asc" },
      select: { homeContent: true, partners: true },
    });
    return { homeContent: row?.homeContent ?? null, partners: row?.partners ?? null };
  } catch (e) {
    console.error("site-content read:", e);
    return { homeContent: null, partners: null };
  }
}

export async function readHomeContent(): Promise<HomeContentConfig> {
  return parseHomeContent((await readSettings()).homeContent);
}

export async function readPartnersConfig(): Promise<PartnersConfig | null> {
  return parsePartners((await readSettings()).partners);
}

/** Cached under the homepage tag: the dashboard's Save refreshes every page that shows it. */
export const readHomeContentCached = unstable_cache(readHomeContent, ["tv-home-content"], { revalidate: 60, tags: ["minbar-home"] });
export const readPartnersConfigCached = unstable_cache(readPartnersConfig, ["tv-partners"], { revalidate: 60, tags: ["minbar-home"] });

const DEFAULT_PARTNER_KEYS = ["p1", "p2", "p3", "p4", "p5", "p6", "p7"] as const;

/** Today's partners from the translations, in the editable shape (the dashboard's starting list). */
export function defaultPartnerItems(): PartnerItem[] {
  return DEFAULT_PARTNER_KEYS.map((key) => {
    const text: PartnerItem["text"] = {};
    for (const locale of CONTENT_LOCALES) {
      const partner = ((messagesFor(locale).partner ?? {}) as Record<string, unknown>)[key] as Record<string, string> | undefined;
      if (partner?.name) text[locale] = { name: partner.name, text: partner.text ?? "", country: partner.country ?? "" };
    }
    return { id: key, logo: null, url: null, text };
  });
}

/** The partners as the public pages draw them, in this language. */
export async function readPartnerViews(locale: string): Promise<PartnerView[]> {
  const config = await readPartnersConfigCached();
  const items = config?.items.length ? config.items : defaultPartnerItems();
  return items.map((item) => ({
    id: item.id,
    name: pickText(item.text, locale, "name") ?? "",
    text: pickText(item.text, locale, "text") ?? "",
    country: pickText(item.text, locale, "country") ?? "",
    logo: item.logo,
    url: item.url,
  }));
}
