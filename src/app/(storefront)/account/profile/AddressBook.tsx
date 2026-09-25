import { saveAddressAction, deleteAddressAction } from "@/app/actions/account";
import { IRAN_PROVINCES } from "@/lib/iran";

type Address = { id: string; title: string | null; province: string; city: string; postalCode: string; address: string };

export function AddressBook({ addresses }: { addresses: Address[] }) {
  return (
    <section className="grid gap-4 md:grid-cols-2">
      <form action={saveAddressAction} className="card space-y-3 p-5">
        <h2 className="font-heading font-bold">افزودن نشانی</h2>
        <div><label className="label" htmlFor="a-title">عنوان (خانه، محل کار…)</label><input id="a-title" name="title" className="input" /></div>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="label" htmlFor="a-province">استان</label>
            <select id="a-province" name="province" required className="input">{IRAN_PROVINCES.map((p) => <option key={p}>{p}</option>)}</select>
          </div>
          <div><label className="label" htmlFor="a-city">شهر</label><input id="a-city" name="city" required className="input" /></div>
        </div>
        <div><label className="label" htmlFor="a-postal">کد پستی</label><input id="a-postal" name="postalCode" required maxLength={10} className="input" dir="ltr" /></div>
        <div><label className="label" htmlFor="a-address">نشانی کامل</label><textarea id="a-address" name="address" required rows={2} className="input" /></div>
        <button className="btn-primary w-full">ذخیره نشانی</button>
      </form>
      <div className="space-y-3">
        {addresses.map((a) => (
          <div key={a.id} className="card p-4 text-sm">
            <p className="font-bold">{a.title ?? "نشانی"} — {a.province}، {a.city}</p>
            <p className="mt-1 text-muted">{a.address}</p>
            <p className="mt-1 text-xs text-muted" dir="ltr">{a.postalCode}</p>
            <form action={deleteAddressAction} className="mt-2">
              <input type="hidden" name="id" value={a.id} />
              <button className="text-xs text-danger hover:underline">حذف</button>
            </form>
          </div>
        ))}
        {addresses.length === 0 && <p className="card p-5 text-center text-sm text-muted">هنوز نشانی ثبت نکرده‌اید.</p>}
      </div>
    </section>
  );
}
