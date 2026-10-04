"use client";

/** Self-hosted captcha: image + refresh + answer input. The signed challenge
 *  (ct) is carried in a hidden field by the parent form. Pass refreshSignal
 *  increments from the parent to fetch a brand-new challenge after failures. */
import { useCallback, useEffect, useState } from "react";

export function CaptchaChallenge({ initialCt, refreshSignal = 0 }: { initialCt: string; refreshSignal?: number }) {
  const [sid, setSid] = useState(initialCt);
  const [refreshing, setRefreshing] = useState(false);

  const refresh = useCallback(async () => {
    setRefreshing(true);
    try {
      const r = await fetch("/api/captcha/new");
      const j = await r.json();
      if (j.sid) setSid(j.sid);
    } catch { /* keep old ct */ }
    setRefreshing(false);
  }, []);

  // New challenge after every failed attempt (parent bumps refreshSignal).
  useEffect(() => {
    if (refreshSignal > 0) void refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [refreshSignal]);

  return (
    <div>
      <label className="label" htmlFor={`captchaAnswer-${sid.slice(-6)}`}>کد امنیتی (حروف و اعداد تصویر)</label>
      <div className="flex items-center gap-2">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={`/api/captcha/svg?sid=${encodeURIComponent(sid)}`} alt="کد امنیتی" className="h-16 w-auto rounded-input border border-borderc" />
        <button type="button" onClick={refresh} disabled={refreshing} aria-label="تازه‌سازی کد امنیتی"
          className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-borderc text-muted hover:text-primary">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
            <path d="M21 12a9 9 0 1 1-2.6-6.4" /><path d="M21 3v6h-6" />
          </svg>
        </button>
      </div>
      <input id={`captchaAnswer-${sid.slice(-6)}`} name="captchaAnswer" required inputMode="text" maxLength={6}
        autoComplete="off" placeholder="------" className="input mt-2 !w-36 text-center tracking-[.4em]" dir="ltr" />
      <input type="hidden" name="captchaCt" value={sid} />
    </div>
  );
}
