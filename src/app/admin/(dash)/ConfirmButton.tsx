"use client";

/** Delete/irreversible action button that asks for confirmation first. */
export function ConfirmButton({
  label,
  confirmMessage = "مطمئنید؟ این عمل قابل بازگشت نیست.",
  className = "text-xs text-danger hover:underline",
}: {
  label: string;
  confirmMessage?: string;
  className?: string;
}) {
  return (
    <button
      type="submit"
      className={className}
      onClick={(e) => {
        if (!window.confirm(confirmMessage)) e.preventDefault();
      }}
    >
      {label}
    </button>
  );
}
