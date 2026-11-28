import { DEFAULT_LOCALE, isValidLocale, type SupportedLocale } from "../locales";

/** Pure project/line projection shared by all template context loaders. */
type DonationLine = { amount: number; amountUSD: number | null; shareCount?: number | null };
type CampaignName = { title: string; translations?: ReadonlyArray<{ locale: string; title: string | null }> };
type CategoryName = { name: string; translations?: ReadonlyArray<{ locale: string; name: string | null }> };
export type DonationProjectSource = {
  locale?: string | null;
  items: Array<DonationLine & { campaign: CampaignName | null }>;
  categoryItems?: Array<DonationLine & { category: CategoryName | null }>;
  waqfItems?: Array<DonationLine & { unit: string; count: number }>;
};

function normalizedLocale(value?: string | null): string {
  const key = (value || "").trim().toLowerCase().split(/[-_]/)[0];
  return key === "nb" ? "no" : key;
}

/** The checkout language wins over an older account preference. No locale is inferred from currency. */
export function donationMessageLocale(...candidates: Array<string | null | undefined>): SupportedLocale {
  for (const value of candidates) {
    const locale = normalizedLocale(value);
    if (isValidLocale(locale)) return locale;
  }
  return DEFAULT_LOCALE;
}

// A missing translation must not insert the Arabic canonical name into a foreign-language receipt.
const PROJECT_LABELS: Record<SupportedLocale, { project: string; category: string }> = {
  ar: { project: "مشروع التبرع", category: "تصنيف التبرع" },
  tr: { project: "Bağış projesi", category: "Bağış kategorisi" },
  en: { project: "Donation project", category: "Donation category" },
  sq: { project: "Projekt dhurimi", category: "Kategori dhurimi" },
};

export function donationCampaignTitle(campaign: CampaignName, requestedLocale?: string | null): string {
  const locale = donationMessageLocale(requestedLocale);
  return (locale === "ar" ? campaign.title : campaign.translations?.find((t) => normalizedLocale(t.locale) === locale)?.title)?.trim()
    || PROJECT_LABELS[locale].project;
}

function donationCategoryTitle(category: CategoryName, locale: SupportedLocale): string {
  return (locale === "ar" ? category.name : category.translations?.find((t) => normalizedLocale(t.locale) === locale)?.name)?.trim()
    || PROJECT_LABELS[locale].category;
}

// Generic labels describe the actual line kind; never invent a campaign for missing legacy data.
const LABELS: Record<string, { general: string; share: string; meter: string }> = {
  ar: { general: "تبرع عام", share: "سهم وقفي", meter: "متر وقفي" },
  tr: { general: "Genel bağış", share: "Vakıf hissesi", meter: "Vakıf metre bağışı" },
  en: { general: "General donation", share: "Waqf share", meter: "Waqf metre" },
  sq: { general: "Dhurim i përgjithshëm", share: "Pjesë vakëfi", meter: "Metër vakëfi" },
};

export function donationProjectSummary(donation: DonationProjectSource): {
  campaignTitle: string;
  lines: Array<DonationLine & { campaignTitle: string }>;
} {
  const locale = donationMessageLocale(donation.locale);
  const labels = LABELS[locale];
  const lines = [
    ...donation.items.map((item) => ({
      amount: item.amount, amountUSD: item.amountUSD, shareCount: item.shareCount,
      campaignTitle: item.campaign ? donationCampaignTitle(item.campaign, locale) : labels.general,
    })),
    ...(donation.categoryItems ?? []).map((item) => ({
      amount: item.amount, amountUSD: item.amountUSD, shareCount: null,
      campaignTitle: item.category ? donationCategoryTitle(item.category, locale) : labels.general,
    })),
    ...(donation.waqfItems ?? []).map((item) => ({
      amount: item.amount, amountUSD: item.amountUSD, shareCount: item.count,
      campaignTitle: item.unit === "METER" ? labels.meter : labels.share,
    })),
  ];
  return {
    // Keep every monetary line while avoiding repeated display titles in a short notification.
    campaignTitle: [...new Set(lines.map((line) => line.campaignTitle))].join(locale === "ar" ? "، " : ", ") || labels.general,
    lines,
  };
}

const DONOR_LABELS:Record<string,string>={ar:"الداعم الكريم",tr:"Bağışçımız",en:"Supporter",sq:"donator",};
/** A neutral salutation is not a fabricated personal name. Never persist it on the user. */
export function templateDonorName(name:string|null|undefined,locale?:string|null):string{
 const key=String(locale || "ar").toLowerCase().split(/[-_]/)[0];return name?.trim() || DONOR_LABELS[key==="nb"?"no":key] || DONOR_LABELS.ar;
}
