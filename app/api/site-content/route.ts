import { NextRequest, NextResponse } from "next/server";
import { revalidateTag } from "next/cache";
import { getServerSession } from "next-auth";
import { Prisma } from "@prisma/client";
import { authOptions } from "@/app/api/auth/[...nextauth]/options";
import { prisma } from "@/lib/prisma";
import { requireAdminOrDashboardPermission } from "@/lib/dashboard/api-auth";
import { queueAuditLog, auditActorFromDashboardSession } from "@/lib/audit-log";
import { parseHomeContent, parsePartners, validateHomeContentBody, validatePartnersBody } from "@/lib/minbar/site-content";
import { defaultPartnerItems } from "@/lib/minbar/site-content-read";
import { messagesFor } from "@/i18n/locale-messages";

/** The story's current wording in Arabic, shown as placeholders in the dashboard. */
function storyDefaults(): Record<string, string> {
  const stories = ((messagesFor("ar").tvHome ?? {}) as Record<string, unknown>).stories as Record<string, string> | undefined;
  return {
    title: stories?.title ?? "",
    lead: stories?.lead ?? "",
    storyTitle: stories?.storyTitle ?? "",
    storyProject: stories?.storyProject ?? "",
    storyText: stories?.storyText ?? "",
    watch: stories?.watch ?? "",
    caption: stories?.caption ?? "",
  };
}

/**
 * GET /api/site-content  the homepage content and the partners, defaults
 *     filled in (the partners start from today's translated list). Public:
 *     everything in it is shown on the site anyway.
 * PUT /api/site-content  `{ section: "home" | "partners", value }`, replacing
 *     that section. `siteContent` permission, like the rest of the homepage's
 *     editable content. Refreshes every page that shows it.
 */

async function getOrCreateSettings() {
  const existing = await prisma.globalSettings.findFirst({ orderBy: { createdAt: "asc" }, select: { id: true } });
  if (existing) return existing;
  return prisma.globalSettings.create({ data: {}, select: { id: true } });
}

export async function GET() {
  try {
    const row = await prisma.globalSettings.findFirst({
      orderBy: { createdAt: "asc" },
      select: { homeContent: true, partners: true, updatedAt: true },
    });
    const partners = parsePartners(row?.partners ?? null);
    return NextResponse.json({
      home: parseHomeContent(row?.homeContent ?? null),
      partners: partners ?? { items: defaultPartnerItems() },
      partnersCustomised: partners !== null,
      storyDefaults: storyDefaults(),
      updatedAt: row?.updatedAt ?? null,
    });
  } catch (e) {
    console.error("GET /api/site-content:", e);
    return NextResponse.json({ error: "تعذّر قراءة محتوى الموقع" }, { status: 500 });
  }
}

export async function PUT(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    const denied = requireAdminOrDashboardPermission(session, "siteContent");
    if (denied) return denied;

    const body = (await request.json().catch(() => null)) as { section?: unknown; value?: unknown } | null;
    if (!body || (body.section !== "home" && body.section !== "partners")) {
      return NextResponse.json({ error: "طلب غير صالح" }, { status: 400 });
    }

    let data: Prisma.GlobalSettingsUpdateInput;
    try {
      data =
        body.section === "home"
          ? { homeContent: validateHomeContentBody(body.value) as unknown as Prisma.InputJsonValue }
          : { partners: validatePartnersBody(body.value) as unknown as Prisma.InputJsonValue };
    } catch (e) {
      return NextResponse.json({ error: e instanceof Error ? e.message : "محتوى غير صالح" }, { status: 400 });
    }

    const settings = await getOrCreateSettings();
    const saved = await prisma.globalSettings.update({
      where: { id: settings.id },
      data,
      select: { homeContent: true, partners: true, updatedAt: true },
    });

    /* Homepage, stories page and partnerships page read this through a 60 s cache. */
    revalidateTag("minbar-home", { expire: 0 });

    const actor = auditActorFromDashboardSession(session!);
    queueAuditLog({
      ...actor,
      action: body.section === "home" ? "HOME_CONTENT_UPDATE" : "PARTNERS_UPDATE",
      messageAr:
        body.section === "home"
          ? `${actor.actorName ?? "مسؤول"} عدّل محتوى الصفحة الرئيسية (السلايدر والقصة والفيديو)`
          : `${actor.actorName ?? "مسؤول"} عدّل قائمة الشركاء`,
      entityType: "GlobalSettings",
      entityId: settings.id,
    });

    const partners = parsePartners(saved.partners);
    return NextResponse.json({
      home: parseHomeContent(saved.homeContent),
      partners: partners ?? { items: defaultPartnerItems() },
      partnersCustomised: partners !== null,
      updatedAt: saved.updatedAt,
    });
  } catch (e) {
    console.error("PUT /api/site-content:", e);
    return NextResponse.json({ error: "تعذّر حفظ محتوى الموقع" }, { status: 500 });
  }
}
