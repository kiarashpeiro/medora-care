"use client";

import { useState } from "react";
import { updatePageMetaAction } from "@/app/actions/admin-cms";
import { MOUNT_ROUTES, MOUNT_POSITIONS } from "@/lib/cms-mounts";

export function PageMetaForm({ page }: {
  page: { id: string; title: string; seoTitle: string | null; seoDescription: string | null; mountRoute: string; mountPosition: string };
}) {
  const [saved, setSaved] = useState(false);
  return (
    <form action={async (fd) => { await updatePageMetaAction(fd); setSaved(true); }} className="card space-y-2 p-4 text-sm">
      <input type="hidden" name="id" value={page.id} />
      <h2 className="font-bold">عنوان، سئو و محل نمایش صفحه</h2>
      <div><label className="label">عنوان</label><input name="title" defaultValue={page.title} className="input" /></div>
      <div><label className="label">عنوان سئو</label><input name="seoTitle" defaultValue={page.seoTitle ?? ""} className="input" /></div>
      <div><label className="label">توضیح سئو</label><textarea name="seoDescription" rows={2} defaultValue={page.seoDescription ?? ""} className="input" /></div>
      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className="label">محل نمایش</label>
          <select name="mountRoute" defaultValue={page.mountRoute} className="input">
            <option value="">صفحه مستقل (/p/…)</option>
            {MOUNT_ROUTES.map((r) => <option key={r.route} value={r.route}>{r.label}</option>)}
          </select>
        </div>
        <div>
          <label className="label">جایگاه در آن صفحه</label>
          <select name="mountPosition" defaultValue={page.mountPosition} className="input">
            {MOUNT_POSITIONS.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
          </select>
        </div>
      </div>
      <p className="text-xs text-muted">با انتخاب یک صفحهٔ سیستم (مثل فروشگاه یا مجله)، بلوک‌های این صفحه در بالای یا پایینِ همان صفحهٔ اصلی سایت نمایش داده می‌شوند — پس از انتشار.</p>
      <button className="btn-outline !py-1.5 !text-xs">ذخیره</button>
      {saved && <p className="text-xs text-success">ذخیره شد ✓</p>}
    </form>
  );
}
