export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    // Fail fast: never run production without a real APP_SECRET.
    if (process.env.NODE_ENV === "production" && !process.env.APP_SECRET && !process.env.MEDORA_ALLOW_INSECURE_SECRET) {
      throw new Error("APP_SECRET is required in production — set it in .env (see DEPLOY-VPS.md)");
    }
    const { startJobs } = await import("@/lib/jobs");
    startJobs();
  }
}
