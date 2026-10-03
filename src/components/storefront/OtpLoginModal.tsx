"use client";

/**
 * Floating OTP login modal (rendered once in the storefront layout → present
 * on every page). Flow: خوش آمدید + phone → OTP via SMS → same box switches
 * to the one-time-code entry → correct code signs the customer into the ONE
 * account for that phone (created on first use); wrong code → "کد تایید
 * اشتباه است". Opens from any trigger via window event "medora:open-login".
 */
import { useEffect, useRef, useState, useActionState } from "react";
import { useRouter } from "next/navigation";
import { requestLoginOtpAction, verifyLoginOtpAction, resendLoginOtpAction } from "@/app/actions/auth";
import { TurnstileWidget } from "@/components/TurnstileWidget";

type Step = "phone" | "otp";

export function OtpLoginModal({ siteKey }: { siteKey?: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState<Step>("phone");
  const [phone, setPhone] = useState("");
  const [token, setToken] = useState("");
  const [widgetReady, setWidgetReady] = useState(false);
  const [resetSignal, setResetSignal] = useState(0);
  const formTs = Date.now();
  const boxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const openIt = () => { setStep("phone"); setOpen(true); };
    window.addEventListener("medora:open-login", openIt);
    return () => window.removeEventListener("medora:open-login", openIt);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open]);

  // Signed in → close and refresh so server components pick up the session.
  const [verifyState, verifyAction, verifyPending] = useActionState(async (prev: unknown, fd: FormData) => {
    const res = await verifyLoginOtpAction(null, fd);
    if (res.success) { setOpen(false); router.refresh(); }
    return res;
  }, null);
  const [reqState, reqAction, reqPending] = useActionState(async (prev: unknown, fd: FormData) => {
    const res = await requestLoginOtpAction(null, fd);
    if (res.pendingVerify && res.phone) { setPhone(res.phone); setStep("otp"); setSeconds(120); }
    setResetSignal((n) => n + 1);
    return res;
  }, null);
  const [resendState, resendAction, resendPending] = useActionState(async (prev: unknown, fd: FormData) => {
    const res = await resendLoginOtpAction(null, fd);
    if (res.success) setSeconds(120);
    return res;
  }, null);

  // 2-minute countdown: shows remaining code validity and gates resend.
  const [seconds, setSeconds] = useState(120);
  useEffect(() => {
    if (step !== "otp" || seconds <= 0) return;
    const t = setInterval(() => setSeconds((s) => (s > 0 ? s - 1 : 0)), 1000);
    return () => clearInterval(t);
  }, [step, seconds]);
  const mmss = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;

  if (!open) return null;
  const err = (verifyState?.error || resendState?.error) ?? (step === "phone" ? reqState?.error : undefined);
  const ok = step === "otp" ? (resendState?.success ?? reqState?.success) : undefined;

  return (
    <div className="fixed inset-0 z-[100] grid place-items-center bg-black/50 p-4" onClick={(e) => { if (e.target === e.currentTarget) setOpen(false); }}>
      <div ref={boxRef} role="dialog" aria-modal="true" aria-label="ورود و ثبت‌نام"
        className="w-full max-w-sm animate-modal-in rounded-card bg-surface p-6 shadow-xl">
        <div className="mb-4 flex items-start justify-between">
          <div>
            <h2 className="font-heading text-lg font-bold text-primary">خوش آمدید 👋</h2>
            {step === "phone"
              ? <p className="mt-1 text-xs text-muted">برای ورود یا ثبت‌نام، شماره موبایل یا ایمیل خود را وارد کنید</p>
              : <p className="mt-1 text-xs text-muted">کد تایید برای <b dir="ltr">{phone}</b> ارسال شد</p>}
          </div>
          <button onClick={() => setOpen(false)} aria-label="بستن" className="rounded-btn p-2 text-muted hover:text-danger">✕</button>
        </div>

        {step === "phone" ? (
          <form action={reqAction} className="space-y-3">
            <div>
              <label className="label" htmlFor="login-identifier">شماره موبایل یا ایمیل</label>
              <input id="login-identifier" name="identifier" required dir="ltr" autoComplete="username" autoFocus
                placeholder="09xxxxxxxxx یا you@example.com" className="input" />
            </div>
            <TurnstileWidget siteKey={siteKey ?? ""} onToken={(t) => setToken(t)} onReady={() => setWidgetReady(true)} resetSignal={resetSignal} />
            <input type="hidden" name="cf-turnstile-response" value={token} />
            <input type="text" name="website" value="" className="hidden" tabIndex={-1} autoComplete="off" aria-hidden="true" />
            <input type="hidden" name="ts" value={formTs} />
            {err && <p role="alert" className="text-xs text-danger">{err}</p>}
            <button type="submit" disabled={reqPending || (Boolean(siteKey) && !widgetReady && token !== "unavailable")}
              className="btn-primary w-full !py-2.5 disabled:opacity-60">
              {reqPending ? "در حال ارسال…" : !siteKey || widgetReady || token === "unavailable" ? "دریافت کد تایید" : "در حال آماده‌سازی تأیید…"}
            </button>
            <p className="text-center text-[11px] text-muted">کد تایید از طریق پیامک یا ایمیل ارسال می‌شود · <a href="/p/terms" className="text-primary hover:underline">قوانین</a></p>
          </form>
        ) : (
          <div className="space-y-3">
            <form action={verifyAction} className="space-y-3">
              <input type="hidden" name="identifier" value={phone} />
              <div>
                <label className="label" htmlFor="login-code">کد تایید یکبار مصرف</label>
                <input id="login-code" name="code" autoFocus inputMode="numeric" autoComplete="one-time-code" required maxLength={6}
                  dir="ltr" placeholder="------" className="input text-center tracking-[0.4em]" />
              </div>
              {err && <p role="alert" className="text-xs text-danger">{err}</p>}
              {ok && !err && <p role="status" className="text-xs text-success">{ok}</p>}
              <button type="submit" disabled={verifyPending} className="btn-primary w-full !py-2.5 disabled:opacity-60">
                {verifyPending ? "در حال بررسی…" : "ورود"}
              </button>
            </form>
            <form action={resendAction}>
              <input type="hidden" name="identifier" value={phone} />
              <button type="submit" disabled={resendPending || seconds > 0}
                className="w-full text-center text-xs text-muted hover:text-primary disabled:opacity-60 disabled:hover:text-muted">
                {seconds > 0
                  ? <span>ارسال مجدد کد پس از <b dir="ltr" className="text-primary">{mmss}</b></span>
                  : resendPending ? "در حال ارسال…" : "ارسال مجدد کد"}
              </button>
            </form>
            <p className="text-center text-[11px] text-muted">
              {seconds > 0
                ? <>اعتبار کد تا <b dir="ltr" className="text-foreground">{mmss}</b> دیگر</>
                : "کد منقضی شده؛ دکمهٔ ارسال مجدد را بزنید"}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

/** Small client button that opens the floating modal (used in the header). */
export function LoginModalTrigger({ label }: { label: string }) {
  return (
    <button onClick={() => window.dispatchEvent(new CustomEvent("medora:open-login"))}
      className="btn-primary !px-4 !py-1.5">{label}</button>
  );
}
