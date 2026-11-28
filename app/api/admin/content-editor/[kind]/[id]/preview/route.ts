import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/**
 * ToplamVakfi: the content editor's live draft preview is not available.
 *
 * Minber renders the draft through its own public page readers (getProject / getCategoryPage /
 * getArticle with a draft overlay). ToplamVakfi's public pages are its own design with their own
 * readers, so the preview would show the wrong page. Editors save, then open the public page.
 */
export async function POST() {
  return NextResponse.json(
    { error: "المعاينة المباشرة غير متاحة في هذا الموقع. احفظ التعديلات ثم افتح الصفحة العامة لمراجعتها." },
    { status: 404, headers: { "Cache-Control": "no-store" } },
  );
}
