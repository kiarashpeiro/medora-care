import { MountedBlocks } from "@/lib/cms-mounts";
import { getSettings } from "@/lib/settings";
import { issueCaptcha } from "@/lib/captcha";
import { LoginForm } from "./LoginForm";

export const metadata = { title: "ورود" };

export default async function LoginPage() {
  const { sid } = issueCaptcha();
  const s = await getSettings();
  return (
    <div className="mx-auto max-w-md py-10">
      <MountedBlocks route="login" position="top" />
      <LoginForm initialCt={sid} />
      <MountedBlocks route="login" position="bottom" />
    </div>
  );
}
