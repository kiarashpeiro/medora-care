/** @type {import('next').NextConfig} */



const nextConfig = {
  reactStrictMode: true,
  // OneDrive sync corrupts .next artifacts (EINVAL readlink). If building inside
  // a synced folder, create `.next` as a junction to a non-synced dir, e.g.:
  //   mklink /J .next %TEMP%\medora-next   (see README §Troubleshooting)
  distDir: process.env.NEXT_DIST_DIR || ".next",
  serverExternalPackages: ["@prisma/client", "node-cron", "nodemailer"],
  images: {
    remotePatterns: [{ protocol: "https", hostname: "**" }],
  },
  eslint: { ignoreDuringBuilds: true },
  // Type safety is enforced via `npm run typecheck` (tsc --noEmit). The in-build
  // type pass is disabled because distDir may live outside the project (OneDrive
  // workaround) which breaks Next generated-type module resolution.
  typescript: { ignoreBuildErrors: true },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(self)" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
          // Pragmatic CSP: Next.js hydration requires inline bootstrap scripts.
          // Tighten with nonces once the deployment environment is fixed.
          { key: "Content-Security-Policy", value: "default-src 'self'; img-src 'self' data: https:; style-src 'self' 'unsafe-inline'; font-src 'self' data:; script-src 'self' 'unsafe-inline' 'unsafe-eval'; frame-ancestors 'self'; form-action 'self' https:;" },
        ],
      },
    ];
  },
};

export default nextConfig;
