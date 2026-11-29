/**
 * Homepage and site content the dashboard edits, stored as two optional JSON
 * fields on `GlobalSettings`:
 *
 *  - `homeContent`  the homepage slider's pictures, the featured «قصص من
 *    الواقع» story with its video, and the video box of the stories page;
 *  - `partners`     the partners shown as logos on the partnerships page and
 *    the homepage strip.
 *
 * Client-safe: no Prisma here, so the dashboard forms and the public pages can
 * import the types, defaults and parsers. The server read lives in
 * `site-content-read.ts`.
 *
 * Every text is kept per language. A language left empty falls back to the
 * site's own translated wording, so nothing on the page goes blank: until
 * someone edits a field, the site shows exactly what it showed before.
 */

export const CONTENT_LOCALES = ["ar", "en", "tr", "sq"] as const;
export type ContentLocale = (typeof CONTENT_LOCALES)[number];

/** Field values per language: `{ ar: { title: "…" }, en: { … } }`. */
export type LocalizedFields<K extends string> = Partial<Record<ContentLocale, Partial<Record<K, string>>>>;

export const STORY_TEXT_FIELDS = ["title", "lead", "storyTitle", "storyProject", "storyText", "watch", "caption"] as const;
export type StoryTextField = (typeof STORY_TEXT_FIELDS)[number];

export const PARTNER_TEXT_FIELDS = ["name", "text", "country"] as const;
export type PartnerTextField = (typeof PARTNER_TEXT_FIELDS)[number];

/** A video the site plays in place: a YouTube link, or a file uploaded to Cloudinary. */
export interface SiteVideo {
  kind: "youtube" | "file";
  url: string;
}

export interface HomeStoryConfig {
  text: LocalizedFields<StoryTextField>;
  /** The story's picture; empty uses one of the homepage photos. */
  image: string | null;
  /** «ادعم هذا المشروع» goes to this campaign; empty goes to all projects. */
  campaignId: string | null;
  video: SiteVideo | null;
  /** The picture over the video box before it plays. */
  videoCover: string | null;
}

export interface HomeContentConfig {
  /** The homepage slider, in order; empty uses the campaign photos as before. */
  heroImages: string[];
  story: HomeStoryConfig;
  /** «أناس حقيقيون تغيّرت حياتهم» on the stories page: a YouTube video and its cover. */
  storiesVideo: { url: string | null; cover: string | null };
}

export interface PartnerItem {
  id: string;
  logo: string | null;
  /** The partner's own site, if any. */
  url: string | null;
  text: LocalizedFields<PartnerTextField>;
}

export interface PartnersConfig {
  items: PartnerItem[];
}

export const MAX_HERO_IMAGES = 8;
export const MAX_PARTNERS = 60;
const MAX_TEXT = 2000;
const MAX_URL = 1000;

export const DEFAULT_HOME_CONTENT: HomeContentConfig = {
  heroImages: [],
  story: { text: {}, image: null, campaignId: null, video: null, videoCover: null },
  storiesVideo: { url: null, cover: null },
};

// ── Parsing (lenient: whatever is stored, the page gets a usable shape) ────────

const isRecord = (v: unknown): v is Record<string, unknown> => Boolean(v) && typeof v === "object" && !Array.isArray(v);

/** An http(s) or site-relative address, or null. */
export function safeUrl(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const url = raw.trim().slice(0, MAX_URL);
  if (!url) return null;
  if (/^https?:\/\//i.test(url)) return url;
  if (url.startsWith("/") && !url.startsWith("//")) return url;
  return null;
}

/** The 11-character id of a YouTube watch, share, shorts or embed link. */
export function youtubeId(raw: string | null | undefined): string | null {
  if (!raw) return null;
  try {
    const url = new URL(raw.trim());
    const host = url.hostname.replace(/^www\.|^m\./, "");
    let id: string | null = null;
    if (host === "youtu.be") id = url.pathname.slice(1).split("/")[0];
    else if (host === "youtube.com" || host === "youtube-nocookie.com") {
      if (url.pathname === "/watch") id = url.searchParams.get("v");
      else {
        const m = url.pathname.match(/^\/(?:shorts|embed|live|v)\/([^/?#]+)/);
        id = m ? m[1] : null;
      }
    }
    return id && /^[A-Za-z0-9_-]{11}$/.test(id) ? id : null;
  } catch {
    return null;
  }
}

/** The privacy-enhanced embed address for a YouTube link, autoplaying once opened. */
export function youtubeEmbedUrl(raw: string | null | undefined): string | null {
  const id = youtubeId(raw);
  return id ? `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0` : null;
}

function parseLocalized<K extends string>(raw: unknown, fields: readonly K[]): LocalizedFields<K> {
  const out: LocalizedFields<K> = {};
  if (!isRecord(raw)) return out;
  for (const locale of CONTENT_LOCALES) {
    const row = raw[locale];
    if (!isRecord(row)) continue;
    const kept: Partial<Record<K, string>> = {};
    for (const field of fields) {
      const value = row[field];
      if (typeof value === "string" && value.trim()) kept[field] = value.trim().slice(0, MAX_TEXT);
    }
    if (Object.keys(kept).length) out[locale] = kept;
  }
  return out;
}

function parseVideo(raw: unknown): SiteVideo | null {
  if (!isRecord(raw)) return null;
  const url = safeUrl(raw.url);
  if (!url) return null;
  if (raw.kind === "youtube") return youtubeId(url) ? { kind: "youtube", url } : null;
  if (raw.kind === "file") return /^https:\/\//i.test(url) ? { kind: "file", url } : null;
  return null;
}

export function parseHomeContent(raw: unknown): HomeContentConfig {
  if (!isRecord(raw)) return structuredClone(DEFAULT_HOME_CONTENT);
  const heroImages = Array.isArray(raw.heroImages)
    ? [...new Set(raw.heroImages.map(safeUrl).filter((u): u is string => Boolean(u)))].slice(0, MAX_HERO_IMAGES)
    : [];
  const story = isRecord(raw.story) ? raw.story : {};
  const campaignId = typeof story.campaignId === "string" && /^[a-f0-9]{24}$/i.test(story.campaignId) ? story.campaignId : null;
  const storiesVideo = isRecord(raw.storiesVideo) ? raw.storiesVideo : {};
  const storiesUrl = safeUrl(storiesVideo.url);
  return {
    heroImages,
    story: {
      text: parseLocalized(story.text, STORY_TEXT_FIELDS),
      image: safeUrl(story.image),
      campaignId,
      video: parseVideo(story.video),
      videoCover: safeUrl(story.videoCover),
    },
    storiesVideo: { url: storiesUrl && youtubeId(storiesUrl) ? storiesUrl : null, cover: safeUrl(storiesVideo.cover) },
  };
}

/** Null when nothing is stored: the pages then show the partners from the translations. */
export function parsePartners(raw: unknown): PartnersConfig | null {
  if (!isRecord(raw) || !Array.isArray(raw.items)) return null;
  const items: PartnerItem[] = [];
  const seen = new Set<string>();
  for (const entry of raw.items.slice(0, MAX_PARTNERS)) {
    if (!isRecord(entry)) continue;
    const text = parseLocalized(entry.text, PARTNER_TEXT_FIELDS);
    if (!Object.values(text).some((row) => row?.name)) continue;
    let id = typeof entry.id === "string" && /^[A-Za-z0-9_-]{1,40}$/.test(entry.id) ? entry.id : `p${items.length + 1}`;
    while (seen.has(id)) id = `${id}x`;
    seen.add(id);
    items.push({ id, logo: safeUrl(entry.logo), url: safeUrl(entry.url), text });
  }
  return { items };
}

// ── Validation for the dashboard's PUT (strict: refuse rather than silently drop) ─

export function validateHomeContentBody(body: unknown): HomeContentConfig {
  if (!isRecord(body)) throw new Error("محتوى غير صالح");
  if (Array.isArray(body.heroImages) && body.heroImages.length > MAX_HERO_IMAGES) {
    throw new Error(`الحد الأقصى ${MAX_HERO_IMAGES} صور للسلايدر`);
  }
  const story = isRecord(body.story) ? body.story : {};
  if (isRecord(story.video) && story.video.kind === "youtube" && !youtubeId(String(story.video.url ?? ""))) {
    throw new Error("رابط يوتيوب غير صالح لفيديو القصة");
  }
  const storiesVideo = isRecord(body.storiesVideo) ? body.storiesVideo : {};
  if (typeof storiesVideo.url === "string" && storiesVideo.url.trim() && !youtubeId(storiesVideo.url)) {
    throw new Error("رابط يوتيوب غير صالح لفيديو صفحة القصص");
  }
  return parseHomeContent(body);
}

export function validatePartnersBody(body: unknown): PartnersConfig {
  if (!isRecord(body) || !Array.isArray(body.items)) throw new Error("قائمة الشركاء غير صالحة");
  if (body.items.length > MAX_PARTNERS) throw new Error(`الحد الأقصى ${MAX_PARTNERS} شريكًا`);
  for (const entry of body.items) {
    const text = isRecord(entry) ? parseLocalized(entry.text, PARTNER_TEXT_FIELDS) : {};
    if (!Object.values(text).some((row) => row?.name)) throw new Error("لكل شريك اسم واحد على الأقل");
  }
  return parsePartners(body) ?? { items: [] };
}

// ── Reading a text for the visitor's language ───────────────────────────────

/** The field in this language, else Arabic (the master copy), else null. */
export function pickText<K extends string>(text: LocalizedFields<K>, locale: string, field: K): string | null {
  const own = text[locale as ContentLocale]?.[field];
  if (own) return own;
  return text.ar?.[field] ?? null;
}

/** A partner as the public pages draw it, already in the visitor's language. */
export interface PartnerView {
  id: string;
  name: string;
  text: string;
  country: string;
  logo: string | null;
  url: string | null;
}

/** Generic words a partner name often starts with; the badge skips them. */
const GENERIC_NAME_WORDS = new Set(["جمعية", "مؤسسة", "جامعة", "وقف", "منظمة", "هيئة", "مركز", "association", "foundation", "university", "vakfı", "vakfi", "derneği", "the"]);

/** One letter for the badge shown until a logo is uploaded: the first meaningful word, without «ال». */
export function partnerInitials(name: string): string {
  const words = name.replace(/[«»"'()]/g, " ").split(/\s+/).filter(Boolean);
  const word = words.find((w) => !GENERIC_NAME_WORDS.has(w.toLowerCase())) ?? words[0] ?? "";
  const bare = word.length > 3 && word.startsWith("ال") ? word.slice(2) : word;
  return (Array.from(bare)[0] ?? "•").toUpperCase();
}

/**
 * The featured story as the homepage draws it, already in the visitor's
 * language. A null text means "use the site's own translation".
 */
export interface HomeStoryView {
  text: Partial<Record<StoryTextField, string>>;
  image: string | null;
  /** The linked campaign's slug in this language; null sends «ادعم» to all projects. */
  projectSlug: string | null;
  /** What the video box plays in place, if anything. */
  video: { kind: "youtube"; embed: string } | { kind: "file"; src: string } | null;
  videoCover: string | null;
}

export function storyView(story: HomeStoryConfig, locale: string, projectSlug: string | null): HomeStoryView {
  const text: Partial<Record<StoryTextField, string>> = {};
  /* Only this language's own wording: a field left empty here falls back to
     the site's translation for this language, never to another language. */
  for (const field of STORY_TEXT_FIELDS) {
    const value = story.text[locale as ContentLocale]?.[field];
    if (value) text[field] = value;
  }
  const embed = story.video?.kind === "youtube" ? youtubeEmbedUrl(story.video.url) : null;
  return {
    text,
    image: story.image,
    projectSlug,
    video: embed ? { kind: "youtube", embed } : story.video?.kind === "file" ? { kind: "file", src: story.video.url } : null,
    videoCover: story.videoCover,
  };
}
