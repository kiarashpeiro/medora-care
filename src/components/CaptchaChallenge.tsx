"use client";

/** Self-hosted captcha: image + refresh + answer input. The signed challenge
 *  (ct) is carried in a hidden field by the parent form. */
import { useCallback, useState } from "react";

export function CaptchaChallenge({ initialCt }: { initialCt: string }) {
  const [ct, setCt] = useState(initialCt);
  const [refreshing, setRefreshing] = useState(false);

  const refresh = useCallback(async () => {
    setRefreshing(true);
    try {
      const r = await fetch("/api/captcha/new");
      const j = await r.json();
      if (j.ct) setCt(j.ct);
    } catch { /* keep old ct */ }
    setRefreshing(false);
  }, []);

  return (
    <div>
      <label className="label" htmlFor="captchaAnswer">کد امنیتی (اعداد تصویر)</label>
      <div className="flex items-center gap-2">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={`/api/captcha/svg?ct=${encodeURIComponent(ct)}`} alt="کد امنیتی" className="h-14 w-auto rounded-input border border-borderc" />
        <button type="button" onClick={refresh} disabled={refreshing} aria-label="تازه‌سازی کد امنیتی"
          className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-borderc text-muted hover:text-primary">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
            <path d="M21 12a9 9 0 1 1-2.6-6.4" /><path d="M21 3v6h-6" />
          </svg>
        </button>
      </div>
      <input id="captchaAnswer" name="captchaAnswer" required inputMode="numeric" maxLength={4}
        autoComplete="off" placeholder="----" className="input mt-2 !w-32 text-center tracking-[.4em]" dir="ltr" />
      <input type="hidden" name="captchaCt" value={ct} />
    </div>
  );
}
