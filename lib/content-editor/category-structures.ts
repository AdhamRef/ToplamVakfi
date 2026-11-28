import type { Store } from "./service";
import type { ContentRecord } from "./contracts";

/**
 * ToplamVakfi: categories have no values or info cards (they were removed with the content models), so there is
 * nothing to save here. A request that still sends them is refused rather than silently dropped.
 */
export async function saveCategoryStructures(_db: Store, _id: string, _original: ContentRecord, settings: ContentRecord) {
  if ("values" in settings || "infoCards" in settings) throw new Error("قيم وبطاقات التصنيف غير متاحة في هذا الموقع");
}
