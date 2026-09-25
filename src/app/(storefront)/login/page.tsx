import { MountedBlocks } from "@/lib/cms-mounts";
import { LoginForm } from "./LoginForm";

export const metadata = { title: "ورود" };

export default function LoginPage() {
  return (
    <div className="mx-auto max-w-md py-10">
      <MountedBlocks route="login" position="top" />
      <LoginForm />
      <MountedBlocks route="login" position="bottom" />
    </div>
  );
}
