"use client";

/**
 * Image setting field with device upload: uploads via /api/admin/upload and
 * fills the sibling text input (setting value). Manual URL entry also works.
 */
import { useRef, useState } from "react";

export function UploadField({ name, label, initial }: { name: string; label: string; initial: string }) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [value, setValue] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const upload = async (file: File) => {
    setBusy(true);
    setError("");
    try {
      const fd = new FormData();
      fd.set("file", file);
      const res = await fetch("/api/admin/upload", { method: "POST", body: fd });
      const json = await res.json();
      if (json.ok) setValue(json.url as string);
      else setError(json.error === "TOO_LARGE" ? "حجم فایل بیش از ۵ مگابایت است" : json.error === "UNSUPPORTED_TYPE" ? "فقط تصویر JPG/PNG/GIF/WebP" : "خطا در آپلود");
    } catch {
      setError("خطا در آپلود");
    }
    setBusy(false);
    if (fileRef.current) fileRef.current.value = "";
  };

  return (
    <div>
      <label className="label">{label}</label>
      <div className="flex items-center gap-2">
        {value && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={value} alt="" className="h-12 w-12 rounded-btn border border-borderc object-contain" />
        )}
        <input name={name} value={value} onChange={(e) => setValue(e.target.value)} className="input flex-1" dir="ltr" placeholder="آدرس تصویر یا آپلود" />
        <label className={`btn-outline !py-2 !text-xs cursor-pointer shrink-0 ${busy ? "opacity-50" : ""}`}>
          {busy ? "…" : "آپلود"}
          <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/gif,image/webp" className="hidden"
            disabled={busy} onChange={(e) => { const f = e.target.files?.[0]; if (f) void upload(f); }} />
        </label>
      </div>
      {error && <p role="alert" className="mt-1 text-xs text-danger">{error}</p>}
    </div>
  );
}
