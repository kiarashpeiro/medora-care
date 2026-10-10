"use client";

/** Self-hosted captcha: image + refresh + answer input. Challenges are
 *  single-use on the server, so a new one is fetched whenever `refreshKey`
 *  changes (parents pass their action state → fresh challenge after every
 *  submit) and on mount when no initial challenge was rendered. */
import { useCallback, useEffect, useRef, useState } from "react";

export function CaptchaChallenge({ initialCt = "", refreshKey }: { initialCt?: string; refreshKey?: unknown }) {
  const [sid, setSid] = useState(initialCt);
  const [refreshing, setRefreshing] = useState(false);
  const firstRun = useRef(true);

  const refresh = useCallback(async () => {
    setRefreshing(true);
    try {
      const r = await fetch("/api/captcha/new", { cache: "no-store" });
      const j = await r.json();
      if (j.sid) setSid(j.sid);
    } catch { /* keep current challenge */ }
    setRefreshing(false);
  }, []);

  useEffect(() => {
    if (!initialCt) void refresh();
  }, [initialCt, refresh]);

  useEffect(() => {
    if (firstRun.current) { firstRun.current = false; return; }
    void refresh();
  }, [refreshKey, refresh]);

  return (
    <div>
      <label className="label" htmlFor="captchaAnswer">کد امنیتی (حروف و اعداد تصویر)</label>
      <div className="flex items-center gap-2">
        {sid ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={`/api/captcha/image?sid=${encodeURIComponent(sid)}`} alt="کد امنیتی" width={240} height={68}
            className="h-16 w-auto rounded-input border border-borderc bg-[#eef2f1]" />
        ) : (
          <span className="grid h-16 w-[226px] place-items-center rounded-input border border-borderc text-xs text-muted">در حال بارگذاری…</span>
        )}
        <button type="button" onClick={refresh} disabled={refreshing} aria-label="کد امنیتی جدید" title="کد جدید"
          className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-borderc text-muted hover:text-primary disabled:opacity-50">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden
            className={refreshing ? "animate-spin" : ""}>
            <path d="M21 12a9 9 0 1 1-2.6-6.4" /><path d="M21 3v6h-6" />
          </svg>
        </button>
      </div>
      {/* key={sid}: the typed answer is cleared whenever the challenge changes */}
      <input key={sid} id="captchaAnswer" name="captchaAnswer" required inputMode="text" maxLength={6}
        autoComplete="off" autoCapitalize="off" spellCheck={false} placeholder="------"
        className="input mt-2 !w-36 text-center tracking-[.4em]" dir="ltr" />
      <input type="hidden" name="captchaCt" value={sid} />
    </div>
  );
}
