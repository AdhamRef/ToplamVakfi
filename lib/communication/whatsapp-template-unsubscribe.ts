import { type SupportedLocale } from "../locales";

const COPY: Record<SupportedLocale, { button: string; footer: string }> = {
  ar: { button: "إيقاف", footer: "لإلغاء الاشتراك اضغط «إيقاف» أو أرسل STOP." },
  tr: { button: "Dur", footer: "Durdurmak için düğmeye basın veya STOP yazın." },
  en: { button: "Stop", footer: "Tap Stop or reply STOP to stop messages." },
  sq: { button: "Çregjistrohu", footer: "Për t’u çregjistruar, shtypni ose përgjigjuni STOP." },
};
function normalize(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .normalize("NFKC")
    .replace(/[إأآٱ]/g, "ا")
    .trim()
    .toLowerCase()
    .replace(/^[\p{P}\p{S}\s]+|[\p{P}\p{S}\s]+$/gu, "")
    .replace(/\s+/gu, " ");
}
export function isWhatsappUnsubscribeQuickReply(value: string): boolean {
  const normalized = normalize(value);
  return normalized === "الغاء الاشتراك" || Object.values(COPY).some(copy => normalize(copy.button) === normalized);
}

export function hasWhatsappUnsubscribeQuickReply(buttons: unknown): boolean {
  return Array.isArray(buttons) && buttons.some((button) =>
    button && typeof button === "object" &&
    (button as { type?: unknown }).type === "QUICK_REPLY" &&
    typeof (button as { text?: unknown }).text === "string" &&
    isWhatsappUnsubscribeQuickReply((button as { text: string }).text),
  );
}

export function whatsappUnsubscribeCopy(locale: string): { button: string; footer: string } {
  const language = locale.toLowerCase().split(/[-_]/)[0].replace(/^nb$/, "no");
  return COPY[language as SupportedLocale] ?? COPY.en;
}
