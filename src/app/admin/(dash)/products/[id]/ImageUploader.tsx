"use client";

/**
 * Uploads an image file to /api/admin/upload and attaches it to the product
 * as a ProductImage. Falls back to manual URL entry; shows an error message
 * when the file type/size is rejected.
 */
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { addProductImageAction } from "@/app/actions/admin-catalog";

export function ImageUploader({ productId }: { productId: string }) {
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [url, setUrl] = useState("");
  const [alt, setAlt] = useState("");

  const attach = async (imageUrl: string, imageAlt: string) => {
    const fd = new FormData();
    fd.set("productId", productId);
    fd.set("url", imageUrl);
    fd.set("alt", imageAlt);
    fd.set("sortOrder", "0");
    await addProductImageAction(fd);
  };

  const upload = async (file: File) => {
    setBusy(true);
    setError("");
    try {
      const fd = new FormData();
      fd.set("file", file);
      const res = await fetch("/api/admin/upload", { method: "POST", body: fd });
      const json = await res.json();
      if (json.ok) {
        await attach(json.url as string, file.name.replace(/\.[a-z0-9]+$/i, ""));
        router.refresh();
      } else {
        setError(json.error === "TOO_LARGE" ? "حجم فایل بیش از ۵ مگابایت است"
          : json.error === "UNSUPPORTED_TYPE" ? "فقط تصویر JPG/PNG/GIF/WebP پذیرفته می‌شود"
          : "خطا در آپلود فایل");
      }
    } catch {
      setError("خطا در آپلود فایل");
    }
    setBusy(false);
    if (fileRef.current) fileRef.current.value = "";
  };

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <label className={`btn-primary !py-2 !text-sm cursor-pointer ${busy ? "opacity-50" : ""}`}>
          {busy ? "در حال آپلود…" : "📤 آپلود تصویر از دستگاه"}
          <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/gif,image/webp" className="hidden"
            disabled={busy} onChange={(e) => { const f = e.target.files?.[0]; if (f) void upload(f); }} />
        </label>
        <span className="text-xs text-muted">حداکثر ۵ مگابایت — JPG، PNG، GIF یا WebP</span>
      </div>

      <details className="text-xs text-muted">
        <summary className="cursor-pointer select-none">افزودن با آدرس اینترنتی (به‌جای آپلود)</summary>
        <div className="mt-2 flex flex-wrap items-end gap-2">
          <div><label className="label">آدرس تصویر</label><input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://…" className="input !w-72" dir="ltr" /></div>
          <div><label className="label">متن جایگزین (alt)</label><input value={alt} onChange={(e) => setAlt(e.target.value)} className="input !w-48" /></div>
          <button type="button" disabled={!url || busy}
            onClick={async () => { setBusy(true); setError(""); await attach(url, alt); setUrl(""); setAlt(""); setBusy(false); router.refresh(); }}
            className="btn-outline !py-2 !text-sm">افزودن تصویر</button>
        </div>
      </details>

      {error && <p role="alert" className="text-xs text-danger">{error}</p>}
    </div>
  );
}
