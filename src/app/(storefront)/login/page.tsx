import { MountedBlocks } from "@/lib/cms-mounts";
import { getSettings } from "@/lib/settings";
import { LoginForm } from "./LoginForm";

export const metadata = { title: "ورود" };

export default async function LoginPage() {
  const s = await getSettings();
  return (
    <div className="mx-auto max-w-md py-10">
      <MountedBlocks route="login" position="top" />
      <LoginForm siteKey={String(s["turnstile.siteKey"] ?? "")} />
      <MountedBlocks route="login" position="bottom" />
    </div>
  );
}
