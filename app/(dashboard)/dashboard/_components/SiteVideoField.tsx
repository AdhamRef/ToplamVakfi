"use client";

import { useState } from "react";
import axios from "axios";
import { toast } from "react-hot-toast";
import { Loader2, Upload, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { youtubeId, type SiteVideo } from "@/lib/minbar/site-content";
import { dt } from "@/lib/dashboard/i18n";

/** Cloudinary's free-tier ceiling for one video; also what the campaign form uses. */
const MAX_VIDEO_BYTES = 100 * 1024 * 1024;

/**
 * A video for a site section: a YouTube link, or a file uploaded straight to
 * Cloudinary (`/api/upload/video-signature`, purpose "site-content"). With
 * `allowUpload` off it is a YouTube link only.
 */
export function SiteVideoField({
  label,
  value,
  onChange,
  allowUpload = true,
}: {
  label: string;
  value: SiteVideo | null;
  onChange: (next: SiteVideo | null) => void;
  allowUpload?: boolean;
}) {
  const [progress, setProgress] = useState<number | null>(null);
  const [link, setLink] = useState(value?.kind === "youtube" ? value.url : "");
  const linkInvalid = link.trim() !== "" && !youtubeId(link);

  const upload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("video/")) {
      toast.error(dt("اختر ملف فيديو"));
      return;
    }
    if (file.size > MAX_VIDEO_BYTES) {
      toast.error(dt("حجم الفيديو أكبر من 100 ميجابايت"));
      return;
    }
    setProgress(0);
    try {
      const { data: sig } = await axios.post("/api/upload/video-signature", { purpose: "site-content" });
      const form = new FormData();
      form.append("file", file);
      form.append("api_key", sig.apiKey);
      form.append("timestamp", String(sig.timestamp));
      form.append("signature", sig.signature);
      form.append("folder", sig.folder);
      const response = await axios.post(sig.uploadUrl, form, {
        onUploadProgress: (e) => {
          if (e.total) setProgress(Math.round((e.loaded / e.total) * 100));
        },
      });
      const url = response.data?.secure_url as string | undefined;
      if (!url) throw new Error("no url");
      setLink("");
      onChange({ kind: "file", url });
      toast.success(dt("تم رفع الفيديو بنجاح"));
    } catch (error) {
      console.error("site video upload failed", error);
      toast.error(dt("فشل في رفع الفيديو"));
    } finally {
      setProgress(null);
    }
  };

  return (
    <div className="space-y-2">
      <Label>{label}</Label>
      <Input
        dir="ltr"
        placeholder="https://www.youtube.com/watch?v=…"
        value={link}
        onChange={(e) => {
          const next = e.target.value;
          setLink(next);
          if (!next.trim()) {
            if (value?.kind === "youtube") onChange(null);
          } else if (youtubeId(next)) onChange({ kind: "youtube", url: next.trim() });
        }}
        aria-invalid={linkInvalid}
      />
      {linkInvalid ? <p className="text-xs text-red-600">{dt("رابط يوتيوب غير صالح")}</p> : null}

      {allowUpload ? (
        <div className="flex flex-wrap items-center gap-2">
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-sm font-semibold hover:bg-slate-50">
            {progress !== null ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
            {progress !== null ? `${progress}%` : dt("أو ارفع ملف فيديو")}
            <input type="file" accept="video/*" className="hidden" onChange={upload} disabled={progress !== null} />
          </label>
          <span className="text-xs text-slate-500">{dt("حتى 100 ميجابايت")}</span>
        </div>
      ) : null}

      {value ? (
        <div className="flex items-center gap-2 rounded-lg bg-slate-50 p-2 text-xs">
          <span className="font-bold">{value.kind === "youtube" ? "YouTube" : dt("ملف مرفوع")}</span>
          <a href={value.url} target="_blank" rel="noreferrer" className="min-w-0 flex-1 truncate text-sky-700" dir="ltr">
            {value.url}
          </a>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => {
              setLink("");
              onChange(null);
            }}
            aria-label={dt("إزالة الفيديو")}
          >
            <X className="h-4 w-4" />
          </Button>
        </div>
      ) : null}
    </div>
  );
}
