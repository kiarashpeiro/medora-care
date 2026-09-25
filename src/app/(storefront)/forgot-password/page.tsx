import { ForgotForm } from "./ForgotForm";

export const metadata = { title: "فراموشی رمز عبور" };

export default function ForgotPasswordPage() {
  return (
    <div className="mx-auto max-w-md py-10">
      <div className="card p-6">
        <h1 className="mb-5 text-center font-heading text-xl font-bold">بازیابی رمز عبور</h1>
        <ForgotForm />
      </div>
    </div>
  );
}
