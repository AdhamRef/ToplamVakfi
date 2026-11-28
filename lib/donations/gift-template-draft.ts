import { RECEIPT_BRANDS, receiptLocale } from "../templates/receipt-localization";
import type { SupportedLocale } from "../locales";
import { whatsappUnsubscribeCopy } from "../communication/whatsapp-template-unsubscribe";

export const GIFT_WHATSAPP_TEMPLATE = "mia_gift_donation_v1";
// Meta accepted only part of v1 as UTILITY and classifies other translations
// as MARKETING. Keep those submissions intact and use a consistently classified
// successor. The send path retains an approved exact-language v1 during review.
export const GIFT_WHATSAPP_SUCCESSOR = "mia_gift_donation_v2";

export function giftTemplateVariant(raw: unknown, locale: SupportedLocale) {
  const unsubscribe = whatsappUnsubscribeCopy(locale);
  return {
    body: giftTemplateBody(raw, locale),
    header: { type: "NONE" as const },
    headerText: "",
    footerText: unsubscribe.footer,
    buttons: [{ type: "QUICK_REPLY" as const, text: unsubscribe.button }],
  };
}

const GIFT_COPY: Record<SupportedLocale, [string, string, string, string]> = {
  ar: ["إشعار بإهداء تبرع خيري\n\nيسعدنا إبلاغك بوصول إهداء باسمك. تجد أدناه تفاصيل التبرع ورسالة المُهدي ورابط شهادة الإهداء الخاصة بك.", "رسالة المُهدي:", "لفتح شهادة الإهداء وتنزيلها، استخدم الرابط التالي:", "يمكنك الاحتفاظ بالشهادة ومشاركتها مع من تحب. إذا احتجت إلى مساعدة بشأن هذا الإهداء، تواصل معنا عبر الموقع الرسمي للمؤسسة."],
  tr: ["Adınıza yapılan bağış hediyesi hakkında\n\nAdınıza bir bağış hediyesi yapıldığını bildirmekten mutluluk duyarız. Bağış bilgileri, bağışçının mesajı ve hediye belgenizin bağlantısı aşağıdadır.", "Bağışçının mesajı:", "Hediye belgenizi görüntülemek ve indirmek için bu bağlantıyı kullanın:", "Belgenizi saklayabilir ve sevdiklerinizle paylaşabilirsiniz. Bu hediye hakkında yardıma ihtiyacınız olursa kurumumuzun resmî web sitesinden bize ulaşabilirsiniz."],
  en: ["A charitable donation gift in your name\n\nWe are pleased to let you know that a donation gift has been made in your name. The donation details, the donor’s message and your gift certificate link are below.", "The donor’s personal message:", "Use this link to view and download your gift certificate:", "You may keep the certificate and share it with your loved ones. If you need help with this gift, please contact our team through the foundation’s official website."],
  sq: ["Një dhurim bamirësie si dhuratë në emrin tuaj\n\nKemi kënaqësinë t’ju njoftojmë se është bërë një dhurim në emrin tuaj. Më poshtë gjeni hollësitë, mesazhin e dhuruesit dhe lidhjen e certifikatës suaj.", "Mesazhi personal i dhuruesit:", "Përdorni këtë lidhje për të parë dhe shkarkuar certifikatën e dhuratës:", "Mund ta ruani certifikatën dhe ta ndani me të afërmit. Nëse keni nevojë për ndihmë lidhur me këtë dhuratë, kontaktoni ekipin tonë përmes faqes zyrtare të fondacionit."],
};

function giftTemplateFields(raw: unknown): [string, string] {
  const messages = raw && typeof raw === "object" ? raw as Record<string, unknown> : {};
  if (typeof messages.whatsappBody !== "string" || !messages.whatsappBody || typeof messages.whatsappAmount !== "string" || !messages.whatsappAmount) throw new Error("GIFT_TRANSLATION_MISSING");
  const replace = (text: string) => text.replace(/\{(recipientName|donorName|project|amount)\}/g, (_, name: string) => `{{gift.${name}}}`);
  return [replace(messages.whatsappBody), replace(messages.whatsappAmount)];
}

/** Exact previous managed draft, used only to recognize a failed, unsubmitted seed. */
export function legacyGiftTemplateBody(raw: unknown, locale = "ar"): string {
  return [...giftTemplateFields(raw), "{{gift.message}}", "{{gift.certificateUrl}}", RECEIPT_BRANDS[receiptLocale(locale)]].join("\n\n");
}

/** Same six gift fields, with fixed introductory text and labelled details in every locale. */
export function giftTemplateBody(raw: unknown, locale = "ar"): string {
  const resolved = receiptLocale(locale), copy = GIFT_COPY[resolved];
  const [body, amount] = giftTemplateFields(raw);
  return [copy[0], body, amount, `${copy[1]}\n{{gift.message}}`, `${copy[2]}\n{{gift.certificateUrl}}`, copy[3], RECEIPT_BRANDS[resolved]].join("\n\n");
}
