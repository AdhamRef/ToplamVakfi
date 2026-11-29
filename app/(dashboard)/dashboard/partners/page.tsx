"use client";

import { useEffect, useState } from "react";
import axios from "axios";
import { ArrowDown, ArrowUp, ExternalLink, Handshake, Loader2, Plus, RefreshCw, Save, Trash2 } from "lucide-react";
import { PageHeader } from "@/components/dashboard/PageHeader";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { errorMessage } from "@/lib/dashboard/client-error-message";
import {
  CONTENT_LOCALES,
  MAX_PARTNERS,
  PARTNER_TEXT_FIELDS,
  partnerInitials,
  type PartnerItem,
  type PartnerTextField,
} from "@/lib/minbar/site-content";
import { ImageUploadField } from "../_components/ImageUploadField";
import { ContentTranslationTabs, type TranslationField, type TranslationMap } from "../_components/ContentTranslationTabs";
import { dashDir, dt } from "@/lib/dashboard/i18n";

/**
 * The partners on the partnerships page («الشراكات والتعاون») and the
 * homepage strip: each one's logo, name, short description and country per
 * language, and an optional link to their site. Add, remove and order; one
 * Save for the whole list. Starts from the list the site shows today.
 */

const FIELD_LABEL: Record<PartnerTextField, string> = {
  get name() { return dt("الاسم"); },
  get text() { return dt("الوصف"); },
  get country() { return dt("الدولة"); },
};
const FIELDS: TranslationField[] = PARTNER_TEXT_FIELDS.map((name) => ({ name, label: FIELD_LABEL[name] }));

/** One partner as the form edits it: Arabic master fields plus the other languages. */
type Row = { id: string; logo: string; url: string; ar: Record<string, string>; others: TranslationMap };

function toRow(item: PartnerItem): Row {
  const others: TranslationMap = {};
  for (const locale of CONTENT_LOCALES) {
    if (locale === "ar") continue;
    others[locale] = Object.fromEntries(PARTNER_TEXT_FIELDS.map((f) => [f, item.text[locale]?.[f] ?? ""]));
  }
  return {
    id: item.id,
    logo: item.logo ?? "",
    url: item.url ?? "",
    ar: Object.fromEntries(PARTNER_TEXT_FIELDS.map((f) => [f, item.text.ar?.[f] ?? ""])),
    others,
  };
}

function toItem(row: Row): PartnerItem {
  const text: PartnerItem["text"] = {};
  const all: Record<string, Record<string, string>> = { ar: row.ar, ...row.others };
  for (const locale of CONTENT_LOCALES) {
    const kept = Object.fromEntries(PARTNER_TEXT_FIELDS.filter((f) => (all[locale]?.[f] ?? "").trim()).map((f) => [f, all[locale][f].trim()]));
    if (Object.keys(kept).length) text[locale] = kept;
  }
  return { id: row.id, logo: row.logo || null, url: row.url.trim() || null, text };
}

const newId = () => `p${Date.now().toString(36)}`;

export default function PartnersDashboardPage() {
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(0);
  const [rows, setRows] = useState<Row[]>([]);

  const load = async () => {
    setLoading(true);
    try {
      const { data } = await axios.get("/api/site-content");
      setRows((data.partners.items as PartnerItem[]).map(toRow));
    } catch (e) {
      toast({ title: dt("تعذّر التحميل"), description: errorMessage(e, dt("حدث خطأ غير متوقع")), variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const update = (index: number, patch: Partial<Row>) => setRows((list) => list.map((r, i) => (i === index ? { ...r, ...patch } : r)));
  const move = (index: number, delta: number) =>
    setRows((list) => {
      const next = [...list];
      const target = index + delta;
      if (target < 0 || target >= next.length) return list;
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  const trackUpload = (busy: boolean) => setUploading((n) => Math.max(0, n + (busy ? 1 : -1)));

  const save = async () => {
    const missing = rows.findIndex((r) => !r.ar.name?.trim() && !Object.values(r.others).some((o) => o.name?.trim()));
    if (missing >= 0) {
      toast({ title: dt("اسم الشريك مطلوب"), description: dt("الشريك رقم {0} بلا اسم.", [missing + 1]), variant: "destructive" });
      return;
    }
    setSaving(true);
    try {
      const { data } = await axios.put("/api/site-content", { section: "partners", value: { items: rows.map(toItem) } });
      setRows((data.partners.items as PartnerItem[]).map(toRow));
      toast({ title: dt("تم الحفظ"), description: dt("تظهر التغييرات في الموقع خلال لحظات.") });
    } catch (e) {
      toast({ title: dt("تعذّر الحفظ"), description: errorMessage(e, dt("حدث خطأ غير متوقع")), variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-slate-400" />
      </div>
    );
  }

  return (
    <div className="space-y-6" dir={dashDir()}>
      <PageHeader
        title={dt("الشركاء")}
        description={dt("الشركاء في صفحة «الشراكات والتعاون» وشريط الشركاء في الصفحة الرئيسية: الشعار والاسم والوصف والدولة.")}
        icon={Handshake}
        actions={
          <>
            <Button variant="outline" asChild>
              <a href="/ar/become-a-partner" target="_blank" rel="noreferrer">
                <ExternalLink className="h-4 w-4 ms-2" />
                {dt("معاينة")}
              </a>
            </Button>
            <Button variant="outline" onClick={() => void load()} disabled={saving}>
              <RefreshCw className="h-4 w-4 ms-2" />
              {dt("تحديث")}
            </Button>
            <Button onClick={save} disabled={saving || uploading > 0}>
              {saving ? <Loader2 className="h-4 w-4 ms-2 animate-spin" /> : <Save className="h-4 w-4 ms-2" />}
              {dt("حفظ")}
            </Button>
          </>
        }
      />

      {rows.map((row, index) => (
        <Card key={row.id}>
          <CardHeader className="flex flex-row items-center justify-between gap-3 space-y-0">
            <div className="flex items-center gap-3">
              <span className="grid h-10 w-10 place-items-center rounded-full bg-sky-50 text-sm font-black text-sky-700">
                {partnerInitials(row.ar.name || Object.values(row.others).find((o) => o.name)?.name || "")}
              </span>
              <div>
                <CardTitle className="text-base">{row.ar.name || dt("شريك جديد")}</CardTitle>
                <CardDescription>{row.ar.country}</CardDescription>
              </div>
            </div>
            <div className="flex gap-1">
              <Button type="button" variant="outline" size="icon" onClick={() => move(index, -1)} disabled={index === 0} aria-label={dt("للأعلى")}>
                <ArrowUp className="h-4 w-4" />
              </Button>
              <Button type="button" variant="outline" size="icon" onClick={() => move(index, 1)} disabled={index === rows.length - 1} aria-label={dt("للأسفل")}>
                <ArrowDown className="h-4 w-4" />
              </Button>
              <Button
                type="button"
                variant="outline"
                size="icon"
                onClick={() => {
                  if (window.confirm(dt("حذف هذا الشريك من القائمة؟"))) setRows((list) => list.filter((_, i) => i !== index));
                }}
                aria-label={dt("حذف")}
              >
                <Trash2 className="h-4 w-4 text-red-600" />
              </Button>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 md:grid-cols-[auto_1fr]">
              <ImageUploadField label={dt("الشعار")} value={row.logo} onChange={(url) => update(index, { logo: url })} onUploadingChange={trackUpload} previewClass="w-40 h-24 object-contain bg-white" />
              <div className="grid gap-3 md:grid-cols-3">
                {FIELDS.map((field) => (
                  <div key={field.name} className="space-y-1">
                    <Label>
                      {field.label} ({dt("العربية")})
                    </Label>
                    <Input value={row.ar[field.name] ?? ""} onChange={(e) => update(index, { ar: { ...row.ar, [field.name]: e.target.value } })} />
                  </div>
                ))}
                <div className="space-y-1 md:col-span-3">
                  <Label>{dt("رابط موقع الشريك (اختياري)")}</Label>
                  <Input dir="ltr" placeholder="https://" value={row.url} onChange={(e) => update(index, { url: e.target.value })} />
                </div>
              </div>
            </div>
            <ContentTranslationTabs fields={FIELDS} value={row.others} onChange={(others) => update(index, { others })} requiredField="name" source={row.ar} itemLabel="partner" />
          </CardContent>
        </Card>
      ))}

      <div className="flex flex-wrap justify-between gap-3 pb-6">
        <Button
          type="button"
          variant="outline"
          disabled={rows.length >= MAX_PARTNERS}
          onClick={() => setRows((list) => [...list, toRow({ id: newId(), logo: null, url: null, text: {} })])}
        >
          <Plus className="h-4 w-4 ms-2" />
          {dt("إضافة شريك")}
        </Button>
        <Button onClick={save} disabled={saving || uploading > 0} size="lg">
          {saving ? <Loader2 className="h-4 w-4 ms-2 animate-spin" /> : <Save className="h-4 w-4 ms-2" />}
          {dt("حفظ")}
        </Button>
      </div>
    </div>
  );
}
